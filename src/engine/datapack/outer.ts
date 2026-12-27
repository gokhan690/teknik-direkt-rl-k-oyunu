/**
 * Avrupa dışı ligler (şema v26): kadroları ana paketten ayrı bir veri dosyasındadır (`outerLeagues.ts`, derlemede kendi parçası) ve
 * yalnız kariyeri başlatırken açıldıklarında dünyaya girerler. Kapalıyken paket, dünya ve bütün rastgele akışlar birebir ana pakettir.
 * Bu ülkeler kıta kupalarına ve milli eleme grubuna girmez (`PackNation.outside`); ligleri, ulusal kupaları ve kulüpleri öbürleri gibidir.
 */

import { DEFAULT_PACK } from './defaultPack';
import { OUTER_LEAGUES, OUTER_NATIONALITIES } from './outerLeagues';
import type { DataPack, PackNation } from './schema';

/** Ligi sonradan açılabilen ülkelerin paket indeksleri, küçükten büyüğe. */
export const OUTER_NATIONS: readonly number[] = OUTER_LEAGUES
  .map((o) => DEFAULT_PACK.nations.findIndex((n) => n.code === o.code))
  .sort((a, b) => a - b);

const cache = new Map<string, DataPack>();

/** Ana paket + verilen Avrupa dışı ligler. Aynı seçim hep aynı nesnedir (kimlik önbellekleri paketin kendisine bağlıdır). */
export function withOuter(nations: readonly number[]): DataPack {
  const open = OUTER_NATIONS.filter((n) => nations.includes(n));
  if (open.length === 0) return DEFAULT_PACK;
  const key = open.join(',');
  const held = cache.get(key);
  if (held) return held;
  const pack: DataPack = {
    ...DEFAULT_PACK,
    nations: [...DEFAULT_PACK.nations.map((nation, i): PackNation => {
      if (!open.includes(i)) return nation;
      const { code, ...rest } = OUTER_LEAGUES.find((o) => o.code === nation.code)!;
      return { ...nation, ...rest, code, outside: true };
    }), ...OUTER_NATIONALITIES],
  };
  cache.set(key, pack);
  return pack;
}
