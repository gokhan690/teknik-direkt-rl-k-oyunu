/**
 * Kulüp politikası: transferde yaşın, potansiyelin ve tecrübenin nasıl tartılacağını belirler. Politika
 * sezon ilerledikçe puan durumundan okunur (düşme hattındaki kulüp bugünü kurtarmaya bakar); sezon başında
 * kulübün ligindeki itibar sırasından kestirilir.
 */

import { BALANCE } from '../balance';
import { positionOf } from '../comp/table';
import type { Club, GameState } from '../model/state';

const P = BALANCE.transfer.policy;

export const POLICY = { survive: 0, steady: 1, develop: 2, win: 3 } as const;
export type Policy = (typeof POLICY)[keyof typeof POLICY];

export function clubPolicy(state: GameState, club: Club): Policy {
  const comp = state.comps[club.comp]!;
  const size = comp.clubs.length;
  const drop = comp.rules.relegated;
  const row = comp.table.find((r) => r.club === club.id);
  if (row && row.p >= P.minPlayed) {
    const pos = positionOf(comp.table, club.id);
    if (drop > 0 && pos > size - drop - P.nearDrop) return POLICY.survive;
    if (pos <= 3) return POLICY.win;
  }
  let stronger = 0;
  for (const id of comp.clubs) if (state.clubs[id]!.rep > club.rep) stronger++;
  if (stronger < Math.max(2, Math.round(size / 4))) return POLICY.win;
  if (drop > 0 && stronger >= size - drop) return POLICY.survive;
  return stronger >= size / 2 ? POLICY.develop : POLICY.steady;
}

/** Yaşa göre önerilecek sözleşme süresinin [en az, en çok] sınırları (V4.1 / P1c-2: en geç `endAge` yaşında biter). */
export function yearsFor(age: number): readonly [number, number] {
  const band = P.years[age >= 33 ? 0 : age >= 30 ? 1 : 2]!;
  // Sözleşme `endAge` yaşından sonraya uzamaz (en az alt sınır kadar).
  return [band[0]!, Math.max(band[0]!, Math.min(band[1]!, P.endAge - age))];
}

/** Aday puanında yaşın payı: politikaya göre yaş indirimi ve tecrübe primi (ret değil, tartı). */
export function ageScore(policy: Policy, age: number): number {
  const from = P.ageFrom[policy]!;
  const penalty = age >= from ? (age - from + 1) * P.agePenalty[policy]! : 0;
  const bonus = age >= 29 ? Math.min(P.experienceCap, (age - 28) * P.experience[policy]!) : 0;
  return bonus - penalty;
}

/** Aday puanında (tahmini) potansiyel farkının ağırlığı; 23 yaş üstünde potansiyele para verilmez. */
export function potentialWeight(policy: Policy, age: number): number {
  return age <= 23 ? P.potential[policy]! : 0;
}
