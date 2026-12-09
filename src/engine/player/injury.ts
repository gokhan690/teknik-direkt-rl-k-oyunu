/** Sakatlık türleri. Sıra kayıt formatının parçasıdır; yeni tür sona eklenir. */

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
];

const WEIGHTS = INJURIES.map((i) => i.weight);

export function pickInjuryKind(rng: Rng): number {
  return rng.weightedIndex(WEIGHTS);
}

export function injuryDays(rng: Rng, kind: number): number {
  const injury = INJURIES[kind] ?? INJURIES[0]!;
  return rng.int(injury.min, injury.max);
}
