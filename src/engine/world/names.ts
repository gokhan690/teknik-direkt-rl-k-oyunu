/** Ad üretimi: paketteki havuzlardan, engel listesindeki birleşimler dışında. */

import type { Rng } from '../core/rng';
import type { PackNation } from '../datapack/schema';

export function pickName(rng: Rng, nation: PackNation): { first: string; last: string } {
  for (let attempt = 0; ; attempt++) {
    const first = rng.pick(nation.firstNames);
    const last = rng.pick(nation.lastNames);
    if (attempt >= 8 || !nation.blockedNames.includes(`${first} ${last}`)) {
      // Çok küçük paketlerde bile sonlanır; engelli birleşim 8 denemede aşılamazsa soyad sıradakiyle değişir.
      if (nation.blockedNames.includes(`${first} ${last}`)) {
        const next = nation.lastNames[(nation.lastNames.indexOf(last) + 1) % nation.lastNames.length]!;
        return { first, last: next };
      }
      return { first, last };
    }
  }
}
