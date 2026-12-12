/**
 * Kart birikimi ve men cezalarının yarışma düzenine göre kuralları (maç içi kart → ceza çevirisi `stats.ts`
 * içindedir):
 *
 * - Sezon devri: sarı kart birikimi ve sarı birikiminden gelen ceza sezonla biter; kırmızı karttan gelen ve
 *   çekilmemiş ceza aynı kapsamda yeni sezona taşınır.
 * - Federasyon değişimi: lig ve ulusal kupa cezası / birikimi oyuncunun oynadığı ülkeye aittir; başka ülkenin
 *   kulübüne geçen oyuncu orada temiz başlar. Kıta kupası cezası kulüp değişse de sürer.
 * - Kıta kupaları: tek sarılar ön eleme bitince ve çeyrek finalden sonra silinir (ceza değil, birikim).
 */

import { BALANCE } from '../balance';
import type { ClubId, GameState, Player } from '../model/state';
import { findPlayer } from '../world/lookup';
import { DISC_COUNT } from './stats';

const D = BALANCE.discipline;
/** Kıta kupalarının ceza kapsamı (bkz. `stats.ts`). */
const DISC_CONTINENTAL = 2;

/** Sezon devri: birikim sıfırlanır, yalnızca kırmızı karttan kalan ceza taşınır. */
export function carryBans(p: Player): void {
  const next = new Array<number>(DISC_COUNT).fill(0);
  for (let d = 0; d < DISC_COUNT; d++) {
    if (D.carryRed[d]) next[d] = Math.min(p.suspRed[d] ?? 0, p.susp[d] ?? 0);
  }
  p.susp = next;
  p.suspRed = [...next];
  p.yellowAcc = new Array<number>(DISC_COUNT).fill(0);
}

/** Oyuncu kulüp değiştirdi: başka ülkeye gittiyse ulusal kapsamlardaki (lig, ulusal kupa) ceza ve birikim kalkar. */
export function changeFederation(state: GameState, p: Player, from: ClubId | null, to: ClubId): void {
  if (from === null || state.clubs[from]!.nation === state.clubs[to]!.nation) return;
  for (let d = 0; d < DISC_CONTINENTAL; d++) {
    p.susp[d] = 0;
    p.suspRed[d] = 0;
    p.yellowAcc[d] = 0;
  }
}

/** Kıta kupasında tek sarıların silindiği an: ön eleme bitti ya da `wipeAfterTies` eşleşmeli tur tamamlandı. */
export function wipeCupYellows(state: GameState, clubs: readonly ClubId[]): void {
  for (const id of clubs) {
    if (id < 0) continue;
    for (const pid of state.clubs[id]!.squad) {
      const p = findPlayer(state, pid);
      if (p) p.yellowAcc[DISC_CONTINENTAL] = 0;
    }
  }
}

/** Eleme turu bittiğinde (eşleşme sayısı `ties`) kıta kupasında sarılar silinir mi. */
export function wipesAfterRound(ties: number): boolean {
  return ties === D.wipeAfterTies;
}
