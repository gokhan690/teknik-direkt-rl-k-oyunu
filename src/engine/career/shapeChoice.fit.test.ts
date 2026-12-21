/**
 * Maç önü diziliş seçiminin kadro uyumu (`shapeFit`): önbellekli (oyuncu × mevki tablosu, `ratingRow`) hesap, açgözlü
 * yerleştirmenin doğrudan `selectionScore` ile yazılmış hâliyle bit bit aynı sonucu verir. Hız için yapılan değişiklik
 * davranışı değiştirmemelidir; bu test o eşitliği kalıcı kılar.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { Player } from '../model/state';
import { FORMATIONS, layoutOf } from '../tactics/formations';
import { selectionScore } from '../tactics/select';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { shapeFit, shapeMisfit } from './shapeChoice';

const AI = BALANCE.coachAi;

/** Açgözlü yerleştirmenin ilk (önbelleksiz) yazımı: her mevkiye kalan en yüksek `selectionScore`. */
function referenceFit(squad: readonly Player[], formation: number, variant: number): [number, number] {
  const used = new Set<number>();
  let sum = 0;
  let misfit = 0;
  for (const slot of layoutOf({ formation, variant })) {
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < squad.length; i++) {
      if (used.has(i)) continue;
      const s = selectionScore(squad[i]!, slot.pos);
      if (s > bestScore) {
        bestScore = s;
        best = i;
      }
    }
    if (best < 0) {
      misfit++;
      continue;
    }
    used.add(best);
    sum += bestScore;
    if ((squad[best]!.pos[slot.pos] ?? 0) < AI.minFam) misfit++;
  }
  return [sum, misfit];
}

describe('maç önü diziliş seçimi: önbellekli kadro uyumu = önbelleksiz yazım', () => {
  it('bütün dizilişler ve varyantlar için toplam ve yatkın olmayan yer sayısı aynıdır (hafta içinde değişen kondisyonla da)', () => {
    const g = newGame('shape-fit');
    // Kondisyon ve maç hazırlığı değişsin, özellikler haftalık gelişimle değişsin (önbellek yenilenmeli).
    play(g, 10);
    let checked = 0;
    for (const club of g.clubs.slice(0, 12)) {
      const squad = squadOf(g, club);
      FORMATIONS.forEach((f, formation) => {
        f.variants.forEach((_, variant) => {
          const [sum, misfit] = shapeFit(squad, formation, variant);
          const [refSum, refMisfit] = referenceFit(squad, formation, variant);
          expect(sum).toBe(refSum);
          expect(misfit).toBe(refMisfit);
          expect(shapeMisfit(squad, formation, variant)).toBe(refMisfit);
          checked++;
        });
      });
    }
    expect(checked).toBeGreaterThan(500);
    // Aynı kadro bir hafta sonra (özellikler değişti): ilk çağrıdaki önbellek eski değeri vermez.
    play(g, 7);
    const club = g.clubs[3]!;
    const squad = squadOf(g, club);
    FORMATIONS.forEach((f, formation) => {
      f.variants.forEach((_, variant) => {
        expect(shapeFit(squad, formation, variant)).toEqual(referenceFit(squad, formation, variant));
      });
    });
  });
});
