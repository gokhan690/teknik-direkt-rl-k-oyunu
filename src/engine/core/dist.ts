/** Olasılık dağılımları (deterministik; yalnızca `core/rng` ve `core/detMath` kullanır). */

import { exp } from './detMath';
import type { Rng } from './rng';

/** Poisson dağılımından sayı (ters dönüşüm; en çok 9). Tek bir rastgele sayı tüketir. */
export function poisson(rng: Rng, mean: number): number {
  let limit = exp(-mean);
  let k = 0;
  const u = rng.float();
  let acc = limit;
  while (u > acc && k < 9) {
    k++;
    limit = (limit * mean) / k;
    acc += limit;
  }
  return k;
}
