import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { SetPieces } from '../model/state';
import { labFixtures, labMatch, labWorld } from '../planLab';
import { mixedPieces, tacticProblems } from '../tactics/tactic';
import { cornerPlan, playToEnd } from './engine';
import { invalidateCache } from './prepare';
import { EV, SHOT, type MatchState } from './types';

const S = BALANCE.match.pieces;
const world = labWorld('duran', 3);
const fixtures = labFixtures(world, 8);

function match(seed: string, own: Partial<SetPieces>, foe: Partial<SetPieces> = {}, fixture = fixtures[0]!): { ms: MatchState; side: number } {
  const { ms, side } = labMatch(world, fixture, seed, world.clubs[3]!.tactic.formation, 0, {});
  for (const team of ms.teams) team.tactic.watch = [];
  ms.teams[side]!.tactic.pieces = { ...mixedPieces(), ...own };
  ms.teams[1 - side]!.tactic.pieces = { ...mixedPieces(), ...foe };
  invalidateCache(ms);
  return { ms, side };
}

/** Kullanıcının tarafında sayım: doğrudan frikik, korner golü, şut. */
function total(own: Partial<SetPieces>, matches: number): { fk: number; corner: number; corners: number } {
  const out = { fk: 0, corner: 0, corners: 0 };
  for (let i = 0; i < matches; i++) {
    const { ms, side } = match(`t${i}`, own, {}, fixtures[i % fixtures.length]!);
    playToEnd(ms);
    out.corners += ms.teams[side]!.stats.corners;
    for (const e of ms.events) {
      if (e.s === side && e.t === EV.goal && e.ck === 1) out.corner++;
      if (e.s === side && e.x === SHOT.freeKick && (e.t === EV.goal || e.t === EV.shotSaved || e.t === EV.shotOff || e.t === EV.shotBlocked || e.t === EV.post)) out.fk++;
    }
  }
  return out;
}

describe('Korner düzeni', () => {
  it('ön direk adam adama savunmaya, arka direk alan savunmasına üstündür; tek doğru seçim yoktur', () => {
    const edge = (att: number, def: number) => cornerPlan(match('a', { att }, { def }).ms, match('a', { att }, { def }).side).edge;
    expect(edge(1, 1)).toBeGreaterThan(0);
    expect(edge(1, 2)).toBeLessThan(0);
    expect(edge(2, 1)).toBeLessThan(0);
    expect(edge(2, 2)).toBeGreaterThan(0);
    for (const row of S.edge) expect(row[1]! + row[2]!).toBeCloseTo(0, 9);
    expect(edge(0, 1)).toBe(0);
    expect(edge(1, 0)).toBe(0);
  });

  it('çok adam golü kolaylaştırır, az adam zorlaştırır', () => {
    const plan = (men: number) => {
      const m = match('b', { men });
      return cornerPlan(m.ms, m.side).edge;
    };
    expect(plan(1)).toBeLessThan(plan(0));
    expect(plan(2)).toBeGreaterThan(plan(0));
  });

  it('kısa kornerde ceza sahasına orta açılmaz: kornerden doğrudan gol gelmez', () => {
    const short = total({ att: 3 }, 24);
    expect(short.corners).toBeGreaterThan(40);
    expect(short.corner).toBe(0);
  }, 60000);
});

describe('Serbest vuruş düzeni', () => {
  it('"şut" seçen doğrudan vurur, "orta" seçen nadiren vurur', () => {
    const shoot = total({ fk: 2 }, 24).fk;
    const cross = total({ fk: 1 }, 24).fk;
    expect(shoot).toBeGreaterThan(cross * 2);
  }, 60000);
});

describe('Duran top düzeni: geçerlilik', () => {
  it('aralık dışı seçim taktik sorunudur', () => {
    const tactic = world.clubs[3]!.tactic;
    const bad = (pieces: SetPieces) => tacticProblems({ ...tactic, pieces }).includes('instruction');
    expect(bad(mixedPieces())).toBe(false);
    expect(bad({ att: 3, def: 2, men: 2, fk: 2 })).toBe(false);
    expect(bad({ att: 4, def: 0, men: 0, fk: 0 })).toBe(true);
    expect(bad({ att: 0, def: 3, men: 0, fk: 0 })).toBe(true);
    expect(bad({ att: 0, def: 0, men: 0, fk: 1.5 })).toBe(true);
  });
});
