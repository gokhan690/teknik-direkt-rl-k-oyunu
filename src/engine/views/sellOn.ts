/** Sonraki satış payı görünümleri: oyuncuya bağlı paylar, bu sezon alınıp ödenen tutarlar ve süren maddeler. */

import { fromYmd } from '../core/gameDate';
import type { GameState } from '../model/state';
import { CLAUSE_SELL_ON, PAY, sellOnClauses } from '../transfer/deal';
import { findPlayer } from '../world/lookup';
import { clubRefById, joinName, type ClubRef } from './common';

/** Oyuncunun sonraki satışından pay alacak kulüp; `amount`: verilen satış bedelinde bu payın tutarı (bedel yoksa 0). */
export interface SellOnClauseView {
  club: ClubRef;
  share: number;
  amount: number;
}

/** Süren satış payı maddesi: kullanıcının kulübü payı alacak (`mine`) ya da ödeyecek taraf. */
export interface SellOnOpenView {
  player: number;
  name: string;
  /** Karşı kulüp: alacaklıysak oyuncunun bugünkü kulübü, borçluysak payı alacak eski kulüp. */
  club: ClubRef;
  share: number;
  mine: boolean;
}

export interface SellOnLedgerView {
  received: number;
  paid: number;
  open: SellOnOpenView[];
}

/**
 * Oyuncunun `owner` kulübünden satışında ödenecek paylar; `total`: tartılan satış bedeli, `buyer`: alıcı biliniyorsa kimliği. Payın
 * sahibi oyuncusunu geri alıyorsa pay ödenmez (`transfer/deal.ts paySellOn` ile aynı kural), listeye de girmez.
 */
export function sellOnDues(state: GameState, playerId: number, owner: number, total = 0, buyer: number | null = null): SellOnClauseView[] {
  const out: SellOnClauseView[] = [];
  for (const c of sellOnClauses(state, playerId, owner)) {
    if (c.to === buyer) continue;
    const club = clubRefById(state, c.to);
    if (club) out.push({ club, share: c.share, amount: Math.round((total * c.share) / 100) });
  }
  return out;
}

/** Payın sahibi `buyer` oyuncusunu geri alırsa düşecek payın yüzdesi (payı yoksa 0). */
export function sellOnWaived(state: GameState, playerId: number, owner: number, buyer: number): number {
  return sellOnClauses(state, playerId, owner).find((c) => c.to === buyer)?.share ?? 0;
}

/** Kullanıcının kulübünün satış payı hesabı: bu sezonun ödeme defterinden tutarlar, maddelerden süren paylar. */
export function sellOnLedger(state: GameState): SellOnLedgerView {
  const user = state.user.clubId;
  const from = fromYmd(state.season, 7, 1);
  let received = 0;
  let paid = 0;
  for (const row of state.transfers.book ?? []) {
    if (row.kind !== PAY.sellOn || row.day < from) continue;
    if (row.payee === user) received += row.amount;
    if (row.payer === user) paid += row.amount;
  }
  const open: SellOnOpenView[] = [];
  for (const c of state.transfers.clauses) {
    if (c.kind !== CLAUSE_SELL_ON || (c.to !== user && c.payer !== user)) continue;
    // Rezervdeki oyuncu `players` listesinde değildir ama maddesi sürer.
    const p = findPlayer(state, c.player) ?? state.clubs[c.payer]?.reserve.find((q) => q.id === c.player);
    const club = clubRefById(state, c.to === user ? c.payer : c.to);
    if (p && club) open.push({ player: p.id, name: joinName(p.first, p.last), club, share: c.value, mine: c.to === user });
  }
  open.sort((a, b) => Number(b.mine) - Number(a.mine) || b.share - a.share || a.player - b.player);
  return { received, paid, open };
}
