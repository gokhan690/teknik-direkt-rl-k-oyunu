/**
 * Güncel kadro kipinde başlangıç kadrosunun son düzeltmesi: "bu sezon gerçekten oynuyor mu?"
 *
 * Kadro planı (`BALANCE.world.squadSize`) yalnız paket gücüne göre kesilince, bu sezon düzenli oynayan genç ya da yeni gelmiş bir oyuncu,
 * hiç oynamamış bir yedeğin ardında kadro dışında (rezervde ya da U19'da) kalabiliyordu. Burada düzenli oynayan oyuncu, oynamamış
 * bir yedekle (önce aynı hattan) yer değiştirir. Kadro boyu, kiralık yuvaları ve oyuncuların gücü değişmez. Yalnız kadro tablosu olan
 * katmanda çalışır (`LocalCalibration.squad`); 1 Temmuz kipinde sürmekte olan sezon henüz oynanmamıştır.
 */

import { BALANCE } from '../balance';
import { packJoin, type PackLine, type PackSquadPlayer } from '../datapack/schema';
import { packSeasons } from '../datapack/seasonStats';

/** `season` sezonunun lig maçı toplamı; satırı ya da maç sayısı olmayan sezon null'dır (bilinmiyor, "oynamadı" değil). */
export function leagueApps(entry: PackSquadPlayer, season: number): number | null {
  let sum: number | null = null;
  for (const row of packSeasons(entry)) {
    if (row.season !== season || !/^lig\d*$/.test(row.comp)) continue;
    if (row.m.apps === undefined) return null;
    sum = (sum ?? 0) + row.m.apps;
  }
  return sum;
}

/**
 * Sürmekte olan sezonda bilinen lig maçı: sezon satırları ya da kulübüne bu yıl gelmiş oyuncunun kariyer satırı; hiçbiri yoksa null (bilinmiyor).
 * Eski kulüpteki kariyer satırı sayılmaz. Yazın gelenin kariyer satırı yalnız bu sezonundur: ikisi de varsa büyüğü geçerlidir (biri eski kalmış
 * olabilir). Ara transferde gelenin satırı geçen sezonun ikinci yarısını da içerir: sezon satırı geçerlidir; o yoksa ya da toplamla çelişecek
 * kadar küçükse (geçen sezondan en çok `halfApps` maç kalır) toplamın yarısı alınır.
 */
export function seasonApps(entry: PackSquadPlayer, club: string, startYear: number): number | null {
  const rows = leagueApps(entry, startYear);
  const last = entry.car?.[entry.car.length - 1];
  if (last === undefined || last.y < startYear || last.c !== club || last.a === undefined) return rows;
  const half = BALANCE.world.halfApps;
  const day = packJoin(entry, startYear).date;
  const winter = last.a > half || (day !== null && day < `${startYear}-06-01`);
  if (!winter) return rows === null ? last.a : Math.max(rows, last.a);
  return rows !== null && rows >= last.a - half ? rows : Math.floor(last.a / 2);
}

export interface RegularsInput {
  /** Güce göre kadroya alınanlar ve dışarıda kalanlar (aynı kulüp). */
  kept: readonly PackSquadPlayer[];
  out: readonly PackSquadPlayer[];
  /** Yuvası korunan (kiralık) oyuncular: yer değiştirmez ama güç sırasında sayılır. */
  guarded: readonly PackSquadPlayer[];
  apps: (entry: PackSquadPlayer) => number | null;
  /** Bu sezonu bilinmeyen oyuncunun başka kanıtı (gerçek piyasa değeri, ölçülmüş özelliği) var mı? */
  proven: (entry: PackSquadPlayer) => boolean;
  /** Oyuncunun gücü (CA). */
  level: (entry: PackSquadPlayer) => number;
  /** Güçlüden zayıfa kesin sıra. */
  rank: (a: PackSquadPlayer, b: PackSquadPlayer) => number;
}

/** Bu sezon düzenli oynuyor mu (`BALANCE.world.regularApps`)? */
export function isRegular(apps: number | null): boolean {
  return apps !== null && apps >= BALANCE.world.regularApps;
}

/**
 * Yer verebilecek yedeğin ek bedeli (CA): hiç oynamamış ya da sezonu ve başka kanıtı bilinmeyen 0; en çok `benchApps` maçlı ya da düzenli
 * oyuncunun (`regular` maç) `benchShare`de biri kadar oynamış olan `benchCost`; öteki yer vermez.
 */
function benchCost(apps: number | null, proven: boolean, regular: number): number | null {
  const W = BALANCE.world;
  if (apps === null) return proven ? null : 0;
  if (apps === 0) return 0;
  return apps <= W.benchApps || apps * W.benchShare <= regular ? W.benchCost : null;
}

/**
 * Dışarıda kalan düzenli oyuncuları (çok oynayan önce) oynamayan en zayıf yedekle değiştirir; aynı hattaki yedek ve hiç oynamamış olan önce gelir
 * (`BALANCE.world.lineCost`, `benchCost`). Kulübün en güçlü `regularCore` oyuncusu hiç çıkmaz: sakat ya da cezalı yıldız az oynadı diye kadro
 * dışına düşmez. Hiçbir hat `lineMin`in altına inmez (kaleci de: dördüncü kaleci saha oyuncusuna yer verir, kaleci saha oyuncusunun yerine
 * girmez). Uygun yedek yoksa oyuncu dışarıda kalır.
 */
export function preferRegulars(input: RegularsInput): PackSquadPlayer[] {
  const { kept, out, guarded, apps, proven, level, rank } = input;
  const W = BALANCE.world;
  const core = new Set([...guarded, ...kept].sort(rank).slice(0, W.regularCore));
  const squad = new Set(kept);
  const count: Record<PackLine, number> = { G: 0, D: 0, M: 0, F: 0 };
  for (const e of [...guarded, ...kept]) if (e.pos) count[e.pos]++;
  const waiting = out.filter((e) => isRegular(apps(e))).sort((a, b) => apps(b)! - apps(a)! || rank(a, b));
  for (const entry of waiting) {
    const played = apps(entry)!;
    let drop: PackSquadPlayer | null = null;
    let best = 0;
    for (const e of squad) {
      if (core.has(e)) continue;
      const bench = benchCost(apps(e), proven(e), played);
      if (bench === null) continue;
      if (e.pos !== entry.pos && (!e.pos || !entry.pos || entry.pos === 'G' || count[e.pos] <= W.lineMin[e.pos])) continue;
      if (level(e) > level(entry) + W.regularGap + played) continue;
      const cost = level(e) + bench + (e.pos === entry.pos ? 0 : W.lineCost);
      if (drop === null || cost < best || (cost === best && rank(drop, e) < 0)) {
        drop = e;
        best = cost;
      }
    }
    if (drop === null) continue;
    squad.delete(drop);
    squad.add(entry);
    if (drop.pos) count[drop.pos]--;
    if (entry.pos) count[entry.pos]++;
  }
  // Paket sırası korunur: sonuç yalnız kimin kadroda olduğuna bağlıdır.
  return [...kept, ...out].filter((e) => squad.has(e));
}
