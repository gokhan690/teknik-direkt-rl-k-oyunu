/** Sakatlık türleri. Sıra kayıt formatının parçasıdır; yeni tür sona eklenir. */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import type { Rng } from '../core/rng';

export interface InjuryKind {
  key: string;
  weight: number;
  /** İyileşme süresi (gün). */
  min: number;
  max: number;
}

export const INJURIES: readonly InjuryKind[] = [
  { key: 'knock', weight: 46, min: 2, max: 6 },
  { key: 'muscleStrain', weight: 17, min: 8, max: 21 },
  { key: 'ankleSprain', weight: 11, min: 10, max: 28 },
  { key: 'hamstring', weight: 8, min: 18, max: 42 },
  { key: 'groin', weight: 5, min: 14, max: 35 },
  { key: 'kneeLigament', weight: 3, min: 45, max: 110 },
  { key: 'fracture', weight: 2, min: 60, max: 120 },
  { key: 'cruciate', weight: 1, min: 180, max: 270 },
  { key: 'concussion', weight: 3, min: 7, max: 14 },
  { key: 'back', weight: 4, min: 7, max: 25 },
  // Hastalık: maçta ya da antrenmanda "sakatlık" olarak seçilmez (ağırlık 0); haftalık ayrı bir olasılıkla gelir.
  { key: 'illness', weight: 0, min: 3, max: 9 },
];

/** Hastalığın tür numarası. Oyuncu oynayamaz; dönüşünde tekrar sakatlanma riski artmaz (bkz. sim/advance.ts). */
export const ILLNESS = 10;

const WEIGHTS = INJURIES.map((i) => i.weight);

export function pickInjuryKind(rng: Rng): number {
  return rng.weightedIndex(WEIGHTS);
}

export function injuryDays(rng: Rng, kind: number): number {
  const injury = INJURIES[kind] ?? INJURIES[0]!;
  return rng.int(injury.min, injury.max);
}

/**
 * Tekrar sakatlanma çarpanı (1 = fazladan risk yok). Sakatlıktan döneli `backDays` günden az olmuş ve maç
 * eksiği olan (maç hazırlığı düşük) oyuncunun riski artar: dönüş gününde ve maç hazırlığı tabandayken en çok
 * `1 + backRisk`. Yorgunluktan gelen risk bundan ayrıdır (kondisyona bakar, bkz. match/engine.ts `fatigueTick`).
 */
export function relapseFactor(back: number, sharp: number, today: number): number {
  const S = BALANCE.sim;
  if (back <= 0 || today < back) return 1;
  const fresh = 1 - (today - back) / S.backDays;
  if (fresh <= 0) return 1;
  const deficit = clamp((100 - sharp) / (100 - S.sharpFloor), 0, 1);
  return 1 + S.backRisk * fresh * deficit;
}
