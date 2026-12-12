/**
 * Transfer pazarının çekirdeği: istenen bedel, transferin ve kiralamanın uygulanması, serbest bırakma,
 * ön anlaşmaların tamamlanması. Kimin neyi neden yaptığı (YZ kararları, kullanıcı komutları) burada değil
 * `ai.ts` ve `offers.ts` içindedir.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { fromYmd } from '../core/gameDate';
import { wageBill } from '../finance/finance';
import { earn, L, spend } from '../finance/ledger';
import { EXTERNAL_OWNER, type Club, type ContractTerms, type DealTerms, type GameState, type Player, type TransferKind } from '../model/state';
import { pushDeal } from '../player/deals';
import { changeFederation } from '../player/discipline';
import { groupOf as groupOfPlayer, rankInSquad } from '../player/groups';
import { roundMoney, valueOf } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { playerOf, removePlayers, squadOf } from '../world/lookup';
import { packNation } from '../world/pack';
import { makeContract, standardTerms } from './contract';
import { cashDeal, dropClauses, paySellOn, settleDeal } from './deal';
import { ownerOf } from './owner';

export { GROUP_MIN, GROUP_OF_POS, GROUP_TARGET, groupCounts, groupOf } from '../player/groups';
export { contractEnd, isInterested, wageDemandFor } from './contract';
export { contractClubOf, isExternalLoan, ownerOf } from './owner';

const T = BALANCE.transfer;
const E = BALANCE.economy;

export function fullName(p: Player): string {
  return `${p.first} ${p.last}`;
}


/** İstenen bedelin bir bileşeni: anahtar (ekranda açıklanır) ve çarpan. */
export interface AskPart {
  key: 'markup' | 'listed' | 'key' | 'starter' | 'longContract' | 'shortContract';
  factor: number;
}

/**
 * Satıcının istediği bedelin dökümü: piyasa tahmini × satıcı payı × kadrodaki yeri × sözleşmenin kalan süresi.
 * Hepsi herkesin gördüğü bilgidir; gizli potansiyel (PA) bedele girmez, gözlemci fiyattan potansiyel çözemez.
 */
export function askingBreakdown(state: GameState, player: Player): { value: number; parts: AskPart[]; price: number } {
  const owner = ownerOf(player);
  if (owner === null) return { value: player.value, parts: [], price: 0 };
  const parts: AskPart[] = [{ key: 'markup', factor: T.asking }];
  if (player.listed) parts.push({ key: 'listed', factor: T.listedFactor });
  else {
    const rank = rankInSquad(squadOf(state, state.clubs[owner]!), player);
    if (rank < 4) parts.push({ key: 'key', factor: T.keyFactor });
    else if (rank < 11) parts.push({ key: 'starter', factor: E.askStarter });
    const left = player.contract ? player.contract.end - state.today : 0;
    if (left >= E.askLongYears * 365) parts.push({ key: 'longContract', factor: E.askLong });
    else if (left < 365) parts.push({ key: 'shortContract', factor: E.askShort });
  }
  let factor = 1;
  for (const part of parts) factor *= part.factor;
  return { value: player.value, parts, price: roundMoney(player.value * factor) };
}

/** Satıcı kulübün istediği bedel (bkz. `askingBreakdown`). */
export function askingPrice(state: GameState, player: Player): number {
  return askingBreakdown(state, player).price;
}

/** Emsal: ödenen bonservis, oyuncunun mevki grubundaki piyasa çarpanını bedel / tahmin oranına doğru iter. */
function feedHeat(state: GameState, player: Player, fee: number): void {
  if (fee <= 0 || player.value <= 0) return;
  const heat = state.transfers.heat;
  const group = groupOfPlayer(player);
  const ratio = clamp(fee / (player.value * E.feeNorm), 0.5, 2);
  heat[group] = clamp(heat[group]! * (1 + E.heatAlpha * (ratio - 1)), E.heatRange[0]!, E.heatRange[1]!);
}

/** Emsal çarpanları haftada bir 1'e doğru geri çekilir. */
export function coolHeat(state: GameState): void {
  const heat = state.transfers.heat;
  for (let g = 0; g < heat.length; g++) heat[g] = heat[g]! + E.heatBack * (1 - heat[g]!);
}

function removeFromSquad(club: Club, playerId: number): void {
  club.squad = club.squad.filter((id) => id !== playerId);
  const t = club.tactic;
  for (const slot of t.slots) if (slot.player === playerId) slot.player = null;
  t.bench = t.bench.filter((id) => id !== playerId);
  if (t.pens === playerId) t.pens = null;
  if (t.freeKicks === playerId) t.freeKicks = null;
  if (t.corners === playerId) t.corners = null;
  if (t.captain === playerId) t.captain = null;
}

/** Oyuncuyu kulübünün taktiğinden ve kadrosundan çıkarır; kiralıksa kiralama da biter. */
export function detachFromClub(state: GameState, player: Player): void {
  if (player.clubId === null) return;
  removeFromSquad(state.clubs[player.clubId]!, player.id);
  if (player.loan) {
    const owner = state.clubs[player.loan.from];
    if (owner) owner.loanedOut = owner.loanedOut.filter((id) => id !== player.id);
    player.loan = null;
  }
  player.clubId = null;
  player.promise = null;
  player.wantAway = false;
  player.talked = 0;
}

function record(
  state: GameState, player: Player, from: number | null, to: number | null, fee: number, kind: TransferKind, value = player.value,
  terms?: DealTerms,
): void {
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from, to, fee, kind });
  if (kind === 'transfer' || kind === 'free' || kind === 'loan') pushDeal(state, player, from, to, fee, kind, value, kind === 'transfer' ? terms : undefined);
  if (kind === 'transfer' && fee >= BALANCE.news.feeMin && from !== null && to !== null) {
    addNews(state, 'news.transfer', { player: fullName(player), from: state.clubs[from]!.name, to: state.clubs[to]!.name, fee }, { t: 'player', id: player.id });
  }
}

export function closeOffersFor(state: GameState, playerId: number, except = -1): void {
  for (const offer of state.transfers.offers) {
    if (offer.player === playerId && offer.id !== except && (offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed')) {
      offer.status = 'withdrawn';
    }
  }
}

/** Transferi gerçekleştirir: para el değiştirir, oyuncu yeni kulübüne ve yeni sözleşmesine geçer. */
export function executeTransfer(state: GameState, player: Player, to: Club, deal: DealTerms, terms: ContractTerms): void {
  // Kiralık oyuncu (satın alma opsiyonu) önce sahibine döner, satış oradan yapılır. Sahibi dünyada değilse bedel
  // dünyadan çıkar: alıcı öder, hiçbir yüklü kulüp tahsil etmez.
  let abroad = 0;
  if (player.loan?.from === EXTERNAL_OWNER) {
    abroad = Math.round(deal.fee + deal.later);
    detachFromClub(state, player);
    if (abroad > 0) spend(to, L.purchases, abroad);
  } else if (player.loan) endLoan(state, player, false);
  const fromId = player.clubId;
  const user = state.user.clubId;
  const total = fromId === null ? abroad : deal.fee + deal.later;
  const estimate = player.value;
  if (fromId !== null) feedHeat(state, player, total);
  if (fromId !== null) {
    detachFromClub(state, player);
    paySellOn(state, player.id, fromId, total);
    dropClauses(state, player.id, fromId);
    settleDeal(state, player, to.id, fromId, deal);
    // Krizdeki kulübün maaş bütçesi yükün altında kalır (bkz. finance.ts `setBudgets`): sezon içindeki zorunlu satış
    // yükü düşürünce bütçe de yeni yükün `crisisWage` payına iner, satışın boşalttığı maaş yeni yük olarak alınamaz.
    const seller = state.clubs[fromId]!;
    if (seller.fin.stress === 2) {
      seller.fin.wageBudget = Math.min(seller.fin.wageBudget, roundMoney(wageBill(state, seller) * BALANCE.finance.crisisWage));
    }
  } else {
    dropClauses(state, player.id, null);
  }
  player.clubId = to.id;
  to.squad.push(player.id);
  changeFederation(state, player, fromId, to.id);
  player.contract = makeContract(state, terms);
  if (terms.signing > 0) spend(to, L.signing, Math.round(terms.signing));
  player.joined = state.today;
  player.listed = false;
  player.forLoan = false;
  player.pre = null;
  player.promise = null;
  player.wantAway = false;
  player.talked = 0;
  player.morale = Math.max(player.morale, 65);
  player.value = valueOf(state, player);
  record(state, player, fromId, to.id, total, fromId === null && abroad === 0 ? 'free' : 'transfer', estimate, deal);
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  if (fromId === user) {
    addInboxItem(state, 'inbox.playerSold', { player: fullName(player), club: to.name, fee: total }, { t: 'club', id: to.id });
  } else if (to.id === user) {
    addInboxItem(state, 'inbox.playerSigned', { player: fullName(player), fee: total }, { t: 'player', id: player.id });
  }
}

/** Oyuncu kendi kulübüyle yeni sözleşme imzalar. */
export function signRenewal(state: GameState, player: Player, club: Club, terms: ContractTerms): void {
  const secondHalf = state.today > fromYmd(state.season + 1, 1, 1);
  player.contract = makeContract(state, terms, secondHalf ? 1 : 0);
  if (terms.signing > 0) spend(club, L.signing, Math.round(terms.signing));
  player.pre = null;
  player.morale = Math.min(100, player.morale + 5);
  player.value = valueOf(state, player);
}

/** Oyuncuyu serbest bırakır (sözleşme feshi ya da sözleşme bitimi). */
export function releasePlayer(state: GameState, player: Player, kind: TransferKind = 'release'): void {
  if (player.loan) endLoan(state, player, false);
  const fromId = player.clubId;
  detachFromClub(state, player);
  dropClauses(state, player.id, null);
  player.contract = null;
  player.joined = state.today;
  player.listed = false;
  player.forLoan = false;
  player.value = valueOf(state, player);
  record(state, player, fromId, null, 0, kind);
  closeOffersFor(state, player.id);
}

export function isWindowOpen(state: GameState): boolean {
  return state.transfers.window !== 0;
}

// ---------------------------------------------------------------------------------------------
// Kiralama

/** Kulübün kiraladığı (gelen) oyuncu sayısı. */
export function loansIn(state: GameState, club: Club): number {
  let n = 0;
  for (const p of squadOf(state, club)) if (p.loan) n++;
  return n;
}

/** Oyuncuyu sezon sonuna kadar `to` kulübüne kiralar. Sözleşmesi sahibinde kalır; maaş paylaşılır. */
export function startLoan(state: GameState, player: Player, to: Club, deal: DealTerms): void {
  const from = state.clubs[player.clubId!]!;
  const user = state.user.clubId;
  removeFromSquad(from, player.id);
  from.loanedOut.push(player.id);
  player.clubId = to.id;
  to.squad.push(player.id);
  changeFederation(state, player, from.id, to.id);
  player.loan = { from: from.id, owner: null, until: fromYmd(state.season + 1, 6, 30), share: deal.share, option: Math.round(deal.option) };
  if (deal.fee > 0) {
    spend(to, L.purchases, deal.fee);
    earn(from, L.sales, deal.fee);
  }
  player.listed = false;
  player.forLoan = false;
  record(state, player, from.id, to.id, deal.fee, 'loan');
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  if (from.id === user) {
    addInboxItem(state, 'inbox.loanedOut', { player: fullName(player), club: to.name }, { t: 'club', id: to.id });
  } else if (to.id === user) {
    addInboxItem(state, 'inbox.loanedIn', { player: fullName(player), club: from.name }, { t: 'player', id: player.id });
  }
}

/** Kiralamayı bitirir: oyuncu sahibi kulübe döner. */
export function endLoan(state: GameState, player: Player, withRecord = true): void {
  if (!player.loan || player.clubId === null) return;
  const borrower = state.clubs[player.clubId]!;
  if (player.loan.from === EXTERNAL_OWNER) {
    // Sahibi dünyada değil: oyuncu sahibine döner, yani dünyadan ayrılır (serbest kalmaz, kiralayanın oyuncusu olmaz).
    const name = player.loan.owner;
    detachFromClub(state, player);
    dropClauses(state, player.id, null);
    closeOffersFor(state, player.id);
    state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
    if (withRecord) {
      state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: borrower.id, to: null, fee: 0, kind: 'loanEnd' });
      if (borrower.id === state.user.clubId) {
        addInboxItem(state, name === null ? 'inbox.loanReturnedAbroad' : 'inbox.loanReturnedOwner', { player: fullName(player), club: name ?? '' });
      }
    }
    removePlayers(state, new Set([player.id]));
    return;
  }
  const owner = state.clubs[player.loan.from]!;
  removeFromSquad(borrower, player.id);
  owner.loanedOut = owner.loanedOut.filter((id) => id !== player.id);
  player.clubId = owner.id;
  owner.squad.push(player.id);
  changeFederation(state, player, borrower.id, owner.id);
  player.loan = null;
  if (!withRecord) return;
  record(state, player, borrower.id, owner.id, 0, 'loanEnd');
  const user = state.user.clubId;
  if (owner.id === user || borrower.id === user) {
    addInboxItem(state, 'inbox.loanReturned', { player: fullName(player), club: owner.id === user ? borrower.name : owner.name }, { t: 'player', id: player.id });
  }
}

/**
 * Süresi dolan kiralamalar biter. YZ kulübü, kadrosuna yerleşmiş ve karşılayabildiği oyuncunun satın
 * alma opsiyonunu kullanır; kullanıcı opsiyonu süre dolmadan kendisi kullanmalıdır.
 */
export function returnLoans(state: GameState): void {
  // Önce toplanır: sahibi dünyada olmayan kiralık dönerken oyuncu listesinden çıkar, liste gezilirken değişmemeli.
  const due = state.players.filter((p) => p.loan !== null && p.loan.until < state.today && p.clubId !== null);
  for (const p of due) {
    if (!p.loan || p.clubId === null) continue;
    const borrower = state.clubs[p.clubId]!;
    const option = p.loan.option;
    if (option > 0 && borrower.id !== state.user.clubId && option <= Math.min(borrower.fin.transferBudget, borrower.fin.balance)) {
      if (rankInSquad(squadOf(state, borrower), p) < 14) {
        executeTransfer(state, p, borrower, cashDeal(option), standardTerms(state, p, borrower, 3));
        continue;
      }
    }
    endLoan(state, p);
  }
}

/** Sözleşmesi biten ve ön anlaşması olan oyuncu yeni kulübüne geçer. */
export function completePreContract(state: GameState, player: Player): boolean {
  const pre = player.pre;
  if (!pre) return false;
  const club = state.clubs[pre.club];
  player.pre = null;
  // Yabancı sınırı dolduysa ön anlaşma düşer (oyuncu sözleşmesi biten herkes gibi işlem görür).
  if (!club || !hasForeignRoom(state, club, player)) return false;
  const fromId = player.clubId;
  if (fromId !== null) {
    detachFromClub(state, player);
    dropClauses(state, player.id, null);
    player.contract = null;
    if (fromId === state.user.clubId) {
      addInboxItem(state, 'inbox.preContractLeft', { player: fullName(player), club: club.name }, { t: 'club', id: club.id });
    }
  }
  executeTransfer(state, player, club, cashDeal(0), pre.terms);
  return true;
}

/** Ülkenin kulüp başına yabancı oyuncu sınırı (0 = sınır yok). */
export function foreignLimit(state: GameState, club: Club): number {
  return packNation(state, club.nation).foreignLimit;
}

/** Kulübün kadrosundaki yabancı (kulübün ülkesinden olmayan) oyuncu sayısı; kiralık gelenler dahil. */
export function foreignCount(state: GameState, club: Club): number {
  let count = 0;
  for (const p of squadOf(state, club)) if (p.nation !== club.nation) count++;
  return count;
}

/** Oyuncu bu kulübe yabancı sınırına takılmadan katılabilir mi. */
export function hasForeignRoom(state: GameState, club: Club, player: Player): boolean {
  if (player.nation === club.nation || player.clubId === club.id) return true;
  const limit = foreignLimit(state, club);
  if (limit === 0) return true;
  // Kiradaki kendi yabancıları da yer tutar: döndüklerinde sınır aşılmasın.
  let away = 0;
  for (const id of club.loanedOut) if (playerOf(state, id).nation !== club.nation) away++;
  return foreignCount(state, club) + away < limit;
}

