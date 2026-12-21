import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { clockMinute, isBreak, nextPeriod } from '../match/clock';
import { applyMatchTactic as applyTactic, isFinished, stepMatch } from '../match/engine';
import { EV, TC, type MatchEvent, type MatchReport, type MatchState } from '../match/types';
import { P, POS_LINE } from '../model/attrs';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { finishUserMatch, startUserMatch, userMatchTactic, userSide } from '../sim/userMatch';
import { cloneTactic } from '../tactics/tactic';
import { newGame, playToFirstMatch } from '../testkit';
import { posLane, postMatchOf, postMatchView } from './postMatch';

/** Maçı maç saatinde `sec` saniyesine kadar oynatır (devre arasını geçer). */
function runTo(ms: MatchState, sec: number): void {
  for (let guard = 0; guard < 20 && !isFinished(ms) && ms.sec < sec; guard++) {
    if (isBreak(ms.period)) stepMatch(ms, Math.min(sec, nextPeriod(ms.period)!.start + 60));
    else stepMatch(ms, sec);
  }
}

function runToEnd(ms: MatchState): void {
  for (let guard = 0; guard < 20 && !isFinished(ms); guard++) {
    stepMatch(ms, isBreak(ms.period) ? nextPeriod(ms.period)!.start + 9000 : ms.sec + 9000);
  }
}

/** Kullanıcının sağ kanattaki savunmacısını geri çeker (savunma görevi, ileri koşu az); zaten gerideyse ileri gönderir. */
function holdRightBack(ms: MatchState, side: number): { pos: number; dir: number; next: ReturnType<typeof cloneTactic> } {
  const next = cloneTactic(ms.teams[side]!.tactic);
  const slot = next.slots.find((s, i) => i > 0 && POS_LINE[s.pos] === 1 && posLane(s.pos) === 2)!;
  const back = slot.duty === 0 && slot.mv[0] === 0;
  slot.duty = back ? 2 : 0;
  slot.mv[0] = back ? 2 : 0;
  return { pos: slot.pos, dir: back ? 1 : -1, next };
}

/** Bağımsız sayım: olay kaydında değişiklik olayının önünde / arkasında, pencere içinde, sağ kanattan yenen giriş. */
function recount(events: readonly MatchEvent[], side: number, at: number, minute: number, end: number): [number, number] {
  const W = BALANCE.postMatch.window;
  let before = 0;
  let after = 0;
  events.forEach((e, i) => {
    if (e.t !== EV.entry || e.s === side) return;
    const lane = side === 0 ? e.z % 3 : 2 - (e.z % 3);
    if (lane !== 2) return;
    if (i < at && e.m >= minute - W) before++;
    if (i > at && (e.m < minute + W || (minute + W >= end && e.m <= end))) after++;
  });
  return [before, after];
}

function liveGame(seed: string): { g: GameState; ms: MatchState; side: number } {
  const g = newGame(seed);
  playToFirstMatch(g);
  const ms = startUserMatch(g);
  return { g, ms, side: userSide(g, g.fixtures[ms.fixture]!) };
}

describe('maç sonu analizi (D11)', () => {
  it('58. dakika civarındaki görev değişikliği: olay kullanıcının değiştirdiği dakikayla damgalanır, bulgu o dakikadan bölünür', () => {
    const { g, ms, side } = liveGame('mac-sonu-58');
    // Maç 57.30'a kadar oynatılır; motor bir hamleyi bölmez, saat hedefi bir hamle kadar aşabilir (ör. duran top,
    // sakatlık). Değişikliğin gerçek anı saatin o an gösterdiği dakikadır: test o dakikayı okur, sabit yazmaz.
    runTo(ms, 57 * 60 + 30);
    expect(ms.period).toBe(3);
    expect(ms.sec).toBeGreaterThanOrEqual(57 * 60 + 30);
    const [minute, added] = clockMinute(ms.period, ms.sec, false);
    expect(added).toBe(0);
    const W = BALANCE.postMatch.window;
    expect(minute + W).toBeLessThanOrEqual(90);
    const { pos, dir, next } = holdRightBack(ms, side);
    userMatchTactic(g, next);
    runToEnd(ms);
    const report = finishUserMatch(g);
    const at = report.events.findIndex((e) => e.t === EV.tactic && e.s === side);
    const change = report.events[at]!;
    expect(change.m).toBe(minute);
    // Olay kaydında değişiklikten önceki olaylar o dakikayı geçmez, sonrakiler ondan önce olamaz.
    expect(report.events.slice(0, at).every((e) => e.m <= minute || e.a > 0)).toBe(true);
    expect(report.events.slice(at + 1).every((e) => e.m >= minute)).toBe(true);
    // Motor neyin değiştiğini olaya yazdı: o mevkinin görevi ve hareketi, yönüyle.
    expect(change.tc).toEqual([TC.slot, pos, 2 | 8, dir]);
    const view = postMatchView(g)!;
    expect(view.available).toBe(true);
    expect(view.changes).toBe(1);
    expect(view.findings).toHaveLength(1);
    const f = view.findings[0]!;
    // Pencereler değişiklik dakikasından bölünür: önce ve sonra tam pencere (maç sonu kırpmaz).
    expect(f).toMatchObject({ minute, kind: 'slot', lane: 2, metric: 'against', dir, beforeMin: W, afterMin: W, uneven: false, overlap: false });
    const [before, after] = recount(report.events, side, at, minute, 90);
    expect([f.against.before, f.against.after]).toEqual([before, after]);
    expect(f.small).toBe(before + after < BALANCE.postMatch.minEvents);
  });

  it('kullanıcı değişiklik yapmadıysa bulgu yok (uydurma bulgu üretilmez)', () => {
    const { g } = liveGame('mac-sonu-yok');
    finishUserMatch(g);
    const view = postMatchView(g)!;
    expect(view.available).toBe(true);
    expect(view.changes).toBe(0);
    expect(view.findings).toEqual([]);
  });

  it('az olaylı pencere "örneklem küçük" diye işaretlenir; maç sonu pencereyi kırpar; eski kayıtta ayrıntı yok', () => {
    const ev = (m: number, t: number, s: number, z: number, extra: Partial<MatchEvent> = {}): MatchEvent => ({ m, a: 0, t, s, p: -1, q: -1, z, x: 0, ...extra });
    // Kullanıcı ev sahibi (taraf 0); rakibin girişi z % 3 = 2 → kullanıcının sağı.
    const events: MatchEvent[] = [
      ev(1, EV.kickoff, 0, 7),
      ev(75, EV.entry, 1, 2),
      ev(80, EV.tactic, 0, 7, { tc: [TC.slot, P.DR, 2, -1] }),
      ev(84, EV.entry, 1, 5),
      ev(86, EV.entry, 0, 17),
      ev(90, EV.fullTime, 0, 7),
    ];
    const report = { clubs: [3, 9], events, players: [], reg: [] } as unknown as MatchReport;
    const view = postMatchOf(report, 3)!;
    expect(view.findings).toHaveLength(1);
    const f = view.findings[0]!;
    expect(f).toMatchObject({ minute: 80, kind: 'slot', pos: 'DR', lane: 2, dir: -1, metric: 'against', small: true });
    expect(f.against).toEqual({ before: 1, after: 1 });
    // Pencereler: öncesi 20 dk, sonrası maçın kalan 10 dakikası.
    expect([f.beforeMin, f.afterMin, f.uneven]).toEqual([20, 10, true]);
    // Ayrıntısı kaydedilmemiş taktik olayı (eski kayıt): tür bilinmiyor, yine de gerçek sayılar verilir.
    const old = postMatchOf({ ...report, events: events.map((e) => (e.t === EV.tactic ? { ...e, tc: undefined } : e)) } as MatchReport, 3)!;
    expect(old.findings[0]).toMatchObject({ kind: 'tactic', lane: -1 });
    // Kısa pencere (maçın 5. dakikası): olay çok olsa da örneklem küçük sayılır.
    const early = [ev(1, EV.kickoff, 0, 7), ...Array.from({ length: 8 }, (_, i) => ev(6 + i, EV.entry, 0, 16)), ev(90, EV.fullTime, 0, 7)];
    early.splice(1, 0, ev(5, EV.tactic, 0, 7, { tc: [TC.dial, 0, 3, 4] }));
    const quick = postMatchOf({ ...report, events: early } as MatchReport, 3)!.findings[0]!;
    expect(quick).toMatchObject({ kind: 'dial', dial: 'mentality', value: 4, metric: 'created', lane: -1, beforeMin: 4, afterMin: 20, small: true });
    expect(quick.created).toEqual({ before: 0, after: 8 });
    // Oyuncu değişikliği: yalnızca kullanıcının komutu (işaretli) sayılır; yardımcının zorunlu değişikliği sayılmaz.
    const subs = [ev(1, EV.kickoff, 0, 7), ev(40, EV.entry, 1, 2), ev(60, EV.sub, 0, 7, { p: 77, q: 78, u: 1 }), ev(70, EV.sub, 0, 7, { p: 79, q: 80 }), ev(90, EV.fullTime, 0, 7)];
    const players = [{ id: 77, side: 0, pos: P.DR }, { id: 79, side: 0, pos: P.ST }];
    const sv = postMatchOf({ ...report, events: subs, players } as unknown as MatchReport, 3)!;
    expect(sv.changes).toBe(1);
    expect(sv.findings[0]).toMatchObject({ kind: 'sub', pos: 'DR', playerIn: 77, playerOut: 78, lane: 2, metric: 'against' });
    // Olay kaydı olmayan rapor: ayrıntı yok.
    expect(postMatchOf({ ...report, events: [] } as MatchReport, 3)).toMatchObject({ available: false, findings: [] });
  });

  it('değişiklik kaydı maç sonucunu değiştirmez: kayıtlı ve kayıtsız maç aynı skora, istatistiğe ve RNG durumuna varır', () => {
    const run = (verbose: boolean) => {
      const g = newGame('mac-sonu-sonuc');
      playToFirstMatch(g);
      const fixture = g.fixtures[(g.pending as { fixture: number }).fixture]!;
      const side = userSide(g, fixture);
      const ms = setupMatch(g, fixture, verbose, [side !== 0, side !== 1]);
      runTo(ms, 57 * 60 + 30);
      const { next } = holdRightBack(ms, side);
      expect(applyTactic(ms, side, next)).toBe(true);
      runToEnd(ms);
      return { ms, side };
    };
    const a = run(true);
    const b = run(false);
    expect(a.ms.events.some((e) => e.t === EV.tactic && e.tc !== undefined)).toBe(true);
    expect(a.ms.score).toEqual(b.ms.score);
    expect(a.ms.rng).toEqual(b.ms.rng);
    expect(a.ms.teams.map((t) => t.stats)).toEqual(b.ms.teams.map((t) => t.stats));
    expect(a.ms.teams.map((t) => t.metric)).toEqual(b.ms.teams.map((t) => t.metric));
    expect(a.ms.players.map((p) => p.c)).toEqual(b.ms.players.map((p) => p.c));
  });
});
