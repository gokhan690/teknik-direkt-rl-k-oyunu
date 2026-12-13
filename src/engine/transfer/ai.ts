/**
 * YZ kulüplerinin transfer mantığı: kadro ihtiyacı analizi, aday tarama ve alım, fazlalıkların satış
 * listesine konması, gençlerin kiralık gönderilmesi, sözleşmesi bitenlerle ön anlaşma ve kullanıcının
 * oyuncularına teklifler. Bütçe disiplini: kulüp transfer bütçesini, kasasını ve maaş bütçesini aşmaz.
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { wageBill } from '../finance/finance';
import { sellNeeded } from '../finance/owner';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { GROUP_COUNT, GROUP_MIN, GROUP_TARGET, groupCounts, groupOf, rankInSquad } from '../player/groups';
import { roundMoney, withHeldFixtures } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { findPlayer, squadOf } from '../world/lookup';
import { choose } from './choice';
import { groupTargets, styleFit } from './fit';
import { MEDICAL, medicalOf, medicalPasses } from './medical';
import { isInterested, standardTerms, wageDemandFor } from './contract';
import { cashDeal, extrasValue } from './deal';
import { clubKnowledge, estimatePa, watchKnow } from './insight';
import {
  askingPrice, executeTransfer, fullName, hasForeignRoom, isWindowOpen, loansIn, releasePlayer, startLoan,
} from './market';
import { resolveOffers } from './offers';
import { replacementReadiness, windowDaysLeft } from './readiness';
import { ageScore, clubPolicy, POLICY, potentialWeight, yearsFor, type Policy } from './policy';
import { aiTerms, canBid, canPay, spendable, squadAverage } from './rivals';

export { spendable, squadAverage };

const T = BALANCE.transfer;
const PO = T.policy;

export interface SquadNeed {
  /** Mevki grubu; ihtiyaç yoksa −1. */
  group: number;
  /** Hedef sayının altında mı (yoksa kalite takviyesi). */
  shortage: boolean;
  /** Adayın en az yeteneği. */
  minCa: number;
}

/**
 * Kadro ihtiyacı: önce sayıca en eksik grup; eksik yoksa (bazen) rastgele bir grupta kalite takviyesi. `targets`:
 * hocanın dizilişine göre grup hedefleri (`fit.ts groupTargets`); verilmezse olağan hedefler.
 */
export function squadNeed(rng: Rng, squad: readonly Player[], targets: readonly number[] = GROUP_TARGET): SquadNeed {
  const counts = groupCounts(squad);
  let group = -1;
  let worst = 0;
  for (let g = 0; g < GROUP_COUNT; g++) {
    const deficit = targets[g]! - counts[g]!;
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
function aiDeal(state: GameState, rng: Rng, buyer: Club, seller: Club, player: Player, price: number, age: number): DealTerms | null {
  let terms = cashDeal(price);
  if (age <= 23 && seller.rep < buyer.rep * 0.9 && rng.float() < 0.5) {
    const sellOn = rng.int(1, 2) * 10;
    terms = { ...terms, sellOn };
    terms.fee = roundMoney(Math.max(price * T.minUpfront, price - extrasValue(terms, player.value)));
  }
  if (canPay(state, buyer, terms)) return terms;
  // Peşin ödeyemiyorsa yarısını bir yıla yayar (satıcı vadeli parayı daha değersiz sayar); vade de gelecek
  // bütçelere sığmıyorsa alamaz (bkz. rivals.ts canPay).
  const later = roundMoney((terms.fee * 0.5) / T.laterWorth[0]);
  terms = { ...terms, fee: roundMoney(terms.fee * 0.5), later, months: 12 };
  return canPay(state, buyer, terms) ? terms : null;
}

/** Adayın tartıldığı ihtiyaç bağlamı (aiBuy verir; verilmezse yalnızca oyuncu, bedel ve maaş tartılır). */
export interface CandidateContext {
  /** Kulübün oyuncuyu tanıma düzeyi 0..100 (gözlemci, izleme süresi, lig). */
  know: number;
  /** Kadrodaki o mevki grubunun en iyisinin yeteneği (rol ihtiyacı). */
  best: number;
  /** Mevkide sayıca eksik var mı (kısa vadeli ihtiyaç). */
  shortage: boolean;
  /** Hocanın oyununa uygunluk, CA puanı (`fit.ts styleFit`); verilmezse 0. */
  fit?: number;
}

/**
 * Adayın kulüp gözündeki puanı. Yaş tek başına ret nedeni değildir: bugünkü yetenek, kulübün *tahmin ettiği*
 * potansiyel (gerçeği göremez), politikaya göre yaş tartısı, bedelin bütçeye ve maaşın maaş payına yükü
 * birlikte tartılır. 31 yaşından sonra bedel daha ağır basar (geri satış değeri yoktur). Bağlam verilirse:
 * az tanınan oyuncu riskli sayılır, kalite takviyesinde mevkinin en iyisini geçme payı ödüllenir, şampiyonluk
 * ve kümede kalma kulübü bugünkü yeteneğe ek ağırlık verir ve mevkide sayıca eksiği varsa yaşlı oyuncuyu kısa
 * vadeli çözüm olarak daha az cezalandırır; hocanın oyununa uyan profil (baskı altında pas, koşucu) birkaç puan kazanır.
 */
export function candidateScore(
  state: GameState, club: Club, policy: Policy, p: Player, age: number, price: number, budget: number, wage: number, wageRoom: number,
  ctx?: CandidateContext,
): number {
  const upside = Math.max(0, estimatePa(state, club, p) - p.ca) * potentialWeight(policy, age);
  const priceLoad = budget > 0 ? (price / budget) * (PO.price + (age >= 31 ? PO.oldPrice : 0)) : 0;
  const wageLoad = wageRoom > 0 ? (wage / wageRoom) * PO.wage : 0;
  let agePart = ageScore(policy, age);
  if (!ctx) return p.ca + upside + agePart - priceLoad - wageLoad;
  const shortTerm = ctx.shortage && (policy === POLICY.win || policy === POLICY.survive);
  if (shortTerm && agePart < 0) agePart *= PO.shortTerm;
  const unknown = (1 - Math.max(0, Math.min(100, ctx.know)) / 100) * PO.unknown;
  const upgrade = ctx.shortage ? 0 : Math.min(PO.upgradeCap, Math.max(0, p.ca - ctx.best) * PO.upgrade);
  const now = p.ca * PO.nowWeight[policy]!;
  return p.ca + upside + agePart + upgrade + now + (ctx.fit ?? 0) - unknown - priceLoad - wageLoad;
}

/** Kulübün ihtiyacını karşılayacak en iyi adayı bulur ve alımı gerçekleştirir. */
export function aiBuy(state: GameState, rng: Rng, club: Club): boolean {
  const squad = squadOf(state, club);
  if (squad.length >= T.squadMax) return false;
  const need = squadNeed(rng, squad, groupTargets(club));
  if (need.group < 0) return false;
  const wageRoom = Math.max(0, club.fin.wageBudget - wageBill(state, club));
  const budget = spendable(club);
  const policy = clubPolicy(state, club);
  let bestInGroup = 0;
  for (const p of squad) if (groupOf(p) === need.group) bestInGroup = Math.max(bestInGroup, p.ca);

  let best: Player | null = null;
  let bestScore = -1e9;
  let bestPrice = 0;
  const pool = state.players;
  const consider = (p: Player): void => {
    if (p.clubId === club.id || p.loan !== null || p.pre !== null || p.ca < need.minCa || groupOf(p) !== need.group) return;
    if (p.injury !== null && p.injury.until - state.today > 30) return;
    if (p.clubId === state.user.clubId) return; // kullanıcıya teklif ayrı yoldan gelir
    if (p.clubId !== null) {
      if (!isWindowOpen(state)) return;
      if (state.today - p.joined < 120) return;
      if (!canSell(state, p)) return;
    }
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return;
    const price = askingPrice(state, p);
    if (price * 0.5 > budget) return;
    const wage = wageDemandFor(state, p, club);
    if (wage > wageRoom) return;
    const ctx = { know: clubKnowledge(state, club, p), best: bestInGroup, shortage: need.shortage, fit: styleFit(club, p) };
    const score = candidateScore(state, club, policy, p, ageOn(p.birth, state.today), price, budget, wage, wageRoom, ctx);
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestPrice = price;
    }
  };
  for (let n = 0; n < T.sample; n++) consider(pool[rng.int(0, pool.length - 1)]!);
  // Gözlemcilerin izlediği oyuncular her zaman masadadır.
  for (const w of club.watch) {
    const p = findPlayer(state, w.player);
    if (p) consider(p);
  }
  const target = best as Player | null;
  if (!target) return false;
  if (sellerKeeps(state, target)) return false;
  const age = ageOn(target.birth, state.today);
  const [lo, hi] = yearsFor(age);
  const years = rng.int(lo, hi);

  // Oyuncuyu izleyen başka kulüpler de paketini koyar; oyuncu seçer.
  let buyer = club;
  let terms = aiTerms(state, club, target, years);
  const bids = [{ club: club.id, terms }];
  for (const other of state.clubs) {
    if (bids.length > T.choice.maxRivals || other.id === club.id || watchKnow(other, target.id) <= 0) continue;
    if (!canBid(state, other, target, bestPrice)) continue;
    bids.push({ club: other.id, terms: aiTerms(state, other, target, years) });
  }
  if (bids.length > 1) {
    const pick = bids[choose(state, target, bids).winner]!;
    buyer = state.clubs[pick.club]!;
    terms = pick.terms;
  }
  if (target.clubId === null) {
    executeTransfer(state, target, buyer, cashDeal(0), terms);
    return true;
  }
  const deal = aiDeal(state, rng, buyer, state.clubs[target.clubId]!, target, bestPrice, age);
  if (!deal) return false;
  executeTransfer(state, target, buyer, deal, terms);
  return true;
}

function isDeadline(state: GameState): boolean {
  const left = windowDaysLeft(state);
  return isWindowOpen(state) && left >= 0 && left <= T.deadlineDays;
}

/**
 * Son günlerde YZ satıcı, yerine adam bulamayacağı as oyuncusunu (ör. tek iyi stoperini) vermez: dönem kapanınca
 * yerine kimseyi alamaz (bkz. readiness.ts, "açıkta"). Önce ucuz eleme: kadronun ilk 11'inde değilse sorun yoktur.
 */
export function sellerKeeps(state: GameState, target: Player): boolean {
  if (target.clubId === null || target.clubId === state.user.clubId || !isDeadline(state)) return false;
  const seller = state.clubs[target.clubId]!;
  if (rankInSquad(squadOf(state, seller), target) >= 11) return false;
  return replacementReadiness(state, seller, target).level >= 2;
}

/**
 * YZ kulübünün dönem içinde satıştan toplaması gereken tutar: krizdeki kulübün satış borcu (`sellNeeded`) ya da mali
 * baskı altındaki (maaş kuralı aşımı, borç) kulübün eksi kasası. Baskıdaki kulüp kasası eksiye düşünce satışla sıfıra
 * döner; yoksa sezon sonunda sahibin tabanına (`ownerFloor`) yapışıp krediyle döner ve borcu her sezon büyür.
 */
export function aiSaleNeed(club: Club): number {
  const overdrawn = club.fin.stress > 0 ? Math.max(0, -club.fin.balance) : 0;
  return Math.max(sellNeeded(club), overdrawn);
}

/**
 * Mali krizdeki ya da baskı altında kasası eksiye düşmüş kulübün zorunlu satışı (bkz. finance/owner.ts, `aiSaleNeed`):
 * gereken tutar kapanana kadar, dönem açıkken kadronun verilebilecek en değerli oyuncusunu indirimli fiyatla, bütçesi
 * ve maaş payı yeten bir YZ kulübüne satar. Kulüp önce yerine adam bulamayacağı as oyuncusunu korur; yoksa onu da
 * satar (kriz kriz).
 */
export function aiForcedSale(state: GameState, rng: Rng, club: Club): boolean {
  if (!isWindowOpen(state) || aiSaleNeed(club) <= 0) return false;
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMin) return false;
  const options = squad
    .filter((p) => p.loan === null && p.pre === null && state.today - p.joined >= 30 && canSell(state, p))
    .sort((a, b) => b.value - a.value || a.id - b.id)
    .slice(0, 6);
  const exposed = new Set(options.filter((p) => replacementReadiness(state, club, p).level >= 2).map((p) => p.id));
  const ordered = [...options.filter((p) => !exposed.has(p.id)), ...options.filter((p) => exposed.has(p.id))];
  for (const p of ordered) {
    const price = roundMoney(askingPrice(state, p) * BALANCE.finance.crisisDiscount);
    if (price <= 0) continue;
    const age = ageOn(p.birth, state.today);
    const [lo, hi] = yearsFor(age);
    const years = rng.int(lo, hi);
    let buyer: Club | null = null;
    for (const other of state.clubs) {
      if (!canBid(state, other, p, price) || spendable(other) < price) continue;
      if (!buyer || other.rep > buyer.rep || (other.rep === buyer.rep && other.id < buyer.id)) buyer = other;
    }
    if (!buyer) continue;
    executeTransfer(state, p, buyer, cashDeal(price), aiTerms(state, buyer, p, years));
    return true;
  }
  return false;
}

/** Kadrosu kalabalık kulüp en zayıf fazlalığını satış listesine koyar; çok kalabalıksa serbest bırakır. */
function aiTrim(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMax - 2) return;
  const counts = groupCounts(squad);
  const targets = groupTargets(club);
  const candidates = squad
    .filter((p) => p.loan === null && counts[groupOf(p)]! > targets[groupOf(p)]! - 1 && !p.listed)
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
  let best = 0;
  for (const p of squad) {
    if (p.loan !== null || p.pre !== null || p.injury !== null || state.today - p.joined < 60) continue;
    if (ageOn(p.birth, state.today) > 22) continue;
    const pa = estimatePa(state, club, p);
    if (pa - p.ca < 12) continue;
    if (rankInSquad(squad, p) < 16 || counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]!) continue;
    if (!player || pa > best) {
      player = p;
      best = pa;
    }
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
  const need = squadNeed(rng, squad, groupTargets(club));
  if (need.group < 0) return false;
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  const userOpen = state.today >= fromYmd(state.season + 1, 3, 1);
  const room = club.fin.wageBudget * 1.05 - wageBill(state, club);
  const policy = clubPolicy(state, club);
  const pool = state.players;
  for (let n = 0; n < T.sample; n++) {
    const p = pool[rng.int(0, pool.length - 1)]!;
    if (p.clubId === null || p.clubId === club.id || p.loan !== null || p.pre !== null || !p.contract) continue;
    if (p.contract.end > seasonEnd || p.ca < need.minCa || groupOf(p) !== need.group) continue;
    if (p.clubId === state.user.clubId && !userOpen) continue;
    const age = ageOn(p.birth, state.today);
    // Yaş ret nedeni değil: gelişim politikalı kulüp 30+ oyuncuya yalnızca kadrosu eksikse yönelir.
    if (age >= 30 && policy === POLICY.develop && !need.shortage) continue;
    const current = state.clubs[p.clubId]!;
    if (club.rep < current.rep * 1.05 || !hasForeignRoom(state, club, p)) continue;
    const [lo, hi] = yearsFor(age);
    const terms = standardTerms(state, p, club, age >= 30 ? rng.int(lo, hi) : rng.int(2, 3));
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
      const offer = pushIncoming(state, { kind: 'loan', player: player.id, from: club.id, to: userClub.id, terms: { ...cashDeal(0), share }, contract: null, rivals: [] });
      addInboxItem(state, 'inbox.loanOfferReceived', { player: fullName(player), club: club.name, share }, { t: 'offer', id: offer.id });
      return true;
    }
  }

  const policy = clubPolicy(state, club);
  const counts = groupCounts(mine);
  const targets = groupTargets(club);
  const candidates = squad.filter((p) => {
    if (p.loan !== null || p.pre !== null || p.ca < average - 6) return false;
    // Sağlık kontrolünden geçemeyecek oyuncuya teklif yapılmaz.
    if (medicalOf(state, p) === MEDICAL.fail) return false;
    // Yaş ret nedeni değil: politika ve kadro ihtiyacı belirler (gelişim kulübü 30+, istikrar kulübü 34+ oyuncuya
    // yalnızca o mevkide eksiği varsa yönelir; kümede kalma ve şampiyonluk kulübü tecrübeye açıktır).
    const age = ageOn(p.birth, state.today);
    const short = counts[groupOf(p)]! < targets[groupOf(p)]!;
    if (!short && ((policy === POLICY.develop && age >= 30) || (policy === POLICY.steady && age >= 34))) return false;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return false;
    if (hasPendingOffer(state, p.id)) return false;
    return p.value * 0.9 <= budget;
  });
  if (candidates.length === 0) return false;
  const player = rng.pick(candidates);
  const total = roundMoney(Math.min(budget, player.value * rng.range(player.listed ? 0.7 : 0.9, 1.35)));
  let terms = cashDeal(total);
  // Bazı kulüpler bedelin bir kısmını taksite yayar (vade gelecek bütçelerine sığıyorsa).
  if (rng.float() < 0.3) {
    const split = { ...terms, fee: roundMoney(total * 0.6), later: roundMoney(total * 0.45), months: 12 };
    if (canPay(state, club, split)) terms = split;
  }
  const span = yearsFor(ageOn(player.birth, state.today));
  const offer = pushIncoming(state, {
    kind: 'transfer', player: player.id, from: club.id, to: userClub.id, terms, contract: standardTerms(state, player, club, Math.min(3, span[1])),
    rivals: [],
  });
  addInboxItem(state, 'inbox.offerReceived', { player: fullName(player), club: club.name, fee: terms.fee + terms.later }, { t: 'offer', id: offer.id });
  return true;
}

/**
 * Son gün teklifi: dönemin son günlerinde bir mevkide eksiği olan (ya da o mevkide belirgin iyisini arayan) YZ
 * kulübü, kullanıcının o mevkideki en iyi alabileceği oyuncusuna (as oyuncu dahil) değerinin üstünde teklif yapar. Karar kullanıcınındır: para iyi,
 * ama yerine adam alacak vakit yok (bkz. transfer/readiness.ts).
 */
export function aiDeadlineBid(state: GameState, rng: Rng, club: Club): boolean {
  const userClub = state.clubs[state.user.clubId]!;
  const squad = squadOf(state, userClub);
  if (squad.length <= 16) return false;
  let waiting = 0;
  for (const o of state.transfers.offers) if (o.to === userClub.id && o.from !== userClub.id && o.status === 'pending') waiting++;
  if (waiting >= 2) return false;
  const mine = squadOf(state, club);
  const counts = groupCounts(mine);
  const targets = groupTargets(club);
  let group = -1;
  let worst = 0;
  for (let g = 0; g < GROUP_COUNT; g++) {
    const deficit = targets[g]! - counts[g]!;
    if (deficit > worst) {
      worst = deficit;
      group = g;
    }
  }
  const average = squadAverage(mine);
  // Sayıca eksiği yoksa as oyuncusundan belirgin iyi birini arar (son gün kalite takviyesi).
  const bestIn = [0, 0, 0, 0, 0, 0];
  for (const p of mine) bestIn[groupOf(p)] = Math.max(bestIn[groupOf(p)]!, p.ca);
  const budget = spendable(club);
  let player: Player | null = null;
  for (const p of squad) {
    const g = groupOf(p);
    if (p.loan !== null || p.pre !== null) continue;
    if (group >= 0 ? g !== group || p.ca < average - 2 : p.ca < Math.max(average - 2, bestIn[g]! + 2)) continue;
    if (p.value * T.deadlineBid[0] > budget || hasPendingOffer(state, p.id)) continue;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) continue;
    // Son günlerde ikinci muayeneye vakit yok: sağlık kontrolü temiz çıkmayacak oyuncuya teklif gelmez.
    if (!medicalPasses(state, p)) continue;
    if (!player || p.ca > player.ca) player = p;
  }
  if (!player) return false;
  const total = roundMoney(Math.min(budget, player.value * rng.range(T.deadlineBid[0], T.deadlineBid[1])));
  const span = yearsFor(ageOn(player.birth, state.today));
  const offer = pushIncoming(state, {
    kind: 'transfer', player: player.id, from: club.id, to: userClub.id, terms: cashDeal(total),
    contract: standardTerms(state, player, club, Math.min(3, span[1])), rivals: [],
  });
  addInboxItem(
    state, 'inbox.deadlineOffer',
    { player: fullName(player), club: club.name, fee: total, days: Math.max(0, windowDaysLeft(state)) }, { t: 'offer', id: offer.id },
  );
  return true;
}

/**
 * Günlük transfer işlemleri: YZ alımları, kiralamaları, ön anlaşmaları ve kullanıcı tekliflerinin
 * yanıtlanması. Kullanıcının dikkatini gerektiren bir şey olduysa true döner.
 */
export function transferDay(state: GameState): boolean {
  // Gün içindeki her transfer oyuncuyu yeniden değerler: fikstür kısmı bir kez taranır (bkz. withHeldFixtures).
  return withHeldFixtures(state, () => runTransferDay(state));
}

function runTransferDay(state: GameState): boolean {
  let attention = false;
  const rng = deriveRng(state.meta.seed, 'transfer', state.today);
  const open = isWindowOpen(state);
  const preSeason = state.today >= fromYmd(state.season + 1, 1, 1) && state.today <= fromYmd(state.season + 1, 6, 15);
  const left = windowDaysLeft(state);
  const deadline = open && left >= 0 && left <= T.deadlineDays;
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    // Mali krizdeki (ya da baskı altında kasası eksiye düşmüş) kulüp dönem açıkken satışa zorlanır.
    if (open && aiSaleNeed(club) > 0 && rng.float() < T.forcedDaily && aiForcedSale(state, rng, club)) continue;
    // Son günlerde her kulüp (o gün başka işi olmasa da) kullanıcının oyuncusuna teklif yapmayı düşünür.
    if (deadline && rng.float() < T.deadlineOffer && aiDeadlineBid(state, rng, club)) {
      attention = true;
      continue;
    }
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
