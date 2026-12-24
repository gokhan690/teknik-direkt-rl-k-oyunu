/**
 * YZ satış kararları (V4.1 / T1): kimliğin satış tarafı ve satıcıyla aynı fiyat kuralına bağlanan satışlar.
 *
 * - `aiPeakSale`: geliştir-sat kulübü olgunluk yaşındaki (`clubIdent.peakAge`) değerli oyuncusunu, yedeği hazırsa,
 *   kendinden itibarlı ve ödeyebilen bir kulübe satar; sözleşmesi azalan oyuncu (bedelsiz gitmeden) önce satılır.
 * - `aiTriggerClause`: YZ kulübü kullanıcının oyuncusunun serbest kalma maddesini öder (kullanıcı reddedemez).
 * - `settleWithCounter`: alıcının ilk teklifi, satıcının kararı (`pricing.ts judgeDeal`) ve gerekirse satıcının son karşı
 *   teklifi; zorunlu satış ve olgunluk satışı aynı yolu kullanır. Gizli kabul sınırı alıcıya açılmaz: alıcı yalnız yanıtı
 *   ve karşı teklifi görür.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { wageBill as wageBill_i } from '../finance/finance';
import type { Club, DealTerms, GameState, Player } from '../model/state';
import { roundMoney as roundMoney_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { squadOf as squadOf_i } from '../world/lookup';
import { isInterested as isInterested_i } from './contract';
import { aiWeeklyLoad as aiWeeklyLoad_i, promisedWages as promisedWages_i } from './contractCost';
import { marketTenure as marketTenure_i } from '../player/deals';
import { cashDeal as cashDeal_i } from './deal';
import { singleCeiling as singleCeiling_i, willingToPay as willingToPay_i } from './economy';
import { executeTransfer as executeTransfer_i, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, isSettling as isSettling_i, isWindowOpen as isWindowOpen_i } from './market';
import { annotateNews as annotateNews_i, noteWhy as noteWhy_i, WHY as WHY_i } from './squadPlan';
import { groupOf as groupOf_i } from '../player/groups';
import { medicalPasses as medicalPasses_i } from './medical';
import { dealsOpen as dealsOpen_i } from './pending';
import { agreeTransfer as agreeTransfer_i, isPlanned as isPlanned_i, joinParams as joinParams_i, nextWindowDay as nextWindowDay_i } from './planned';
import { clubPolicy as clubPolicy_i, yearsFor as yearsFor_i } from './policy';
import { counterTerms as counterTerms_i, judgeDeal as judgeDeal_i, sellerStance as sellerStance_i, sellerThin as sellerThin_i, type SellerStance } from './pricing';
import { replacementReadiness as replacementReadiness_i } from './readiness';
import { aiTerms as aiTerms_i, canBid as canBid_i, groupCap as groupCap_i, canPay as canPay_i, spendable as spendable_i } from './rivals';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const wageBill = wageBill_i;
const roundMoney = roundMoney_i;
const addInboxItem = addInboxItem_i;
const squadOf = squadOf_i;
const isInterested = isInterested_i;
const aiWeeklyLoad = aiWeeklyLoad_i;
const cashDeal = cashDeal_i;
const marketTenure = marketTenure_i;
const singleCeiling = singleCeiling_i;
const willingToPay = willingToPay_i;
const executeTransfer = executeTransfer_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const isSettling = isSettling_i;
const isWindowOpen = isWindowOpen_i;
const annotateNews = annotateNews_i;
const noteWhy = noteWhy_i;
const WHY = WHY_i;
const groupOf = groupOf_i;
const medicalPasses = medicalPasses_i;
const isPlanned = isPlanned_i;
const dealsOpen = dealsOpen_i;
const agreeTransfer = agreeTransfer_i;
const joinParams = joinParams_i;
const nextWindowDay = nextWindowDay_i;
const promisedWages = promisedWages_i;
const clubPolicy = clubPolicy_i;
const yearsFor = yearsFor_i;
const counterTerms = counterTerms_i;
const judgeDeal = judgeDeal_i;
const sellerStance = sellerStance_i;
const sellerThin = sellerThin_i;
const replacementReadiness = replacementReadiness_i;
const aiTerms = aiTerms_i;
const canBid = canBid_i;
const groupCap = groupCap_i;
const canPay = canPay_i;
const spendable = spendable_i;

const T = BALANCE.transfer;
const CI = BALANCE.clubIdent;

/** Bedelin ödeme şekli: peşin, yetmezse yarısı bir yıla yayılır; ödeme gücü o da yetmiyorsa null. */
export function payableDeal(state: GameState, buyer: Club, price: number): DealTerms | null {
  const cash = cashDeal(price);
  if (canPay(state, buyer, cash)) return cash;
  const later = roundMoney((price * 0.5) / T.laterWorth[0]);
  const split = { ...cash, fee: roundMoney(price * 0.5), later, months: 12 };
  return canPay(state, buyer, split) ? split : null;
}

/**
 * Alıcı `price` ile açar; satıcı kabul ederse o paket, karşı teklif verirse satıcının son turdaki karşı paketi (alıcı
 * ödeyebiliyor ve `cap` sınırına sığıyorsa; varsayılan tek alım sınırı). Reddederse ya da ödenemiyorsa null. `u`: teklifin
 * adlandırılmış çekilişi.
 */
export function settleWithCounter(
  state: GameState, buyer: Club, stance: SellerStance, price: number, value: number, u: number, cap = singleCeiling(state, buyer),
): DealTerms | null {
  const first = payableDeal(state, buyer, price);
  if (!first) return null;
  const verdict = judgeDeal(stance, first, value, u).verdict;
  if (verdict === 'accept') return first;
  if (verdict === 'reject') return null;
  const counter = counterTerms(stance, first, value, u, T.maxRounds);
  if (!canPay(state, buyer, counter) || counter.fee + counter.later > cap) return null;
  return judgeDeal(stance, counter, value, u).verdict === 'accept' ? counter : null;
}

/**
 * Geliştir-sat kulübünün olgunluk satışı: olgunluk yaşındaki en değerli `peakTop` oyuncu arasından sözleşmesi en kısa
 * olan (eşitlikte en değerli); yedeği hazır değilse (oyuncu gidince kadro açıkta kalırsa) satmaz. Alıcı: kendinden
 * itibarlı, kadrosunda yeri olan, oyuncuyu isteyen ve ödeyebilen kulüplerin en itibarlısı. Masada açık teklifi olan
 * oyuncu satılmaz. Satış gerçekleştiyse true.
 */
export function aiPeakSale(state: GameState, club: Club): boolean {
  if (!isWindowOpen(state)) return false;
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMin + 1) return false;
  const [lo, hi] = CI.peakAge;
  // Masada açık teklifi olan oyuncu satışa çıkarılmaz: önce o teklif yanıtlanır.
  const onTable = new Set<number>();
  for (const o of state.transfers.offers) if (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed') onTable.add(o.player);
  const prime: Player[] = [];
  for (const p of squad) {
    if (p.loan !== null || p.pre !== null || p.listed || marketTenure(state, p) < 180 || isPlanned(state, p.id) || onTable.has(p.id)) continue;
    const age = ageOn(p.birth, state.today);
    if (age >= lo! && age <= hi!) prime.push(p);
  }
  if (prime.length === 0) return false;
  prime.sort((a, b) => b.value - a.value || a.id - b.id);
  const left = (p: Player) => (p.contract ? p.contract.end : 0);
  const target = prime.slice(0, CI.peakTop).sort((a, b) => left(a) - left(b) || b.value - a.value || a.id - b.id)[0]!;
  if (sellerThin(state, club, target) || replacementReadiness(state, club, target, true).level >= 2) return false;
  let buyer: Club | null = null;
  for (const other of state.clubs) {
    if (other.id === club.id || other.id === state.user.clubId || other.rep <= club.rep || other.squad.length >= T.squadMax) continue;
    if (spendable(other) * 2 < target.value || (buyer && other.rep < buyer.rep)) continue;
    if (!canBid(state, other, target, target.value) || singleCeiling(state, other) < target.value) continue;
    if (!buyer || other.rep > buyer.rep || (other.rep === buyer.rep && other.id < buyer.id)) buyer = other;
  }
  if (!buyer) return false;
  const stance = sellerStance(state, target, buyer);
  if (!stance || stance.refuse !== null) return false;
  const u = deriveRng(state.meta.seed, 'aiAsk', target.id, state.today).float();
  // V4.1 / P1c: alıcı ödemeye razı olduğundan fazlasını açmaz ve karşı teklifte de aşmaz (`economy.ts willingToPay`).
  const willing = Math.min(willingToPay(state, buyer, target, { shortage: false, policy: clubPolicy(state, buyer), deadline: false }), groupCap(state, buyer, groupOf(target)));
  const cap = Math.min(singleCeiling(state, buyer), willing);
  const deal = settleWithCounter(state, buyer, stance, Math.min(stance.opening, willing), target.value, u, cap);
  if (!deal || deal.fee + deal.later > cap) return false;
  const [ylo, yhi] = yearsFor(ageOn(target.birth, state.today));
  const years = deriveRng(state.meta.seed, 'zirve-satis', state.today, club.id, target.id).int(ylo, yhi);
  executeTransfer(state, target, buyer, deal, aiTerms(state, buyer, target, years));
  // Gerekçe (C8.2): satan geliştir-sat kulübü olgunluk satışı, alan kulüp izlediği aday.
  noteWhy(state, target.id, club.id, buyer.id, WHY.scouted, groupOf(target), WHY.peak);
  annotateNews(state, target.id, WHY.scouted, groupOf(target), WHY.peak);
  return true;
}

/**
 * YZ kulübü kullanıcının oyuncusunun serbest kalma maddesini öder (B4.3). Aday: maddesi `budget` içinde, kulübün
 * kadro ortalamasını en az `clauseGain` aşan (gerçek takviye), kulübe gelmek isteyen, yabancı sınırına takılmayan, sağlık
 * kontrolünden geçen ve maaşı kulübün maaş bütçesine sığan oyuncu; birden çoksa en yetenekli. Kullanıcı reddedemez.
 */
export function aiTriggerClause(state: GameState, club: Club, userSquad: readonly Player[], average: number, budget: number): boolean {
  if (!dealsOpen(state)) return false;
  const join = nextWindowDay(state);
  let best: Player | null = null;
  for (const p of userSquad) {
    const clause = p.contract?.clause ?? 0;
    if (clause <= 0 || clause > budget || p.loan !== null || p.pre !== null || p.ca < average + CI.clauseGain || isPlanned(state, p.id) || isSettling(state, p)) continue;
    // Dönem kapalıyken: katılma gününden önce sözleşmesi bitecek oyuncunun maddesi ödenmez.
    if (p.contract!.end < join) continue;
    if (best && p.ca <= best.ca) continue;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p) || !medicalPasses(state, p)) continue;
    best = p;
  }
  if (!best) return false;
  const clause = best.contract!.clause!;
  if (aiWeeklyLoad(state, best, club) > club.fin.wageBudget - wageBill(state, club) - promisedWages(state, club.id) || !canPay(state, club, cashDeal(clause))) return false;
  const [lo, hi] = yearsFor(ageOn(best.birth, state.today));
  const years = deriveRng(state.meta.seed, 'madde-odeme', state.today, club.id, best.id).int(lo, hi);
  const name = fullName(best);
  const day = agreeTransfer(state, best, club, cashDeal(clause), aiTerms(state, club, best, years));
  const names = { player: name, club: club.name, fee: clause };
  if (day > state.today) addInboxItem(state, 'inbox.clausePlanned', { ...names, ...joinParams(day) }, { t: 'player', id: best.id });
  else addInboxItem(state, 'inbox.clauseTriggered', names, { t: 'club', id: club.id });
  return true;
}
