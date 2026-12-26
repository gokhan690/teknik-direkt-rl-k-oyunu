import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { hasVar, isContinental } from '../comp/cup';
import { deriveRng } from '../core/rng';
import { labFixtures, labMatch, labWorld } from '../planLab';
import { playToEnd } from './engine';
import { EV, type MatchState } from './types';
import { VAR, VAR_GIVEN, varOffside, varOn, varPenalty, varSeed } from './var';

const world = labWorld('var', 3);
const pen = BALANCE.match.penaltyInBox;

describe('video hakem', () => {
  it('yalnız birinci ligde ve kıta kupalarında vardır', () => {
    for (const f of world.fixtures) {
      const expected = f.cup >= 0 ? isContinental(world.cups[f.cup]!) : world.comps[f.comp]!.tier === 1;
      expect(hasVar(world, f)).toBe(expected);
    }
    expect(world.fixtures.some((f) => hasVar(world, f))).toBe(true);
    expect(world.fixtures.some((f) => !hasVar(world, f))).toBe(true);
    expect(hasVar(world, { ...world.fixtures[0]!, comp: -1, cup: -1 })).toBe(false);
  });

  it('toplam penaltı sayısını değiştirmez: geri aldığı kadar verir', () => {
    expect((1 - pen) * VAR_GIVEN).toBeCloseTo(pen * BALANCE.match.varCheck.penaltyOff, 12);
    const ms = { varRng: varSeed('v', 1, 1) } as MatchState;
    const main = deriveRng('v', 'hakem');
    let [given, kept, off, on] = [0, 0, 0, 0];
    const n = 40_000;
    for (let i = 0; i < n; i++) {
      const referee = main.float() < pen;
      const check = varPenalty(ms, referee);
      if (referee) given++;
      if (check === VAR.penaltyOff) off++;
      if (check === VAR.penaltyOn) on++;
      if (check >= 0 ? check === VAR.penaltyOn : referee) kept++;
    }
    expect(off / n).toBeCloseTo(on / n, 2);
    expect(kept / n).toBeCloseTo(given / n, 2);
  });

  it('VAR olmayan maçta zar çekmez, karar vermez', () => {
    // Eski kayıttan süren maçta alan yoktur, VAR'sız yeni maçta boştur.
    for (const ms of [{} as MatchState, { varRng: [] as number[] } as MatchState]) {
      const before = ms.varRng;
      expect(varOffside(ms)).toBe(false);
      expect(varPenalty(ms, true)).toBe(-1);
      expect(varPenalty(ms, false)).toBe(-1);
      expect(varOn(ms)).toBe(false);
      expect(ms.varRng).toBe(before);
    }
  });

  it('iptal edilen gol skora yazılmaz; kararlar iki tarafa da çıkar, izlenen ve izlenmeyen maç aynı biter', () => {
    const fixtures = labFixtures(world, 12);
    const sides = [0, 0];
    const kinds = [0, 0, 0];
    for (let i = 0; i < 48; i++) {
      const play = (verbose: boolean) => {
        const { ms } = labMatch(world, fixtures[i % fixtures.length]!, `var-${i}`, 0, 0);
        ms.verbose = verbose;
        ms.varRng = varSeed('lab', 1, i);
        playToEnd(ms);
        return ms;
      };
      const ms = play(true);
      const calls = ms.events.filter((e) => e.t === EV.var);
      for (const e of calls) {
        sides[e.s]!++;
        kinds[e.x]!++;
        const at = ms.events.indexOf(e);
        if (e.x === VAR.goalOff) expect(ms.events[at - 1]!.t).toBe(EV.offside);
        // VAR'ın verdiği penaltının atışı hemen ardından gelir; geri alınanın gelmez.
        if (e.x === VAR.penaltyOn) expect(ms.events[at + 1]!.t).toBe(EV.penalty);
        if (e.x === VAR.penaltyOff) expect(ms.events[at + 1]?.t).not.toBe(EV.penalty);
      }
      const goals = [0, 1].map((s) => ms.events.filter((e) => (e.t === EV.goal && e.s === s) || (e.t === EV.ownGoal && e.s !== s)).length);
      expect(goals).toEqual(ms.score);
      if (calls.length > 0) expect(play(false).score).toEqual(ms.score);
    }
    expect(sides[0]!).toBeGreaterThan(0);
    expect(sides[1]!).toBeGreaterThan(0);
    expect(kinds[VAR.goalOff]!).toBeGreaterThan(0);
  });
});
