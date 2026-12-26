/**
 * YZ kulüplerinin transfer mantığı: kadro ihtiyacı analizi, aday tarama ve alım, fazlalıkların satış
 * listesine konması, gençlerin kiralık gönderilmesi, sözleşmesi bitenlerle ön anlaşma ve kullanıcının
 * oyuncularına teklifler. Bütçe disiplini: kulüp transfer bütçesini, kasasını ve maaş bütçesini aşmaz.
 */

import { agreeTransfer as agreeTransfer_i, isPlanned as isPlanned_i, nextWindowDay as nextWindowDay_i } from './planned';
import { dealsOpen as dealsOpen_i, futureSquad as futureSquad_i, stayingSquad as stayingSquad_i } from './pending';
import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, fromYmd as fromYmd_i } from '../core/gameDate';
import { dataEpoch as dataEpoch_i } from '../core/dataEpoch';
import { deriveRng as deriveRng_i, rejectLimit as rejectLimit_i, type Rng } from '../core/rng';
import { wageBill as wageBill_i } from '../finance/finance';
import { aiShiftBudget as aiShiftBudget_i } from '../finance/budgetShift';
import { sellNeeded as sellNeeded_i } from '../finance/owner';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { GROUP_COUNT as GROUP_COUNT_i, GROUP_MIN as GROUP_MIN_i, GROUP_TARGET as GROUP_TARGET_i, groupCounts as groupCounts_i, groupOf as groupOf_i, rankInSquad as rankInSquad_i, withGroupMemo as withGroupMemo_i } from '../player/groups';
import { roundMoney as roundMoney_i, withHeldFixtures as withHeldFixtures_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { choose as choose_i } from './choice';
import { groupTargets as groupTargets_i, styleFit as styleFit_i } from './fit';
import { identityScore as identityScore_i } from './identity';
import { MEDICAL as MEDICAL_i, medicalOf as medicalOf_i, medicalPasses as medicalPasses_i } from './medical';
import { isInterested as isInterested_i, standardTerms as standardTerms_i } from './contract';
import { withRelClause as withRelClause_i } from './relClause';
import { aiWeeklyLoad as aiWeeklyLoad_i, fitsWageRoom as fitsWageRoom_i, promisedWages as promisedWages_i } from './contractCost';
import { marketTenure as marketTenure_i } from '../player/deals';
import { cashDeal as cashDeal_i, extrasValue as extrasValue_i } from './deal';
import { outgrowWeek as outgrowWeek_i } from './outgrow';
import { clubKnowledge as clubKnowledge_i, aiPotential as aiPotential_i, watchKnow as watchKnow_i } from './insight';
import { loanPackage as loanPackage_i } from './loanTerms';
import { askingPrice as askingPrice_i, executeTransfer as executeTransfer_i, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, isSettling as isSettling_i, isWindowOpen as isWindowOpen_i, loansIn as loansIn_i, releasePlayer as releasePlayer_i, startLoan as startLoan_i } from './market';
import { isCooling as isCooling_i, resolveOffers as resolveOffers_i } from './offers';
import { lightImport as lightImport_i, singleCeiling as singleCeiling_i, willingToPay as willingToPay_i, type BuyUrgency } from './economy';
import { identOf as identOf_i, TRANSFER_ID as TRANSFER_ID_i } from './identity';
import { aiPeakSale as aiPeakSale_i, aiTriggerClause as aiTriggerClause_i, settleWithCounter as settleWithCounter_i } from './sales';
import { replacementReadiness as replacementReadiness_i, windowDaysLeft as windowDaysLeft_i, withReadinessMemo as withReadinessMemo_i, type Readiness } from './readiness';
import { aiPackage as aiPackage_i, keepsStar as keepsStar_i, sellerStance as sellerStance_i, winterDeal as winterDeal_i } from './pricing';
import { ageScore as ageScore_i, clubPolicy as clubPolicy_i, POLICY as POLICY_i, potentialWeight as potentialWeight_i, yearsFor as yearsFor_i, type Policy } from './policy';
import { aiTerms as aiTerms_i, canBid as canBid_i, groupCap as groupCap_i, canPay as canPay_i, spendable as spendable_i, spendableNow as spendableNow_i, squadAverage as squadAverage_i } from './rivals';
import { annotateNews as annotateNews_i, leftCover as leftCover_i, noteWhy as noteWhy_i, planNeed as planNeed_i, sellReason as sellReason_i, squadPlan as squadPlan_i, WHY as WHY_i, type BuyNeed, type SquadPlan } from './squadPlan';
import { aiMedicalFails as aiMedicalFails_i } from './medical';
import { aiYouthLoan as aiYouthLoan_i } from '../youth/aiDevelop';

const withGroupMemo = withGroupMemo_i;
const outgrowWeek = outgrowWeek_i;
const withReadinessMemo = withReadinessMemo_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const isPlanned = isPlanned_i;
const agreeTransfer = agreeTransfer_i;
const nextWindowDay = nextWindowDay_i;
const dealsOpen = dealsOpen_i;
const futureSquad = futureSquad_i;
const stayingSquad = stayingSquad_i;
const promisedWages = promisedWages_i;
const spendableNow = spendableNow_i;
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const deriveRng = deriveRng_i;
const rejectLimit = rejectLimit_i;
const dataEpoch = dataEpoch_i;
const wageBill = wageBill_i;
const aiShiftBudget = aiShiftBudget_i;
const sellNeeded = sellNeeded_i;
const GROUP_COUNT = GROUP_COUNT_i;
const GROUP_MIN = GROUP_MIN_i;
const GROUP_TARGET = GROUP_TARGET_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const rankInSquad = rankInSquad_i;
const roundMoney = roundMoney_i;
const withHeldFixtures = withHeldFixtures_i;
const addInboxItem = addInboxItem_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;
const choose = choose_i;
const groupTargets = groupTargets_i;
const styleFit = styleFit_i;
const identityScore = identityScore_i;
const MEDICAL = MEDICAL_i;
const medicalOf = medicalOf_i;
const medicalPasses = medicalPasses_i;
const isInterested = isInterested_i;
const standardTerms = standardTerms_i;
const withRelClause = withRelClause_i;
const aiWeeklyLoad = aiWeeklyLoad_i;
const fitsWageRoom = fitsWageRoom_i;
const cashDeal = cashDeal_i;
const marketTenure = marketTenure_i;
const extrasValue = extrasValue_i;
const clubKnowledge = clubKnowledge_i;
const aiPotential = aiPotential_i;
const watchKnow = watchKnow_i;
const askingPrice = askingPrice_i;
const executeTransfer = executeTransfer_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const isWindowOpen = isWindowOpen_i;
const loansIn = loansIn_i;
const loanPackage = loanPackage_i;
const isSettling = isSettling_i;
const releasePlayer = releasePlayer_i;
const startLoan = startLoan_i;
const resolveOffers = resolveOffers_i;
const isCooling = isCooling_i;
const replacementReadiness = replacementReadiness_i;
const windowDaysLeft = windowDaysLeft_i;
const aiPackage = aiPackage_i;
const sellerStance = sellerStance_i;
const keepsStar = keepsStar_i;
const winterDeal = winterDeal_i;
const ageScore = ageScore_i;
const clubPolicy = clubPolicy_i;
const POLICY = POLICY_i;
const potentialWeight = potentialWeight_i;
const yearsFor = yearsFor_i;
const aiTerms = aiTerms_i;
const canBid = canBid_i;
const groupCap = groupCap_i;
const canPay = canPay_i;
const spendable = spendable_i;
const squadAverage = squadAverage_i;
const lightImport = lightImport_i;
const singleCeiling = singleCeiling_i;
const willingToPay = willingToPay_i;
const identOf = identOf_i;
const TRANSFER_ID = TRANSFER_ID_i;
const aiPeakSale = aiPeakSale_i;
const aiTriggerClause = aiTriggerClause_i;
const settleWithCounter = settleWithCounter_i;
const annotateNews = annotateNews_i;
const leftCover = leftCover_i;
const noteWhy = noteWhy_i;
const planNeed = planNeed_i;
const sellReason = sellReason_i;
const squadPlan = squadPlan_i;
const WHY = WHY_i;
const aiMedicalFails = aiMedicalFails_i;
const aiYouthLoan = aiYouthLoan_i;

export { spendable, squadAverage };

const T = BALANCE.transfer;

/** Serbest yıldız: kulübü olmayan, yeteneği `freeStarCa` ve üstü. */
export function isFreeStar(target: Player): boolean {
  return target.clubId === null && target.ca >= BALANCE.transfer.choice.freeStarCa;
}

/**
 * Rakip talip tarama sırası. Serbest yıldızda en itibarlı kulüpler önce bakılır ve izleme şartı aranmaz (oyuncu seçer);
 * diğer oyuncularda kulüp sırası.
 */
export function rivalOrder(state: GameState, target: Player): readonly Club[] {
  return isFreeStar(target) ? [...state.clubs].sort((a, b) => b.rep - a.rep || a.id - b.id) : state.clubs;
}
const PO = T.policy;
const CI = BALANCE.clubIdent;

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

/**
 * Kulüp, kadrosundan bu mevki grubundan bir oyuncu verebilir mi: kadro `T.squadMin`in üstünde ve grup asgarinin üstünde.
 * Kadro büyüklüğü ve gruptaki sayı tek geçişte sayılır (kadro dizisi üretilmez; grup sayısı asgariyi aşınca o gruba
 * bakmak bırakılır): sonuç `groupCounts(squadOf(...))[grup] > asgari` ile aynıdır.
 */
function clubCanSell(state: GameState, seller: Club, group: number): boolean {
  const min = GROUP_MIN[group]!;
  if (sellMemo === null) return clubCanSellRaw(state, seller, group, min);
  // Gün kapsamlı bellek: kadro kimlik listesi aynıysa (oyuncuların mevki grubu gün boyunca sabittir) sayımlar aynıdır.
  let row = sellMemo.get(seller.id);
  // Kadro dizisi yalnız ekleyerek (aynı dizi, uzunluk artar) ya da yeni dizi kurarak (`filter`) değişir; yerinde aynı uzunlukta
  // değişiklik yoktur: dizi kimliği ve uzunluğu değişmediyse içerik de aynıdır (denetim kipi kimlik listesini de karşılaştırır).
  // Bellek günler arası korunur (bkz. `withSellMemo`): önceki günden kalan satırın kimlik listesi bir kez karşılaştırılır.
  if (row === undefined || row.arr !== seller.squad || row.ids.length !== seller.squad.length || ((sellMemoAudit.on || row.day !== state.today) && !sameIds(row.ids, seller.squad))) {
    if (row !== undefined && row.arr === seller.squad && row.ids.length === seller.squad.length && sellMemoAudit.on && row.day === state.today) throw new Error(`satış belleği eskidi: kulüp ${seller.id}`);
    const counts = [0, 0, 0, 0, 0, 0];
    let size = 0;
    for (const id of seller.squad) {
      const p = findPlayer(state, id);
      if (!p) continue;
      size++;
      counts[groupOf(p)]!++;
    }
    row = { arr: seller.squad, ids: seller.squad.slice(), size, counts, day: state.today };
    sellMemo.set(seller.id, row);
  } else row.day = state.today;
  const ok = row.size > T.squadMin && row.counts[group]! > min;
  if (sellMemoAudit.on) {
    sellMemoAudit.checks++;
    if (ok !== clubCanSellRaw(state, seller, group, min)) throw new Error(`satış belleği eskidi: kulüp ${seller.id}`);
  }
  return ok;
}

/** Hata ayıklama: bellekten okunan her cevap baştan hesaplananla karşılaştırılır (testler açar; üretimde kapalı). */
export const sellMemoAudit = { on: false, checks: 0 };
type SellRow = { arr: number[]; ids: number[]; size: number; counts: number[]; day: number };
let sellMemo: Map<number, SellRow> | null = null;
/** Günler arası korunan satır tablosu ve sahibi: oyuncu dizisi, hafta ve veri sürümü aynıysa mevki grupları değişmemiştir. */
let sellStore: { map: Map<number, SellRow>; players: readonly Player[]; week: number; epoch: number } | null = null;

/**
 * `fn` süresince `clubCanSell` cevapları kulüp başına bellekten gelir (kadro değişince kendiliğinden yenilenir). Satırlar
 * günler arası korunur: mevki grubu yalnızca haftalık gelişim, mevki eğitimi ve oyuncu çıkarmayla değişir (veri sürümü, bkz.
 * `core/dataEpoch.ts`); önceki günden kalan satırın kimlik listesi kullanılmadan önce bir kez karşılaştırılır.
 */
function withSellMemo<T>(state: GameState, fn: () => T): T {
  const prev = sellMemo;
  const week = Math.floor(state.today / 7);
  const st = sellStore;
  if (st !== null && st.players === state.players && st.week === week && st.epoch === dataEpoch.n) sellMemo = st.map;
  else {
    sellMemo = new Map();
    sellStore = { map: sellMemo, players: state.players, week, epoch: dataEpoch.n };
  }
  try {
    return fn();
  } finally {
    sellMemo = prev;
  }
}

function sameIds(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function clubCanSellRaw(state: GameState, seller: Club, group: number, min: number): boolean {
  let size = 0;
  let inGroup = 0;
  for (const id of seller.squad) {
    const p = findPlayer(state, id);
    if (!p) continue;
    size++;
    if (inGroup <= min && groupOf(p) === group) inGroup++;
  }
  return size > T.squadMin && inGroup > min;
}

/** Dönem kapalıyken anlaşıp gidecek oyuncular düşülünce de kulüp bu mevki grubundan bir oyuncu verebilir mi. */
function canSpare(state: GameState, seller: Club, group: number): boolean {
  const present = squadOf(state, seller);
  const staying = stayingSquad(state, seller, present);
  return staying === present || (staying.length > T.squadMin && groupCounts(staying)[group]! > GROUP_MIN[group]!);
}

/** Dönem kapalıyken aranmaz: serbest oyuncu (hemen katılır, `aiBuy` olağan yolu) ve katılma gününden önce bedelsiz kalacak oyuncu. */
function leavesFree(p: Player, join: number): boolean {
  return p.clubId === null || p.contract === null || p.contract.end < join;
}

/** Satıcı bu oyuncuyu verebilir mi (kadro ve mevki grubu asgarisi). */
function canSell(state: GameState, player: Player): boolean {
  // Planlı geçişi bekleyen oyuncu satılmaz (anlaşması yapılmış, katılma gününü bekliyor).
  if (isPlanned(state, player.id)) return false;
  if (player.clubId === null) return true;
  return clubCanSell(state, state.clubs[player.clubId]!, groupOf(player));
}

/** YZ alıcının satıcıya önereceği şartlar: çoğunlukla peşin; genç oyuncuda satış payı, dar bütçede taksit. */
function aiDeal(
  state: GameState, rng: Rng, buyer: Club, seller: Club, player: Player, price: number, age: number, resale: number, single = Infinity,
): DealTerms | null {
  // V4.1 / T2: kulübünü aşan oyuncunun tek alım tavanını peşin aşan bedeli sözleşme yıllarına yayılır (tavan yıllık
  // taahhüttür).
  if (price > single) {
    if (!BALANCE.outgrow.spread || !player.wantAway) return null;
    const spread = spreadDeal(price);
    return yearOneCost(spread) <= single && canPay(state, buyer, spread) ? spread : null;
  }
  let terms = cashDeal(price);
  if (age <= 23 && seller.rep < buyer.rep * 0.9 && rng.float() < 0.5) {
    const sellOn = rng.int(1, 2) * 10;
    terms = { ...terms, sellOn };
    terms.fee = roundMoney(Math.max(price * T.minUpfront, price - extrasValue(terms, player.value, resale)));
  }
  if (canPay(state, buyer, terms)) return terms;
  // Peşin ödeyemiyorsa yarısını bir yıla yayar (satıcı vadeli parayı daha değersiz sayar); vade de gelecek
  // bütçelere sığmıyorsa alamaz (bkz. rivals.ts canPay).
  const later = roundMoney((terms.fee * 0.5) / T.laterWorth[0]);
  terms = { ...terms, fee: roundMoney(terms.fee * 0.5), later, months: 12 };
  return canPay(state, buyer, terms) ? terms : null;
}

/**
 * Taksitli büyük alım (V4.1 / T2): satıcının istediği en az peşin pay (`minUpfront`), kalanı en uzun vadeye
 * (`maxMonths`) yayılır; satıcı vadeli parayı daha değersiz saydığı için taksit toplamı o oranda büyür. Toplam bedel
 * (peşin + taksit) en büyük bonservis ve net harcama ölçülerine aynen girer.
 */
export function spreadDeal(price: number): DealTerms {
  const fee = roundMoney(price * T.minUpfront);
  return { ...cashDeal(fee), later: roundMoney((price - fee) / T.laterWorth[1]!), months: T.maxMonths };
}

/** Anlaşmanın ilk yılda ödenen kısmı: peşin + ilk 12 ayın taksitleri (tek alım tavanı bu yıllık taahhüde uygulanır). */
export function yearOneCost(terms: DealTerms): number {
  if (terms.months <= 0 || terms.later <= 0) return terms.fee + terms.later;
  return terms.fee + Math.round((terms.later * Math.min(12, terms.months)) / terms.months);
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
 * Kulübün kalıcı transfer kimliği (`identity.ts`) aynı adayı kulüpten kulübe farklı tartar.
 */
export function candidateScore(
  state: GameState, club: Club, policy: Policy, p: Player, age: number, price: number, budget: number, wage: number, wageRoom: number,
  ctx?: CandidateContext,
): number {
  const estPa = aiPotential(state, club, p);
  const upside = Math.max(0, estPa - p.ca) * potentialWeight(policy, age);
  const priceLoad = budget > 0 ? (price / budget) * (PO.price + (age >= 31 ? PO.oldPrice : 0)) : 0;
  const wageLoad = wageRoom > 0 ? (wage / wageRoom) * PO.wage : 0;
  let agePart = ageScore(policy, age);
  if (!ctx) return p.ca + upside + agePart - priceLoad - wageLoad;
  const shortTerm = ctx.shortage && (policy === POLICY.win || policy === POLICY.survive);
  if (shortTerm && agePart < 0) agePart *= PO.shortTerm;
  const unknown = (1 - Math.max(0, Math.min(100, ctx.know)) / 100) * PO.unknown;
  const upgrade = ctx.shortage ? 0 : Math.min(PO.upgradeCap, Math.max(0, p.ca - ctx.best) * PO.upgrade);
  const now = p.ca * PO.nowWeight[policy]!;
  // Kulübün kalıcı yaklaşımı (C8): geçici hedefle (politika) birleşir; küme tehlikesinde etkisi azalır.
  const ident = identityScore(club, policy, p, age, estPa, price, budget, wage, wageRoom);
  return p.ca + upside + agePart + upgrade + now + ident + (ctx.fit ?? 0) - unknown - priceLoad - wageLoad;
}

/**
 * Ölçüm kancası (yalnız testler kurar; üretimde null, davranışı değiştirmez): her YZ alım kararında kısa listeyi
 * (aday, puan, uygunluk payı) ve seçilen adayı bildirir. Karar düzeyinde sayım için ("uygunluk seçimi kaç kez çevirdi").
 */
export interface BuyDecision {
  club: number;
  group: number;
  cands: { player: Player; score: number; fit: number }[];
  chosen: number;
}
export const buyProbe: { on: ((d: BuyDecision) => void) | null } = { on: null };

/** Gün başına bir kez kurulan yıldız radarı: kulüplü en yüksek yetenekli `radarTop` oyuncu (durumdan türer). */
let radar: { state: GameState; day: number; list: Player[] } | null = null;

export function starRadar(state: GameState): readonly Player[] {
  if (radar && radar.state === state && radar.day === state.today) return radar.list;
  // Yeteneğe göre azalan, eşitlikte kimliğe göre artan ilk `radarTop` oyuncu (kulüplü, kiralık değil). Sıra tam sıra olduğundan,
  // bütün oyuncuların ilk `RADAR_POOL`'unu bu sırayla tutan kısa liste (haftada bir kurulur) taranınca bulunan ilk `radarTop`
  // uygun oyuncu, bütün oyuncuların taranmasıyla bulunanla aynıdır; liste yetmezse (çok sayıda serbest / kiralık) tam tarama yapılır.
  const top = BALANCE.squadPlan.radarTop;
  let list: Player[] = [];
  if (top > 0) {
    const short = radarShortlist(state, top);
    if (short !== null) {
      for (let i = 0; i < short.length && list.length < top; i++) {
        const p = short[i]!;
        if (p.clubId !== null && p.loan === null) list.push(p);
      }
      if (list.length < top) list = radarScan(state.players, top);
      else radarAudit.short++;
      if (radarAudit.on) {
        radarAudit.hits++;
        const raw = radarScan(state.players, top);
        if (raw.length !== list.length || raw.some((p, i) => p !== list[i])) throw new Error('yıldız radarı belleği eskidi');
      }
    } else list = radarScan(state.players, top);
  }
  radar = { state, day: state.today, list };
  return radar.list;
}

/** Gün başına bir kez kurulan serbest oyuncu listesi: değeri en yüksek `freeRadar` oyuncu (durumdan türer; gün içinde imzalayan çağıranda elenir). */
let freeList: { state: GameState; day: number; list: Player[] } | null = null;

/**
 * Serbest piyasadaki değerli oyuncuları her kulüp bilir: YZ kulübü yalnız rastgele örneğe bakıp bedelsiz bir takviyeyi haftalarca kaçırmaz.
 * İhtiyaç, maaş, yabancı sınırı ve oyuncunun isteği yine aday süzgecindedir.
 */
export function freeRadar(state: GameState): readonly Player[] {
  if (freeList && freeList.state === state && freeList.day === state.today) return freeList.list;
  const free: Player[] = [];
  for (const p of state.players) if (p.clubId === null && p.loan === null) free.push(p);
  free.sort((a, b) => b.value - a.value || a.id - b.id);
  freeList = { state, day: state.today, list: free.slice(0, T.freeRadar) };
  return freeList.list;
}

/** Radarın kısa listesi: oyuncu dizisi, uzunluk ve veri sürümü (yetenek yalnızca gelişimle değişir) aynıysa korunur; durumun parçası değildir. */
const RADAR_POOL = 4;
let radarShort: { players: readonly Player[]; n: number; epoch: number; top: number; list: Player[] } | null = null;
export const radarAudit = { on: false, hits: 0, short: 0 };

function radarShortlist(state: GameState, top: number): Player[] | null {
  const players = state.players;
  const k = radarShort;
  if (k !== null && k.players === players && k.n === players.length && k.epoch === dataEpoch.n && k.top === top) return k.list;
  const keep = top * RADAR_POOL;
  if (players.length < keep * 2) return null;
  const list = shortlistOf(players, keep);
  if (list === null) return null;
  radarShort = { players, n: players.length, epoch: dataEpoch.n, top, list };
  return list;
}

/**
 * Yeteneği en yüksek ilk `keep` oyuncu (sıra: yetenek azalan, kimlik artan; eşitlikte kesim değerindekilerin hepsi alınır).
 * İki ardışık geçiş: yetenek histogramı ile kesim değeri bulunur, sonra o değer ve üstü toplanıp sıralanır (tek geçişte
 * sıralı liste tutmaktan çok daha ucuz). Yetenek 0..255 aralığında tam sayı değilse null (çağıran tam taramaya düşer).
 */
function shortlistOf(players: readonly Player[], keep: number): Player[] | null {
  const hist = new Int32Array(256);
  for (let i = 0; i < players.length; i++) {
    const ca = players[i]!.ca;
    if (!(ca >= 0 && ca < 256) || ca !== (ca | 0)) return null;
    hist[ca]!++;
  }
  let cut = 255;
  for (let acc = 0; cut > 0; cut--) {
    acc += hist[cut]!;
    if (acc >= keep) break;
  }
  const list: Player[] = [];
  for (let i = 0; i < players.length; i++) if (players[i]!.ca >= cut) list.push(players[i]!);
  return list.sort((a, b) => b.ca - a.ca || a.id - b.id);
}

function radarScan(players: readonly Player[], top: number): Player[] {
  return rankTop(players, top, true);
}

/** Yeteneğe göre azalan, eşitlikte kimliğe göre artan ilk `top` oyuncu (`clubbed`: yalnızca kulüplü ve kiralık olmayanlar). */
function rankTop(players: readonly Player[], top: number, clubbed: boolean): Player[] {
  const list: Player[] = [];
  for (const p of players) {
    if (clubbed && (p.clubId === null || p.loan !== null)) continue;
    if (list.length >= top) {
      const last = list[list.length - 1]!;
      if (p.ca < last.ca || (p.ca === last.ca && p.id > last.id)) continue;
      list.pop();
    }
    let at = list.length;
    while (at > 0 && (p.ca > list[at - 1]!.ca || (p.ca === list[at - 1]!.ca && p.id < list[at - 1]!.id))) at--;
    list.splice(at, 0, p);
  }
  return list;
}

/**
 * Kulübün ihtiyacını karşılayacak en iyi adayı bulur ve alımı gerçekleştirir. `ahead`: dönem kapalıyken yalnız kulüplü oyuncuya
 * bakılır; aynı değerlendirmeyle anlaşılan oyuncu sıradaki dönemin ilk günü katılır (`planned.ts agreeTransfer`).
 */
export function aiBuy(state: GameState, rng: Rng, club: Club, ahead = false): boolean {
  lastPlan = null;
  const bought = aiBuyBody(state, rng, club, ahead);
  // Alım yapıldıysa kadro değişti: kadro planı yeniden hesaplanır. Yapılmadıysa (kadro, sözleşme ve kimlik aynı) `aiTrim` aynı planı kullanır.
  if (bought) lastPlan = null;
  return bought;
}

/** Günün oyuncu dizisinin dizin sıralı mevki grubu ve yetenek tabloları (`withDense` kapsamında; bu işlerde ikisi de değişmez). */
interface Dense {
  n: number;
  group: Int8Array;
  ca: Float64Array;
}
let dense: Dense | null | undefined;
let denseBuf: Dense | null = null;
export const denseAudit = { on: false, skipped: 0, reused: 0 };

/**
 * Tablonun hangi dünyaya ve sürüme ait olduğu: oyuncu dizisi kimliği, uzunluğu, hafta ve veri sürümü (`core/dataEpoch.ts`;
 * özellik, mevki yatkınlığı ya da dizi sırası değişince artar). Hepsi aynıysa tablo günler arasında korunur: grup ve yetenek
 * yalnızca haftalık gelişimle (ve mevki eğitimiyle) değişir; hafta sınırı ek güvencedir.
 */
let denseKey: { players: readonly Player[]; n: number; week: number; epoch: number } | null = null;

function denseOf(state: GameState): Dense | null {
  if (dense === undefined) return null;
  if (dense === null) {
    const n = state.players.length;
    const week = Math.floor(state.today / 7);
    const k = denseKey;
    if (denseBuf !== null && k !== null && k.players === state.players && k.n === n && k.week === week && k.epoch === dataEpoch.n && denseBuf.group.length >= n) {
      denseBuf.n = n;
      denseAudit.reused++;
    } else if (denseBuf !== null && k !== null && k.players === state.players && k.n < n && k.week === week && k.epoch === dataEpoch.n && denseBuf.group.length >= n) {
      // Yalnızca sona oyuncu eklendi (dizi sırası ve eski oyuncuların özellikleri aynı: sayaç değişmedi): eski girdiler geçerlidir,
      // yalnızca yeni kuyruk henüz bilinmiyor (-1). Eskiden her ekleme tabloyu baştan kurduruyordu.
      denseBuf.group.fill(-1, k.n, n);
      denseBuf.n = n;
      k.n = n;
      denseAudit.reused++;
    } else {
      // Girdiler ilk dokunuşta doldurulur (grup -1 = henüz bilinmiyor): yalnızca örneklenen oyuncular hesaplanır.
      // Tamponlar yeniden kullanılır (büyük dizi ayırmak çöp toplayıcıyı yorar).
      if (denseBuf === null || denseBuf.group.length < n) denseBuf = { n, group: new Int8Array(n), ca: new Float64Array(n) };
      denseBuf.group.fill(-1, 0, n);
      denseBuf.n = n;
      denseKey = { players: state.players, n, week, epoch: dataEpoch.n };
    }
    dense = denseBuf;
  }
  return dense;
}

function auditDense(p: Player, idx: number, d: Dense, group: number, cut: number): void {
  denseAudit.skipped++;
  if (groupOf(p) !== d.group[idx] || p.ca !== d.ca[idx]) throw new Error(`oyuncu tablosu eskidi: dizin ${idx}`);
  if (!(groupOf(p) !== group || p.ca < cut)) throw new Error(`eleme yanlış: dizin ${idx}`);
}

function withDense<T>(fn: () => T): T {
  const prev = dense;
  dense = null;
  try {
    return fn();
  } finally {
    dense = prev;
  }
}

/** Aynı kulüp için aiBuy'ın hesapladığı kadro planı (alım yapılmadıysa aiTrim yeniden hesaplamaz). Hata ayıklama denetimi: `planMemoAudit`. */
let lastPlan: { state: GameState; day: number; club: Club; plan: SquadPlan } | null = null;
export const planMemoAudit = { on: false, hits: 0 };

function planKey(plan: SquadPlan): string {
  return JSON.stringify(plan, (k, v) => (k === 'player' ? (v as Player).id : v instanceof Map ? [...v] : v));
}

/** Ön eleme denetimi (testler açar; üretimde kapalı): `on` iken her aday hem eski hem yeni yoldan geçer ve sonuçlar karşılaştırılır. */
export const buyPrefilterAudit = { on: false, checked: 0, rejected: 0, byRule: [0, 0] as number[] };

/** Satıcının istediği bedelin değere oranının alt sınırı (`market.ts askingBreakdown` bileşenlerinin asgari çarpımı). */
function askFloorOf(): number {
  const E = BALANCE.economy;
  const key = Math.min(1, T.keyFactor, E.askStarter);
  const contract = Math.min(1, E.askLong, E.askShort);
  return T.asking * Math.min(T.listedFactor, key * contract);
}

/**
 * Kariyerin ilk kışında kulüp bugün bonservisli alım ve olgunluk satışı yapmıyor mu (`transfer.firstWinterDeals`): ilk yazdan
 * kalan mevki eksikleri tek ayda kapanmasın. Kendi akışı vardır (öbür çekilişler kaymaz). Serbest oyuncu, kiralık, zorunlu
 * satış ve kullanıcının işleri kapsam dışıdır.
 */
export function firstWinterPause(state: GameState, club: Club): boolean {
  if (state.transfers.window !== 2 || state.today - state.meta.startDay >= 365) return false;
  return deriveRng(state.meta.seed, 'ilk-kis', state.today, club.id).float() >= T.firstWinterDeals;
}

/**
 * Kulübün kışın satmadığı yıldız YZ alıcının adayı olmaz (kulüp o gün başka adaya bakar). Serbest kalma bedeli olan yıldız
 * aday kalır: bedeli ödeyen kulübe satıcı karşı koyamaz, kullanıcı için de böyledir (`pricing.ts sellerStance`).
 */
export function starLocked(state: GameState, p: Player): boolean {
  return p.clubId !== null && (p.contract?.clause ?? 0) <= 0 && keepsStar(state, state.clubs[p.clubId]!, p);
}

function aiBuyBody(state: GameState, rng: Rng, club: Club, ahead: boolean): boolean {
  // Dönem kapalıyken anlaşılmış gelenler ve gidecekler bugünden sayılır: aynı eksik ikinci kez kapatılmaz.
  const present = squadOf(state, club);
  const squad = futureSquad(state, club, present);
  if (squad.length >= T.squadMax) return false;
  // V4.1 / T2 (C8.2): ihtiyaç kadro planından ve gerekçesiyle gelir (`squadPlan.ts`).
  const plan = squadPlan(state, club, squad);
  if (squad === present) lastPlan = { state, day: state.today, club, plan };
  const need: BuyNeed = planNeed(rng, plan, squad);
  if (need.group < 0) return false;
  // Maaş payı bitmiş ama transfer bütçesi duran kulüp bütçesini kaydırır (kullanıcının Finans kararıyla aynı kural).
  aiShiftBudget(state, club);
  const wageRoom = Math.max(0, club.fin.wageBudget - wageBill(state, club) - promisedWages(state, club.id));
  const policy = clubPolicy(state, club);
  // Harcama tavanı (V4.1 / T1, `economy.ts`): bütçe zaten kimliğin sezon tavanındadır; tek alım tavanın bir payını aşamaz.
  // Küme tehlikesi geçici önceliktir: tek alım sınırına gelirin küçük bir payı eklenir (bütçe ve kasa yine sınırdır).
  const budget = spendableNow(state, club);
  const single = singleCeiling(state, club, policy);
  // V4.1 / P1c: alıcının ödemeye razı olduğu bedel (değer × aciliyet payı, gelire göre sönen; `economy.ts willingToPay`).
  const urgency: BuyUrgency = { shortage: need.shortage, policy, deadline: isDeadline(state) };
  // Geliştir-sat kulübü potansiyele yatırır: 21 yaş altı adayda bugünkü yetenek eksiğini bir ölçüde kabul eder.
  const youngSlack = identOf(club).transfer === TRANSFER_ID.develop ? CI.developYoung : 0;
  let bestInGroup = 0;
  for (const p of squad) if (groupOf(p) === need.group) bestInGroup = Math.max(bestInGroup, p.ca);

  let best: Player | null = null;
  let bestScore = -1e9;
  let bestPrice = 0;
  const cands: BuyDecision['cands'] | null = buyProbe.on !== null ? [] : null;
  const pool = state.players;
  const sellable = new Int8Array(state.clubs.length).fill(-1);
  // Süzgeçlerin hepsi saf ve birbirinden bağımsızdır (hepsini geçen aday kalır): en ucuz ve en çok eleyenler öne alınır
  // (dönem kapalıyken kulüplü aday, kulübe 120 günden az önce gelen aday); pencere durumu çağrı boyunca değişmez.
  const windowOpen = ahead || (isWindowOpen(state) && !firstWinterPause(state, club));
  const join = ahead ? nextWindowDay(state) : 0;
  const winter = windowOpen && winterDeal(state);
  const userClub = state.user.clubId;
  // Bu dönem aynı mevkiye pahalı oyuncu aldıysa ikincisi ucuz olmalı (`rivals.ts groupCap`).
  const groupMax = groupCap(state, club, need.group);
  const askFloor = askFloorOf();
  const considerRef = (p: Player): void => {
    if (p.clubId === club.id || p.loan !== null || p.pre !== null) return;
    if (p.clubId !== null && (!windowOpen || marketTenure(state, p) < T.settleDays)) return;
    if (ahead && leavesFree(p, join)) return;
    if (p.ca < need.minCa - youngSlack || groupOf(p) !== need.group) return;
    const pAge = ageOn(p.birth, state.today);
    if (p.ca < need.minCa && pAge > 21) return;
    // Planın aday şartları: sol ayaklı yedek, yaşlanan asın halefi.
    if (pAge > need.maxAge || (need.left && !leftCover(p, need.group))) return;
    if (p.injury !== null && p.injury.until - state.today > 30) return;
    if (p.clubId === userClub) return; // kullanıcıya teklif ayrı yoldan gelir
    if (p.clubId !== null) {
      // Aday taramasında durum değişmez: satıcının "bu mevki grubundan verebilir mi" cevabı kulüp başına bir kez hesaplanır
      // (aday `groupOf(p) === need.group` süzgecinden geçmiştir).
      if (isPlanned(state, p.id)) return;
      let ok = sellable[p.clubId]!;
      if (ok < 0) {
        ok = clubCanSell(state, state.clubs[p.clubId]!, need.group) && canSpare(state, state.clubs[p.clubId]!, need.group) ? 1 : 0;
        sellable[p.clubId] = ok;
      }
      if (ok === 0) return;
      if (winter && starLocked(state, p)) return;
    }
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return;
    const price = askingPrice(state, p);
    if (price * 0.5 > budget || price > groupMax) return;
    // Satıcının kabul sınırına bile razı olmayacağı oyuncu masaya gelmez (huzursuz oyuncunun talebi ayrıca iner).
    if (p.clubId !== null && !p.wantAway && price * T.pricing.reserveBase > willingToPay(state, club, p, urgency)) return;
    // Tavanı peşin aşan bedel ancak taksitle yıllık taahhüt tavana sığıyorsa düşünülür.
    // Yalnızca kulübünü aşıp ayrılmak isteyen oyuncuda (`outgrow.ts`): satıcı onu tutamayacağını bilir, vadeye razı olur.
    if (price > single && (!BALANCE.outgrow.spread || !p.wantAway || yearOneCost(spreadDeal(price)) > single)) return;
    // Kullanıcının teklif ekranıyla aynı maliyet hesabı (transfer/contractCost.ts): standart sözleşmenin haftalık yükü.
    const wage = aiWeeklyLoad(state, p, club);
    if (wage > wageRoom) return;
    const ctx = { know: clubKnowledge(state, club, p), best: bestInGroup, shortage: need.shortage, fit: styleFit(club, p) };
    const score = candidateScore(state, club, policy, p, pAge, price, budget, wage, wageRoom, ctx);
    if (cands !== null) cands.push({ player: p, score, fit: ctx.fit });
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestPrice = price;
    }
  };
  const considerFast = (p: Player): void => {
    if (p.clubId === club.id || p.loan !== null || p.pre !== null) return;
    if (p.clubId !== null && (!windowOpen || marketTenure(state, p) < T.settleDays)) return;
    if (ahead && leavesFree(p, join)) return;
    if (p.ca < need.minCa - youngSlack || groupOf(p) !== need.group) return;
    const pAge = ageOn(p.birth, state.today);
    if (p.ca < need.minCa && pAge > 21) return;
    // Planın aday şartları: sol ayaklı yedek, yaşlanan asın halefi.
    if (pAge > need.maxAge || (need.left && !leftCover(p, need.group))) return;
    if (p.injury !== null && p.injury.until - state.today > 30) return;
    if (p.clubId === userClub) return; // kullanıcıya teklif ayrı yoldan gelir
    // ÖN ELEME (davranış eşdeğer; her kural altta gerekçeli, denetim kipi `buyPrefilterAudit`): pahalı yola (satıcı kadro sayımı,
    // istenen bedel, ücret) girmeden, aşağıdaki sonraki süzgeçlerin zaten reddedeceği adayı eler. Hepsi saf ve RNG'siz olduğundan
    // çağrı sırası ve rastgele akış değişmez.
    // (1) Oyuncunun ilgisi ve yabancı kotası: aşağıda `clubCanSell`/`isPlanned` ile birlikte VE'lenir (sırası sonucu etkilemez);
    //     burada öne alınır çünkü ucuzdur (~0,7 µs) ve ret oranı yüksektir (ölçüm: kulüplü adayın ~%65'i), `clubCanSell` ise kulüp başına
    //     kadro sayımı gerektirir.
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) {
      if (buyPrefilterAudit.on) buyPrefilterAudit.byRule[0]!++;
      return;
    }
    // (2) Bütçe tabanı: kulüplü (ve kiralık olmayan) oyuncunun istenen bedeli `roundMoney(değer × çarpan)`; çarpan en az
    //     `askFloor` (asgari bileşenlerin çarpımı), `roundMoney` en çok %2,5 + 1 yuvarlar. Bu alt sınırın yarısı bile bütçeyi
    //     aşıyorsa aşağıdaki `price * 0.5 > budget` süzgeci kesinlikle reddeder. Serbest oyuncuda bedel 0'dır (kural uygulanmaz).
    if (p.clubId !== null && (p.value * askFloor * 0.97 - 1) * 0.5 > budget) {
      if (buyPrefilterAudit.on) buyPrefilterAudit.byRule[1]!++;
      return;
    }
    if (p.clubId !== null) {
      // Aday taramasında durum değişmez: satıcının "bu mevki grubundan verebilir mi" cevabı kulüp başına bir kez hesaplanır
      // (aday `groupOf(p) === need.group` süzgecinden geçmiştir).
      if (isPlanned(state, p.id)) return;
      let ok = sellable[p.clubId]!;
      if (ok < 0) {
        ok = clubCanSell(state, state.clubs[p.clubId]!, need.group) && canSpare(state, state.clubs[p.clubId]!, need.group) ? 1 : 0;
        sellable[p.clubId] = ok;
      }
      if (ok === 0) return;
      if (winter && starLocked(state, p)) return;
    }
    const price = askingPrice(state, p);
    if (price * 0.5 > budget || price > groupMax) return;
    // Satıcının kabul sınırına bile razı olmayacağı oyuncu masaya gelmez (huzursuz oyuncunun talebi ayrıca iner).
    if (p.clubId !== null && !p.wantAway && price * T.pricing.reserveBase > willingToPay(state, club, p, urgency)) return;
    // Tavanı peşin aşan bedel ancak taksitle yıllık taahhüt tavana sığıyorsa düşünülür.
    // Yalnızca kulübünü aşıp ayrılmak isteyen oyuncuda (`outgrow.ts`): satıcı onu tutamayacağını bilir, vadeye razı olur.
    if (price > single && (!BALANCE.outgrow.spread || !p.wantAway || yearOneCost(spreadDeal(price)) > single)) return;
    // Kullanıcının teklif ekranıyla aynı maliyet hesabı (transfer/contractCost.ts): standart sözleşmenin haftalık yükü.
    const wage = aiWeeklyLoad(state, p, club);
    if (wage > wageRoom) return;
    const ctx = { know: clubKnowledge(state, club, p), best: bestInGroup, shortage: need.shortage, fit: styleFit(club, p) };
    const score = candidateScore(state, club, policy, p, pAge, price, budget, wage, wageRoom, ctx);
    if (cands !== null) cands.push({ player: p, score, fit: ctx.fit });
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestPrice = price;
    }
  };
  const consider = (p: Player): void => {
    if (!buyPrefilterAudit.on) {
      considerFast(p);
      return;
    }
    // Denetim: eski (sırasız ön elemesiz) yol da çalışır; iki yolun etkisi (en iyi aday, puan, bedel, aday listesi) aynı olmalı.
    const b0 = best, s0 = bestScore, p0 = bestPrice, n0 = cands !== null ? cands.length : 0;
    considerRef(p);
    const b1 = best, s1 = bestScore, p1 = bestPrice, n1 = cands !== null ? cands.length : 0;
    best = b0; bestScore = s0; bestPrice = p0;
    if (cands !== null) cands.length = n0;
    considerFast(p);
    const n2 = cands !== null ? cands.length : 0;
    buyPrefilterAudit.checked++;
    if (b1 === b0 && s1 === s0 && n1 === n0) buyPrefilterAudit.rejected++;
    if (best !== b1 || bestScore !== s1 || bestPrice !== p1 || n2 !== n1) throw new Error(`ön eleme eşdeğer değil: oyuncu ${p.id}`);
  };
  // Örneklemin çoğu mevki grubu ya da yetenek eşiğinde elenir; ikisi de günün transfer işlerinde değişmez. Oyuncu nesnesine
  // (bellekte dağınık) dokunmadan elemek için dizin sıralı sıkı diziler kullanılır (eleme ölçütü `consider`ın ilk satırıyla aynı).
  const cut = need.minCa - youngSlack;
  const table = denseOf(state);
  const span = pool.length;
  const limit = rejectLimit(span);
  for (let n = 0; n < T.sample; n++) {
    const idx = rng.below(span, limit);
    if (table !== null && idx < table.n) {
      let g = table.group[idx]!;
      if (g < 0) {
        const q = pool[idx]!;
        g = groupOf(q);
        table.group[idx] = g;
        table.ca[idx] = q.ca;
      }
      if (g !== need.group || table.ca[idx]! < cut) {
        if (denseAudit.on) auditDense(pool[idx]!, idx, table, need.group, cut);
        continue;
      }
    }
    consider(pool[idx]!);
  }
  // V4.1 / T2: dünyanın en iyi oyuncuları her kulübün gözlemcilerinin radarındadır (küçük kulüpteki yıldız da):
  // ihtiyaç grubundakiler masaya gelir; bütçe, tek alım tavanı, maaş ve oyuncunun isteği yine `consider` içinde.
  for (const p of starRadar(state)) if (groupOf(p) === need.group) consider(p);
  // Serbest piyasanın en değerlileri de (`freeRadar`): bedelsiz takviyeyi kimse günlerce kaçırmaz.
  for (const p of freeRadar(state)) if (p.clubId === null && groupOf(p) === need.group) consider(p);
  // Gözlemcilerin izlediği oyuncular her zaman masadadır.
  for (const w of club.watch) {
    const p = findPlayer(state, w.player);
    if (p) consider(p);
  }
  const target = best as Player | null;
  if (!target) return false;
  if (cands !== null && buyProbe.on !== null) buyProbe.on({ club: club.id, group: need.group, cands, chosen: cands.findIndex((c) => c.player === target) });
  const ready = deadlineReadiness(state, target);
  if (ready !== null && ready.level >= 2) return false;
  const age = ageOn(target.birth, state.today);
  const [lo, hi] = yearsFor(age);
  const years = rng.int(lo, hi);

  // Oyuncuyu izleyen başka kulüpler de paketini koyar; oyuncu seçer.
  let buyer = club;
  let terms = aiTerms(state, club, target, years);
  const bids = [{ club: club.id, terms }];
  const freeStar = isFreeStar(target);
  for (const other of rivalOrder(state, target)) {
    if (bids.length > T.choice.maxRivals + (freeStar ? 1 : 0) || other.id === club.id || (!freeStar && watchKnow(other, target.id) <= 0)) continue;
    if (!canBid(state, other, target, bestPrice)) continue;
    bids.push({ club: other.id, terms: aiTerms(state, other, target, years) });
  }
  if (bids.length > 1) {
    const pick = bids[choose(state, target, bids).winner]!;
    buyer = state.clubs[pick.club]!;
    terms = pick.terms;
  }
  // Gerekçe (C8.2): planı yapan kulüp ihtiyacının gerekçesini, oyuncuyu kapan rakip kulüp "izlediği aday" gerekçesini taşır.
  const buyWhy = buyer === club ? need.why : WHY.scouted;
  // Sağlık kontrolü (D10.2, sadeleştirilmiş): anlaşmadan sonra, imzadan önce; ciddi bulgu ender olarak anlaşmayı bozar
  // (para el değiştirmez, haber olur).
  if (target.clubId === null) {
    if (aiMedicalFails(state, target, buyer)) return false;
    executeTransfer(state, target, buyer, cashDeal(0), terms);
    noteWhy(state, target.id, null, buyer.id, buyWhy, need.group, 0);
    return true;
  }
  // Satıcının tutumu kullanıcıya uygulanan modelin aynısıdır (transfer/pricing.ts): açılış talebi, gizli kabul sınırı,
  // nakit ihtiyacı ve serbest kalma bedeli. Oyuncuyu izleyen ve ödeyebilen öbür kulüpler talip sayılır.
  const seller = state.clubs[target.clubId]!;
  // Arada durum değişmedi (paketler ve oyuncunun seçimi yalnız okur): son günlerde hesaplanan yedek hazırlığı aynıdır.
  const stance = sellerStance(state, target, buyer, { bidders: bids.length - 1, ready: ready ?? undefined });
  if (!stance || stance.refuse !== null) return false;
  const ceiling = buyer === club ? single : singleCeiling(state, buyer);
  // Alıcı satıcının açılış talebiyle açar, ama ödemeye razı olduğundan fazlasıyla değil; satıcı kabul etmezse anlaşma yok.
  const willing = Math.min(
    willingToPay(state, buyer, target, buyer === club ? urgency : { ...urgency, shortage: false }),
    buyer === club ? groupMax : groupCap(state, buyer, need.group),
  );
  const deal = aiDeal(state, rng, buyer, seller, target, Math.min(stance.opening, willing), age, stance.resale, ceiling);
  if (!deal) return false;
  const agreed = aiPackage(state, buyer, stance, deal, target.value, deriveRng(state.meta.seed, 'aiAsk', target.id, state.today).float(), willing);
  if (!agreed) return false;
  // Pazarlıkta yükselen paketin ilk yıl taahhüdü alıcının tek alım tavanını aşamaz (alıcı rakip kulüp olabilir: kendi
  // tavanı). Peşin pakette ilk yıl = toplam bedel (eski kural).
  if (yearOneCost(agreed) > ceiling) return false;
  if (aiMedicalFails(state, target, buyer)) return false;
  const sellWhy = sellReason(state, seller, target);
  agreeTransfer(state, target, buyer, agreed, terms);
  noteWhy(state, target.id, seller.id, buyer.id, buyWhy, need.group, sellWhy);
  annotateNews(state, target.id, buyWhy, need.group, sellWhy);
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
  const ready = deadlineReadiness(state, target);
  return ready !== null && ready.level >= 2;
}

/**
 * `sellerKeeps` kararının dayandığı yedek hazırlığı; son günler dışında ya da oyuncu ilk 11'de değilse hesaplanmaz
 * (null). aiBuy aynı günün aynı durumunda satıcı tutumuna (pricing.ts) bunu verir: hesap iki kez yapılmaz.
 */
function deadlineReadiness(state: GameState, target: Player): Readiness | null {
  if (target.clubId === null || target.clubId === state.user.clubId || !isDeadline(state)) return null;
  const seller = state.clubs[target.clubId]!;
  if (rankInSquad(squadOf(state, seller), target) >= 11) return null;
  return replacementReadiness(state, seller, target, true);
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
  const sellable = squad
    .filter((p) => p.loan === null && p.pre === null && marketTenure(state, p) >= 30 && canSell(state, p))
    .sort((a, b) => b.value - a.value || a.id - b.id);
  // En değerli `forcedLook` oyuncudan başlanır; bunların hiçbirine alıcı çıkmıyorsa (büyük kulübün yıldızlarını hiçbir YZ
  // kulübünün bütçesi kaldırmaz) sıradaki dilime inilir. Eskiden yalnız ilk 6'ya bakılır, alıcısız yıldızlar yüzünden kriz
  // kulübü satılabilir başka oyuncusu olduğu halde hiçbir şey satamaz, satış borcu kapanmazdı.
  for (let at = 0; at < sellable.length && at < T.forcedLook * T.forcedDepth; at += T.forcedLook) {
    const options = sellable.slice(at, at + T.forcedLook);
    const exposed = new Set(options.filter((p) => replacementReadiness(state, club, p, true).level >= 2).map((p) => p.id));
    const ordered = [...options.filter((p) => !exposed.has(p.id)), ...options.filter((p) => exposed.has(p.id))];
    for (const p of ordered) {
      // Alıcının ilk teklifi satıcının durağan talebinin `crisisDiscount` payıdır (alıcı satıcının sıkıntısını bilir).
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
      // V4.1 / T1 (B4.3): kriz satışı ayrı bir fiyat kuralı değildir; satıcı herkese uyguladığı tutumla (pricing.ts) karar
      // verir. Nakit sıkıntısı gizli kabul sınırını düşürür ve peşin payı yükseltir; alıcı indirimli teklifle açar, satıcı
      // karşı teklif verirse (son tur) alıcı ödeyebiliyorsa kabul eder. Kadro ve yedek kaygıları da aynıdır.
      const stance = sellerStance(state, p, buyer);
      if (!stance || stance.refuse !== null) continue;
      // Kriz satışı alıcı için fırsattır: karşı teklifte tek alım sınırı değil ödeme gücü (`canPay`) bağlar.
      const willing = willingToPay(state, buyer, p, { shortage: false, policy: clubPolicy(state, buyer), deadline: isDeadline(state) });
      const deal = settleWithCounter(
        state, buyer, stance, Math.min(price, stance.opening, willing), p.value, deriveRng(state.meta.seed, 'aiAsk', p.id, state.today).float(),
        Math.min(spendable(buyer), willing),
      );
      if (!deal) continue;
      executeTransfer(state, p, buyer, deal, aiTerms(state, buyer, p, years));
      noteWhy(state, p.id, club.id, buyer.id, WHY.scouted, groupOf(p), WHY.crisis);
      annotateNews(state, p.id, WHY.scouted, groupOf(p), WHY.crisis);
      return true;
    }
  }
  return false;
}

/**
 * Kadro planının fazlalığı (V4.1 / T2, C8.2): kadro planın toplam hedefine ulaşmışsa en gözden çıkarılabilir fazlalık
 * (mevki fazlası, düzey, ücret yükü, yaş, kimlik; yeni hocada geçiş süresine yayılarak) satış listesine konur; kadro
 * azami sayıyı aşmışsa serbest bırakılır (fazlalık yoksa en zayıf oyuncu, eski kural). Gerekçe saklanır.
 */
function aiTrim(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  let total = 0;
  const memo = lastPlan;
  lastPlan = null;
  let plan: SquadPlan;
  if (memo !== null && memo.state === state && memo.day === state.today && memo.club === club) {
    plan = memo.plan;
    if (planMemoAudit.on) {
      planMemoAudit.hits++;
      if (planKey(plan) !== planKey(squadPlan(state, club, squad))) throw new Error(`kadro planı belleği eskidi: kulüp ${club.id}`);
    }
  } else plan = squadPlan(state, club, squad);
  for (const t of plan.targets) total += t;
  if (squad.length < total && squad.length <= T.squadMax - 2) return;
  const pick = plan.surplus.find((s) => s.player.loan === null && !s.player.listed && !isPlanned(state, s.player.id));
  if (squad.length > T.squadMax) {
    let target = pick?.player;
    let why: number = pick?.why ?? WHY.surplus;
    if (!target) {
      const counts = groupCounts(squad);
      target = squad
        .filter((p) => p.loan === null && counts[groupOf(p)]! > plan.targets[groupOf(p)]! - 1 && !isPlanned(state, p.id))
        .sort((a, b) => a.ca - b.ca || a.id - b.id)[0];
      why = WHY.surplus;
    }
    if (!target) return;
    noteWhy(state, target.id, club.id, null, 0, groupOf(target), why);
    releasePlayer(state, target);
    return;
  }
  if (pick) pick.player.listed = true;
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
    if (p.loan !== null || p.pre !== null || p.injury !== null || marketTenure(state, p) < 60 || isPlanned(state, p.id)) continue;
    if (ageOn(p.birth, state.today) > 22) continue;
    const pa = aiPotential(state, club, p);
    if (pa - p.ca < 12) continue;
    if (rankInSquad(squad, p) < 16 || counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]!) continue;
    if (!player || pa > best) {
      player = p;
      best = pa;
    }
  }
  if (!player) return false;
  for (let n = 0; n < 12; n++) {
    const to = state.clubs[rng.int(0, state.clubs.length - 1)]!;
    if (to.id === club.id || to.id === state.user.clubId) continue;
    if (to.rep > club.rep * 0.95 || to.rep < club.rep * 0.4) continue;
    if (to.squad.length >= T.squadMax || to.fin.ban > 0 || loansIn(state, to) >= T.loansIn || !wouldPlay(state, to, player)) continue;
    if (!hasForeignRoom(state, to, player)) continue;
    const deal = loanPackage(state, player, club, to, rng.int(5, 10) * 10);
    if (!deal) continue;
    startLoan(state, player, to, deal);
    return true;
  }
  return false;
}

/** Sözleşmesi sezon sonunda biten oyuncuyla, daha büyük bir kulübün gelecek sezon için ön anlaşması. */
function aiPreContract(state: GameState, rng: Rng, club: Club): boolean {
  const squad = squadOf(state, club);
  const need = planNeed(rng, squadPlan(state, club, squad), squad);
  if (need.group < 0) return false;
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  const userOpen = state.today >= fromYmd(state.season + 1, 3, 1);
  const room = club.fin.wageBudget * 1.05 - wageBill(state, club);
  const policy = clubPolicy(state, club);
  const pool = state.players;
  for (let n = 0; n < T.sample; n++) {
    const p = pool[rng.int(0, pool.length - 1)]!;
    if (p.clubId === null || p.clubId === club.id || p.loan !== null || p.pre !== null || !p.contract || isPlanned(state, p.id)) continue;
    if (p.contract.end > seasonEnd || p.ca < need.minCa || groupOf(p) !== need.group) continue;
    if (p.clubId === state.user.clubId && !userOpen) continue;
    const age = ageOn(p.birth, state.today);
    if (age > need.maxAge || (need.left && !leftCover(p, need.group))) continue;
    // Yaş ret nedeni değil: gelişim politikalı kulüp 30+ oyuncuya yalnızca kadrosu eksikse yönelir.
    if (age >= 30 && policy === POLICY.develop && !need.shortage) continue;
    const current = state.clubs[p.clubId]!;
    if (club.rep < current.rep * 1.05 || !hasForeignRoom(state, club, p)) continue;
    const [lo, hi] = yearsFor(age);
    const terms = withRelClause(state, club, p, standardTerms(state, p, club, age >= 30 ? rng.int(lo, hi) : rng.int(2, 3)));
    if (!fitsWageRoom(state, p, terms, room, { pre: true })) continue;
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

/** Bu oyuncuya bugün yeni bonservis teklifi gelmez: masada teklif var ya da yakında reddedildi (satış listesindeki beklemez). */
function offerBlocked(state: GameState, p: Player): boolean {
  return state.transfers.offers.some((o) => o.player === p.id && (o.status === 'pending' || (!p.listed && isCooling(state, o))));
}

/**
 * "Satılık değil" denen oyuncuya bu bedel yeter mi: alıcının değerin belirgin üstüne çıkması gerekir. YZ kulübünün kilit oyuncusunda da
 * talep değerin çok üstündedir (`pricing.ts`); kullanıcının işareti aynı eşiği alıcı tarafında kurar, teklifi yasaklamaz.
 */
function meetsKeep(p: Player, total: number): boolean {
  return p.keep !== true || total >= p.value * T.keepBid;
}

function pushIncoming(state: GameState, offer: Omit<Offer, 'id' | 'counter' | 'rounds' | 'talks' | 'day' | 'status'>): Offer {
  const full: Offer = { ...offer, id: state.transfers.nextOfferId++, counter: null, rounds: 0, talks: null, day: state.today, status: 'pending' };
  state.transfers.offers.push(full);
  return full;
}

/** YZ kulübünün kullanıcının oyuncusuna teklifi (kullanıcı yanıtlar): kiralık listesindekine kiralama, diğerlerine bonservis. */
export function aiOfferToUser(state: GameState, rng: Rng, club: Club): boolean {
  if (!dealsOpen(state)) return false;
  const ahead = !isWindowOpen(state);
  const join = ahead ? nextWindowDay(state) : 0;
  const userClub = state.clubs[state.user.clubId]!;
  const squad = stayingSquad(state, userClub);
  if (squad.length <= 16) return false;
  const mine = futureSquad(state, club);
  const average = squadAverage(mine);
  // Harcama tavanı (V4.1 / T1): teklif hem bütçeye hem kulübün tek alım sınırına sığar.
  const budget = Math.min(spendableNow(state, club), singleCeiling(state, club));

  // Serbest kalma maddesi (B4.3): kullanıcının oyuncusunun maddesini ödeyebilen ve oyuncuyu kadrosunu güçlendirmek için
  // isteyen YZ kulübü maddeyi kullanır; kullanıcı reddedemez (oyuncu kişisel şartlarda anlaşırsa transfer o gün olur).
  if (aiTriggerClause(state, club, squad, average, budget)) return true;

  // Kiralama yalnız dönem açıkken konuşulur.
  const loanable = squad.filter(
    (p) => !ahead && p.forLoan && p.loan === null && !hasPendingOffer(state, p.id) && !isPlanned(state, p.id) && wouldPlay(state, club, p) && hasForeignRoom(state, club, p),
  );
  if (loanable.length > 0 && club.rep < userClub.rep && club.fin.ban === 0 && loansIn(state, club) < T.loansIn && userClub.loanedOut.length < T.loansOut) {
    const player = rng.pick(loanable);
    const deal = loanPackage(state, player, userClub, club, rng.int(5, 10) * 10);
    if (deal) {
      const offer = pushIncoming(state, { kind: 'loan', player: player.id, from: club.id, to: userClub.id, terms: deal, contract: null, rivals: [] });
      const names = { player: fullName(player), club: club.name, share: deal.share };
      if (deal.fee > 0) addInboxItem(state, 'inbox.loanOfferReceivedFee', { ...names, fee: deal.fee }, { t: 'offer', id: offer.id });
      else addInboxItem(state, 'inbox.loanOfferReceived', names, { t: 'offer', id: offer.id });
      return true;
    }
  }

  const policy = clubPolicy(state, club);
  const counts = groupCounts(mine);
  const targets = groupTargets(club);
  const candidates = squad.filter((p) => {
    if (p.loan !== null || p.pre !== null || p.ca < average - 6 || isPlanned(state, p.id)) return false;
    if (ahead && leavesFree(p, join)) return false;
    // Sağlık kontrolünden geçemeyecek oyuncuya teklif yapılmaz.
    if (medicalOf(state, p) === MEDICAL.fail) return false;
    // Yaş ret nedeni değil: politika ve kadro ihtiyacı belirler (gelişim kulübü 30+, istikrar kulübü 34+ oyuncuya
    // yalnızca o mevkide eksiği varsa yönelir; kümede kalma ve şampiyonluk kulübü tecrübeye açıktır).
    const age = ageOn(p.birth, state.today);
    const short = counts[groupOf(p)]! < targets[groupOf(p)]!;
    if (!short && ((policy === POLICY.develop && age >= 30) || (policy === POLICY.steady && age >= 34))) return false;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return false;
    // Yeni gelen oyuncu: YZ kulüpleri arasındaki alımla aynı bekleme.
    if (isSettling(state, p)) return false;
    if (offerBlocked(state, p)) return false;
    return p.value * 0.9 <= budget;
  });
  if (candidates.length === 0) return false;
  const player = rng.pick(candidates);
  const ratio = rng.range(player.listed ? 0.7 : 0.9, 1.35);
  // "Satılık değil": teklif, alıcının bu oyuncu için ödemeye razı olduğu en yüksek bedeldir; o da yetmiyorsa hiç gelmez.
  const most = player.keep ? T.aiMaxBase + T.aiMaxSpread * deriveRng(state.meta.seed, 'satilik-degil', player.id, club.id, state.today).float() : ratio;
  const total = roundMoney(Math.min(budget, player.value * most));
  if (!meetsKeep(player, total)) return false;
  let terms = cashDeal(total);
  // Bazı kulüpler bedelin bir kısmını taksite yayar (vade gelecek bütçelerine sığıyorsa).
  if (rng.float() < 0.3) {
    const split = { ...terms, fee: roundMoney(total * 0.6), later: roundMoney(total * 0.45), months: 12 };
    if (canPay(state, club, split)) terms = split;
  }
  const span = yearsFor(ageOn(player.birth, state.today));
  const offer = pushIncoming(state, {
    kind: 'transfer', player: player.id, from: club.id, to: userClub.id, terms, contract: withRelClause(state, club, player, standardTerms(state, player, club, Math.min(3, span[1]))),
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
  const budget = Math.min(spendable(club), singleCeiling(state, club));
  let player: Player | null = null;
  for (const p of squad) {
    const g = groupOf(p);
    if (p.loan !== null || p.pre !== null || isPlanned(state, p.id)) continue;
    if (group >= 0 ? g !== group || p.ca < average - 2 : p.ca < Math.max(average - 2, bestIn[g]! + 2)) continue;
    if (p.value * (p.keep ? T.keepBid : T.deadlineBid[0]) > budget || isSettling(state, p) || offerBlocked(state, p)) continue;
    if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) continue;
    // Son günlerde ikinci muayeneye vakit yok: sağlık kontrolü temiz çıkmayacak oyuncuya teklif gelmez.
    if (!medicalPasses(state, p)) continue;
    if (!player || p.ca > player.ca) player = p;
  }
  if (!player) return false;
  const total = roundMoney(Math.min(budget, player.value * rng.range(T.deadlineBid[0], T.deadlineBid[1])));
  if (!meetsKeep(player, total)) return false;
  const span = yearsFor(ageOn(player.birth, state.today));
  const offer = pushIncoming(state, {
    kind: 'transfer', player: player.id, from: club.id, to: userClub.id, terms: cashDeal(total),
    contract: withRelClause(state, club, player, standardTerms(state, player, club, Math.min(3, span[1]))), rivals: [],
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
  // Oyuncuların mevki grubu da gün boyunca bir kez hesaplanır (bu işlerde özellikler ve yatkınlık değişmez).
  return withGroupMemo(state.nextPlayerId, () => withReadinessMemo(() => withSellMemo(state, () => withDense(() => withHeldFixtures(state, () => runTransferDay(state)))), state.players, Math.floor(state.today / 7)), state.players, Math.floor(state.today / 7));
}

function runTransferDay(state: GameState): boolean {
  let attention = false;
  const rng = deriveRng(state.meta.seed, 'transfer', state.today);
  const open = isWindowOpen(state);
  const preSeason = state.today >= fromYmd(state.season + 1, 1, 1) && state.today <= fromYmd(state.season + 1, 6, 15);
  const left = windowDaysLeft(state);
  const deadline = open && left >= 0 && left <= T.deadlineDays;
  const light = state.world.light;
  // V4.1 / T2: kulübünü aşan yıldızın huzursuzluğu ve son yıl ön sözleşmesi (haftada bir; `outgrow.ts`).
  if (BALANCE.outgrow.on && state.today % 7 === 0) outgrowWeek(state, starRadar(state));
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    // Mali krizdeki (ya da baskı altında kasası eksiye düşmüş) kulüp dönem açıkken satışa zorlanır.
    if (open && aiSaleNeed(club) > 0 && rng.float() < T.forcedDaily && aiForcedSale(state, rng, club)) continue;
    // V4.1 / T1: geliştir-sat kulübü olgunluk yaşındaki değerli oyuncusunu satar (kendi akışı: öbür çekilişler kaymaz).
    if (open && identOf(club).transfer === TRANSFER_ID.develop && !firstWinterPause(state, club) && deriveRng(state.meta.seed, 'zirve-satis', state.today, club.id).float() < CI.peakDaily) {
      aiPeakSale(state, club);
    }
    // Hafif kıta kulübü yaz döneminin son günlerinde dünya içinden tamamlayamadığı ihtiyacı dünya dışından bedelle alır.
    if (deadline && state.transfers.window === 1 && light.length > 0 && light.includes(club.nation)) lightImport(state, club);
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
    // V4.1 / T2 (C8.3): gençlerin kiralığı süre hedefine ve kulübün oyununa göre seçilir (`youth/aiDevelop.ts`).
    if (open && rng.float() < T.aiLoanChance) {
      if (BALANCE.youthCare.on) aiYouthLoan(state, rng, club);
      else aiLoanOut(state, rng, club);
    }
    if (preSeason && rng.float() < T.aiPreChance) aiPreContract(state, rng, club);
  }
  if (!open && dealsOpen(state) && closedWindowDay(state)) attention = true;
  if (resolveOffers(state)) attention = true;
  return attention;
}

/**
 * Dönem kapalıyken YZ kulüplerinin bonservis anlaşmaları: kullanıcının oyuncusuna teklif ya da başka bir YZ kulübünden alım. İhtiyaç,
 * bütçe, satıcının kabulü ve oyuncunun isteği dönem açıkkenkiyle aynıdır; oyuncu sıradaki dönemin ilk günü katılır. Kendi akışı
 * vardır (günün öbür çekilişleri kaymaz). İlk kışa yığılmama kuralı (`firstWinterDeals`) ilk sonbaharda da geçerlidir.
 */
function closedWindowDay(state: GameState): boolean {
  const rng = deriveRng(state.meta.seed, 'kapali-anlasma', state.today);
  const firstAutumn = state.today - state.meta.startDay < 365 && winterDeal(state);
  const daily = T.closedDaily * (firstAutumn ? T.firstWinterDeals : 1);
  let attention = false;
  for (const club of state.clubs) {
    if (club.id === state.user.clubId || rng.float() >= daily) continue;
    if (rng.float() < T.closedUserOffer && aiOfferToUser(state, rng, club)) attention = true;
    else aiBuy(state, rng, club, true);
  }
  return attention;
}
