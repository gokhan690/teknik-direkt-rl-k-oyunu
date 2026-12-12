import { describe, expect, it } from 'vitest';
import { playToEnd } from './match/engine';
import { COACH, EV } from './match/types';
import { labFixtures, labMatch, labWorld, stepSampled } from './planLab';
import { PLAN } from './tactics/plans';

const world = labWorld('plan-deney-test', 9);
const fixtures = labFixtures(world, 3);

describe('plan deney düzeneği', () => {
  it('aynı tohumla aynı maç; parça parça oynatmak sonucu değiştirmez', () => {
    const a = labMatch(world, fixtures[0]!, 'tohum-1', 2, PLAN.attack);
    const b = labMatch(world, fixtures[0]!, 'tohum-1', 2, PLAN.attack);
    const grid: number[] = [];
    stepSampled(a.ms, 99999, a.side, grid);
    playToEnd(a.ms);
    playToEnd(b.ms);
    expect(a.ms.score).toEqual(b.ms.score);
    expect(a.ms.rng).toEqual(b.ms.rng);
    expect(a.ms.teams[a.side]!.metric).toEqual(b.ms.teams[b.side]!.metric);
    expect(grid.reduce((s, n) => s + (n ?? 0), 0)).toBeGreaterThan(100);
  });

  it('rakip hoca rölantiyi pas trafiğinden okur (gizli seçime bakmadan); kararını ve gerekçesini kaydeder', () => {
    const reads = (plan: number) => {
      let read = 0;
      for (let i = 0; i < 9; i++) {
        const lab = labMatch(world, fixtures[i % 3]!, `oku-${i}`, 2, plan, { adapt: true, verbose: true });
        playToEnd(lab.ms);
        const rival = lab.ms.teams[1 - lab.side]!;
        if (rival.hold[2] === 1) {
          read++;
          // Gerekçe: okuduğu kısa/güvenli pas sayısı ve toplam pas (hold[1] / hold[0]); karar: 1 bas, 2 bekle.
          expect(rival.hold[0]).toBeGreaterThan(0);
          expect(rival.hold[1]! / rival.hold[0]!).toBeGreaterThan(0);
          expect([1, 2]).toContain(rival.hold[3]);
          const coach = lab.ms.events.filter((e) => e.t === EV.coach && e.s === 1 - lab.side).map((e) => e.x);
          expect(coach).toContain(rival.hold[3] === 1 ? COACH.holdPress : COACH.holdWait);
        }
      }
      return read;
    };
    const hold = reads(PLAN.hold);
    const attack = reads(PLAN.attack);
    expect(hold).toBeGreaterThanOrEqual(6);
    expect(attack).toBeLessThan(hold);
  }, 60000);
});
