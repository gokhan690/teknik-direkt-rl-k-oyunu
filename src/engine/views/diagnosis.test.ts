import { describe, expect, it } from 'vitest';
import { ENTRY, EV, type MatchEvent } from '../match/types';
import { finishUserMatch, startUserMatch, stepUserMatch, userMatchTactic } from '../sim/userMatch';
import { cloneTactic } from '../tactics/tactic';
import { findSeed, newGame, playToFirstMatch } from '../testkit';
import { diagnose } from './diagnosis';
import { matchView, reportView } from './matchView';

/** Devre arasına kadar oynanmış kullanıcı maçı. */
function toHalfTime(seed: string) {
  const g = newGame(seed, 5);
  playToFirstMatch(g);
  const ms = startUserMatch(g);
  // Uzatma dakikaları dahil ilk yarı: motor devre arasında kendiliğinden durur.
  for (let guard = 0; guard < 20 && ms.period < 2; guard++) stepUserMatch(g, 600);
  return g;
}

const event = (t: number, s: number, m: number, z: number, extra: Partial<MatchEvent> = {}): MatchEvent =>
  ({ t, s, m, a: 0, p: 10, q: 11, x: 0, z, ...extra }) as MatchEvent;

describe('taktik teşhis — sayım', () => {
  it('yenen girişler kullanıcının kendi kanadına göre, yapılanlar hücum kanadına göre ayrılır', () => {
    // Ev sahibiyiz (taraf 0). Mutlak koridor 0 ev sahibinin soludur.
    const events = [
      event(EV.entry, 1, 12, 15 + 0, { x: ENTRY.through }),
      event(EV.entry, 1, 20, 15 + 0),
      event(EV.entry, 1, 31, 15 + 0, { x: ENTRY.cross, q: -1 }),
      event(EV.entry, 1, 40, 15 + 2),
      event(EV.entry, 0, 44, 15 + 2),
      event(EV.halfTime, 0, 45, 0),
      event(EV.tactic, 0, 45, 0),
      event(EV.entry, 1, 60, 15 + 0),
      event(EV.coach, 1, 62, 0, { x: 1, p: 7 }),
      event(EV.coach, 0, 63, 0, { x: 1, p: 8 }),
    ];
    const d = diagnose(events, 0, 75, [3, -1, 4]);
    expect(d.against.map((f) => f.halves)).toEqual([[3, 1], [0, 0], [1, 0]]);
    expect(d.created.map((f) => f.halves)).toEqual([[0, 0], [0, 0], [1, 0]]);
    // Kanatta 3 numara oynuyor (kadro bilgisi); bu kayıtlarda motor kimseyi eşleştirmedi: `matched` ve `known` 0.
    expect(d.alert).toEqual({ lane: 0, count: 4, defender: 3, minutes: [12, 20, 31, 60], behind: 1, matched: 0, known: 0 });
    expect(d.against[0]!.entries[0]).toEqual({ m: 12, a: 0, half: 0, kind: ENTRY.through, runner: 10, passer: 11, lane: 0, zone: 15 });
    expect(d.change).toEqual({
      m: 45, lane: 0, before: 3, after: 1, beforeMin: 45, afterMin: 30,
      shotsBefore: 0, shotsAfter: 0, xgBefore: 0, xgAfter: 0,
      other: { lane: 2, before: 1, after: 0, shotsBefore: 0, shotsAfter: 0, xgBefore: 0, xgAfter: 0 },
      shifted: false,
    });
    // Yalnızca rakip hocanın hamleleri listelenir.
    expect(d.coach).toEqual([{ m: 62, a: 0, x: 1, p: 7 }]);
    // Deplasmandaysak aynı olaylar ters kanada yazılır.
    const away = diagnose(events, 1, 75, [5, -1, 6]);
    expect(away.created.map((f) => f.halves)).toEqual([[1, 0], [0, 0], [3, 1]]);
    expect(away.against.map((f) => f.halves)).toEqual([[1, 0], [0, 0], [0, 0]]);
    expect(away.alert).toBeNull();
  });

  it('üç girişten az tehlikede uyarı vermez; değişiklik yoksa karşılaştırma yoktur', () => {
    const d = diagnose([event(EV.entry, 1, 5, 15), event(EV.entry, 1, 9, 17)], 0, 10, [-1, -1, -1]);
    expect(d.alert).toBeNull();
    expect(d.change).toBeNull();
  });
});

describe('taktik teşhis — kayıtlı maç', () => {
  const seed = findSeed('teshis', (s) => {
    const alert = matchView(toHalfTime(s))!.diagnosis.alert;
    return alert !== null && alert.lane !== 1 && alert.defender >= 0;
  });

  it('devre arasında açık veren kanadı dakika, koşan, pası veren ve bölgeyle gösterir', () => {
    const g = toHalfTime(seed);
    const view = matchView(g)!;
    const { alert, against } = view.diagnosis;
    expect(view.period).toBe(2);
    expect(alert!.count).toBeGreaterThanOrEqual(3);
    const side = view.userSide;
    const rivals = new Set(view.players.filter((p) => p.side !== side).map((p) => p.id));
    const mine = view.players.find((p) => p.id === alert!.defender)!;
    expect(mine.side).toBe(side);
    const entries = against[alert!.lane]!.entries;
    expect(entries).toHaveLength(alert!.count);
    for (const e of entries) {
      expect(e.m).toBeGreaterThanOrEqual(1);
      expect(e.m).toBeLessThanOrEqual(45);
      expect(e.half).toBe(0);
      expect(rivals.has(e.runner)).toBe(true);
      if (e.kind === ENTRY.cross) expect(e.passer).toBe(-1);
      else if (e.passer >= 0) {
        expect(rivals.has(e.passer)).toBe(true);
        expect(e.passer).not.toBe(e.runner);
      }
      // Bölge son iki banttadır (rakibin hücum ettiği uç) ve koridoru uyarıdaki kanattır.
      expect((side === 0 ? e.zone : 2 - (e.zone % 3)) % 3).toBe(alert!.lane);
    }
    // Anlatım akışı ve 2B saha aynı olay kayıtlarını okur: sayılar birebir tutar.
    const fed = view.events.filter((e) => e.t === EV.entry && e.s !== side).length;
    expect(fed).toBe(against.reduce((sum, f) => sum + f.halves[0] + f.halves[1], 0));
    expect(view.diagnosis.change).toBeNull();
    expect(view.rival).not.toBeNull();
    expect(view.rival!.coach).toHaveLength(3);
  });

  it('rol değişikliğinden sonra ikinci yarıyı ilk yarıyla karşılaştırır; maç raporu aynı dökümü verir', () => {
    const g = toHalfTime(seed);
    const half = matchView(g)!;
    const alert = half.diagnosis.alert!;
    // O kanattaki beki savunma görevine çek, yükü öbür kanada ver.
    const tactic = cloneTactic(half.tactic);
    const slot = tactic.slots.findIndex((s) => s.player === alert.defender);
    expect(slot).toBeGreaterThan(0);
    tactic.slots[slot]!.duty = tactic.slots[slot]!.duty === 0 ? 1 : 0;
    tactic.flank = alert.lane === 0 ? 2 : 1;
    userMatchTactic(g, tactic);
    for (let guard = 0; guard < 20 && g.live!.period < 4; guard++) stepUserMatch(g, 600);
    const end = matchView(g)!;
    expect(end.period).toBe(4);
    const change = end.diagnosis.change!;
    expect(change.lane).toBe(alert.lane);
    expect(change.m).toBe(45);
    expect(change.before).toBe(alert.count);
    expect(change.after).toBe(end.diagnosis.against[alert.lane]!.halves[1]);
    expect(change.beforeMin).toBe(45);
    expect(change.afterMin).toBe(45);
    expect(end.tactic.flank).toBe(tactic.flank);
    finishUserMatch(g);
    const report = reportView(g)!;
    expect(report.diagnosis.against).toEqual(end.diagnosis.against);
    expect(report.diagnosis.created).toEqual(end.diagnosis.created);
    expect(report.diagnosis.change).toEqual(end.diagnosis.change);
    expect(report.diagnosis.coach).toEqual(end.diagnosis.coach);
  });
});
