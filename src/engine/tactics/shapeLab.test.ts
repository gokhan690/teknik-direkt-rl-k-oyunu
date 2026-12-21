import { describe, expect, it } from 'vitest';
import { playToEnd } from '../match/engine';
import { setupMatch } from '../sim/matchday';
import { matchRow, pairedDiff, pairedRows, ROW, ROW_COUNT, ROW_KEYS, shapeSeed, shapeState, shapeWorld } from './shapeLab';
import { PLAN } from './plans';

describe('shapeLab: eşleştirilmiş ölçüm düzeneği', () => {
  it('eşleştirilmiş fark: ortalama, standart sapma ve %95 güven aralığı elle hesaplananla aynıdır', () => {
    const a = [[1], [2], [3], [4]];
    const b = [[2], [4], [3], [7]];
    // Farklar 1, 2, 0, 3: ortalama 1,5; örneklem sapması √(5/3).
    const d = pairedDiff(a, b, 0);
    expect(d.n).toBe(4);
    expect(d.meanA).toBe(2.5);
    expect(d.meanB).toBe(4);
    expect(d.diff).toBe(1.5);
    expect(d.sd).toBeCloseTo(Math.sqrt(5 / 3), 12);
    expect(d.hi - d.diff).toBeCloseTo((1.96 * Math.sqrt(5 / 3)) / 2, 12);
    expect(d.diff - d.lo).toBeCloseTo(d.hi - d.diff, 12);
    // Tek çift: aralık sıfır genişlikte; boş girdi: hepsi 0.
    expect(pairedDiff([[1]], [[3]], 0)).toMatchObject({ n: 1, diff: 2, lo: 2, hi: 2 });
    expect(pairedDiff([], [], 0)).toMatchObject({ n: 0, diff: 0, lo: 0, hi: 0 });
  });

  it('maç satırı: anahtarlar tam, oranlar 0..1, giriş toplamı tutarlı; aynı koşul aynı satırları verir', () => {
    expect(ROW_KEYS).toHaveLength(ROW_COUNT);
    const lab = shapeWorld('shape-lab', 4, 2);
    const a = pairedRows(lab, 2, 0, PLAN.press, 4);
    const b = pairedRows(lab, 2, 0, PLAN.press, 4);
    expect(b).toEqual(a);
    for (const row of a) {
      expect(row).toHaveLength(ROW_COUNT);
      expect(row[ROW.centralEntry]! + row[ROW.wideEntry]!).toBe(row[ROW.boxEntry]);
      for (const key of [ROW.poss, ROW.safeShare, ROW.riskyShare, ROW.stShotShare, ROW.amShotShare, ROW.wingShotShare, ROW.wdShotShare]) {
        expect(row[key]).toBeGreaterThanOrEqual(0);
        expect(row[key]).toBeLessThanOrEqual(1);
      }
      expect(row[ROW.passes]).toBeGreaterThan(50);
      expect(row[ROW.cond]).toBeGreaterThan(0);
    }
  });

  it('olay kaydı (orta sayımı için açık) maçın sonucunu ve ölçümlerini değiştirmez', () => {
    const lab = shapeWorld('shape-lab', 4, 2);
    const g = shapeState(lab, 0, 0, PLAN.attack);
    for (const id of lab.fixtures) {
      const fixture = g.fixtures.find((f) => f.id === id)!;
      const side = fixture.home === g.user.clubId ? 0 : 1;
      const run = (verbose: boolean) => {
        g.meta.seed = shapeSeed(id, 0);
        const ms = setupMatch(g, fixture, verbose, [false, false]);
        playToEnd(ms);
        const row = matchRow(ms, side);
        row[ROW.cross] = 0;
        return { score: ms.score, row, metric: ms.teams.map((t) => t.metric) };
      };
      expect(run(true)).toEqual(run(false));
    }
  });
});
