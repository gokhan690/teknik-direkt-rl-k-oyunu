/**
 * Oyuncu ekranındaki "kulübün istediği" bedelin açıklaması: piyasa tahmini ile istenen bedel ayrı gösterilir, aradaki
 * her çarpan adıyla yazılır. Satıcı yedeğini hazırlayamıyorsa (bkz. transfer/readiness.ts) eklediği pay ve hiç
 * satmayacağı durumlar da buradan okunur; satıcının teklif anındaki kararı `transfer/offers.ts` içindedir ve aynı
 * kuralları uygular.
 */

import { BALANCE } from '../balance';
import type { GameState, Player } from '../model/state';
import { GROUP_MIN, groupCounts, groupOf } from '../player/groups';
import { askingBreakdown, ownerOf, type AskPart } from '../transfer/market';
import { replacementReadiness } from '../transfer/readiness';
import { roundMoney } from '../player/value';
import { squadOf } from '../world/lookup';

const T = BALANCE.transfer;

export interface AskView {
  /** Piyasa tahmini (istenen bedelin tabanı). */
  value: number;
  /** Tahmini istenen bedele çeviren çarpanlar; satıcının yedek payı varsa sonda `cover`. */
  parts: { key: AskPart['key'] | 'cover'; factor: number }[];
  /** Yedek payıyla birlikte bugün istenecek bedel. */
  price: number;
  /** Satılık değil: 'thin' kadrosu vermeye yetmez, 'noCover' dönem kapanırken yerine adam bulamaz; yoksa null. */
  notForSale: 'thin' | 'noCover' | null;
}

export function askView(state: GameState, player: Player): AskView | null {
  const owner = ownerOf(player);
  if (owner === null) return null;
  const seller = state.clubs[owner]!;
  const ask = askingBreakdown(state, player);
  const parts: AskView['parts'] = [...ask.parts];
  const squad = squadOf(state, seller);
  const group = groupOf(player);
  // offers.ts `sellerThin` ile aynı ölçü: kadro ya da mevki grubu bu satışı kaldıramaz.
  const thin = squad.length <= T.squadMin - 2 || groupCounts(squad)[group]! <= GROUP_MIN[group]! - 1;
  let notForSale: AskView['notForSale'] = thin ? 'thin' : null;
  let price = ask.price;
  if (!thin && seller.id !== state.user.clubId) {
    const ready = replacementReadiness(state, seller, player);
    if (ready.level === 2 && ready.daysLeft >= 0 && ready.daysLeft <= T.deadlineDays) notForSale = 'noCover';
    else if (ready.level > 0) {
      const factor = T.coverPremium[ready.level - 1]!;
      parts.push({ key: 'cover', factor });
      price = roundMoney(ask.price * factor);
    }
  }
  return { value: ask.value, parts, price, notForSale };
}
