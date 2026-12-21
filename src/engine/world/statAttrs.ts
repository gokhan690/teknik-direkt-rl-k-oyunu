/**
 * Paketteki maç istatistiklerinden özellik tahmini (A3). İstatistik tek başına okunmaz:
 *
 *  - Dakika: sayılar 90 dakikaya oranlanır; az dakikalı örnek az güvenilir (ağırlık = dakika / (dakika + yarı dakika)).
 *  - Mevki: her mevki grubunun 90 dakikadaki olağan üretimi farklıdır (forvetin 0,42 golü ile stoperin 0,04 golü).
 *  - Rol: rol o işi ne kadar çok yaptırıyorsa beklenen üretim o kadar yüksektir (kanat oyuncusunun ortası,
 *    bitirici forvetin şutu); aynı sayı, işi rolü gereği sık yapan oyuncu için daha az şey söyler.
 *  - Topa sahip olma (V4): takım topa ne kadar çok sahipse hücum sayıları o kadar kolay, savunma sayıları o kadar
 *    seyrek gelir. `poss` verilmişse hücum sayıları 50/poss, savunma sayıları 50/(100−poss) ile düzeltilir.
 *  - Penaltı (V4): bitiricilik penaltısız gole bakar (`goals − pens`).
 *  - Hız: hiçbir istatistik hız ölçmez; hız özelliği doğrudan verilmedikçe profil tahminidir ve öyle etiketlenir.
 *  - Rakip düzeyi: ligin olağan üretimi, o ligin olağan oyuncusunun özelliğine (ortak ölçekte) karşılık gelir;
 *    güçlü ligde olağan üretim, zayıf ligdeki aynı üretimden daha yüksek özellik demektir.
 *
 * Ağırlığı `STAT_MEASURED` ve üstü olan sonuç ölçüm sayılır (oyunda "ölçülmüş" işaretlenir ve genel güç ayarında
 * oynatılmaz); altındaki sonuç profil tahminini yalnızca ağırlığı kadar çeker ve tahmin olarak kalır.
 * Pakette doğrudan verilen özellik (`attrs`) her zaman istatistikten önce gelir.
 */

import { clamp } from '../core/detMath';
import type { PackPlayerStats } from '../datapack/schema';
import { A, ATTR_MAX, ATTR_MIN, P } from '../model/attrs';
import { ovrToCa } from '../player/scale';
import { ROLES, type Role } from '../tactics/roles';

/** İstatistiğin toplandığı ligin düzeyi verilmemişse varsayılan (ligin ortalama genel gücü, 1..99). */
export const STAT_REF_LEVEL = 68;
/** Bu kadar dakikada ağırlık 0,5 olur (on tam maç). */
export const STAT_HALF_MINUTES = 900;
/** Hava topu oranında bu kadar ikili mücadelede ağırlık 0,5 olur. */
export const STAT_HALF_DUELS = 40;
/** Ölçüm sayılmak için gereken en düşük ağırlık. */
export const STAT_MEASURED = 0.5;
/** Olağanın iki katı üretim +SPREAD/3, yarısı −SPREAD/3 puan (1..20 ölçeği); sınır ±SPREAD. */
const SPREAD = 8;

/** Mevki grupları: kaleci, stoper, bek/kanat bek, ön libero, merkez orta saha, kanat, ofansif orta saha, forvet. */
const GROUP: readonly number[] = (() => {
  const out = new Array<number>(14).fill(4);
  out[P.GK] = 0; out[P.DC] = 1; out[P.DL] = 2; out[P.DR] = 2; out[P.WBL] = 2; out[P.WBR] = 2; out[P.DM] = 3; out[P.MC] = 4;
  out[P.ML] = 5; out[P.MR] = 5; out[P.AML] = 5; out[P.AMR] = 5; out[P.AMC] = 6; out[P.ST] = 7;
  return out;
})();

export type CountStat = 'goals' | 'shots' | 'keyPasses' | 'crosses' | 'dribbles' | 'tackles' | 'interceptions' | 'claims';

interface CountRule {
  stat: CountStat;
  attr: number;
  /** Mevki grubuna göre 90 dakikadaki olağan üretim (kaleci için 0: uygulanmaz). */
  per90: readonly number[];
  /** Rolün bu işi ne kadar çok yaptırdığı (olağan üretimi çarpar). */
  role: (r: Role) => number;
  /** Topa sahip olma düzeltmesi: 1 hücum (topla yapılan iş), −1 savunma (topsuz yapılan iş), 0 düzeltme yok. */
  side: number;
}

/** Topa sahip olma düzeltmesi: 50'den sapma en çok bu orana kadar sayılır (uç değer tek başına sonucu sürüklemesin). */
const POSS_CAP = 0.35;

/** Sayının topa sahip olma oranına göre çarpanı. */
export function possFactor(poss: number | undefined, side: number): number {
  if (poss === undefined || side === 0) return 1;
  const share = side > 0 ? poss : 100 - poss;
  return clamp(50 / share, 1 - POSS_CAP, 1 + POSS_CAP);
}

const COUNT_RULES: readonly CountRule[] = [
  { stat: 'goals', attr: A.finishing, per90: [0, 0.04, 0.04, 0.05, 0.1, 0.22, 0.25, 0.42], role: (r) => r.shoot, side: 1 },
  { stat: 'shots', attr: A.offTheBall, per90: [0, 0.4, 0.5, 0.7, 1.2, 1.9, 2, 2.6], role: (r) => r.shoot, side: 1 },
  { stat: 'keyPasses', attr: A.vision, per90: [0, 0.3, 0.9, 0.8, 1.2, 1.6, 1.9, 0.9], role: (r) => r.through, side: 1 },
  { stat: 'crosses', attr: A.crossing, per90: [0, 0.05, 0.8, 0.2, 0.4, 1, 0.5, 0.2], role: (r) => r.cross, side: 1 },
  { stat: 'dribbles', attr: A.dribbling, per90: [0, 0.3, 0.8, 0.6, 0.9, 1.8, 1.5, 1], role: (r) => r.dribble, side: 1 },
  { stat: 'tackles', attr: A.tackling, per90: [0, 1.7, 2.3, 2.6, 2, 1.3, 1.1, 0.6], role: (r) => r.press, side: -1 },
  { stat: 'interceptions', attr: A.positioning, per90: [0, 1.6, 1.4, 1.6, 1.1, 0.6, 0.5, 0.3], role: () => 1, side: -1 },
  { stat: 'claims', attr: A.aerial, per90: [0.9, 0, 0, 0, 0, 0, 0, 0], role: () => 1, side: 0 },
];

/** Mevki grubunun 90 dakikadaki olağan üretimi (profil çıkarımı için; rol etkisiz). */
export function typicalPer90(stat: CountStat, pos: number): number {
  return COUNT_RULES.find((r) => r.stat === stat)!.per90[GROUP[pos]!]!;
}

/** Oran istatistikleri: mevki grubunun olağan yüzdesi ve yüzde puanı başına özellik puanı (1..20). */
const PASS_PCT: readonly number[] = [0, 86, 79, 86, 84, 76, 80, 72];
const PASS_PER_POINT = 0.3;
const AERIAL_PCT = 50;
const AERIAL_PER_POINT = 0.2;
const SAVE_PCT = 70;
const SAVE_PER_POINT = 0.4;

export interface StatEstimate {
  attr: number;
  /** İstatistiğin gösterdiği özellik (iç ölçek, 10..200). */
  value: number;
  /** Güven ağırlığı (0..1). */
  weight: number;
}

function minuteWeight(stats: PackPlayerStats): number {
  return stats.min / (stats.min + STAT_HALF_MINUTES);
}

/** İstatistiklerin hangi özelliği ne ağırlıkla belirlediği (mevkiden bağımsız). */
export function statWeights(stats: PackPlayerStats): { attr: number; weight: number }[] {
  const out: { attr: number; weight: number }[] = [];
  const w = minuteWeight(stats);
  for (const rule of COUNT_RULES) if (stats[rule.stat] !== undefined) out.push({ attr: rule.attr, weight: w });
  if (stats.passPct !== undefined) out.push({ attr: A.passing, weight: w });
  if (stats.savePct !== undefined) out.push({ attr: A.reflexes, weight: w });
  const duels = (stats.aerialWon ?? 0) + (stats.aerialLost ?? 0);
  if (duels > 0) out.push({ attr: A.heading, weight: duels / (duels + STAT_HALF_DUELS) });
  return out;
}

/** Ölçüm sayılacak kadar güvenilir istatistiğin belirlediği özellikler. */
export function statMeasured(stats: PackPlayerStats | undefined): number[] {
  if (!stats) return [];
  return statWeights(stats).filter((x) => x.weight >= STAT_MEASURED).map((x) => x.attr);
}

/**
 * İstatistikten özellik tahminleri. `pos` oyuncunun asıl mevkisidir; rol ve rakip düzeyi istatistikle birlikte
 * pakette verilir (verilmezse rol etkisiz, düzey `STAT_REF_LEVEL`). Mevkiye uymayan istatistik (kalecinin golü,
 * saha oyuncusunun kurtarışı) sonuç üretmez.
 */
export function statAttrs(stats: PackPlayerStats, pos: number): StatEstimate[] {
  const group = GROUP[pos]!;
  const keeper = pos === P.GK;
  const role = stats.role !== undefined ? ROLES.find((r) => r.key === stats.role) : undefined;
  // Ligin olağan oyuncusunun özelliği (1..20): ortak ölçekte lig düzeyinin karşılığı.
  const typical = ovrToCa(stats.lvl ?? STAT_REF_LEVEL) / 10;
  const w = minuteWeight(stats);
  const out: StatEstimate[] = [];
  const push = (attr: number, shown: number, weight: number): void => {
    out.push({ attr, value: clamp(Math.round(clamp(shown, 1, 20) * 10), ATTR_MIN, ATTR_MAX), weight });
  };
  for (const rule of COUNT_RULES) {
    const raw = stats[rule.stat];
    const base = rule.per90[group]!;
    if (raw === undefined || base <= 0) continue;
    // Penaltı golü bitiricilik göstermez; topa sahip olma oranı sayının ne kadar kolay geldiğini düzeltir.
    const count = (rule.stat === 'goals' ? Math.max(0, raw - (stats.pens ?? 0)) : raw) * possFactor(stats.poss, rule.side);
    const expected = base * (role ? rule.role(role) : 1);
    const ratio = ((count * 90) / stats.min) / expected;
    push(rule.attr, typical + (SPREAD * (ratio - 1)) / (ratio + 1), w);
  }
  if (stats.passPct !== undefined && !keeper) push(A.passing, typical + (stats.passPct - PASS_PCT[group]!) * PASS_PER_POINT, w);
  if (stats.savePct !== undefined && keeper) push(A.reflexes, typical + (stats.savePct - SAVE_PCT) * SAVE_PER_POINT, w);
  const duels = (stats.aerialWon ?? 0) + (stats.aerialLost ?? 0);
  if (duels > 0 && !keeper) {
    const pct = ((stats.aerialWon ?? 0) * 100) / duels;
    push(A.heading, typical + (pct - AERIAL_PCT) * AERIAL_PER_POINT, duels / (duels + STAT_HALF_DUELS));
  }
  return out;
}
