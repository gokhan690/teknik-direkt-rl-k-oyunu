/**
 * Mevki puanı ve mevcut yetenek (CA). Hepsi özelliklerin mevki ağırlıklı ortalamasıdır; maç motoru,
 * YZ kadro seçimi, değer ve gelişim aynı fonksiyonları kullanır.
 */

import { BALANCE } from '../balance';
import { ATTR_COUNT, POS_COUNT, POS_MAX, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../model/attrs';

/** Özelliklerin verilen mevki için ağırlıklı ortalaması (10..200). */
export function positionRating(attrs: readonly number[], pos: number): number {
  const w = POS_WEIGHTS[pos]!;
  let sum = 0;
  for (let i = 0; i < ATTR_COUNT; i++) sum += attrs[i]! * w[i]!;
  return sum / POS_WEIGHT_SUMS[pos]!;
}

/** Mevki yatkınlığının (0..20) verim çarpanı. */
export function familiarity(value: number): number {
  const floor = BALANCE.player.familiarityFloor;
  return floor + ((1 - floor) * Math.min(value, POS_MAX)) / POS_MAX;
}

/** Oyuncunun verilen mevkideki etkin puanı: mevki puanı × yatkınlık. */
export function ratingAt(attrs: readonly number[], posFam: readonly number[], pos: number): number {
  return positionRating(attrs, pos) * familiarity(posFam[pos]!);
}

/** En yatkın mevki; eşitlikte mevki puanı yüksek olan. */
export function bestPosition(attrs: readonly number[], posFam: readonly number[]): number {
  let best = 0;
  let bestFam = -1;
  let bestRating = -1;
  for (let p = 0; p < POS_COUNT; p++) {
    const fam = posFam[p]!;
    if (fam < bestFam) continue;
    const rating = positionRating(attrs, p);
    if (fam > bestFam || rating > bestRating) {
      best = p;
      bestFam = fam;
      bestRating = rating;
    }
  }
  return best;
}

/** Doğal sayılan mevkiler (yatkınlık ≥ POS_NATURAL); hiç yoksa en yatkını. */
export function naturalPositions(posFam: readonly number[]): number[] {
  const out: number[] = [];
  for (let p = 0; p < POS_COUNT; p++) if (posFam[p]! >= POS_NATURAL) out.push(p);
  if (out.length === 0) {
    let best = 0;
    for (let p = 1; p < POS_COUNT; p++) if (posFam[p]! > posFam[best]!) best = p;
    out.push(best);
  }
  return out;
}

/** Mevcut yetenek: en iyi doğal mevkideki mevki puanı (1..200). */
export function computeCa(attrs: readonly number[], posFam: readonly number[]): number {
  let best = 0;
  for (const p of naturalPositions(posFam)) best = Math.max(best, positionRating(attrs, p));
  return Math.max(1, Math.min(200, Math.round(best)));
}
