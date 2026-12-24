/**
 * C11 kabul testleri: pasör, hedef, savunmacı, koşu, top kaybı ve şut anı aynı motor olayından gelir; teşhis,
 * rapor ve anlatım o kaydı okur. Senaryolar olağan oyun akışından (yeni oyun → ilk maç → izlenen maç) üretilir.
 */

import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { COACH, ENTRY, EV, OUTCOME, type MatchEvent } from '../match/types';
import { finishUserMatch, startUserMatch, stepUserMatch, userMatchTactic } from '../sim/userMatch';
import { cloneTactic } from '../tactics/tactic';
import { newGame, playToFirstMatch } from '../testkit';
import { diagnose, type EntryView } from './diagnosis';
import { matchView, reportView, type MatchView } from './matchView';

function toHalfTime(seed: string): GameState {
  const g = newGame(seed, 5);
  playToFirstMatch(g);
  const ms = startUserMatch(g);
  for (let guard = 0; guard < 20 && ms.period < 2; guard++) stepUserMatch(g, 600);
  return g;
}

function toFullTime(g: GameState): MatchView {
  for (let guard = 0; guard < 20 && g.live!.period < 4; guard++) stepUserMatch(g, 600);
  return matchView(g)!;
}

const SHOTS: readonly number[] = [OUTCOME.goal, OUTCOME.saved, OUTCOME.off, OUTCOME.blocked];
const event = (t: number, s: number, m: number, z: number, extra: Partial<MatchEvent> = {}): MatchEvent =>
  ({ t, s, m, a: 0, p: 10, q: 11, x: 0, z, ...extra }) as MatchEvent;

describe('C11 — ilk yarıda sol bekin arkasından gelen girişler', () => {
  // Sabit, yazılı tohum listesi; tohum sonuca göre seçilmez. Önkoşul (devre arasında sol kanat uyarısı ve o kanatta bir
  // bek) maçın rastlantısıdır. Önkoşulu tutan her tohumda sol kanat iddiası denetlenir; tutmayan her tohumda tamamlayıcı
  // değişmez: uyarı varsa en çok giriş yenen kanattadır ve sayımı kayıttan gelir, yoksa hiçbir kanat eşiğe ulaşmamıştır.
  // Girişlerin kayıt denetimleri (çıkış, varış, koşan, sonuç) her tohumda her kanat için yapılır. İki kolda da en az üç
  // tohum zorunludur.
  const SEEDS = Array.from({ length: 24 }, (_, i) => `c11-sol-${i + 1}`);
  const leftAlert = (view: MatchView) => {
    const alert = view.diagnosis.alert;
    return alert !== null && alert.lane === 0 && alert.defender >= 0;
  };

  it('dakikalar ve her girişin tekrarı için motorun kaydettiği çıkış, varış, eşleşme ve sonuç açılır', () => {
    let held = 0;
    let other = 0;
    for (const seed of SEEDS) {
      const view = matchView(toHalfTime(seed))!;
      const mine = new Set(view.players.filter((p) => p.side === view.userSide).map((p) => p.id));
      const rivals = new Set(view.players.filter((p) => p.side !== view.userSide).map((p) => p.id));
      for (let lane = 0; lane < 3; lane++) {
        for (const e of view.diagnosis.against[lane]!.entries) {
          // Çıkış ve varış bölgesi kayıtlıdır; varış rakibin hücum ettiği uçtaki ceza sahasıdır.
          expect(e.from, seed).toBeGreaterThanOrEqual(0);
          expect(e.from, seed).toBeLessThan(18);
          expect(Math.floor(e.to! / 3), seed).toBe(view.userSide === 0 ? 0 : 5);
          expect(e.fromBand, seed).toBeGreaterThanOrEqual(0);
          expect(e.fromBand, seed).toBeLessThanOrEqual(5);
          // Orta ceza sahasının ortasına iner (`traceEntry`); ara pası koşuyla bekin arkasından, geldiği koridorda ceza
          // sahasına ulaşır; pas ve çalım da geldiği kanatta kalır.
          expect(e.toLane, seed).toBe(e.kind === ENTRY.cross ? 1 : lane);
          // Hamleyi karşılayan savunmacı (kayıtlıysa) bizim oyuncumuzdur; koşan rakiptir.
          if (e.defender !== undefined) expect(mine.has(e.defender), seed).toBe(true);
          expect(rivals.has(e.runner), seed).toBe(true);
          // Sonuç kayıtlıysa şut kalitesi yalnızca şutla biten pozisyonda vardır; top kaybında topu bizim oyuncu kazanmıştır.
          if (e.outcome === undefined) expect(e.xg, seed).toBeUndefined();
          else {
            expect(e.xg !== undefined, seed).toBe(SHOTS.includes(e.outcome));
            expect(e.outcomeAt, seed).toBeGreaterThanOrEqual(e.m);
            if (e.outcome === OUTCOME.lost && e.who !== undefined) expect(mine.has(e.who), seed).toBe(true);
            if (SHOTS.includes(e.outcome)) expect(rivals.has(e.who!), seed).toBe(true);
          }
        }
      }
      const totals = view.diagnosis.against.map((f) => f.entries.length);
      const alert = view.diagnosis.alert;
      if (!leftAlert(view)) {
        other++;
        // Tamamlayıcı değişmez: uyarı yoksa hiçbir kanat eşiğe ulaşmadı; varsa en çok giriş yenen kanattadır.
        if (alert === null) expect(Math.max(...totals), seed).toBeLessThan(3);
        else expect(alert.count, seed).toBe(Math.max(...totals));
        if (alert !== null) expect(alert.minutes, seed).toEqual(view.diagnosis.against[alert.lane]!.entries.map((e) => e.m));
        continue;
      }
      held++;
      const entries = view.diagnosis.against[0]!.entries;
      expect(alert!.count, seed).toBeGreaterThanOrEqual(3);
      expect(alert!.minutes, seed).toEqual(entries.map((e) => e.m));
      expect(alert!.minutes.every((m) => m >= 1 && m <= 45), seed).toBe(true);
      // Uyarıdaki eşleşme sayısı kayıttan gelir: motor kaç girişte hamleyi o kanattaki bekle eşleştirdiyse o kadar.
      expect(alert!.known, seed).toBe(entries.filter((e) => e.defender !== undefined).length);
      expect(alert!.matched, seed).toBe(entries.filter((e) => e.defender === alert!.defender).length);
      expect(alert!.behind, seed).toBe(entries.filter((e) => e.kind === ENTRY.through).length);
      // Sol kanatta yenen her girişte hamleyi karşılayan savunmacı kayıtlıdır.
      for (const e of entries) expect(mine.has(e.defender!), seed).toBe(true);
    }
    // Ölçüm (V4.1): 24 tohumun 4'ünde önkoşul tuttu, 20'sinde tutmadı.
    expect(held).toBeGreaterThanOrEqual(3);
    expect(other).toBeGreaterThanOrEqual(3);
  });

  it('anlatım akışı, teşhis ve maç raporu aynı olay kaydını anlatır', () => {
    // Bu iddianın önkoşulu yoktur: listenin ilk altı tohumunun her birinde (uyarı olsun olmasın) denetlenir.
    for (const seed of SEEDS.slice(0, 6)) {
      const g = toHalfTime(seed);
      const view = toFullTime(g);
      const side = view.userSide;
      const fed = view.events.filter((e) => e.t === EV.entry && e.s !== side);
      const listed = view.diagnosis.against.flatMap((f) => f.entries).sort((a, b) => a.half - b.half || a.m - b.m || a.a - b.a);
      expect(listed, seed).toHaveLength(fed.length);
      const key = (m: number, a: number, runner: number, from?: number, to?: number, d?: number, o?: number, g1000?: number) =>
        [m, a, runner, from, to, d, o, g1000].join('|');
      expect(listed.map((e) => key(e.m, e.a, e.runner, e.from, e.to, e.defender, e.outcome, e.xg === undefined ? undefined : Math.round(e.xg * 1000))).sort(), seed)
        .toEqual(fed.map((e) => key(e.m, e.a, e.p, e.f, e.e, e.d, e.o, e.g)).sort());
      // Gol olan her giriş için akışta aynı dakikada, aynı oyuncunun golü vardır; şut kalitesi aynı şutun kaydıdır.
      for (const e of listed.filter((x) => x.outcome === OUTCOME.goal)) {
        const goal = view.events.find((x) => x.t === EV.goal && x.m === e.outcomeAt && x.p === e.who);
        expect(goal, seed).toBeDefined();
        expect(goal!.g! / 1000, seed).toBeLessThanOrEqual(e.xg! + 1e-9);
      }
      // Girişlerin şut kalitesi toplamı, rakibin tüm şutlarının kaydedilen toplamını aşamaz.
      const shotKinds: readonly number[] = [EV.goal, EV.shotSaved, EV.shotOff, EV.shotBlocked, EV.post];
      const all = view.events.filter((e) => shotKinds.includes(e.t) && e.s !== side).reduce((sum, e) => sum + e.g!, 0) / 1000;
      const fromEntries = view.diagnosis.against.reduce((sum, f) => sum + f.xg, 0);
      expect(fromEntries, seed).toBeGreaterThan(0);
      expect(fromEntries, seed).toBeLessThanOrEqual(all + 1e-9);
      finishUserMatch(g);
      const report = reportView(g)!;
      expect(report.diagnosis, seed).toEqual(view.diagnosis);
    }
  });
});

describe('C11 — bek görevini değiştirince kalan süre', () => {
  /** Devre arasında açık veren kanadın bekini savunma görevine çeker; maç sonu görünümünü döndürür. */
  function withChange(seed: string): { lane: number; first: number; view: MatchView } | null {
    const g = toHalfTime(seed);
    const half = matchView(g)!;
    const alert = half.diagnosis.alert;
    if (!alert || alert.lane === 1 || alert.defender < 0) return null;
    const tactic = cloneTactic(half.tactic);
    const slot = tactic.slots.findIndex((s) => s.player === alert.defender);
    if (slot < 0 || tactic.slots[slot]!.duty === 0) return null;
    tactic.slots[slot]!.duty = 0;
    userMatchTactic(g, tactic);
    return { lane: alert.lane, first: alert.count, view: toFullTime(g) };
  }

  const runs: { lane: number; first: number; view: MatchView }[] = [];
  // 24 maç: 12 maçlık örnekte sayımlar uç değere oturabiliyordu (60 maçta 41'inde kanat şut vermeyi sürdürüyor). İlk 12 tohum aynı.
  for (let i = 0; i < 80 && runs.length < 24; i++) {
    const run = withChange(`c11-bek-${i}`);
    if (run) runs.push(run);
  }

  it('aynı kanattan girişler, şut kalitesi ve karşı kanat değişiklik öncesi ve sonrası için sayılır', () => {
    expect(runs).toHaveLength(24);
    for (const { lane, first, view } of runs) {
      const change = view.diagnosis.change!;
      const flank = view.diagnosis.against[lane]!;
      const other = view.diagnosis.against[2 - lane]!;
      expect(change.lane).toBe(lane);
      expect(change.m).toBe(45);
      expect(change.before).toBe(first);
      expect(change.before + change.after).toBe(flank.entries.length);
      expect(change.after).toBe(flank.halves[1]);
      expect(change.xgBefore + change.xgAfter).toBeCloseTo(flank.xg, 9);
      expect(change.shotsBefore + change.shotsAfter).toBe(flank.shots);
      const second = flank.entries.filter((e) => e.half === 1);
      expect(change.xgAfter).toBeCloseTo(second.reduce((sum, e) => sum + (e.xg ?? 0), 0), 9);
      expect(change.shotsAfter).toBe(second.filter((e) => e.xg !== undefined).length);
      // Karşı kanat da aynı sayımla görünür.
      expect(change.other!.lane).toBe(2 - lane);
      expect(change.other!.before + change.other!.after).toBe(other.entries.length);
      expect(change.other!.after).toBe(other.halves[1]);
      if (change.shifted) {
        expect(change.other!.after).toBeGreaterThan(change.after);
        expect(change.other!.after / change.afterMin).toBeGreaterThan(change.other!.before / change.beforeMin);
        expect(change.after / change.afterMin).toBeLessThan(change.before / change.beforeMin);
      }
    }
  });

  it('tek bir değişiklik her maç başarı garantisi değildir: kimi maçta kanat kapanır, kiminde açık vermeyi sürdürür', () => {
    const rate = (n: number, minutes: number) => n / Math.max(1, minutes);
    const closed = runs.filter(({ view }) => view.diagnosis.change!.after === 0);
    const fewer = runs.filter(({ view }) => {
      const c = view.diagnosis.change!;
      return rate(c.after, c.afterMin) < rate(c.before, c.beforeMin);
    });
    const notFewer = runs.filter(({ view }) => {
      const c = view.diagnosis.change!;
      return rate(c.after, c.afterMin) >= rate(c.before, c.beforeMin);
    });
    const stillShots = runs.filter(({ view }) => view.diagnosis.change!.shotsAfter > 0);
    expect(fewer.length).toBeGreaterThan(0);
    expect(notFewer.length).toBeGreaterThan(0);
    expect(closed.length).toBeLessThan(runs.length);
    expect(stillShots.length).toBeGreaterThan(0);
    expect(stillShots.length).toBeLessThan(runs.length);
  });

  it('rakibin ters kanada yönelmesi görünür; yönelmediyse öyle denmez', () => {
    // Ev sahibiyiz. İlk yarı soldan 4 giriş, sağdan 1; değişiklikten sonra soldan 1, sağdan 4.
    const left = (m: number, extra: Partial<MatchEvent> = {}) => event(EV.entry, 1, m, 15, extra);
    const right = (m: number, extra: Partial<MatchEvent> = {}) => event(EV.entry, 1, m, 17, extra);
    const first = [left(5), left(12, { o: OUTCOME.saved, g: 120 }), left(20), left(33, { o: OUTCOME.goal, g: 310 }), right(40)];
    const turn = [event(EV.halfTime, 0, 45, 0), event(EV.tactic, 0, 45, 0)];
    const shifted = diagnose([...first, ...turn, left(50), right(55, { o: OUTCOME.off, g: 80 }), right(61), right(70), right(82)], 0, 90, [3, -1, 4]).change!;
    expect(shifted).toMatchObject({ lane: 0, before: 4, after: 1, shotsBefore: 2, shotsAfter: 0, shifted: true });
    expect(shifted.xgBefore).toBeCloseTo(0.43, 9);
    expect(shifted.other).toMatchObject({ lane: 2, before: 1, after: 4, shotsAfter: 1 });
    expect(shifted.other!.xgAfter).toBeCloseTo(0.08, 9);
    // Karşı kanat artmadı: yönelme yok. Bu kanat da azalmadıysa yine yok.
    expect(diagnose([...first, ...turn, left(50), right(55)], 0, 90, [3, -1, 4]).change!.shifted).toBe(false);
    expect(diagnose([...first, ...turn, left(50), left(52), left(58), left(63), left(77), right(55), right(61), right(70)], 0, 90, [3, -1, 4]).change!.shifted).toBe(false);
  });
});

describe('C11 — hesaplanmayan konum için kesin teşhis yok', () => {
  it('kaydı olmayan girişte çıkış, varış, eşleşme ve sonuç alanları yoktur; uyarı kimseyi eşleştirmez', () => {
    const events = [event(EV.entry, 1, 7, 15), event(EV.entry, 1, 19, 15, { x: ENTRY.through }), event(EV.entry, 1, 30, 15)];
    const d = diagnose(events, 0, 45, [3, -1, 4]);
    expect(d.alert).toMatchObject({ lane: 0, count: 3, defender: 3, matched: 0, known: 0, behind: 1 });
    for (const e of d.against[0]!.entries) {
      expect(Object.keys(e).sort()).toEqual(['a', 'half', 'kind', 'lane', 'm', 'passer', 'runner', 'zone']);
    }
    expect(d.against[0]).toMatchObject({ shots: 0, xg: 0 });
  });

  it('eşleşme yalnızca motorun kaydettiği savunmacıya yazılır: kanattaki bek başkasının karşıladığı hamleden sorumlu sayılmaz', () => {
    const events = [
      event(EV.entry, 1, 7, 15, { f: 9, e: 15, d: 3 }),
      event(EV.entry, 1, 19, 15, { f: 10, e: 15, d: 6 }),
      event(EV.entry, 1, 30, 15, { f: 12, e: 16, d: 6, x: ENTRY.cross, r: 2, h: 20, hm: 5 }),
    ];
    const d = diagnose(events, 0, 45, [3, -1, 4]);
    expect(d.alert).toMatchObject({ matched: 1, known: 3 });
    expect(d.against[0]!.entries.map((e) => e.defender)).toEqual([3, 6, 6]);
    expect(d.against[0]!.entries[2]).toMatchObject({ target: 20, marker: 5, from: 12, to: 16, fromBand: 1, fromLane: 0, toLane: 1 });
  });
});

describe('C11 — kademe, bindirme, kaleci çıkışı, duran top ve karar kaydı', () => {
  const views: MatchView[] = [];
  for (let i = 0; i < 4; i++) views.push(toFullTime(toHalfTime(`c11-gorunur-${i}`)));

  it('izlenen maçlarda kademe, kaleci çıkışı, bek bindirmesi ve duran top eşleşmesi kayıtlıdır', () => {
    let covers = 0;
    let claims = 0;
    let overlaps = 0;
    let duels = 0;
    let pieces = 0;
    for (const view of views) {
      const side = view.userSide;
      const d = view.diagnosis;
      const teamOf = new Map(view.players.map((p) => [p.id, p.side]));
      const mine = (id: number) => teamOf.get(id) === side;
      covers += d.covers.length;
      claims += d.claims.length;
      pieces += d.setPieces.length;
      for (const c of d.covers) {
        // Kademeye giren savunan taraftandır, koşan hücum eden taraftan.
        expect(mine(c.defender)).toBe(c.own);
        expect(mine(c.runner)).toBe(!c.own);
      }
      for (const c of d.claims) {
        expect(mine(c.keeper)).toBe(c.own);
        expect(view.players.find((p) => p.id === c.keeper)).toBeDefined();
      }
      for (const s of d.setPieces) {
        expect(mine(s.taker)).toBe(s.own);
        if (s.target === undefined) continue;
        duels++;
        expect(mine(s.target)).toBe(s.own);
        expect(mine(s.marker!)).toBe(!s.own);
      }
      const all: EntryView[] = [...d.against, ...d.created].flatMap((f) => f.entries);
      overlaps += all.filter((e) => e.overlap === true).length;
      // Sayılar akıştaki olaylarla birebir tutar.
      expect(d.covers).toHaveLength(view.events.filter((e) => e.t === EV.cover).length);
      expect(d.claims).toHaveLength(view.events.filter((e) => e.t === EV.claim).length);
      expect(d.setPieces).toHaveLength(view.events.filter((e) => e.t === EV.corner || e.t === EV.freeKick).length);
    }
    expect(covers).toBeGreaterThan(0);
    expect(claims).toBeGreaterThan(0);
    expect(overlaps).toBeGreaterThan(0);
    expect(duels).toBeGreaterThan(0);
    expect(duels).toBeLessThan(pieces);
  });

  it('rakip hocanın kararı, onu doğuran gözlemle birlikte listelenir', () => {
    const events = [
      event(EV.coach, 1, 1, 0, { x: COACH.planLine, p: -1, n: 3, of: 3 }),
      event(EV.coach, 1, 24, 0, { x: COACH.dropLine, p: -1, n: 13, of: 61 }),
      event(EV.coach, 1, 40, 0, { x: COACH.targetBooked, p: 7 }),
      event(EV.coach, 0, 41, 0, { x: COACH.dropLine, p: -1, n: 20, of: 80 }),
    ];
    expect(diagnose(events, 0, 45, [-1, -1, -1]).coach).toEqual([
      { m: 1, a: 0, x: COACH.planLine, p: -1, n: 3, of: 3 },
      { m: 24, a: 0, x: COACH.dropLine, p: -1, n: 13, of: 61 },
      { m: 40, a: 0, x: COACH.targetBooked, p: 7 },
    ]);
    // Olağan akış: kanat kapatma kararlarında gözlem (o kanattan kaç giriş) kayıtlıdır.
    for (const view of views) {
      for (const move of view.diagnosis.coach.filter((c) => c.x === COACH.guardFlank)) {
        expect(move.n).toBeGreaterThanOrEqual(1);
        expect(move.of).toBeGreaterThanOrEqual(move.n!);
      }
    }
  });
});
