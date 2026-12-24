import { describe, expect, it } from 'vitest';
import { setUserFormation, setUserPlan, setUserVariant } from '../../engine/sim/userMatch';
import { FORMATIONS, variantCount } from '../../engine/tactics/formations';
import { PLAN_COUNT } from '../../engine/tactics/plans';
import { newGame } from '../../engine/testkit';
import { tacticView } from '../../engine/views/tacticView';
import { MAX_SHIFT, SPREAD_ROW, SPREAD_X, spreadSpots } from './pitchSpread';
import { spotOnPitch } from './planText';

type Spot = { x: number; row: number };
type Box = [left: number, top: number, right: number, bottom: number];

/** Sahadaki oyuncunun parçaları (px): daire 36, üst kenarında mevki yazısı, altında ad (olağan 54 px). */
const boxes = (s: Spot): { ring: Box; tag: Box; name: Box } => {
  const x = s.x * SPREAD_X;
  const y = -s.row * SPREAD_ROW;
  return { ring: [x - 18, y - 27, x + 18, y + 9], tag: [x - 13, y - 35, x + 13, y - 21], name: [x - 27, y + 11, x + 27, y + 27] };
};
const hit = (a: Box, b: Box): boolean =>
  Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;

function clashes(spots: readonly Spot[]) {
  const all = spots.map(boxes);
  const n = { tagRing: 0, tagName: 0, nameRing: 0, nameName: 0 };
  all.forEach((a, i) => all.forEach((b, j) => {
    if (i === j) return;
    if (hit(a.tag, b.ring)) n.tagRing++;
    if (hit(a.tag, b.name)) n.tagName++;
    if (hit(a.name, b.ring)) n.nameRing++;
    if (i < j && hit(a.name, b.name)) n.nameName++;
  }));
  return n;
}

describe('faz görünümünde oyuncuları ayırma', () => {
  it('çakışma yoksa yerler aynen döner; girdi değişmez', () => {
    const spots = [{ x: 0.5, row: 0 }, { x: 0.2, row: 1 }, { x: 0.8, row: 1 }];
    expect(spreadSpots(spots)).toEqual(spots);
    const tight = [{ x: 0.5, row: 2 }, { x: 0.52, row: 2.1 }];
    const out = spreadSpots(tight);
    expect(tight).toEqual([{ x: 0.5, row: 2 }, { x: 0.52, row: 2.1 }]);
    expect(out[0]!.x).toBeLessThan(out[1]!.x);
    expect(clashes(out)).toEqual({ tagRing: 0, tagName: 0, nameRing: 0, nameName: 0 });
  });

  it('bütün diziliş, varyant, plan ve fazlarda: her tür çakışma azalır, kimse yerinden uzaklaşmaz, sahadan taşmaz', () => {
    const g = newGame('ayir');
    const before = { tagRing: 0, tagName: 0, nameRing: 0, nameName: 0 };
    const after = { ...before };
    const add = (sum: typeof before, n: typeof before) => { for (const k of ['tagRing', 'tagName', 'nameRing', 'nameName'] as const) sum[k] += n[k]; };
    let views = 0;
    for (let f = 0; f < FORMATIONS.length; f++) {
      setUserFormation(g, f);
      for (let v = 0; v < variantCount(f); v++) {
        setUserVariant(g, v);
        for (let p = 0; p < PLAN_COUNT; p++) {
          setUserPlan(g, p);
          const { phases } = tacticView(g).plan;
          for (const phase of ['own', 'opp', 'trans'] as const) {
            const spots = phases[phase].map(spotOnPitch);
            const out = spreadSpots(spots);
            views++;
            add(before, clashes(spots));
            add(after, clashes(out));
            out.forEach((s, i) => {
              expect(Math.abs(s.x - spots[i]!.x) * SPREAD_X).toBeLessThanOrEqual(MAX_SHIFT + 1e-6);
              expect(Math.abs(s.row - spots[i]!.row) * SPREAD_ROW).toBeLessThanOrEqual(MAX_SHIFT + 1e-6);
              expect(s.x).toBeGreaterThan(0.039);
              expect(s.x).toBeLessThan(0.961);
              expect(s.row).toBeGreaterThanOrEqual(0);
              expect(s.row).toBeLessThanOrEqual(4.951);
            });
          }
        }
      }
    }
    expect(views).toBeGreaterThan(800);
    // Ölçüm: yazı-daire 1434 → 72, yazı-ad 1759 → 175, ad-daire 3675 → 378, ad-ad 948 → 645.
    expect(after.tagRing).toBeLessThan(before.tagRing * 0.15);
    expect(after.tagName).toBeLessThan(before.tagName * 0.2);
    expect(after.nameRing).toBeLessThan(before.nameRing * 0.2);
    expect(after.nameName).toBeLessThan(before.nameName);
  });
});
