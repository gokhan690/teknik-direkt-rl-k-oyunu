/** Oyuncunun kariyer işlem kaydı: gerçekleşen her kulüp değişikliği, o günkü piyasa tahminiyle birlikte saklanır. */

import { MAX_PLAYER_DEALS, type GameState, type Player, type TransferKind } from '../model/state';

export function pushDeal(state: GameState, player: Player, from: number | null, to: number | null, fee: number, kind: TransferKind, value = player.value): void {
  player.deals.push({ day: state.today, from, to, fee, kind, value });
  if (player.deals.length > MAX_PLAYER_DEALS) player.deals.splice(0, player.deals.length - MAX_PLAYER_DEALS);
}
