/**
 * Dizilişler. Her diziliş 11 mevki ve her mevkinin sahadaki yatay konumunu (0 sol … 1 sağ) verir.
 * Dizideki sıra kayıt formatının parçasıdır: yeni diziliş yalnızca sona eklenir.
 *
 * Varyant, aynı dizilişin hatlarını başka yerleştirir (ör. 4-3-3'te tek ön libero yerine çift ön libero ya da
 * 10 numara). Varyant 0 her zaman temel yerleşimdir; varyantların sırası da kayıt formatının parçasıdır.
 * Varyant mevki sırasını (indeksleri) korur: aynı indeksteki oyuncu yerinde kalır, yalnızca mevkisi değişir.
 */

import { BALANCE } from '../balance';
import type { Rng } from '../core/rng';
import { P } from '../model/attrs';

export interface FormationSlot {
  pos: number;
  /** Yatay konum: 0 sol çizgi … 1 sağ çizgi. */
  x: number;
}

export interface FormationVariant {
  /** Varyantın türü: 'base' | 'narrow' | 'wide' | 'asym' | 'stagger' | 'ten' | 'double' | 'anchor' | 'flat'. */
  key: string;
  /** Orta saha dizilimi kodu (yalnızca kodla anılan varyantlarda, ör. '6-8-8'). */
  code?: string;
  slots: readonly FormationSlot[];
}

export interface Formation {
  key: string;
  slots: readonly FormationSlot[];
  /** Varyantlar; ilki temel yerleşimdir (`slots` ile aynı). */
  variants: readonly FormationVariant[];
  /**
   * Yerleşimi bu dizilişle aynı ya da neredeyse aynı olan diziliş (FORMATIONS indeksi): fark yalnızca oyuncu
   * sırasından ya da birkaç adımlık yatay konumdan gelir. Görünüm bunu kullanıcıya açıkça söyler.
   */
  twin?: number;
}

const s = (pos: number, x: number): FormationSlot => ({ pos, x });
const GK = s(P.GK, 0.5);
const BACK4 = [s(P.DL, 0.1), s(P.DC, 0.36), s(P.DC, 0.64), s(P.DR, 0.9)];
const BACK3 = [s(P.DC, 0.26), s(P.DC, 0.5), s(P.DC, 0.74)];

const BASE: readonly { key: string; slots: readonly FormationSlot[] }[] = [
  { key: '4-4-2', slots: [GK, ...BACK4, s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-2-3-1', slots: [GK, ...BACK4, s(P.DM, 0.37), s(P.DM, 0.63), s(P.AML, 0.12), s(P.AMC, 0.5), s(P.AMR, 0.88), s(P.ST, 0.5)] },
  { key: '4-3-3', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.32), s(P.MC, 0.68), s(P.AML, 0.12), s(P.AMR, 0.88), s(P.ST, 0.5)] },
  { key: '4-1-4-1', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.ST, 0.5)] },
  { key: '3-5-2', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.WBR, 0.92), s(P.DM, 0.5), s(P.MC, 0.34), s(P.MC, 0.66), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '5-3-2', slots: [GK, s(P.DL, 0.08), ...BACK3, s(P.DR, 0.92), s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-4-1-1', slots: [GK, ...BACK4, s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.AMC, 0.5), s(P.ST, 0.5)] },
  { key: '3-4-3', slots: [GK, ...BACK3, s(P.ML, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.92), s(P.AML, 0.18), s(P.AMR, 0.82), s(P.ST, 0.5)] },
  { key: '4-3-1-2', slots: [GK, ...BACK4, s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-1-2-1-2', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.3), s(P.MC, 0.7), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-2-2-2', slots: [GK, ...BACK4, s(P.DM, 0.37), s(P.DM, 0.63), s(P.AML, 0.22), s(P.AMR, 0.78), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-3-2-1', slots: [GK, ...BACK4, s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.AMC, 0.36), s(P.AMC, 0.64), s(P.ST, 0.5)] },
  { key: '4-5-1', slots: [GK, ...BACK4, s(P.ML, 0.08), s(P.MC, 0.3), s(P.MC, 0.5), s(P.MC, 0.7), s(P.MR, 0.92), s(P.ST, 0.5)] },
  { key: '4-1-2-3', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.34), s(P.MC, 0.66), s(P.AML, 0.14), s(P.ST, 0.5), s(P.AMR, 0.86)] },
  { key: '4-2-4', slots: [GK, ...BACK4, s(P.MC, 0.37), s(P.MC, 0.63), s(P.AML, 0.1), s(P.AMR, 0.9), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-1-3-2', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.ML, 0.14), s(P.MC, 0.5), s(P.MR, 0.86), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '3-4-2-1', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.WBR, 0.92), s(P.AMC, 0.36), s(P.AMC, 0.64), s(P.ST, 0.5)] },
  { key: '3-4-1-2', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.WBR, 0.92), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '3-1-4-2', slots: [GK, ...BACK3, s(P.DM, 0.5), s(P.ML, 0.08), s(P.MC, 0.36), s(P.MC, 0.64), s(P.MR, 0.92), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '5-4-1', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.ML, 0.14), s(P.MC, 0.38), s(P.MC, 0.62), s(P.MR, 0.86), s(P.ST, 0.5)] },
  { key: '5-2-3', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.MC, 0.37), s(P.MC, 0.63), s(P.AML, 0.18), s(P.AMR, 0.82), s(P.ST, 0.5)] },
  { key: '5-2-1-2', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.MC, 0.37), s(P.MC, 0.63), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
];

/** Varyant tanımı: tür, (varsa) kod ve temel yerleşimden farklı olan mevkiler (indeks → yeni mevki ve konum). */
type Patch = readonly [key: string, change: Readonly<Record<number, FormationSlot>>, code?: string];

/**
 * Dizilişlerin varyantları (FORMATIONS sırasıyla). Hiçbir varyant başka bir dizilişin ya da varyantın mevki
 * kümesini tekrarlamaz (bkz. tactics.test.ts). Dar varyantta kenar oyuncuları iç koridora, geniş varyantta
 * çizgiye yerleşir; "anchor" merkezdeki orta sahayı ön liberoya, "double" tek ön liberoyu çifte çevirir.
 */
const VARIANTS: readonly (readonly Patch[])[] = [
  /* 4-4-2 */ [['narrow', { 5: s(P.ML, 0.22), 8: s(P.MR, 0.78) }], ['asym', { 5: s(P.AML, 0.12) }]],
  /* 4-2-3-1 */ [['narrow', { 7: s(P.AML, 0.26), 9: s(P.AMR, 0.74) }], ['stagger', { 5: s(P.DM, 0.42), 6: s(P.MC, 0.6) }]],
  /* 4-3-3 */ [
    ['ten', { 5: s(P.AMC, 0.5), 6: s(P.MC, 0.36), 7: s(P.MC, 0.64) }, '8-8-10'],
    ['double', { 5: s(P.DM, 0.62), 6: s(P.DM, 0.38), 7: s(P.MC, 0.5) }, '6-6-8'],
  ],
  /* 4-1-4-1 */ [['narrow', { 6: s(P.ML, 0.22), 9: s(P.MR, 0.78) }]],
  /* 3-5-2 */ [['double', { 6: s(P.DM, 0.62), 7: s(P.DM, 0.38), 8: s(P.MC, 0.5) }]],
  /* 5-3-2 */ [['anchor', { 7: s(P.DM, 0.5) }]],
  /* 4-4-1-1 */ [['narrow', { 5: s(P.ML, 0.22), 8: s(P.MR, 0.78) }]],
  /* 3-4-3 */ [['narrow', { 8: s(P.AML, 0.32), 9: s(P.AMR, 0.68) }]],
  /* 4-3-1-2 */ [['wide', { 5: s(P.MC, 0.16), 7: s(P.MC, 0.84) }]],
  /* 4-1-2-1-2 */ [['wide', { 6: s(P.ML, 0.14), 7: s(P.MR, 0.86) }]],
  /* 4-2-2-2 */ [['wide', { 7: s(P.AML, 0.1), 8: s(P.AMR, 0.9) }]],
  /* 4-3-2-1 */ [['anchor', { 6: s(P.DM, 0.5) }]],
  /* 4-5-1 */ [['narrow', { 5: s(P.ML, 0.2), 9: s(P.MR, 0.8) }]],
  /* 4-1-2-3 */ [['narrow', { 8: s(P.AML, 0.28), 10: s(P.AMR, 0.72) }]],
  /* 4-2-4 */ [['narrow', { 7: s(P.AML, 0.22), 8: s(P.AMR, 0.78) }]],
  /* 4-1-3-2 */ [['narrow', { 6: s(P.ML, 0.27), 8: s(P.MR, 0.73) }]],
  /* 3-4-2-1 */ [['anchor', { 5: s(P.DM, 0.42), 6: s(P.MC, 0.6) }]],
  /* 3-4-1-2 */ [['anchor', { 5: s(P.DM, 0.42), 6: s(P.MC, 0.6) }]],
  /* 3-1-4-2 */ [['narrow', { 5: s(P.ML, 0.2), 8: s(P.MR, 0.8) }]],
  /* 5-4-1 */ [['narrow', { 6: s(P.ML, 0.27), 9: s(P.MR, 0.73) }]],
  /* 5-2-3 */ [['narrow', { 8: s(P.AML, 0.32), 9: s(P.AMR, 0.68) }]],
  /* 5-2-1-2 */ [['flat', { 6: s(P.MC, 0.3), 7: s(P.MC, 0.7), 8: s(P.MC, 0.5) }]],
];

/** Yerleşimi başka bir dizilişle aynı olanlar: 4-1-2-3 ≈ 4-3-3, 5-2-1-2 ≈ 3-4-1-2 (ve tersleri). */
const TWINS: Readonly<Record<number, number>> = { 13: 2, 2: 13, 21: 17, 17: 21 };

export const FORMATIONS: readonly Formation[] = BASE.map((f, index) => ({
  key: f.key,
  slots: f.slots,
  variants: [
    { key: 'base', slots: f.slots, ...(index === 2 ? { code: '6-8-8' } : {}) },
    ...VARIANTS[index]!.map(([key, change, code]): FormationVariant => ({
      key,
      ...(code ? { code } : {}),
      slots: f.slots.map((slot, i) => change[i] ?? slot),
    })),
  ],
  ...(TWINS[index] !== undefined ? { twin: TWINS[index] } : {}),
}));

export const FORMATION_COUNT = FORMATIONS.length;

/** Taktiğin yerleşimi: dizilişin seçili varyantındaki 11 mevki (geçersiz varyantta temel yerleşim). */
export function layoutOf(tactic: { formation: number; variant?: number }): readonly FormationSlot[] {
  const formation = FORMATIONS[tactic.formation]!;
  return (formation.variants[tactic.variant ?? 0] ?? formation.variants[0]!).slots;
}

/**
 * Varyantın mevkiye yazdığı hareket talimatı: `[hareket alanı (TacticSlot.mv indeksi), değer]` ya da yoksa `null`.
 *
 * Mevkileri değiştiren varyantlar (ön libero, 10 numara, kenar orta saha…) rolünü yeni mevkiden alır. "Dar" ve
 * "geniş" varyantlarda ise mevki aynı kalır, oyuncu yalnızca yana kayar; bu varyantların sahadaki karşılığı kayan
 * oyuncunun hareketidir:
 *  - dar: kayan kenar oyuncusu içe kat eder (genişlik 0); o yanda genişliği arkasındaki bek, kanat beki ya da kenar
 *    orta saha verir. Arkasında genişlik verecek kimse yoksa (3-1-4-2) genişlik onda kalır, top rakipteyken geri
 *    üçlünün yanına iner (geri dönüş 2).
 *  - geniş: kayan oyuncu çizgiye açılır (genişlik 2).
 * Hem varsayılan taktik (`slotsFor`) hem altı hazır plan (`buildPlan`) bu kuralı uygular; temel yerleşimde etkisi yoktur.
 */
export function variantMove(formation: number, variant: number, slot: number): readonly [index: number, value: number] | null {
  const family = FORMATIONS[formation];
  const chosen = family?.variants[variant];
  if (!family || !chosen || variant === 0 || (chosen.key !== 'narrow' && chosen.key !== 'wide')) return null;
  const moved = (i: number): boolean => chosen.slots[i]!.pos === family.slots[i]!.pos && chosen.slots[i]!.x !== family.slots[i]!.x;
  if (!moved(slot)) return null;
  if (chosen.key === 'wide') return [1, 2];
  const left = chosen.slots[slot]!.x < 0.5;
  for (let i = 1; i < chosen.slots.length; i++) {
    const other = chosen.slots[i]!;
    if (i === slot || moved(i) || other.pos === P.DC || other.x < 0.5 !== left) continue;
    if (Math.abs(other.x - 0.5) >= 0.25) return [1, 0];
  }
  return [2, 2];
}

/** Dizilişin varyant sayısı (temel yerleşim dahil). */
export function variantCount(formation: number): number {
  return FORMATIONS[formation]?.variants.length ?? 0;
}

/** YZ menajerinin tercih ettiği diziliş: yaygın dizilişler daha sık seçilir (`BALANCE.tactics.formationWeight`). */
export function pickFormation(rng: Rng): number {
  return rng.weightedIndex(BALANCE.tactics.formationWeight);
}
