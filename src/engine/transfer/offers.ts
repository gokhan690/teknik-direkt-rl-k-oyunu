/**
 * Teklifler: kullanıcının komutları (teklif, pazarlık, sözleşme görüşmesi, kiralama, ön anlaşma, yenileme)
 * ve bekleyen tekliflerin karşı tarafça yanıtlanması.
 *
 * Akış: bonservis teklifi → (karşı teklif ↔ yeni teklif) → bedelde anlaşma → sözleşme görüşmesi → imza.
 * Serbest oyuncu, ön anlaşma ve yenileme doğrudan sözleşme görüşmesinden başlar; kiralamada görüşme olmaz.
 */

import { isFiller } from '../intl/filler';
import { BALANCE as BALANCE_i } from '../balance';
import { deriveRng as deriveRng_i } from '../core/rng';
import { wageBill as wageBill_i } from '../finance/finance';
import { spend as spend_i, L as L_i } from '../finance/ledger';
import { EngineError as EngineError_i } from '../model/errors';
import type { Club, ContractTerms, DealTerms, GameState, Offer, OfferKind, Player, SquadRole } from '../model/state';
import { roundMoney as roundMoney_i, valueOf as valueOf_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { findPlayer as findPlayer_i, playerOf as playerOf_i } from '../world/lookup';
import { exerciseOption as exerciseOption_i, isInterested as isInterested_i, negotiate as negotiate_i, remainingWages as remainingWages_i, standardTerms as standardTerms_i, validTerms as validTerms_i, type ContractAnswer } from './contract';
import { withRelClause as withRelClause_i } from './relClause';
import { isExternalLoan as isExternalLoan_i } from './owner';
import { windowDaysLeft as windowDaysLeft_i } from './readiness';
import { judgeLoan as judgeLoan_i, loanRefusal as loanRefusal_i } from './loanTerms';
import { counterTerms as counterTerms_i, judgeDeal as judgeDeal_i, PRICE_REASONS, reasonCodes as reasonCodes_i, risenStance as risenStance_i, sellerStance as sellerStance_i, type PriceReason } from './pricing';
import { budgetCost as budgetCost_i, cashDeal as cashDeal_i, cleanDeal as cleanDeal_i, dealCost as dealCost_i, validDeal as validDeal_i } from './deal';
import { closedBlock as closedBlock_i, dealsOpen as dealsOpen_i, isSoldAhead as isSoldAhead_i, stayingSquad as stayingSquad_i } from './pending';
import { agreeTransfer as agreeTransfer_i, isPlanned as isPlanned_i, joinParams as joinParams_i } from './planned';
import { executeTransfer as executeTransfer_i, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, isWindowOpen as isWindowOpen_i, loansIn as loansIn_i, ownerOf as ownerOf_i, releasePlayer as releasePlayer_i, signRenewal as signRenewal_i, startLoan as startLoan_i } from './market';
import { attachRivals as attachRivals_i, beatingTerms as beatingTerms_i, canPay as canPay_i, chooseAmong as chooseAmong_i, liveRivals as liveRivals_i, rivalSigns as rivalSigns_i, spendableNow as spendableNow_i } from './rivals';
import { MEDICAL as MEDICAL_i, medicalOf as medicalOf_i, medicalPasses as medicalPasses_i, medicalReport as medicalReport_i, MED_FINDING as MED_FINDING_i } from './medical';
import { packageWorth as packageWorth_i, reserveOf as reserveOf_i } from './pricing';
import { resaleRate as resaleRate_i } from './sellOn';
import { userWageRoom as userWageRoom_i, wageLoadOf as wageLoadOf_i } from './acquisition';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const deriveRng = deriveRng_i;
const wageBill = wageBill_i;
const spend = spend_i;
const L = L_i;
const EngineError = EngineError_i;
const roundMoney = roundMoney_i;
const valueOf = valueOf_i;
const addInboxItem = addInboxItem_i;
const findPlayer = findPlayer_i;
const playerOf = playerOf_i;
const exerciseOption = exerciseOption_i;
const isInterested = isInterested_i;
const negotiate = negotiate_i;
const withRelClause = withRelClause_i;
const remainingWages = remainingWages_i;
const standardTerms = standardTerms_i;
const validTerms = validTerms_i;
const isExternalLoan = isExternalLoan_i;
const windowDaysLeft = windowDaysLeft_i;
const counterTerms = counterTerms_i;
const judgeDeal = judgeDeal_i;
const reasonCodes = reasonCodes_i;
const risenStance = risenStance_i;
const sellerStance = sellerStance_i;
const judgeLoan = judgeLoan_i;
const loanRefusal = loanRefusal_i;
const budgetCost = budgetCost_i;
const cashDeal = cashDeal_i;
const cleanDeal = cleanDeal_i;
const dealCost = dealCost_i;
const validDeal = validDeal_i;
const isPlanned = isPlanned_i;
const agreeTransfer = agreeTransfer_i;
const joinParams = joinParams_i;
const closedBlock = closedBlock_i;
const dealsOpen = dealsOpen_i;
const isSoldAhead = isSoldAhead_i;
const stayingSquad = stayingSquad_i;
const executeTransfer = executeTransfer_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const isWindowOpen = isWindowOpen_i;
const loansIn = loansIn_i;
const ownerOf = ownerOf_i;
const releasePlayer = releasePlayer_i;
const signRenewal = signRenewal_i;
const startLoan = startLoan_i;
const attachRivals = attachRivals_i;
const beatingTerms = beatingTerms_i;
const canPay = canPay_i;
const chooseAmong = chooseAmong_i;
const liveRivals = liveRivals_i;
const rivalSigns = rivalSigns_i;
const spendableNow = spendableNow_i;
const MEDICAL = MEDICAL_i;
const medicalOf = medicalOf_i;
const medicalPasses = medicalPasses_i;
const medicalReport = medicalReport_i;
const MED_FINDING = MED_FINDING_i;
const packageWorth = packageWorth_i;
const reserveOf = reserveOf_i;
const resaleRate = resaleRate_i;
const userWageRoom = userWageRoom_i;
const wageLoadOf = wageLoadOf_i;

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

/** Bu teklif bugün yürütülebilir mi (dönem kuralı, `pending.ts closedBlock`); serbest oyuncu ve kiraladığımız oyuncunun opsiyonu her gün. */
function needOpen(state: GameState, kind: OfferKind, player: Player): void {
  if (ownerOf(player) === null || player.clubId === state.user.clubId) return;
  const block = closedBlock(state, kind, player);
  if (block) bad(block);
}

/** Dönem kapanınca süren kiralama görüşmesi iki tarafta da düşer: kiralama yalnız dönem açıkken konuşulur ve o gün başlar. */
function lapseLoan(state: GameState, offer: Offer, player: Player): void {
  offer.status = 'withdrawn';
  const user = state.user.clubId;
  if (offer.from !== user && offer.to !== user) return;
  const other = offer.from === user ? offer.to : offer.from;
  addInboxItem(state, 'inbox.loanLapsed', { player: fullName(player), club: other === null ? '' : state.clubs[other]!.name }, { t: 'offer', id: offer.id });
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

/**
 * Kullanıcının reddettiği ya da yanıtsız bıraktığı gelen teklif henüz soğumadı mı: bu sürede aynı oyuncuya (hangi kulüpten
 * olursa olsun) yeni bonservis teklifi gelmez (`ai.ts`).
 */
export function isCooling(state: GameState, offer: Offer): boolean {
  const user = state.user.clubId;
  return offer.to === user && offer.from !== user && offer.status === 'rejected' && state.today - offer.day < T.offerCooldown;
}

function pushOffer(state: GameState, kind: OfferKind, player: Player, from: number, to: number | null, terms: DealTerms, status: Offer['status']): Offer {
  const offer: Offer = {
    id: state.transfers.nextOfferId++, kind, player: player.id, from, to, terms, counter: null, rounds: 0, contract: null,
    talks: null, rivals: [], day: state.today, status,
  };
  state.transfers.offers.push(offer);
  return offer;
}

// ---------------------------------------------------------------------------------------------
// Bekleyen tekliflerin yanıtlanması

/**
 * Satıcının bonservis teklifine yanıtı (V4 fiyat modeli, transfer/pricing.ts): açılış talebi ve gerekçeleri, gizli
 * kabul sınırı, nakit ihtiyacının peşin paya etkisi ve serbest kalma bedeli. YZ alımları aynı işlevleri kullanır.
 * Satıcının açılış talebi ve gerekçeleri teklife yazılır (ekranda "neden"); gizli kabul sınırı yazılmaz.
 *
 * Teklif verilirken ekranda yazan talep sözdür: onu tam karşılayan teklif kabul edilir. Karşılamayan teklifte, araya yeni bir
 * talip girdiyse satıcı bedeli o kadar yükseltebilir; bu ayrı bir haberle, eski ve yeni bedelle söylenir.
 */
function respondTransfer(state: GameState, offer: Offer, player: Player, seller: Club): void {
  const u = deriveRng(state.meta.seed, 'offer', offer.id, offer.rounds).float();
  const ref = { t: 'offer', id: offer.id };
  const buyer = state.clubs[offer.from]!;
  const quote = offer.ask;
  let stance = sellerStance(state, player, buyer, { offerId: offer.id })!;
  const judge = judgeDeal(stance, offer.terms, player.value, u);
  const risen = judge.verdict === 'counter' && offer.rounds < T.maxRounds ? risenStance(state, player, buyer, offer) : null;
  if (risen) stance = risen;
  offer.ask = stance.opening;
  offer.bids = stance.bidders;
  offer.why = reasonCodes(stance, judge.clausePaid ? ['clause'] : stance.refuse === 'thin' ? ['thinSquad'] : stance.refuse === 'settling' ? ['settling'] : []);
  if (judge.verdict === 'accept') {
    offer.status = 'agreed';
    addInboxItem(state, 'inbox.offerAccepted', { player: fullName(player), club: seller.name, fee: offer.terms.fee + offer.terms.later }, ref);
    attachRivals(state, offer, player);
  } else if (judge.verdict === 'counter' && offer.rounds < T.maxRounds) {
    const counter = counterTerms(stance, offer.terms, player.value, u, offer.rounds);
    offer.counter = counter;
    offer.status = 'countered';
    offer.rounds++;
    if (risen) {
      const names = { player: fullName(player), club: seller.name };
      addInboxItem(state, 'inbox.offerPriceUp', { ...names, fee: counter.fee + counter.later, askWas: quote!, askNow: stance.opening }, ref);
    } else addInboxItem(
      state, stance.coverLevel > 0 ? 'inbox.offerCounteredNoCover' : 'inbox.offerCountered',
      { player: fullName(player), club: seller.name, fee: counter.fee + counter.later }, ref,
    );
  } else if (stance.refuse === 'noCover') {
    // Dönem kapanırken yedeksiz kalan kulüp ile yıldızını kışın satmayan kulüp (`pricing.ts keepsStar`) aynı ret, ayrı açıklama.
    const days = windowDaysLeft(state);
    const names = { player: fullName(player), club: seller.name };
    offer.status = 'rejected';
    if (stance.coverLevel === 2 && days >= 0 && days <= T.deadlineDays) addInboxItem(state, 'inbox.offerRejectedNoCover', { ...names, days }, ref);
    else addInboxItem(state, 'inbox.offerRejectedStar', names, ref);
  } else {
    offer.status = 'rejected';
    addInboxItem(state, 'inbox.offerRejected', { player: fullName(player), club: seller.name }, ref);
  }
}

/** Kullanıcı bu kiralamayı bugün neden gerçekleştiremez (kiralık sınırı, transfer bütçesi, maaş bütçesi); gerçekleştirebiliyorsa null. */
function borrowBlock(state: GameState, club: Club, player: Player, terms: DealTerms): 'loanLimit' | 'budget' | 'wageBudget' | null {
  if (loansIn(state, club) >= T.loansIn) return 'loanLimit';
  if (terms.fee > Math.max(club.fin.transferBudget, 0)) return 'budget';
  const wage = Math.round(((player.contract?.wage ?? 0) * terms.share) / 100);
  return wageBill(state, club) + wage > club.fin.wageBudget ? 'wageBudget' : null;
}

/** Kulüp bu oyuncuyu hiçbir şartla kiraya vermez mi (nedeni: `loanTerms.ts loanRefusal`). */
export function loanRefused(state: GameState, player: Player, seller: Club, buyer: Club): boolean {
  return loanRefusal(state, player, seller, buyer) !== null;
}

/**
 * Satıcının kiralama teklifine yanıtı: bedel, üstlenilen maaş ve opsiyonun toplamı oyuncunun kadrodaki önemine yetiyorsa kabul, yetmiyorsa
 * karşı teklif (`judgeLoan`). Ret ve karşı teklifin nedenleri teklife (`why`) ve habere yazılır. `last`: dönem kapandı, pazarlığa vakit
 * kalmadı; teklif olduğu gibi yetmiyorsa karşı teklif yerine nedeniyle reddedilir.
 */
function respondLoan(state: GameState, offer: Offer, player: Player, seller: Club, last: boolean): void {
  const u = deriveRng(state.meta.seed, 'offer', offer.id, offer.rounds).float();
  const buyer = state.clubs[offer.from]!;
  const ref = { t: 'offer', id: offer.id };
  const names = { player: fullName(player), club: seller.name };
  const close = (status: 'rejected' | 'withdrawn', reason: PriceReason) => {
    offer.status = status;
    offer.why = [PRICE_REASONS.indexOf(reason)];
    addInboxItem(state, status === 'withdrawn' ? 'inbox.loanFellThrough' : 'inbox.loanRejected', { ...names, grounds: reason }, ref);
  };
  const refusal = loanRefusal(state, player, seller, buyer);
  if (refusal) return close('rejected', refusal);
  const { reasons, counter } = judgeLoan(state, player, seller, buyer, offer.terms, u, offer.ask);
  if (reasons.length === 0) {
    const block = borrowBlock(state, buyer, player, offer.terms);
    if (block) return close('withdrawn', block === 'budget' ? 'loanBudget' : 'loanWage');
    offer.status = 'done';
    offer.why = [];
    startLoan(state, player, buyer, offer.terms);
  } else if (offer.rounds < T.maxRounds && !last) {
    offer.counter = counter;
    offer.why = reasons.map((r) => PRICE_REASONS.indexOf(r));
    offer.status = 'countered';
    offer.rounds++;
    addInboxItem(state, 'inbox.loanCounteredFee', { ...names, share: counter.share, fee: counter.fee, grounds: reasons[reasons.length - 1]! }, ref);
  } else close('rejected', reasons[reasons.length - 1]!);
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
    // Dönem açıkken verilmiş, yanıtını bekleyen kiralama teklifimiz kapanıştan sonraki gün son kez yanıtlanır (YZ kulübü son gün
    // kiralamasını aynı gün bitirir; teklifimizin yanıtı ertesi güne kaldı diye düşmez). Süren öbür kiralama görüşmeleri düşer.
    const closed = !isWindowOpen(state);
    if (offer.kind === 'loan' && closed && (offer.from !== user || offer.status !== 'pending')) {
      lapseLoan(state, offer, player);
      continue;
    }
    if (offer.from === user && offer.status === 'pending' && age >= 1 && offer.to !== null && offer.to !== user) {
      const seller = state.clubs[offer.to]!;
      if (offer.kind === 'loan') respondLoan(state, offer, player, seller, closed);
      else respondTransfer(state, offer, player, seller);
      attention = true;
    } else if (age > 10 || (!dealsOpen(state) && offer.kind === 'transfer' && offer.to !== null && offer.status !== 'agreed' && age > 3)) {
      const waiting = offer.status === 'agreed' && offer.from === user && offer.rivals.length > 0;
      // Kullanıcının yanıtlamadığı gelen teklif reddedilmiş sayılır; ayrıca haber verilmez (kullanıcı teklifi zaten görmüştü).
      if (offer.to === user && offer.from !== user) {
        offer.status = 'rejected';
        offer.day = state.today;
        continue;
      }
      offer.status = 'withdrawn';
      if (offer.kind !== 'renew' && offer.from === user) {
        addInboxItem(state, 'inbox.offerExpired', { player: fullName(player) }, { t: 'offer', id: offer.id });
      }
      // Kullanıcı sözleşmeyi bağlamadıysa bekleyen rakip oyuncuyu alır.
      if (waiting && rivalSigns(state, offer, player)) attention = true;
    }
  }
  // Kapanmış tekliflerden yalnızca son 30'u tutulur; soğuma süresi dolmayan ret bunun dışındadır.
  const closed = state.transfers.offers.filter((o) => !isOpen(o) && !isCooling(state, o));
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
  // Milli takımın geçici oyuncusu dünyada yoktur: transfer edilemez, kısa listeye alınamaz.
  if (isFiller(playerId)) bad('noPlayer');
  const spec: OfferInput = typeof input === 'number' ? { terms: { fee: input } } : input;
  const kind: OfferKind = spec.kind ?? 'transfer';
  if (typeof input === 'number' && (!Number.isFinite(input) || input < 0)) bad('fee');
  if (activeOffer(state, playerId)) bad('offerExists');
  if (inCooldown(state, playerId)) bad('cooldown');
  const owner = ownerOf(player);

  // Kiraladığımız oyuncunun satın alma opsiyonu.
  if (player.clubId === club.id && player.loan) {
    if (kind !== 'transfer' || player.loan.option <= 0) bad('ownPlayer');
    if (club.fin.ban > 0) bad('transferBan');
    if (player.loan.option > club.fin.transferBudget) bad('budget');
    return pushOffer(state, 'transfer', player, club.id, owner, cashDeal(player.loan.option), 'agreed');
  }
  if (owner === club.id) bad('ownPlayer');
  // Sahibi dünyada olmayan kiralık serbest oyuncu değildir: başka kulüp ona teklif yapamaz.
  if (isExternalLoan(player)) bad('onLoan');
  if (!hasForeignRoom(state, club, player)) bad('foreignLimit');
  // Kulübe sıcak bakmayan serbest oyuncu masaya oturmaz; YZ kulüpleri de onu alamaz (`ai.ts`). Beklentisi kulüpsüz kaldıkça iner.
  if (owner === null && !isInterested(state, player, club)) bad('notInterested');
  if (owner === null) return withRivals(state, pushOffer(state, 'transfer', player, club.id, null, cashDeal(0), 'agreed'), player);
  if (player.loan) bad('onLoan');
  if (isPlanned(state, playerId)) bad('planned');

  if (kind === 'pre') {
    if (player.pre) bad('preSigned');
    if (!player.contract || player.contract.end - state.today > T.preContractDays) bad('preTooEarly');
    // Kulübünün uzatma opsiyonu duran oyuncu serbest kalacağından emin değildir: ön anlaşma imzalayamaz.
    if (player.contract.option > 0) bad('clubOption');
    return withRivals(state, pushOffer(state, 'pre', player, club.id, owner, cashDeal(0), 'agreed'), player);
  }
  // Dönem kapalıyken bonservis görüşmesi yapılabilir (V4): anlaşılan oyuncu bir sonraki dönemin ilk günü katılır
  // (planlı geçiş; YZ kulüpleri de aynı yolu kullanır, `ai.ts closedWindowDay`). Kiralama yalnız dönem açıkken konuşulur.
  needOpen(state, kind, player);
  const terms = fullTerms(spec.terms, kind);
  if (kind === 'loan') {
    if (loansIn(state, club) >= T.loansIn) bad('loanLimit');
    if (terms.fee > club.fin.transferBudget) bad('budget');
  } else if (budgetCost(terms) > club.fin.transferBudget) bad('budget');
  const offer = pushOffer(state, kind, player, club.id, owner, terms, 'pending');
  // Ekranda yazan açılış talebi teklifle birlikte sözleşir (bkz. `respondTransfer`; kiralamada opsiyonun ölçüsü, `judgeLoan`).
  const stance = sellerStance(state, player, club, { offerId: offer.id })!;
  offer.ask = stance.opening;
  if (kind === 'transfer') offer.bids = stance.bidders;
  return offer;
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
  needOpen(state, offer.kind, playerOf(state, offer.player));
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
  needOpen(state, offer.kind, player);
  if (!hasForeignRoom(state, club, player)) bad('foreignLimit');
  if (offer.kind === 'loan') {
    if (ownerOf(player) !== offer.to || player.loan) bad('offerState');
    const block = borrowBlock(state, club, player, offer.counter);
    if (block) bad(block);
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
  // Sağlık raporu açıkken sözleşme yeniden görüşülmez: kullanıcı rapora karar verir (`medicalDecision`).
  if (offer.med) bad('medicalPending');
  const club = userClub(state);
  const player = playerOf(state, offer.player);
  if (ownerOf(player) !== offer.to) bad('offerState');
  needOpen(state, offer.kind, player);
  const renew = offer.kind === 'renew';
  if (!renew && offer.kind !== 'pre' && !hasForeignRoom(state, club, player)) bad('foreignLimit');
  if (offer.kind === 'transfer' && budgetCost(offer.terms) > club.fin.transferBudget) bad('budget');
  if (offer.kind === 'pre' && player.pre) bad('preSigned');
  if (renew && player.pre) bad('preSigned');

  // Maaş bütçesi: ön anlaşma gelecek sezonun yüküdür, bugünkü bütçeye sayılmaz. Kural YZ kulübüyle aynı ölçüye bakar
  // (V4.1, B5.3): şartların haftalık yükü (ücret + menajer payı + beklenen primler, `wageLoadOf`) maaş boşluğuna sığmalı.
  if (offer.kind !== 'pre' && wageLoadOf(state, player, terms) > userWageRoom(state, player)) return wageBudgetAnswer(offer);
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
  // V4.1 / T2 (D10.2): şartlarda anlaşılan alımda imzadan önce sağlık kontrolü. Bulgu varsa imza kullanıcının kararını
  // bekler (imzala / bedeli yeniden yapılandır / vazgeç); para imzadan önce el değiştirmez. Ön anlaşmada muayene
  // oyuncu katılırken yapılır sayılır (sadeleştirildi: ayrı adım yok).
  if (!renew && offer.kind === 'transfer') {
    const report = medicalReport(state, player);
    if (report.finding > MED_FINDING.clean) {
      offer.med = [report.finding, report.flags, 0];
      addInboxItem(state, 'inbox.medicalReport', { player: fullName(player), finding: report.finding }, { t: 'offer', id: offer.id });
      return { ...answer, accepted: false, ask: null, reason: 'medical' };
    }
  }
  signAgreed(state, offer, player, club, clean);
  return answer;
}

/** Görüşmesi ve (varsa) sağlık kontrolü biten işlemin imzası: yenileme, ön anlaşma, planlı geçiş ya da transfer. */
function signAgreed(state: GameState, offer: Offer, player: Player, club: Club, clean: ContractTerms): void {
  offer.contract = clean;
  offer.status = 'done';
  if (offer.kind === 'renew') signRenewal(state, player, club, clean);
  else if (offer.kind === 'pre') {
    player.pre = { club: club.id, terms: clean };
    addInboxItem(state, 'inbox.preContractSigned', { player: fullName(player) }, { t: 'player', id: player.id });
  } else if (offer.to !== null && !isWindowOpen(state) && player.clubId !== club.id) {
    // Dönem kapalı: oyuncu eski kulübünde kalır, bir sonraki dönemin ilk günü katılır ve o gün oynama hakkı kazanır.
    const join = agreeTransfer(state, player, club, offer.terms, clean);
    addInboxItem(state, 'inbox.movePlanned', { player: fullName(player), ...joinParams(join) }, { t: 'player', id: player.id });
  } else executeTransfer(state, player, club, offer.terms, clean);
}

/** Sağlık raporuna kullanıcının kararı: 0 imzala, 1 bedeli yeniden yapılandır, 2 vazgeç. */
export const MED_CHOICE = { sign: 0, restructure: 1, withdraw: 2 } as const;
export type MedicalOutcome = 'signed' | 'restructured' | 'refused' | 'withdrawn';

/**
 * Sağlık raporundan sonra kullanıcının kararı (D10.2). İmza: anlaşılan şartlarla (transfer ve maaş bütçesi yeniden denetlenir). Yeniden
 * yapılandırma (bir kez): bedelin bulguya göre bir payı maç sayısı bonusuna taşınır; satıcı paketin değeri kabul
 * sınırının raporla inen payını karşılıyorsa ve peşinat yetiyorsa kabul eder ve işlem imzalanır, değilse anlaşılan
 * şartlar geçerli kalır. Vazgeçme: teklif çekilir, para el değiştirmez, haber zinciri "sağlık kontrolü" ile kapanır.
 */
export function medicalDecision(state: GameState, offerId: number, choice: number): MedicalOutcome {
  const offer = ownOffer(state, offerId);
  const med = offer.med;
  if (offer.status !== 'agreed' || !med || !offer.contract) bad('offerState');
  const player = playerOf(state, offer.player);
  const club = userClub(state);
  if (choice === MED_CHOICE.withdraw) {
    offer.status = 'withdrawn';
    offer.day = state.today;
    addInboxItem(state, 'inbox.medicalWithdrawn', { player: fullName(player) }, { t: 'offer', id: offer.id });
    return 'withdrawn';
  }
  if (ownerOf(player) !== offer.to) bad('offerState');
  needOpen(state, offer.kind, player);
  // Anlaşmadan sonra maaş payı başka bir imzayla dolmuş olabilir: sözleşme önerisiyle aynı ölçü.
  if (wageLoadOf(state, player, offer.contract) > userWageRoom(state, player)) bad('wageBudget');
  let outcome: MedicalOutcome = 'signed';
  if (choice === MED_CHOICE.restructure) {
    if (med[2] === 1 || offer.to === null || offer.terms.fee <= 0) bad('offerState');
    med[2] = 1;
    const share = BALANCE.transfer.medicalUser.restructure[Math.max(1, Math.min(3, med[0]!)) - 1]!;
    const cut = roundMoney(offer.terms.fee * share);
    const next: DealTerms = { ...offer.terms, fee: offer.terms.fee - cut, bonus: offer.terms.bonus + cut };
    const stance = sellerStance(state, player, club, { offerId: offer.id });
    const u = deriveRng(state.meta.seed, 'offer', offer.id, 'saglik').float();
    const ok = stance !== null && stance.refuse === null && packageWorth(stance, next, player.value) >= reserveOf(stance, u) * (1 - share) &&
      next.fee >= stance.opening * stance.minUpfront * 0.9;
    if (!ok) {
      addInboxItem(state, 'inbox.medicalRestructureRefused', { player: fullName(player), club: state.clubs[offer.to]!.name }, { t: 'offer', id: offer.id });
      return 'refused';
    }
    offer.terms = next;
    outcome = 'restructured';
  } else if (choice !== MED_CHOICE.sign) bad('offerState');
  if (offer.kind === 'transfer' && budgetCost(offer.terms) > club.fin.transferBudget) bad('budget');
  if (!hasForeignRoom(state, club, player)) bad('foreignLimit');
  delete offer.med;
  signAgreed(state, offer, player, club, offer.contract);
  return outcome;
}

function ownPlayer(state: GameState, playerId: number): Player {
  const player = findPlayer(state, playerId);
  if (!player || player.clubId !== state.user.clubId) bad('noPlayer');
  return player;
}

/** Dönem kapalıyken satışında anlaşılan oyuncu katılma gününe kadar kulüptedir ama artık yenilenmez, bırakılmaz, listeye konmaz. */
function unsoldPlayer(state: GameState, playerId: number): Player {
  const player = ownPlayer(state, playerId);
  if (isSoldAhead(state, playerId)) bad('planned');
  return player;
}

/** Kendi oyuncusuyla yenileme görüşmesini açar (varsa süren görüşmeyi döndürür). */
export function openRenewal(state: GameState, playerId: number): Offer {
  const player = unsoldPlayer(state, playerId);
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
  // Kiralama teklifi dönemle birlikte düşer (`lapseLoan`); bonservis dönem kapalıyken de kabul edilebilir: oyuncu sıradaki dönemin ilk günü ayrılır.
  if (offer.kind === 'loan' ? !isWindowOpen(state) : !dealsOpen(state)) bad('windowClosed');
  if (stayingSquad(state, userClub(state)).length <= 14) bad('squadTooSmall');
  // Teklif günler önce yapılmış olabilir: alıcının bugünkü ödeme gücü yetmiyorsa teklifini çeker.
  if (!canPay(state, buyer, offer.terms) || (!isWindowOpen(state) && !hasForeignRoom(state, buyer, player))) {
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
  else {
    const join = agreeTransfer(state, player, buyer, offer.terms, offer.contract ?? withRelClause(state, buyer, player, standardTerms(state, player, buyer, 3)));
    if (join > state.today) {
      const names = { player: fullName(player), club: buyer.name, fee: offer.terms.fee + offer.terms.later };
      addInboxItem(state, 'inbox.salePlanned', { ...names, ...joinParams(join) }, { t: 'player', id: player.id });
    }
  }
  offer.status = 'done';
}

/** Kullanıcı, oyuncusu için gelen teklifi yanıtlar. */
export function respondOffer(state: GameState, offerId: number, accept: boolean): void {
  const offer = incomingOffer(state, offerId);
  if (!accept) {
    offer.status = 'rejected';
    offer.day = state.today;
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
  if (offer.kind === 'loan' && !isWindowOpen(state)) bad('windowClosed');
  const buyer = state.clubs[offer.from]!;
  const terms = fullTerms({ ...offer.terms, ...input }, offer.kind);
  const u = deriveRng(state.meta.seed, 'counter', offer.id).float();
  const budget = spendableNow(state, buyer);
  if (offer.kind === 'loan') {
    const wage = Math.round(((player.contract?.wage ?? 0) * terms.share) / 100);
    const room = buyer.fin.wageBudget - wageBill(state, buyer);
    if (wage <= room && terms.fee <= Math.min(budget, Math.max(offer.terms.fee, player.value * 0.05))) {
      offer.terms = terms;
      completeIncoming(state, offer);
      return 'accepted';
    }
    offer.status = 'withdrawn';
    return 'withdrawn';
  }
  const max = player.value * (T.aiMaxBase + T.aiMaxSpread * u);
  // Alıcı satış payını satıcıyla aynı beklentiyle tartar (`sellOn.ts`): pay isteyen kullanıcı bedelden o kadar indirir.
  const resale = resaleRate(state, player, userClub(state), buyer);
  if (dealCost(terms, player.value, resale) <= max && budgetCost(terms) <= budget) {
    offer.terms = terms;
    completeIncoming(state, offer);
    return 'accepted';
  }
  const current = dealCost(offer.terms, player.value, resale);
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
  const player = unsoldPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  player.listed = listed;
  if (listed) delete player.keep;
}

/** Kullanıcı oyuncusuna "satılık değil" der ya da işareti kaldırır; işaretli oyuncu satış listesinden çıkar. */
export function setKeep(state: GameState, playerId: number, on: boolean): void {
  const player = unsoldPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  if (on) {
    player.keep = true;
    player.listed = false;
  } else delete player.keep;
}

export function setForLoan(state: GameState, playerId: number, on: boolean): void {
  const player = unsoldPlayer(state, playerId);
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
  const player = unsoldPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  if (!player.contract || player.contract.option <= 0) bad('noOption');
  exerciseOption(player.contract);
  player.value = valueOf(state, player);
}

export function releaseOwnPlayer(state: GameState, playerId: number): void {
  const player = unsoldPlayer(state, playerId);
  if (player.loan) bad('onLoan');
  const club = userClub(state);
  // Satışında anlaşılan oyuncular katılma günü gidecek: asgari, onlarsız kalan kadroyla ölçülür (teklif kabulüyle aynı ölçü).
  if (stayingSquad(state, club).length <= 14) bad('squadTooSmall');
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
  if (isFiller(playerId) || !findPlayer(state, playerId)) bad('noPlayer');
  if (list.length >= 50) list.shift();
  list.push(playerId);
  return true;
}
