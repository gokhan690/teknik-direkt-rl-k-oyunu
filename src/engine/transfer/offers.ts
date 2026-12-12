/**
 * Teklifler: kullanıcının komutları (teklif, pazarlık, sözleşme görüşmesi, kiralama, ön anlaşma, yenileme)
 * ve bekleyen tekliflerin karşı tarafça yanıtlanması.
 *
 * Akış: bonservis teklifi → (karşı teklif ↔ yeni teklif) → bedelde anlaşma → sözleşme görüşmesi → imza.
 * Serbest oyuncu, ön anlaşma ve yenileme doğrudan sözleşme görüşmesinden başlar; kiralamada görüşme olmaz.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { wageBill } from '../finance/finance';
import { spend, L } from '../finance/ledger';
import { EngineError } from '../model/errors';
import type { Club, ContractTerms, DealTerms, GameState, Offer, OfferKind, Player, SquadRole } from '../model/state';
import { GROUP_MIN, groupCounts, groupOf, rankInSquad } from '../player/groups';
import { roundMoney, valueOf } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { findPlayer, playerOf, squadOf } from '../world/lookup';
import { exerciseOption, negotiate, remainingWages, standardTerms, validTerms, type ContractAnswer } from './contract';
import { isExternalLoan } from './owner';
import { replacementReadiness } from './readiness';
import { budgetCost, cashDeal, cleanDeal, dealCost, dealValue, extrasValue, validDeal } from './deal';
import {
  askingPrice, executeTransfer, fullName, hasForeignRoom, isWindowOpen, loansIn, ownerOf, releasePlayer, signRenewal, startLoan,
} from './market';
import { attachRivals, beatingTerms, canPay, chooseAmong, liveRivals, rivalSigns } from './rivals';
import { MEDICAL, medicalOf, medicalPasses } from './medical';

const T = BALANCE.transfer;
const C = BALANCE.contract;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function userClub(state: GameState): Club {
  return state.clubs[state.user.clubId]!;
}

function isOpen(offer: Offer): boolean {
  return offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed';
}

/** Yalın sözleşme şartları (testler ve varsayılanlar için): yalnızca maaş, süre ve rol. */
export function simpleTerms(wage: number, years: number, role: SquadRole = 2): ContractTerms {
  return { wage, years, role, signing: 0, appFee: 0, goalBonus: 0, clause: 0 };
}

function inCooldown(state: GameState, playerId: number): boolean {
  return state.transfers.offers.some(
    (o) => o.player === playerId && o.from === state.user.clubId && o.status === 'rejected' && o.talks !== null &&
      o.talks.patience === 0 && state.today - o.day < C.cooldownDays,
  );
}

function pushOffer(state: GameState, kind: OfferKind, player: Player, from: number, to: number | null, terms: DealTerms, status: Offer['status']): Offer {
  const offer: Offer = {
    id: state.transfers.nextOfferId++, kind, player: player.id, from, to, terms, counter: null, rounds: 0, contract: null,
    talks: null, rivals: [], day: state.today, status,
  };
  state.transfers.offers.push(offer);
  return offer;
}

/** Satıcının kadrosu bu oyuncuyu veremeyecek kadar dar mı. */
function sellerThin(state: GameState, seller: Club, player: Player): boolean {
  const squad = squadOf(state, seller);
  return squad.length <= T.squadMin - 2 || groupCounts(squad)[groupOf(player)]! <= GROUP_MIN[groupOf(player)]! - 1;
}

// ---------------------------------------------------------------------------------------------
// Bekleyen tekliflerin yanıtlanması

function respondTransfer(state: GameState, offer: Offer, player: Player, seller: Club): void {
  const u = deriveRng(state.meta.seed, 'offer', offer.id, offer.rounds).float();
  const value = dealValue(offer.terms, player.value);
  const ref = { t: 'offer', id: offer.id };
  const thin = sellerThin(state, seller, player);
  // Yedek hazırlığı: satıcı as oyuncusunun yerini dolduramayacaksa bedeli yükseltir; dönemin son günlerinde
  // açıkta kalacaksa hiç satmaz (yerine adam alacak vakti yoktur).
  const ready = thin ? null : replacementReadiness(state, seller, player);
  if (ready && ready.level === 2 && ready.daysLeft >= 0 && ready.daysLeft <= T.deadlineDays) {
    offer.status = 'rejected';
    addInboxItem(state, 'inbox.offerRejectedNoCover', { player: fullName(player), club: seller.name, days: ready.daysLeft }, ref);
    return;
  }
  const premium = ready && ready.level > 0 ? T.coverPremium[ready.level - 1]! : 1;
  const asking = askingPrice(state, player) * premium;
  if (!thin && value >= asking * (0.9 + 0.15 * u) && offer.terms.fee >= asking * T.minUpfront * 0.9) {
    offer.status = 'agreed';
    addInboxItem(state, 'inbox.offerAccepted', { player: fullName(player), club: seller.name, fee: offer.terms.fee + offer.terms.later }, ref);
    attachRivals(state, offer, player);
  } else if (!thin && value >= asking * 0.55 && offer.rounds < T.maxRounds) {
    const target = asking * (1 + 0.1 * u - 0.05 * offer.rounds);
    const fee = roundMoney(Math.max(target - extrasValue(offer.terms, player.value), target * T.minUpfront, offer.terms.fee));
    offer.counter = { ...offer.terms, fee };
    offer.status = 'countered';
    offer.rounds++;
    addInboxItem(
      state, premium > 1 ? 'inbox.offerCounteredNoCover' : 'inbox.offerCountered',
      { player: fullName(player), club: seller.name, fee: fee + offer.terms.later }, ref,
    );
  } else {
    offer.status = 'rejected';
    addInboxItem(state, 'inbox.offerRejected', { player: fullName(player), club: seller.name }, ref);
  }
}

/** Kullanıcı bu kiralamayı bugün gerçekleştirebilir mi (maaş bütçesi, kiralık sınırı). */
function canBorrow(state: GameState, club: Club, player: Player, terms: DealTerms): boolean {
  if (loansIn(state, club) >= T.loansIn) return false;
  const wage = Math.round(((player.contract?.wage ?? 0) * terms.share) / 100);
  return wageBill(state, club) + wage <= club.fin.wageBudget && terms.fee <= Math.max(club.fin.transferBudget, 0);
}

function respondLoan(state: GameState, offer: Offer, player: Player, seller: Club): void {
  const u = deriveRng(state.meta.seed, 'offer', offer.id, offer.rounds).float();
  const buyer = state.clubs[offer.from]!;
  const ref = { t: 'offer', id: offer.id };
  const age = ageOn(player.birth, state.today);
  const rank = rankInSquad(squadOf(state, seller), player);
  const willing = player.forLoan || player.listed || (age <= 23 && rank >= 14) || rank >= 20;
  const wouldPlay = player.forLoan || rankInSquad(squadOf(state, buyer), player) < 18;
  if (!willing || !wouldPlay || sellerThin(state, seller, player) || seller.loanedOut.length >= T.loansOut) {
    offer.status = 'rejected';
    addInboxItem(state, 'inbox.offerRejected', { player: fullName(player), club: seller.name }, ref);
    return;
  }
  const wantShare = player.forLoan ? T.loanMinShare : T.loanMinShare + Math.round(((100 - T.loanMinShare) * u) / 10) * 10;
  const asking = askingPrice(state, player);
  const optionOk = offer.terms.option === 0 || offer.terms.option >= asking * 0.95;
  if (offer.terms.share >= wantShare && optionOk) {
    if (!canBorrow(state, buyer, player, offer.terms)) {
      offer.status = 'withdrawn';
      addInboxItem(state, 'inbox.offerExpired', { player: fullName(player) }, ref);
      return;
    }
    offer.status = 'done';
    startLoan(state, player, buyer, offer.terms);
  } else if (offer.rounds < T.maxRounds) {
    offer.counter = {
      ...offer.terms, share: Math.max(offer.terms.share, wantShare),
      option: offer.terms.option > 0 ? Math.max(offer.terms.option, asking) : 0,
    };
    offer.status = 'countered';
    offer.rounds++;
    addInboxItem(state, 'inbox.loanCountered', { player: fullName(player), club: seller.name, share: offer.counter.share }, ref);
  } else {
    offer.status = 'rejected';
    addInboxItem(state, 'inbox.offerRejected', { player: fullName(player), club: seller.name }, ref);
  }
}

/** Bekleyen teklifleri yanıtlar. Kullanıcıyı ilgilendiren bir yanıt varsa true döner. */
export function resolveOffers(state: GameState): boolean {
  let attention = false;
  const user = state.user.clubId;
  for (const offer of state.transfers.offers) {
    if (!isOpen(offer)) continue;
    const player = findPlayer(state, offer.player);
    const age = state.today - offer.day;
    if (!player || ownerOf(player) !== offer.to) {
      offer.status = 'withdrawn';
      continue;
    }
    if (offer.from === user && offer.status === 'pending' && age >= 1 && offer.to !== null && offer.to !== user) {
      const seller = state.clubs[offer.to]!;
      if (offer.kind === 'loan') respondLoan(state, offer, player, seller);
      else respondTransfer(state, offer, player, seller);
      attention = true;
    } else if (age > 10 || (!isWindowOpen(state) && (offer.kind === 'transfer' || offer.kind === 'loan') && offer.to !== null && offer.status !== 'agreed' && age > 3)) {
      const waiting = offer.status === 'agreed' && offer.from === user && offer.rivals.length > 0;
      offer.status = 'withdrawn';
      if (offer.kind !== 'renew' && (offer.from === user || offer.to === user)) {
        addInboxItem(state, 'inbox.offerExpired', { player: fullName(player) }, { t: 'offer', id: offer.id });
      }
      // Kullanıcı sözleşmeyi bağlamadıysa bekleyen rakip oyuncuyu alır.
      if (waiting && rivalSigns(state, offer, player)) attention = true;
    }
  }
  // Kapanmış tekliflerden yalnızca son 30'u tutulur.
  const closed = state.transfers.offers.filter((o) => !isOpen(o));
  if (closed.length > 30) {
    const drop = new Set(closed.slice(0, closed.length - 30).map((o) => o.id));
    state.transfers.offers = state.transfers.offers.filter((o) => !drop.has(o.id));
  }
  return attention;
}

// ---------------------------------------------------------------------------------------------
// Kullanıcı: teklif

export interface OfferInput {
  /** Verilmezse 'transfer'. */
  kind?: 'transfer' | 'loan' | 'pre';
  terms?: Partial<DealTerms>;
}

function activeOffer(state: GameState, playerId: number): Offer | undefined {
  return state.transfers.offers.find((o) => o.player === playerId && o.from === state.user.clubId && o.kind !== 'renew' && isOpen(o));
}

function fullTerms(input: Partial<DealTerms> | undefined, kind: OfferKind): DealTerms {
  const terms: DealTerms = { ...cashDeal(0), ...(kind === 'loan' ? { share: 100 } : {}), ...input };
  if (!validDeal(terms, kind)) bad('terms');
  return cleanDeal(terms);
}

/**
 * Kullanıcı bir oyuncu için teklif yapar. Bonservis ve kiralama teklifini satıcı ertesi gün yanıtlar;
 * serbest oyuncu, ön anlaşma ve kiralık oyuncunun satın alma opsiyonu doğrudan sözleşme aşamasına geçer.
 */
export function makeOffer(state: GameState, playerId: number, input: number | OfferInput = 0): Offer {
  const club = userClub(state);
  const player = findPlayer(state, playerId) ?? bad('noPlayer');
  const spec: OfferInput = typeof input === 'number' ? { terms: { fee: input } } : input;
  const kind: OfferKind = spec.kind ?? 'transfer';
  if (typeof input === 'number' && (!Number.isFinite(input) || input < 0)) bad('fee');
  if (activeOffer(state, playerId)) bad('offerExists');
  if (inCooldown(state, playerId)) bad('cooldown');
  const owner = ownerOf(player);

  // Kiraladığımız oyuncunun satın alma opsiyonu.
  if (player.clubId === club.id && player.loan) {
    if (kind !== 'transfer' || player.loan.option <= 0) bad('ownPlayer');
    if (player.loan.option > club.fin.transferBudget) bad('budget');
    return pushOffer(state, 'transfer', player, club.id, owner, cashDeal(player.loan.option), 'agreed');
  }
  if (owner === club.id) bad('ownPlayer');
  // Sahibi dünyada olmayan kiralık serbest oyuncu değildir: başka kulüp ona teklif yapamaz.
  if (isExternalLoan(player)) bad('onLoan');
  if (!hasForeignRoom(state, club, player)) bad('foreignLimit');
  if (owner === null) return withRivals(state, pushOffer(state, 'transfer', player, club.id, null, cashDeal(0), 'agreed'), player);
  if (player.loan) bad('onLoan');

  if (kind === 'pre') {
    if (player.pre) bad('preSigned');
    if (!player.contract || player.contract.end - state.today > T.preContractDays) bad('preTooEarly');
    // Kulübünün uzatma opsiyonu duran oyuncu serbest kalacağından emin değildir: ön anlaşma imzalayamaz.
    if (player.contract.option > 0) bad('clubOption');
    return withRivals(state, pushOffer(state, 'pre', player, club.id, owner, cashDeal(0), 'agreed'), player);
  }
  if (!isWindowOpen(state)) bad('windowClosed');
  const terms = fullTerms(spec.terms, kind);
  if (kind === 'loan') {
    if (loansIn(state, club) >= T.loansIn) bad('loanLimit');
    if (terms.fee > club.fin.transferBudget) bad('budget');
  } else if (budgetCost(terms) > club.fin.transferBudget) bad('budget');
  return pushOffer(state, kind, player, club.id, owner, terms, 'pending');
}

function withRivals(state: GameState, offer: Offer, player: Player): Offer {
  attachRivals(state, offer, player);
  return offer;
}

function ownOffer(state: GameState, offerId: number): Offer {
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  if (!offer || offer.from !== state.user.clubId) bad('noOffer');
  return offer;
}

/** Karşı teklif gelen (ya da hâlâ bekleyen) teklifin şartlarını değiştirir; satıcı yeniden yanıtlar. */
export function reviseOffer(state: GameState, offerId: number, input: Partial<DealTerms>): void {
  const offer = ownOffer(state, offerId);
  if (offer.status !== 'countered' && offer.status !== 'pending') bad('offerState');
  if (offer.kind !== 'transfer' && offer.kind !== 'loan') bad('offerState');
  const terms = fullTerms({ ...offer.terms, ...input }, offer.kind);
  const club = userClub(state);
  if ((offer.kind === 'loan' ? terms.fee : budgetCost(terms)) > club.fin.transferBudget) bad('budget');
  offer.terms = terms;
  offer.counter = null;
  offer.status = 'pending';
  offer.day = state.today;
}

export function acceptCounter(state: GameState, offerId: number): void {
  const offer = ownOffer(state, offerId);
  if (offer.status !== 'countered' || !offer.counter) bad('offerState');
  const club = userClub(state);
  const player = playerOf(state, offer.player);
  if (!hasForeignRoom(state, club, player)) bad('foreignLimit');
  if (offer.kind === 'loan') {
    if (ownerOf(player) !== offer.to || player.loan) bad('offerState');
    if (!canBorrow(state, club, player, offer.counter)) bad('wageBudget');
    offer.terms = offer.counter;
    offer.counter = null;
    offer.status = 'done';
    startLoan(state, player, club, offer.terms);
    return;
  }
  if (budgetCost(offer.counter) > club.fin.transferBudget) bad('budget');
  offer.terms = offer.counter;
  offer.counter = null;
  offer.status = 'agreed';
  attachRivals(state, offer, player);
}

export function withdrawOffer(state: GameState, offerId: number): void {
  const offer = ownOffer(state, offerId);
  if (offer.status === 'done') bad('offerState');
  offer.status = 'withdrawn';
}

// ---------------------------------------------------------------------------------------------
// Kullanıcı: sözleşme görüşmesi

function wageBudgetAnswer(offer: Offer): ContractAnswer {
  return { accepted: false, demand: 0, ask: offer.talks?.ask ?? null, reason: 'wageBudget', patience: offer.talks?.patience ?? 0, rounds: offer.talks?.rounds ?? 0 };
}

/**
 * Bedelde anlaşılan (ya da serbest, ön anlaşmalı, yenilenen) oyuncuya sözleşme önerir. Oyuncu kabul
 * ederse işlem tamamlanır; etmezse karşı talebini bildirir, sabrı biterse masadan kalkar.
 */
export function proposeContract(state: GameState, offerId: number, terms: ContractTerms): ContractAnswer {
  const offer = ownOffer(state, offerId);
  if (offer.status !== 'agreed') bad('offerState');
  if (!validTerms(terms)) bad('contract');
  const club = userClub(state);
  const player = playerOf(state, offer.player);
  if (ownerOf(player) !== offer.to) bad('offerState');
  const renew = offer.kind === 'renew';
  if (!renew && offer.kind !== 'pre' && !hasForeignRoom(state, club, player)) bad('foreignLimit');
  if (offer.kind === 'transfer' && offer.to !== null && !isWindowOpen(state) && player.clubId !== club.id) bad('windowClosed');
  if (offer.kind === 'transfer' && budgetCost(offer.terms) > club.fin.transferBudget) bad('budget');
  if (offer.kind === 'pre' && player.pre) bad('preSigned');
  if (renew && player.pre) bad('preSigned');

  // Maaş bütçesi: ön anlaşma gelecek sezonun yüküdür, bugünkü bütçeye sayılmaz.
  if (offer.kind !== 'pre') {
    const current = player.clubId === club.id ? Math.round(((player.contract?.wage ?? 0) * (player.loan ? player.loan.share : 100)) / 100) : 0;
    if (wageBill(state, club) - current + terms.wage > club.fin.wageBudget) return wageBudgetAnswer(offer);
  }
  if (terms.signing > Math.max(0, club.fin.balance) + club.fin.transferBudget) bad('budget');

  const answer = negotiate(state, offer, player, club, terms);
  if (!answer.accepted) return answer;
  const clean = offer.talks!.ask;
  // Başka talip varsa oyuncu paketleri karşılaştırır: kazanç, forma süresi, kulüp düzeyi.
  const rivals = renew ? [] : liveRivals(state, offer, player);
  if (rivals.length > 0) {
    const pick = chooseAmong(state, player, club.id, clean, rivals);
    if (pick.winner !== 0) {
      const talks = offer.talks!;
      const chosen = state.clubs[rivals[pick.winner - 1]!.club]!;
      const rival = { club: chosen.id, name: chosen.name, why: pick.reason };
      talks.patience = Math.max(0, talks.patience - 1);
      if (talks.patience === 0) {
        offer.status = 'rejected';
        offer.day = state.today;
        const signed = rivalSigns(state, offer, player);
        return { accepted: false, demand: answer.demand, ask: null, reason: signed ? 'rivalSigned' : 'walkedAway', patience: 0, rounds: talks.rounds, rival };
      }
      const better = beatingTerms(state, player, club.id, clean, rivals);
      if (better) talks.ask = better;
      return { accepted: false, demand: answer.demand, ask: better, reason: 'rival', patience: talks.patience, rounds: talks.rounds, rival };
    }
  }
  offer.contract = clean;
  offer.status = 'done';
  if (renew) signRenewal(state, player, club, clean);
  else if (offer.kind === 'pre') {
    player.pre = { club: club.id, terms: clean };
    addInboxItem(state, 'inbox.preContractSigned', { player: fullName(player) }, { t: 'player', id: player.id });
  } else executeTransfer(state, player, club, offer.terms, clean);
  return answer;
}

function ownPlayer(state: GameState, playerId: number): Player {
  const player = findPlayer(state, playerId);
  if (!player || player.clubId !== state.user.clubId) bad('noPlayer');
  return player;
}

/** Kendi oyuncusuyla yenileme görüşmesini açar (varsa süren görüşmeyi döndürür). */
export function openRenewal(state: GameState, playerId: number): Offer {
  const player = ownPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  if (player.pre) bad('preSigned');
  const club = userClub(state);
  const existing = state.transfers.offers.find((o) => o.player === playerId && o.kind === 'renew' && o.status === 'agreed');
  if (existing) return existing;
  if (inCooldown(state, playerId)) bad('cooldown');
  return pushOffer(state, 'renew', player, club.id, club.id, cashDeal(0), 'agreed');
}

/** Sözleşme yenileme: transferdeki görüşme akışının aynısı. */
export function renewContract(state: GameState, playerId: number, terms: ContractTerms): ContractAnswer {
  return proposeContract(state, openRenewal(state, playerId).id, terms);
}

// ---------------------------------------------------------------------------------------------
// Kullanıcı: gelen teklifler ve kendi oyuncuları

function incomingOffer(state: GameState, offerId: number): Offer {
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  if (!offer || offer.to !== state.user.clubId || offer.from === state.user.clubId || offer.status !== 'pending') bad('noOffer');
  return offer;
}

function completeIncoming(state: GameState, offer: Offer): void {
  const player = playerOf(state, offer.player);
  const buyer = state.clubs[offer.from]!;
  if (userClub(state).squad.length <= 14) bad('squadTooSmall');
  // Teklif günler önce yapılmış olabilir: alıcının bugünkü ödeme gücü yetmiyorsa teklifini çeker.
  if (!canPay(state, buyer, offer.terms)) {
    offer.status = 'withdrawn';
    addInboxItem(state, 'inbox.offerExpired', { player: fullName(player) }, { t: 'offer', id: offer.id });
    return;
  }
  // Sağlık kontrolü imzadan önce yapılır: kalan oyuncu için alıcı çekilir; şüpheli sonuçta ikinci muayeneye vakit
  // yoksa (dönemin son günleri) riski almaz (bkz. medical.ts). Para el değiştirmez, oyuncu kalır.
  if (!medicalPasses(state, player)) {
    const failed = medicalOf(state, player) === MEDICAL.fail;
    offer.status = 'withdrawn';
    addInboxItem(
      state, failed ? 'inbox.medicalFailed' : 'inbox.medicalNoTime', { player: fullName(player), club: buyer.name }, { t: 'offer', id: offer.id },
    );
    return;
  }
  if (offer.kind === 'loan') startLoan(state, player, buyer, offer.terms);
  else executeTransfer(state, player, buyer, offer.terms, offer.contract ?? standardTerms(state, player, buyer, 3));
  offer.status = 'done';
}

/** Kullanıcı, oyuncusu için gelen teklifi yanıtlar. */
export function respondOffer(state: GameState, offerId: number, accept: boolean): void {
  const offer = incomingOffer(state, offerId);
  if (!accept) {
    offer.status = 'rejected';
    return;
  }
  completeIncoming(state, offer);
}

export type CounterResult = 'accepted' | 'improved' | 'withdrawn';

/**
 * Kullanıcı gelen teklife karşı şartlarını bildirir. Alıcı kabul ederse işlem tamamlanır; etmezse
 * teklifini yükseltir ya da çekilir.
 */
export function counterOffer(state: GameState, offerId: number, input: Partial<DealTerms>): CounterResult {
  const offer = incomingOffer(state, offerId);
  const player = playerOf(state, offer.player);
  const buyer = state.clubs[offer.from]!;
  const terms = fullTerms({ ...offer.terms, ...input }, offer.kind);
  const u = deriveRng(state.meta.seed, 'counter', offer.id).float();
  const budget = Math.min(buyer.fin.transferBudget, Math.max(0, buyer.fin.balance));
  if (offer.kind === 'loan') {
    const wage = Math.round(((player.contract?.wage ?? 0) * terms.share) / 100);
    const room = buyer.fin.wageBudget - wageBill(state, buyer);
    if (wage <= room && terms.fee <= Math.min(budget, player.value * 0.05)) {
      offer.terms = terms;
      completeIncoming(state, offer);
      return 'accepted';
    }
    offer.status = 'withdrawn';
    return 'withdrawn';
  }
  const max = player.value * (T.aiMaxBase + T.aiMaxSpread * u);
  if (dealCost(terms, player.value) <= max && budgetCost(terms) <= budget) {
    offer.terms = terms;
    completeIncoming(state, offer);
    return 'accepted';
  }
  const current = dealCost(offer.terms, player.value);
  const raise = Math.min(max - current, budget - budgetCost(offer.terms)) * 0.6;
  if (offer.rounds >= T.maxRounds || raise < current * 0.02) {
    offer.status = 'withdrawn';
    return 'withdrawn';
  }
  offer.terms = { ...offer.terms, fee: roundMoney(offer.terms.fee + raise) };
  offer.rounds++;
  offer.day = state.today;
  return 'improved';
}

export function setListed(state: GameState, playerId: number, listed: boolean): void {
  const player = ownPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  player.listed = listed;
}

export function setForLoan(state: GameState, playerId: number, on: boolean): void {
  const player = ownPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  player.forLoan = on;
}

/** Fesih bedeli: kalan sözleşme süresinde ödenecek ücretin (sezona göre değişen tarifeyle) bir payı. */
export function releaseCost(state: GameState, player: Player): number {
  if (!player.contract) return 0;
  return roundMoney(remainingWages(state, player.contract) * T.releaseShare);
}

/**
 * Kullanıcı kendi oyuncusunun sözleşmesindeki uzatma opsiyonunu kullanır: bitiş opsiyon kadar ileri gider, aynı
 * sözleşme sürer (ücret tarifesi ve primler değişmez, imza parası ödenmez).
 */
export function extendByOption(state: GameState, playerId: number): void {
  const player = ownPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  if (!player.contract || player.contract.option <= 0) bad('noOption');
  exerciseOption(player.contract);
  player.value = valueOf(state, player);
}

export function releaseOwnPlayer(state: GameState, playerId: number): void {
  const player = ownPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  const club = userClub(state);
  if (club.squad.length <= 14) bad('squadTooSmall');
  const cost = releaseCost(state, player);
  spend(club, L.otherOut, cost);
  releasePlayer(state, player);
}

export function toggleShortlist(state: GameState, playerId: number): boolean {
  const list = state.transfers.shortlist;
  const index = list.indexOf(playerId);
  if (index >= 0) {
    list.splice(index, 1);
    return false;
  }
  if (!findPlayer(state, playerId)) bad('noPlayer');
  if (list.length >= 50) list.shift();
  list.push(playerId);
  return true;
}
