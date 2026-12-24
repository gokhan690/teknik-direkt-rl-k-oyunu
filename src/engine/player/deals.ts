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

/**
 * YZ pazarının bekleme kuralları için kulüpte geçen gün (yeni gelen oyuncu hemen satılmaz, kiralanmaz): en erken kariyerin
 * başından sayılır. Başlangıç kadrosunun geçmişe yayılan katılım günü (`world/joinDay.ts`) ilk yaz pazarını açmaz: ilk
 * dönem bilerek sakindir, başlangıç kadroları yazın hareketlerini zaten içerir (ölçüm, güncel kadro, 306 kulüp: ilk yaz
 * YZ bonservisi 42, bu kural olmadan 895).
 */
export function marketTenure(state: GameState, p: Player): number {
  return state.today - Math.max(p.joined, state.meta.startDay);
}

/**
 * Oyuncunun formasını giydiği kulübe geldiği gün: kiralıkta kiralamanın başladığı gün (`joined` sahibi kulübün günüdür ve kira
 * bitince yine geçerlidir), diğerlerinde `joined`. Uyum, yeni ülkeye alışma ve "yeni gelen" sayımı bunu okur.
 */
export function arrivedOn(p: Player): number {
  if (p.loan === null || p.deals.length === 0) return p.joined;
  const last = p.deals[p.deals.length - 1]!;
  return last.kind === 'loan' && last.to === p.clubId && last.day > p.joined ? last.day : p.joined;
}
