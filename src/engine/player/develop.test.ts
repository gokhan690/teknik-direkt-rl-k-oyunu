import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { P, POS_WEIGHTS } from '../model/attrs';
import { createPlayer } from './generate';
import { bestPosition, computeCa } from './rating';

/**
 * Gelişim CA'yı özellik puanı olarak dağıtır (`growth / caPerPoint` puan, mevki ağırlığıyla). Özellik kümesi ya da
 * mevki ağırlıkları değişince (şema 18: 29 → 53) bir puanın CA'ya katkısı da değişir ve gelişim / düşüş sessizce
 * hızlanır ya da yavaşlar (dünyanın üst düzeyi erir, değerler ve ücretler onunla düşer). Denge `caPerPoint`'i
 * ölçülen katkının üstünde tutar: etkin hız = ölçülen / caPerPoint (0,050 / 0,060 ≈ 0,83). Bu test hem ölçümün
 * belgelenen değerde kaldığını hem de etkin hızın ayarlanan bantta olduğunu korur; biri kırılırsa denge yeniden ölçülür.
 */
/** `balance.ts` açıklamasındaki ölçüm: 53 özellikte mevki ağırlığıyla dağıtılan bir puanın ortalama CA katkısı. */
const MEASURED_PER_POINT = 0.05;

describe('gelişim: özellik puanı başına CA', () => {
  it('puanın ortalama CA katkısı belgelenen ölçümde (±%8), etkin hız ayarlanan bantta', () => {
    const rng = deriveRng('gelisim-olcu', 'puan', 1);
    let gain = 0;
    let n = 0;
    for (const ca of [80, 120, 150]) {
      for (const pos of [P.GK, P.DC, P.DL, P.DM, P.MC, P.AMC, P.AML, P.ST]) {
        for (let k = 0; k < 12; k++) {
          const p = createPlayer(rng, { id: k, first: 'a', last: 'b', nation: 0, pos, age: 22, ca, pa: 199, today: 0 });
          const attrs = [...p.attrs];
          const weights = POS_WEIGHTS[bestPosition(p.attrs, p.pos)]!;
          for (let i = 0; i < 100; i++) attrs[rng.weightedIndex(weights)]!++;
          gain += (computeCa(attrs, p.pos) - p.ca) / 100;
          n++;
        }
      }
    }
    const perPoint = gain / n;
    expect(perPoint / MEASURED_PER_POINT).toBeGreaterThan(0.92);
    expect(perPoint / MEASURED_PER_POINT).toBeLessThan(1.08);
    const speed = perPoint / BALANCE.develop.caPerPoint;
    expect(speed).toBeGreaterThan(0.75);
    expect(speed).toBeLessThan(0.95);
  });
});
