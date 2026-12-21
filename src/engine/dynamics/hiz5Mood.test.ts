import { describe, expect, it } from 'vitest';
import { newGame, play } from '../testkit';
import { clubMood } from './dynamics';

/** Hız turu 5: `clubMood` sayma tabanlı sıra ve `lite` kipi, karşılaştırıcılı sıralamayla aynı sonucu verir. */
describe('clubMood: sayma sırası ve lite kipi', () => {
  it('bütün kulüpler: sıra, liderler, uyum ve ölçüler sıralama başvurusuyla aynı; lite kipi aynı değerleri verir', () => {
    const g = newGame('hiz5-mood', 2);
    play(g, 60);
    const rankRef = (squad: { id: number }[], score: (i: number) => number): number[] => {
      const idx = squad.map((_, i) => i).sort((a, b) => score(b) - score(a) || squad[a]!.id - squad[b]!.id);
      const out = new Array<number>(squad.length);
      idx.forEach((i, k) => (out[i] = k));
      return out;
    };
    for (const club of g.clubs) {
      const full = clubMood(g, club);
      const lite = clubMood(g, club, true);
      expect([...full.caRank]).toEqual(rankRef(full.squad, (i) => full.squad[i]!.ca));
      expect([...full.wageRank]).toEqual(rankRef(full.squad, (i) => full.squad[i]!.contract?.wage ?? 0));
      expect([...lite.caRank]).toEqual([...full.caRank]);
      expect([...lite.wageRank]).toEqual([...full.wageRank]);
      expect([...lite.leaders].sort()).toEqual([...full.leaders].sort());
      expect(lite.leaderMorale).toBe(full.leaderMorale);
      expect(lite.cohesion).toBe(full.cohesion);
      expect(lite.formPts).toBe(full.formPts);
      expect(lite.played).toBe(full.played);
      expect(lite.order).toEqual([]);
      expect(full.order.length).toBe(full.squad.length);
    }
  });
});
