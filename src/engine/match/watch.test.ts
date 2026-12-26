import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { WatchOrder } from '../model/state';
import { labFixtures, labMatch, labWorld, type Lab } from '../planLab';
import { ratingAt } from '../player/rating';
import { cloneTactic, tacticProblems, WATCH, WATCH_MAX } from '../tactics/tactic';
import { substitute, playToEnd, stepMatch } from './engine';
import { cacheOf, invalidateCache } from './prepare';
import { CT, type MatchState } from './types';
import { shadowsOf } from './watch';

const W = BALANCE.match.watch;
const world = labWorld('emir', 3);
const fixtures = labFixtures(world, 6);

function match(seed: string, orders: (ms: MatchState, side: number) => WatchOrder[] = () => [], fixture = fixtures[0]!): Lab {
  const lab = labMatch(world, fixture, seed, world.clubs[3]!.tactic.formation, 0, {});
  const foe = lab.ms.teams[1 - lab.side]!.tactic;
  foe.watch = [];
  foe.pieces = { att: 0, def: 0, men: 0, fk: 0 };
  lab.ms.teams[lab.side]!.tactic.watch = orders(lab.ms, lab.side);
  invalidateCache(lab.ms);
  return lab;
}

/** Rakibin mevkisinde en güçlü forveti (yoksa en güçlü ileri oyuncusu): yeri. */
function star(ms: MatchState, side: number): number {
  const team = ms.teams[1 - side]!;
  let best = -1;
  let top = -1;
  for (let s = 6; s < 11; s++) {
    const p = ms.players[team.xi[s]!]!;
    const r = ratingAt(p.attrs, p.fam, team.tactic.slots[s]!.pos);
    if (r > top) [best, top] = [s, r];
  }
  return best;
}
const idIn = (ms: MatchState, side: number, slot: number) => ms.players[ms.teams[side]!.xi[slot]!]!.id;

describe('Rakibe özel talimat: kim kimi izler', () => {
  it('her hedefe bir takipçi düşer, takipçi kaleci değildir ve iki işe birden bakmaz', () => {
    const { ms, side } = match('a', (m, s) => [6, 9, 10].map((slot) => ({ id: idIn(m, 1 - s, slot), mode: slot === 6 ? WATCH.press : WATCH.mark })));
    const shadows = shadowsOf(ms, side);
    expect(shadows.map((x) => x.target)).toEqual([6, 9, 10]);
    expect(shadows.every((x) => x.slot >= 1 && x.slot <= 10)).toBe(true);
    expect(new Set(shadows.map((x) => x.slot)).size).toBe(3);
  });

  it('kaleciye, kendi oyuncusuna ve sahada olmayana verilen emir işlemez; yedek oyuna girince başlar', () => {
    const bench = (m: MatchState, s: number) => m.players.find((p) => p.side === 1 - s && p.slot === -1 && p.fam[0]! < 10)!;
    const { ms, side } = match('b', (m, s) => [
      { id: idIn(m, 1 - s, 0), mode: WATCH.mark }, { id: idIn(m, s, 5), mode: WATCH.mark }, { id: bench(m, s).id, mode: WATCH.mark },
    ]);
    expect(shadowsOf(ms, side)).toEqual([]);
    const sub = bench(ms, side);
    stepMatch(ms, 60);
    expect(substitute(ms, 1 - side, 10, ms.players.indexOf(sub))).toBe(true);
    expect(shadowsOf(ms, side).map((x) => x.target)).toEqual([10]);
  });

  it('geçersiz emirler taktik sorunu sayılır', () => {
    const tactic = cloneTactic(world.clubs[3]!.tactic);
    const with_ = (watch: WatchOrder[]) => tacticProblems({ ...tactic, watch }).includes('instruction');
    expect(with_([])).toBe(false);
    expect(with_([{ id: 5, mode: WATCH.mark }])).toBe(false);
    expect(with_([{ id: 5, mode: 3 }])).toBe(true);
    expect(with_([{ id: 5, mode: 1 }, { id: 5, mode: 2 }])).toBe(true);
    expect(with_(Array.from({ length: WATCH_MAX + 1 }, (_, i) => ({ id: i, mode: 1 })))).toBe(true);
  });
});

describe('Rakibe özel talimat: etki ve bedel', () => {
  it('markajdaki oyuncunun top alma payı takım arkadaşlarına kayar; takımın bölge toplamı değişmez', () => {
    const plain = match('c');
    const slot = star(plain.ms, plain.side);
    const marked = match('c', (m, s) => [{ id: idIn(m, 1 - s, slot), mode: WATCH.mark }]);
    const a = cacheOf(plain.ms)[1 - plain.side as 0 | 1];
    const b = cacheOf(marked.ms)[1 - marked.side as 0 | 1];
    for (let z = 0; z < 18; z++) {
      expect(b.atkSum[z]!).toBeCloseTo(a.atkSum[z]!, 6);
      expect(b.atkW[z * 11 + slot] ?? 0).toBeLessThanOrEqual((a.atkW[z * 11 + slot] ?? 0) + 1e-9);
    }
  });

  it('takip eden oyuncu daha çok yorulur; öbürlerinin yorgunluğu değişmez', () => {
    let watcher = 0;
    let others = 0;
    for (let i = 0; i < 4; i++) {
      const plain = match(`d${i}`, undefined, fixtures[i]!);
      const slot = star(plain.ms, plain.side);
      const marked = match(`d${i}`, (m, s) => [{ id: idIn(m, 1 - s, slot), mode: WATCH.mark }], fixtures[i]!);
      const who = shadowsOf(marked.ms, marked.side)[0]!.slot;
      stepMatch(plain.ms, 1500);
      stepMatch(marked.ms, 1500);
      const cond = (lab: Lab, s: number) => lab.ms.players[lab.ms.teams[lab.side]!.xi[s]!]?.cond ?? 0;
      watcher += cond(plain, who) - cond(marked, who);
      const rest = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((s) => s !== who);
      others += rest.reduce((sum, s) => sum + cond(plain, s) - cond(marked, s), 0) / rest.length;
    }
    expect(watcher / 4).toBeGreaterThan(0.2);
    expect(Math.abs(others / 4)).toBeLessThan(watcher / 8);
  });

  it('yıldıza verilen markaj onun şutunu azaltır; aynı tohumla aynı maç çıkar', () => {
    let free = 0;
    let tight = 0;
    for (let i = 0; i < 36; i++) {
      const fx = fixtures[i % fixtures.length]!;
      const plain = match(`e${i}`, undefined, fx);
      const slot = star(plain.ms, plain.side);
      const target = plain.ms.players[plain.ms.teams[1 - plain.side]!.xi[slot]!]!;
      const marked = match(`e${i}`, (m, s) => [{ id: idIn(m, 1 - s, slot), mode: WATCH.mark }], fx);
      const same = marked.ms.players.find((p) => p.id === target.id)!;
      playToEnd(plain.ms);
      playToEnd(marked.ms);
      free += target.c[CT.shot]!;
      tight += same.c[CT.shot]!;
    }
    expect(tight).toBeLessThan(free);
    const again = () => {
      const lab = match('f', (m, s) => [{ id: idIn(m, 1 - s, star(m, s)), mode: WATCH.press }]);
      playToEnd(lab.ms);
      return JSON.stringify([lab.ms.score, lab.ms.teams.map((t) => t.stats)]);
    };
    expect(again()).toBe(again());
    expect(W.tied).toBeGreaterThan(0);
  }, 60000);
});

