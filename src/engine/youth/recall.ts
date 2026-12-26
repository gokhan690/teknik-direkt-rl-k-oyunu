/**
 * Kiradaki kendi oyuncusunu geri çağırma (kullanıcı). Kural rakip kulüplerinkiyle aynıdır (`aiDevelop.ts` `recallReason`):
 * kış transfer dönemi açıkken, oyuncu kiralandığı kulüpte yeterince oynamıyorsa ya da kendi kadronda o mevkide sağlam oyuncu
 * dizilişin istediğinden azsa. Aynı kış kiraya verilen oyuncu yalnız ikinci nedenle döner ve alınan kira bedeli geri ödenir.
 * Kadroda yer olmalıdır.
 */

import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import type { GameState, Player } from '../model/state';
import { isWindowOpen, recallFromLoan, winterLoan } from '../transfer/market';
import { squadPlan } from '../transfer/squadPlan';
import { findPlayer, squadOf } from '../world/lookup';
import { recallReason, type RecallReason } from './aiDevelop';

/** Neden çağrılamıyor: dönem kapalı, bu kış kiraya verildi, oyuncu orada oynuyor (ve kadroda açık yok), kadro dolu. */
export type RecallBlock = 'recallWindow' | 'recallNew' | 'recallPlaying' | 'squadFull';

export interface RecallState {
  reason: RecallReason | null;
  block: RecallBlock | null;
  /** Geri çağrılırsa kiralayan kulübe ödenecek kira bedeli (yalnız aynı kış yapılan kiralamada). */
  refund: number;
}

/** Oyuncunun geri çağrılma durumu; kullanıcının kiraya verdiği oyuncu değilse null. */
export function recallState(state: GameState, p: Player): RecallState | null {
  const club = state.clubs[state.user.clubId]!;
  if (p.loan === null || p.loan.from !== club.id || p.clubId === null || p.clubId === club.id) return null;
  const squad = squadOf(state, club);
  const reason = recallReason(state, p, squadPlan(state, club, squad), squad);
  const refund = winterLoan(state, p)?.fee ?? 0;
  if (!isWindowOpen(state) || state.transfers.window !== 2) return { reason, block: 'recallWindow', refund };
  if (reason === null) return { reason, block: winterLoan(state, p) !== null ? 'recallNew' : 'recallPlaying', refund };
  return { reason, block: squad.length >= BALANCE.transfer.squadMax ? 'squadFull' : null, refund };
}

export function recallLoan(state: GameState, playerId: number): void {
  const p = findPlayer(state, playerId);
  const now = p ? recallState(state, p) : null;
  if (!p || !now) throw new EngineError('game.badCommand', { reason: 'noPlayer' });
  if (now.block !== null) throw new EngineError('game.badCommand', { reason: now.block });
  recallFromLoan(state, p);
}
