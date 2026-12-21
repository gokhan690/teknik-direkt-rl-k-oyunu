import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { managerOf } from '../career/managers';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import type { GameState } from '../model/state';
import { quickMatch } from '../sim/quick';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { isFinished, playToEnd, stepMatch } from './engine';
import { EMPTY_TRIAL, judgeGuard, passingClass, readPassing, settled } from './reading';
import { COACH, EV, type MatchState } from './types';

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

const S = BALANCE.coachStyle;

function aiFixture(g: GameState) {
  return g.fixtures.find((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
}

describe('okuma kuralları (saf)', () => {
  it('pas sınıfı ve kanı: eski kurallar korunur', () => {
    expect(passingClass(2, 100)).toBe(1);
    expect(passingClass(20, 100)).toBe(3);
    expect(readPassing(5, 10, 1, 2)).toBe(2);
  });

  it('tepkiden sonra hoca sabrı kadar bekler; henüz tepki yoksa beklemez', () => {
    expect(settled(-1, 10, 3)).toBe(true);
    expect(settled(600, 600 + S.settle[2]! - 1, 3)).toBe(false);
    expect(settled(600, 600 + S.settle[2]!, 3)).toBe(true);
    // Sabırsız hoca daha kısa bekler.
    expect(S.settle[0]!).toBeLessThan(S.settle[4]!);
    expect(EMPTY_TRIAL[0]).toBe(-1);
  });

  it('kanat kapatmanın yargısı: beklemeden önce karar yok; açık kanat daha çok tehlike verirse geri dönüş; yoksa hamle kalır', () => {
    const t0 = 1000;
    const wait = S.settle[2]!;
    expect(judgeGuard(t0, t0 + wait - 1, 0, 9, 3)).toBe(0);
    expect(judgeGuard(t0, t0 + wait, 1, S.revertDanger, 3)).toBe(-1);
    expect(judgeGuard(t0, t0 + wait, S.revertDanger, S.revertDanger, 3)).toBe(0);
    expect(judgeGuard(t0, t0 + Math.max(wait, S.judgeAfter), 0, 1, 3)).toBe(1);
  });
});

describe('maç içi: bekleme ve geri dönüş', () => {
  function reactive(seed: string, verbose = true, risk = 3) {
    const g = newGame(seed);
    const fixture = aiFixture(g);
    const home = managerOf(g, g.clubs[fixture.home]!)!;
    [home.risk, home.patience, home.adapt] = [risk, 3, 5];
    const away = managerOf(g, g.clubs[fixture.away]!)!;
    [away.risk, away.patience, away.adapt] = [3, 3, 1];
    return setupMatch(g, fixture, verbose, [true, true]);
  }
  const moves = (ms: MatchState, kind: number) => ms.events.filter((e) => e.t === EV.coach && e.s === 0 && e.x === kind);

  it('kanadı kapatan hoca beklemeden yeni tepki vermez; açık bıraktığı kanattan tehlike gelirse eski düzene döner', () => {
    // Temkinli hoca (risk 2): rakibin top saklamasını okuyunca önde basmaya geçmez, plan değişikliği görevleri yeniden yazmaz.
    const ms = reactive('c6-geri-donus', true, 2);
    const team = ms.teams[0];
    const slot = team.tactic.slots.findIndex((s, i) => i > 0 && (s.pos === P.DL || s.pos === P.WBL));
    expect(slot).toBeGreaterThan(0);
    team.tactic.slots[slot]!.duty = 2;
    const before = { guard: team.tactic.guard };
    stepMatch(ms, 290);
    team.danger = [team.danger[0]! + 5, team.danger[1]!, team.danger[2]!];
    stepMatch(ms, 610);
    expect(moves(ms, COACH.guardFlank)).toHaveLength(1);
    expect(team.tactic.guard).toBe(1);
    const at = team.trial![0]!;
    expect(team.trial![1]).toBe(1);
    // Aynı kanattan yeni tehlike: beklemesi dolmadan ikinci tepki yok.
    team.danger = [team.danger[0]! + 5, team.danger[1]!, team.danger[2]!];
    stepMatch(ms, at + S.settle[2]! - 60);
    expect(moves(ms, COACH.guardFlank)).toHaveLength(1);
    // Açık bırakılan sağ kanattan, kapatılan kanattan gelenden daha çok tehlike gelir: hamle işe yaramadı, geri dönülür.
    team.danger = [team.danger[0]!, team.danger[1]!, team.danger[2]! + S.revertDanger + 10];
    // Karar 5 dakikalık dilimlerdedir: geri dönüş görülene dek kısa adımlarla oynatılır (sonrasında plan değişikliği
    // görevleri yeniden yazabilir).
    for (let sec = at + S.settle[2]! - 30; sec <= at + S.settle[2]! + 660 && moves(ms, COACH.revert).length === 0; sec += 30) stepMatch(ms, sec);
    expect(moves(ms, COACH.revert)).toHaveLength(1);
    // Denemeden önceki hâl (kanat kapatılmadan hemen önce kaydedilen) geri gelir.
    const saved = team.trial!;
    expect(team.tactic.guard).toBe(before.guard);
    expect(team.tactic.guard).toBe(saved[4]);
    expect(saved[6]).toBe(slot);
    expect(saved[7]).toBeGreaterThan(0);
    const revertAt = ms.events.indexOf(moves(ms, COACH.revert)[0]!);
    expect(ms.events.slice(revertAt).some((e) => e.t === EV.coach && e.s === 0 && e.x === COACH.planSwitch)).toBe(false);
    expect(team.tactic.width).toBe(saved[5]);
    expect(team.tactic.slots[slot]!.duty).toBe(saved[7]);
    const revert = moves(ms, COACH.revert)[0]!;
    expect(revert.n).toBeGreaterThanOrEqual(S.revertDanger);
  });

  it('kırmızı karta beklemeden cevap verilir (bekleme yalnızca taktik tepkiler içindir)', () => {
    const ms = reactive('c6-kirmizi');
    const team = ms.teams[0];
    team.trial![0] = 0;
    team.trial![1] = 0;
    stepMatch(ms, 290);
    // Bekleme sürüyorken bir savunmacı atılır.
    const slot = team.tactic.slots.findIndex((s, i) => i > 0 && s.pos === P.DC);
    team.trial![0] = ms.sec;
    team.hole = slot;
    const p = ms.players[team.xi[slot]!]!;
    p.red = true;
    team.xi[slot] = -1;
    p.slot = -2;
    stepMatch(ms, ms.sec + 310);
    expect(moves(ms, COACH.cover).length).toBeGreaterThanOrEqual(1);
  });
});

describe('maç içi kararlar her modda aynı', () => {
  /** Kararların izi: skor, değişiklikler, plan kayıtları, maç sonu taktikleri ve RNG durumu. */
  const trace = (ms: MatchState) => ({
    score: [...ms.score],
    subs: ms.events.filter((e) => e.t === EV.sub).map((e) => [e.m, e.s, e.p, e.q]),
    changes: ms.teams.map((t) => [...t.changes]),
    tactics: ms.teams.map((t) => [t.tactic.plan, t.tactic.mentality, t.tactic.guard, t.tactic.width, t.tactic.defLine, t.tactic.pressing]),
    trial: ms.teams.map((t) => [...(t.trial ?? [])]),
    rng: [...ms.rng],
  });

  it('izlenen maç (dakika dakika), anlatımlı tam maç ve sessiz tam simülasyon aynı kararları verir', () => {
    for (const seed of ['c6-mod-1', 'c6-mod-2', 'c6-mod-3']) {
      const g = newGame(seed);
      const fixture = aiFixture(g);
      for (const id of [fixture.home, fixture.away]) managerOf(g, g.clubs[id]!)!.adapt = 5;
      const quiet = setupMatch(g, fixture, false, [true, true]);
      playToEnd(quiet);
      const told = setupMatch(g, fixture, true, [true, true]);
      playToEnd(told);
      const watched = setupMatch(g, fixture, true, [true, true]);
      for (let guard = 0; !isFinished(watched) && guard < 400; guard++) stepMatch(watched, watched.sec + 60);
      expect(trace(told)).toEqual(trace(quiet));
      expect(trace(watched)).toEqual(trace(quiet));
      // Anlatımlı iki modun karar kaydı da aynıdır.
      const coachOf = (ms: MatchState) => ms.events.filter((e) => e.t === EV.coach).map((e) => [e.m, e.s, e.x, e.p]);
      expect(coachOf(watched)).toEqual(coachOf(told));
    }
  });

  it('değişiklik eğilimi tam motorda ve hızlı modda aynı yöne iter: çok değiştiren hoca daha çok değişiklik yapar', () => {
    const g = newGame('c6-mod-degisiklik');
    const fixtures = g.fixtures.filter((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId).slice(0, 12);
    const run = (subs: number) => {
      let full = 0;
      let quick = 0;
      for (const f of fixtures) {
        for (const id of [f.home, f.away]) managerOf(g, g.clubs[id]!)!.subs = subs;
        const ms = setupMatch(g, f, false, [true, true]);
        playToEnd(ms);
        full += ms.events.filter((e) => e.t === EV.sub && e.m <= 80).length;
        const q = quickMatch(g, f, deriveRng(g.meta.seed, 'c6-quick', f.id)).match;
        for (const side of q.parts) quick += side.filter((x) => !x.started && x.from <= 80).length;
      }
      return { full, quick };
    };
    const few = run(1);
    const many = run(5);
    console.log(`C6 değişiklik eğilimi (12 maç, 80. dk'ya kadar): tam motor ${few.full} → ${many.full}, hızlı ${few.quick} → ${many.quick}`);
    expect(many.full).toBeGreaterThan(few.full);
    expect(many.quick).toBeGreaterThan(few.quick);
  });
});
