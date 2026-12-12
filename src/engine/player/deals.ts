/** Oyuncunun kariyer işlem kaydı: gerçekleşen her kulüp değişikliği, o günkü piyasa tahminiyle birlikte saklanır. */

import { MAX_PLAYER_DEALS, type DealTerms, type GameState, type Player, type TransferKind } from '../model/state';

/**
 * `terms` verilirse (bonservisli transfer) anlaşmanın kalemleri ayrı ayrı saklanır: taksitli tutar `fee` toplamının
 * içindedir; maç bonusu ve sonraki satış payı koşulludur, toplamın dışındadır.
 */
export function pushDeal(
  state: GameState, player: Player, from: number | null, to: number | null, fee: number, kind: TransferKind, value = player.value,
  terms?: DealTerms,
): void {
  player.deals.push({
    day: state.today, from, to, fee, kind, value,
    later: terms?.later ?? 0, months: terms && terms.later > 0 ? terms.months : 0, bonus: terms?.bonus ?? 0, sellOn: terms?.sellOn ?? 0,
  });
  if (player.deals.length > MAX_PLAYER_DEALS) player.deals.splice(0, player.deals.length - MAX_PLAYER_DEALS);
}
