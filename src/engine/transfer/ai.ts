/**
 * YZ kulüplerinin transfer mantığı: kadro ihtiyacı analizi, aday tarama ve alım, fazlalıkların satış
 * listesine konması, gençlerin kiralık gönderilmesi, sözleşmesi bitenlerle ön anlaşma ve kullanıcının
 * oyuncularına teklifler. Bütçe disiplini: kulüp transfer bütçesini, kasasını ve maaş bütçesini aşmaz.
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { wageBill } from '../finance/finance';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { GROUP_COUNT, GROUP_MIN, GROUP_TARGET, groupCounts, groupOf, rankInSquad } from '../player/groups';
import { roundMoney } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { squadOf } from '../world/lookup';
import { isInterested, standardTerms, wageDemandFor } from './contract';
import { budgetCost, cashDeal, extrasValue } from './deal';
import {
  askingPrice, executeTransfer, fullName, hasForeignRoom, isWindowOpen, loansIn, releasePlayer, startLoan,
} from './market';
import { resolveOffers } from './offers';

const T = BALANCE.transfer;

export function squadAverage(squad: readonly Player[]): number {
  if (squad.length === 0) return 0;
  const top = [...squad].sort((a, b) => b.ca - a.ca).slice(0, 16);
  return top.reduce((s, p) => s + p.ca, 0) / top.length;
}

/** Kulübün harcayabileceği para: transfer bütçesi, kasadaki parayı aşamaz. */
export function spendable(club: Club): number {
  return Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));
}

export interface SquadNeed {
  /** Mevki grubu; ihtiyaç yoksa −1. */
  group: number;
  /** Hedef sayının altında mı (yoksa kalite takviyesi). */
  shortage: boolean;
  /** Adayın en az yeteneği. */
  minCa: number;
}

/** Kadro ihtiyacı: önce sayıca en eksik grup; eksik yoksa (bazen) rastgele bir grupta kalite takviyesi. */
export function squadNeed(rng: Rng, squad: readonly Player[]): SquadNeed {
  const counts = groupCounts(squad);
  let group = -1;
  let worst = 0;
  for (let g = 0; g < GROUP_COUNT; g++) {
    const deficit = GROUP_TARGET[g]! - counts[g]!;
    if (deficit > worst || (deficit === worst && deficit > 0 && rng.float() < 0.5)) {
      worst = deficit;
      group = g;
    }
  }
  const average = squadAverage(squad);
  if (group >= 0) return { group, shortage: true, minCa: average - 12 };
  if (rng.float() < 0.35) return { group: -1, shortage: false, minCa: 0 };
  group = rng.int(0, GROUP_COUNT - 1);
  let bestInGroup = 0;
  for (const p of squad) if (groupOf(p) === group) bestInGroup = Math.max(bestInGroup, p.ca);
  return { group, shortage: false, minCa: Math.max(average - 2, bestInGroup - 4) };
}

/** Satıcı bu oyuncuyu verebilir mi (kadro ve mevki grubu asgarisi). */
function canSell(state: GameState, player: Player): boolean {
  if (player.clubId === null) return true;
  const seller = state.clubs[player.clubId]!;
  const squad = squadOf(state, seller);
  if (squad.length <= T.squadMin) return false;
  const group = groupOf(player);
  return groupCounts(squad)[group]! > GROUP_MIN[group]!;
}

/** YZ alıcının satıcıya önereceği şartlar: çoğunlukla peşin; genç oyuncuda satış payı, dar bütçede taksit. */
function aiDeal(rng: Rng, buyer: Club, seller: Club, player: Player, price: number, age: number, budget: number): DealTerms | null {
  let terms = cashDeal(price);
  if (age <= 23 && seller.rep < buyer.rep * 0.9 && rng.float() < 0.5) {
    const sellOn = rng.int(1, 2) * 10;
    terms = { ...terms, sellOn };
    terms.fee = roundMoney(Math.max(price * T.minUpfront, price - extrasValue(terms, player.value)));
  }
  if (budgetCost(terms) <= budget) return terms;
  // Peşin ödeyemiyorsa yarısını bir yıla yayar (satıcı vadeli parayı daha değersiz sayar).
  const later = roundMoney((terms.fee * 0.5) / T.laterWorth[0]);
  terms = { ...terms, fee: roundMoney(terms.fee * 0.5), later, months: 12 };
  return budgetCost(terms) <= budget ? terms : null;
}

/** Kulübün ihtiyacını karşılayacak en iyi adayı bulur ve alımı gerçekleştirir. */
function aiBuy(state: GameState, rng: Rng, club: Club): boolean {
  const squad = squadOf(state, club);
  if (squad.length >= T.squadMax) return false;
  const need = squadNeed(rng, squad);
  if (need.group < 0) return false;
  const wageRoom = Math.max(0, club.fin.wageBudget - wageBill(state, club));
  const budget = spendable(club);

  let best: Player | null = null;
  let bestScore = -1e9;
  let bestPrice = 0;
  const pool = state.players;
  for (let n = 0; n < T.sample; n++) {
    const p = pool[rng.int(0, pool.length - 1)]!;
    if (p.clubId === club.id || p.loan !== null || p.pre !== null || p.ca < need.minCa || groupOf(p) !== need.group) continue;
    if (p.injury !== null && p.injury.until - state.today > 30) continue;
    const age = ageOn(p.birth, state.today);
    if (age > 32) continue;
    if (p.clubId === state.user.clubId) continue; // kullanıcıya teklif ayrı yoldan gelir
    if (p.clubId !== null) {
      if (!isWindowOpen(state)) continue;
      if (state.today - p.joined < 120) continue;
      if (!canSell(state, p)) continue;
    }
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) continue;
    const price = askingPrice(state, p);
    if (price * 0.5 > budget) continue;
    if (wageDemandFor(state, p, club) > wageRoom) continue;
    const score = p.ca + (age <= 23 ? (p.pa - p.ca) * 0.3 : 0) - (budget > 0 ? (price / budget) * 6 : 0) - (age >= 30 ? (age - 29) * 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestPrice = price;
    }
  }
  if (!best) return false;
  const age = ageOn(best.birth, state.today);
  const years = age >= 30 ? rng.int(1, 2) : rng.int(2, 4);
  const terms = standardTerms(state, best, club, years);
  if (best.clubId === null) {
    executeTransfer(state, best, club, cashDeal(0), terms);
    return true;
  }
  const deal = aiDeal(rng, club, state.clubs[best.clubId]!, best, bestPrice, age, budget);
  if (!deal) return false;
  executeTransfer(state, best, club, deal, terms);
  return true;
}

/** Kadrosu kalabalık kulüp en zayıf fazlalığını satış listesine koyar; çok kalabalıksa serbest bırakır. */
function aiTrim(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMax - 2) return;
  const counts = groupCounts(squad);
  const candidates = squad
    .filter((p) => p.loan === null && counts[groupOf(p)]! > GROUP_TARGET[groupOf(p)]! - 1 && !p.listed)
    .sort((a, b) => a.ca - b.ca || a.id - b.id);
  const target = candidates[0];
  if (!target) return;
  if (squad.length > T.squadMax) releasePlayer(state, target);
  else target.listed = true;
}

/** Bu oyuncu `club` kadrosunda forma şansı bulur mu. */
function wouldPlay(state: GameState, club: Club, player: Player): boolean {
  return rankInSquad(squadOf(state, club), player) < 14;
}

/** Genç ve forma şansı bulamayan oyuncuyu, oynayacağı daha küçük bir kulübe kiralık gönderir. */
function aiLoanOut(state: GameState, rng: Rng, club: Club): boolean {
  if (club.loanedOut.length >= T.loansOut) return false;
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMin + 1) return false;
  const counts = groupCounts(squad);
  let player: Player | null = null;
  for (const p of squad) {
    if (p.loan !== null || p.pre !== null || p.injury !== null || state.today - p.joined < 60) continue;
    if (ageOn(p.birth, state.today) > 22 || p.pa - p.ca < 12) continue;
    if (rankInSquad(squad, p) < 16 || counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]!) continue;
    if (!player || p.pa > player.pa) player = p;
  }
  if (!player) return false;
  const wage = player.contract?.wage ?? 0;
  for (let n = 0; n < 12; n++) {
    const to = state.clubs[rng.int(0, state.clubs.length - 1)]!;
    if (to.id === club.id || to.id === state.user.clubId) continue;
    if (to.rep > club.rep * 0.95 || to.rep < club.rep * 0.4) continue;
    if (to.squad.length >= T.squadMax || loansIn(state, to) >= T.loansIn || !wouldPlay(state, to, player)) continue;
    if (!hasForeignRoom(state, to, player)) continue;
    const share = rng.int(5, 10) * 10;
    if (wageBill(state, to) + Math.round((wage * share) / 100) > to.fin.wageBudget) continue;
    startLoan(state, player, to, { ...cashDeal(0), share });
    return true;
  }
  return false;
}

/** Sözleşmesi sezon sonunda biten oyuncuyla, daha büyük bir kulübün gelecek sezon için ön anlaşması. */
function aiPreContract(state: GameState, rng: Rng, club: Club): boolean {
  const squad = squadOf(state, club);
  const need = squadNeed(rng, squad);
  if (need.group < 0) return false;
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  const userOpen = state.today >= fromYmd(state.season + 1, 3, 1);
  const room = club.fin.wageBudget * 1.05 - wageBill(state, club);
  const pool = state.players;
  for (let n = 0; n < T.sample; n++) {
    const p = pool[rng.int(0, pool.length - 1)]!;
    if (p.clubId === null || p.clubId === club.id || p.loan !== null || p.pre !== null || !p.contract) continue;
    if (p.contract.end > seasonEnd || p.ca < need.minCa || groupOf(p) !== need.group) continue;
    if (p.clubId === state.user.clubId && !userOpen) continue;
    if (ageOn(p.birth, state.today) > 31) continue;
    const current = state.clubs[p.clubId]!;
    if (club.rep < current.rep * 1.05 || !hasForeignRoom(state, club, p)) continue;
    const terms = standardTerms(state, p, club, rng.int(2, 3));
    if (terms.wage > room) continue;
    p.pre = { club: club.id, terms };
    if (p.clubId === state.user.clubId) {
      addInboxItem(state, 'inbox.preContractAgreed', { player: fullName(p), club: club.name }, { t: 'player', id: p.id });
    }
    return true;
  }
  return false;
}

function hasPendingOffer(state: GameState, playerId: number): boolean {
  return state.transfers.offers.some((o) => o.player === playerId && o.status === 'pending');
}

function pushIncoming(state: GameState, offer: Omit<Offer, 'id' | 'counter' | 'rounds' | 'talks' | 'day' | 'status'>): Offer {
  const full: Offer = { ...offer, id: state.transfers.nextOfferId++, counter: null, rounds: 0, talks: null, day: state.today, status: 'pending' };
  state.transfers.offers.push(full);
  return full;
}

/** YZ kulübünün kullanıcının oyuncusuna teklifi (kullanıcı yanıtlar): kiralık listesindekine kiralama, diğerlerine bonservis. */
function aiOfferToUser(state: GameState, rng: Rng, club: Club): boolean {
  const userClub = state.clubs[state.user.clubId]!;
  const squad = squadOf(state, userClub);
  if (squad.length <= 16) return false;
  const mine = squadOf(state, club);
  const average = squadAverage(mine);
  const budget = spendable(club);

  const loanable = squad.filter(
    (p) => p.forLoan && p.loan === null && !hasPendingOffer(state, p.id) && wouldPlay(state, club, p) && hasForeignRoom(state, club, p),
  );
  if (loanable.length > 0 && club.rep < userClub.rep && loansIn(state, club) < T.loansIn && userClub.loanedOut.length < T.loansOut) {
    const player = rng.pick(loanable);
    const share = rng.int(5, 10) * 10;
    if (wageBill(state, club) + Math.round(((player.contract?.wage ?? 0) * share) / 100) <= club.fin.wageBudget) {
      const offer = pushIncoming(state, { kind: 'loan', player: player.id, from: club.id, to: userClub.id, terms: { ...cashDeal(0), share }, contract: null });
      addInboxItem(state, 'inbox.loanOfferReceived', { player: fullName(player), club: club.name, share }, { t: 'offer', id: offer.id });
      return true;
    }
  }

  const candidates = squad.filter((p) => {
    if (p.loan !== null || p.pre !== null || p.ca < average - 6 || ageOn(p.birth, state.today) > 31) return false;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return false;
    if (hasPendingOffer(state, p.id)) return false;
    return p.value * 0.9 <= budget;
  });
  if (candidates.length === 0) return false;
  const player = rng.pick(candidates);
  const total = roundMoney(Math.min(budget, player.value * rng.range(player.listed ? 0.7 : 0.9, 1.35)));
  let terms = cashDeal(total);
  // Bazı kulüpler bedelin bir kısmını taksite yayar.
  if (rng.float() < 0.3) terms = { ...terms, fee: roundMoney(total * 0.6), later: roundMoney(total * 0.45), months: 12 };
  const offer = pushIncoming(state, {
    kind: 'transfer', player: player.id, from: club.id, to: userClub.id, terms, contract: standardTerms(state, player, club, 3),
  });
  addInboxItem(state, 'inbox.offerReceived', { player: fullName(player), club: club.name, fee: terms.fee + terms.later }, { t: 'offer', id: offer.id });
  return true;
}

/**
 * Günlük transfer işlemleri: YZ alımları, kiralamaları, ön anlaşmaları ve kullanıcı tekliflerinin
 * yanıtlanması. Kullanıcının dikkatini gerektiren bir şey olduysa true döner.
 */
export function transferDay(state: GameState): boolean {
  let attention = false;
  const rng = deriveRng(state.meta.seed, 'transfer', state.today);
  const open = isWindowOpen(state);
  const preSeason = state.today >= fromYmd(state.season + 1, 1, 1) && state.today <= fromYmd(state.season + 1, 6, 15);
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    // Dönem dışında yalnızca serbest oyuncu alınır (daha seyrek).
    if (rng.float() >= (open ? T.aiDaily : T.aiDaily * 0.15)) continue;
    if (open && rng.float() < 0.04 && aiOfferToUser(state, rng, club)) {
      attention = true;
      continue;
    }
    aiBuy(state, rng, club);
    aiTrim(state, club);
    if (open && rng.float() < T.aiLoanChance) aiLoanOut(state, rng, club);
    if (preSeason && rng.float() < T.aiPreChance) aiPreContract(state, rng, club);
  }
  if (resolveOffers(state)) attention = true;
  return attention;
}
