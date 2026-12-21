/**
 * Maç istatistiğinden rol arketipi (V4 A3). Paket oyuncuya profil yazmamışsa ve istatistiği yeterliyse, arketip
 * buradan hesaplanır ve oyunda "istatistikten hesaplandı" olarak işaretlenir.
 *
 * Kurallar istatistiği tek başına okumaz:
 *  - Dakika: `STAT_PROFILE_MINUTES` altındaki örnekten arketip çıkmaz (birkaç başarılı hareket oyuncuyu tanımlamaz).
 *  - Mevki: üretim, mevki grubunun olağan üretimine oranlanır (`typicalPer90`).
 *  - Topa sahip olma: sayılar takımın topa sahip olma oranıyla düzeltilir (`possFactor`).
 *  - Lig düzeyi: oran aynı ligin olağanına göredir; düzey özelliği etkiler, arketipi değil (tarz düzeyden bağımsızdır).
 *  - Penaltı: gol sayısı burada kullanılmaz.
 *  - Hız: hiçbir istatistik hız ölçmez; arketip hıza dayanmaz.
 *
 * Kanıt iki yönlü ve belirgin olmalı (bir sayı olağanın `HIGH` katı, karşıtı olağanın `LOW` katı altında). Belirsiz
 * oyuncuya arketip yazılmaz; kaleci için süpürücülüğü gösteren istatistik pakette yoktur, sonuç her zaman null'dır.
 */

import type { PackPlayerStats } from '../datapack/schema';
import { P } from '../model/attrs';
import { possFactor, typicalPer90, type CountStat } from './statAttrs';

/** Arketip çıkarmak için gereken en az dakika (yirmi tam maç). */
export const STAT_PROFILE_MINUTES = 1800;
const HIGH = 1.3;
const LOW = 0.85;

export interface StatProfile {
  arch: string;
  /** Güven: 2 orta (sınırda), 3 yüksek (dakika ve fark büyük). */
  conf: number;
}

/** Sayının mevki olağanına oranı (topa sahip olmaya göre düzeltilmiş); istatistik yoksa null. */
function rel(stats: PackPlayerStats, stat: CountStat, pos: number, side: number): number | null {
  const raw = stats[stat];
  const base = typicalPer90(stat, pos);
  if (raw === undefined || base <= 0) return null;
  return ((raw * possFactor(stats.poss, side) * 90) / stats.min) / base;
}

export function statProfile(stats: PackPlayerStats | undefined, pos: number): StatProfile | null {
  if (!stats || stats.min < STAT_PROFILE_MINUTES) return null;
  const conf = (gap: number): number => (stats.min >= 2 * STAT_PROFILE_MINUTES && gap >= 0.3 ? 3 : 2);
  const pick = (strong: number | null, weak: number | null, arch: string): StatProfile | null =>
    strong !== null && weak !== null && strong >= HIGH && weak <= LOW ? { arch, conf: conf(strong - HIGH + (LOW - weak)) } : null;

  const duels = (stats.aerialWon ?? 0) + (stats.aerialLost ?? 0);
  const aerial = duels > 0 ? ((stats.aerialWon ?? 0) * 90) / stats.min : null;
  const key = rel(stats, 'keyPasses', pos, 1);
  const cross = rel(stats, 'crosses', pos, 1);
  const drib = rel(stats, 'dribbles', pos, 1);
  const shots = rel(stats, 'shots', pos, 1);

  if (pos === P.ST) {
    // Hava topu kazanan ve şut arayan, pas bağlantısı az: arkaya koşan/hava topu santrforu. Tersi: bağlantı santrforu.
    const air = aerial === null ? null : aerial / 2.2;
    return pick(shots !== null && air !== null ? Math.min(shots, air) : null, key, 'runnerStriker') ?? pick(key, air, 'linkStriker');
  }
  if (pos === P.AML || pos === P.AMR || pos === P.ML || pos === P.MR) {
    const inside = drib !== null && shots !== null ? Math.min(drib, shots) : null;
    return pick(inside, cross, 'invertedWinger') ?? pick(cross, shots, 'touchlineWinger');
  }
  if (pos === P.DL || pos === P.DR || pos === P.WBL || pos === P.WBR) {
    return pick(cross, key, 'overlappingFullback') ?? pick(key, cross, 'invertedFullback');
  }
  return null;
}
