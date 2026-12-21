import { describe, expect, it } from 'vitest';
import { P } from '../model/attrs';
import { FORMATIONS, variantCount } from './formations';
import { centreTarget, defendTarget, MIN_OVERLAP, overlap, profile, sameSlots, shapeProfiles, targetsUncached, twoStrikerTarget } from './shapeProfile';

describe('diziliş profilleri (V4.1 / M1)', () => {
  it('her diziliş ve varyantın profili yerleşimden hesaplanır (22 diziliş, bütün varyantlar)', () => {
    const table = shapeProfiles();
    expect(table).toHaveLength(FORMATIONS.length);
    let total = 0;
    table.forEach((row, f) => {
      expect(row).toHaveLength(variantCount(f));
      for (const p of row) {
        expect(p.pos).toHaveLength(11);
        expect(p.pos[0]).toBe(P.GK);
        expect(p.defenders).toBeGreaterThanOrEqual(3);
        expect(p.strikers + p.attackers).toBeGreaterThan(0);
        total++;
      }
    });
    expect(total).toBe(47);
    expect(sameSlots(profile(0, 0), profile(0, 0))).toBe(11);
    expect(overlap(profile(0, 0), profile(0, 0))).toBe(11);
  });

  it('maç içi hedefler: var olan yerleşim, en az MIN_OVERLAP ortak mevki ve vaat ettiği yönde', () => {
    let two = 0;
    let defend = 0;
    let centre = 0;
    shapeProfiles().forEach((row) => {
      for (const from of row) {
        const t2 = twoStrikerTarget(from.formation, from.variant);
        if (from.strikers >= 2) expect(t2).toBeNull();
        if (t2) {
          const to = profile(t2[0], t2[1]);
          expect(to.strikers).toBeGreaterThanOrEqual(2);
          expect(to.defenders).toBe(from.defenders);
          // M1c: ikinci forvet orta sahadan gelir; ön hat azalmaz, bir kişi artar.
          expect(to.attackers).toBeGreaterThan(from.attackers);
          expect(overlap(from, to)).toBeGreaterThanOrEqual(MIN_OVERLAP);
          two++;
        }
        const td = defendTarget(from.formation, from.variant);
        if (td) {
          const to = profile(td[0], td[1]);
          expect(to.defIndex).toBeGreaterThan(from.defIndex);
          expect(overlap(from, to)).toBeGreaterThanOrEqual(MIN_OVERLAP);
          defend++;
        }
        const tc = centreTarget(from.formation, from.variant);
        if (tc) {
          const to = profile(tc[0], tc[1]);
          expect(to.central).toBeGreaterThan(from.central);
          expect(to.defenders).toBe(from.defenders);
          centre++;
        }
      }
    });
    // Hedefler kenar durum değil: yerleşimlerin çoğunda bulunur.
    // M1c: ön hattı dört / üç kişi olan 10 yerleşimde (ör. 4-3-3, 4-2-3-1 geniş) orta sahadan gelecek forvet yeri yok.
    expect(two).toBe(14);
    expect(defend).toBeGreaterThan(25);
    expect(centre).toBeGreaterThan(15);
  });

  it('hedef önbelleği: bütün diziliş ve varyantlarda önbelleksiz aramayla aynı, çağıranın değiştirdiği dizi önbelleği bozmaz', () => {
    for (const row of shapeProfiles()) {
      for (const p of row) {
        const fresh = targetsUncached(p.formation, p.variant);
        // İki kez sor (ilk çağrı önbelleği doldurur, ikincisi önbellekten okur).
        for (let round = 0; round < 2; round++) {
          expect([twoStrikerTarget(p.formation, p.variant), defendTarget(p.formation, p.variant), centreTarget(p.formation, p.variant)]).toEqual(fresh);
        }
        const got = defendTarget(p.formation, p.variant);
        if (got) got[0] = -99;
        expect(defendTarget(p.formation, p.variant)).toEqual(fresh[1]);
      }
    }
  });
});
