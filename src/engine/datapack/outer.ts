/**
 * Avrupa dışı ligler (şema v26) ve kıta kupalarının havuz ülkeleri (şema v27): kadroları ana paketten ayrı veri dosyalarındadır
 * (`outerLeagues.ts`, `outerPools.ts`; derlemede kendi parçaları) ve yalnız kariyeri başlatırken açıldıklarında dünyaya girerler. Kapalıyken
 * paket, dünya ve bütün rastgele akışlar birebir ana pakettir. Bu ülkeler Avrupa kupalarına ve milli eleme grubuna girmez; ligleri, ulusal
 * kupaları ve kulüpleri öbürleri gibidir. Havuz ülkesinin ligi oynanmaz: hafif kayıtla (`PackNation.light`) gelir ve ev sahibi ligin kıta
 * kupasını (`comp/regions.ts`) doldurur. v26'da başlayan kariyerin listesinde havuz ülkesi yoktur; paketi ve dünyası değişmez.
 */

import { DEFAULT_PACK } from './defaultPack';
import { OUTER_LEAGUES, OUTER_NATIONALITIES } from './outerLeagues';
import { OUTER_POOLS } from './outerPools';
import type { DataPack, PackNation } from './schema';

const indexOf = (code: string) => DEFAULT_PACK.nations.findIndex((n) => n.code === code);
const ascending = (list: number[]) => list.sort((a, b) => a - b);

/** Ligi sonradan açılabilen ülkelerin paket indeksleri, küçükten büyüğe. */
export const OUTER_NATIONS: readonly number[] = ascending(OUTER_LEAGUES.map((o) => indexOf(o.code)));

/** Verilen liglerin kıta kupasını dolduran havuz ülkelerinin paket indeksleri, küçükten büyüğe. */
export function poolNations(hosts: readonly number[]): number[] {
  return ascending(OUTER_POOLS.filter((p) => hosts.includes(indexOf(p.host))).map((p) => indexOf(p.code)));
}

/** Avrupa dışı bütün ülkeler: ligler ve havuzları. */
export const OUTER_ALL: readonly number[] = ascending([...OUTER_NATIONS, ...poolNations(OUTER_NATIONS)]);

const cache = new Map<string, DataPack>();

/** Ana paket + verilen Avrupa dışı ülkeler (lig ya da havuz). Aynı seçim hep aynı nesnedir (kimlik önbellekleri paketin kendisine bağlıdır). */
export function withOuter(nations: readonly number[]): DataPack {
  const open = OUTER_ALL.filter((n) => nations.includes(n));
  if (open.length === 0) return DEFAULT_PACK;
  const key = open.join(',');
  const held = cache.get(key);
  if (held) return held;
  const pack: DataPack = {
    ...DEFAULT_PACK,
    nations: [...DEFAULT_PACK.nations.map((nation, i): PackNation => {
      if (!open.includes(i)) return nation;
      const league = OUTER_LEAGUES.find((o) => o.code === nation.code);
      if (league) return { ...nation, ...league, outside: true };
      const pool = OUTER_POOLS.find((p) => p.code === nation.code)!;
      return { ...nation, wealth: pool.wealth, light: pool.light, outside: true };
    }), ...OUTER_NATIONALITIES],
  };
  cache.set(key, pack);
  return pack;
}
