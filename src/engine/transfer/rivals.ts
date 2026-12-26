/**
 * Rakip talipler: kullanıcı bir oyuncu için bedelde anlaştığında aynı oyuncuyu isteyen başka kulüpler de
 * paketlerini koyar; oyuncu paketler arasında seçer (`choice.ts`). Rakipler önce oyuncuyu izleme listesinde
 * tutan kulüplerden, sonra düzeyi ve bütçesi uyan diğer kulüplerden çıkar.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { expectedIncome as expectedIncome_i, wageBill as wageBill_i } from '../finance/finance';
import { longDebtLoad } from '../finance/longDebt';
import type { Club, ContractTerms, DealTerms, GameState, Offer, Player, RivalBid } from '../model/state';
import { groupCounts as groupCounts_i, groupOf as groupOf_i, GROUP_TARGET as GROUP_TARGET_i } from '../player/groups';
import { roundMoney as roundMoney_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { choose as choose_i, type Choice } from './choice';
import { isInterested as isInterested_i, standardTerms as standardTerms_i } from './contract';
import { withRelClause as withRelClause_i } from './relClause';
import { aiWeeklyLoad as aiWeeklyLoad_i, promisedWages as promisedWages_i } from './contractCost';
import { budgetCost as budgetCost_i, cashDeal as cashDeal_i, installmentTotals as installmentTotals_i } from './deal';
import { watchKnow as watchKnow_i } from './insight';
import { askingPrice as askingPrice_i, executeTransfer as executeTransfer_i, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, ownerOf as ownerOf_i } from './market';
import { arrivals as arrivals_i, dealsOpen as dealsOpen_i, futureSquad as futureSquad_i, promisedFees as promisedFees_i } from './pending';
import { agreeTransfer as agreeTransfer_i, isPlanned as isPlanned_i } from './planned';
import { yearsFor as yearsFor_i } from './policy';
import { aiPackage as aiPackage_i, sellerStance as sellerStance_i } from './pricing';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const expectedIncome = expectedIncome_i;
const wageBill = wageBill_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const GROUP_TARGET = GROUP_TARGET_i;
const roundMoney = roundMoney_i;
const addInboxItem = addInboxItem_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;
const choose = choose_i;
const isInterested = isInterested_i;
const standardTerms = standardTerms_i;
const withRelClause = withRelClause_i;
const aiWeeklyLoad = aiWeeklyLoad_i;
const budgetCost = budgetCost_i;
const cashDeal = cashDeal_i;
const installmentTotals = installmentTotals_i;
const watchKnow = watchKnow_i;
const askingPrice = askingPrice_i;
const executeTransfer = executeTransfer_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const arrivals = arrivals_i;
const dealsOpen = dealsOpen_i;
const futureSquad = futureSquad_i;
const promisedFees = promisedFees_i;
const promisedWages = promisedWages_i;
const agreeTransfer = agreeTransfer_i;
const isPlanned = isPlanned_i;
const ownerOf = ownerOf_i;
const yearsFor = yearsFor_i;
const aiPackage = aiPackage_i;
const sellerStance = sellerStance_i;

const T = BALANCE.transfer;
const C = T.choice;
const F = BALANCE.finance;

export function squadAverage(squad: readonly Player[]): number {
  const n = squad.length;
  if (n === 0) return 0;
  // En yüksek 16 yeteneğin ortalaması: yetenekler sayı dizisinde sıralanır, toplam azalan sırayla (ilk önce en yüksek)
  // soldan sağa toplanır (nesne dizisini karşılaştırıcıyla sıralayıp toplamakla aynı sayı dizisi, aynı toplama sırası).
  const cas = new Float64Array(n);
  for (let i = 0; i < n; i++) cas[i] = squad[i]!.ca;
  cas.sort();
  const k = Math.min(16, n);
  let sum = 0;
  for (let i = 0; i < k; i++) sum += cas[n - 1 - i]!;
  return sum / k;
}

/** Kulübün harcayabileceği para: transfer bütçesi, kasadaki parayı aşamaz. Transfer yasağındaki kulüp (`finance/penalty.ts`) bedel ödeyemez. */
export function spendable(club: Club): number {
  if (club.fin.ban > 0) return 0;
  return Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));
}

/**
 * Bugün yeni bir alım için harcanabilecek para: katılma günü ödenecek, anlaşılmış peşinatlar kasada ayrılmıştır (`pending.ts`).
 */
export function spendableNow(state: GameState, club: Club): number {
  if (club.fin.ban > 0) return 0;
  const { fee } = promisedFees(state, club.id);
  return fee === 0 ? spendable(club) : Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance - fee));
}

/**
 * Kulübün taksitle üstlenebileceği tutar: gelecek sezonun beklenen transfer payı (beklenen gelirin
 * `transferBudgetIncome` payı, uzun vadeli borcun yıllık ödemesi düşülmüş; mali baskıyla kısılır, krizde sıfır), süren
 * taksit borcu düşülmüş. Taksitler gelecek
 * bütçelerden düşüldüğü için (bkz. finance.ts setBudgets) bu odayı aşan vade, kulübün ödeyemeyeceği paradır.
 */
export function deferRoom(state: GameState, club: Club): number {
  const e = expectedIncome(state, club);
  const next = (e * F.transferBudgetIncome - longDebtLoad(club.fin.longDebt, e, club.fin.longPlan)) * F.stressBudget[club.fin.stress]!;
  return Math.max(0, Math.round(next - installmentTotals(state, club.id).owed - promisedFees(state, club.id).later));
}

/**
 * YZ alıcının ödeme gücü: anlaşmanın bütçeden düşülen payı bugün harcanabilecek paraya (transfer bütçesi, kasayla
 * sınırlı), taksitli kısmı gelecek bütçelerin odasına sığmalı. Toplam bedel ikisinin toplamını aşamaz.
 */
export function canPay(state: GameState, club: Club, terms: DealTerms): boolean {
  return club.fin.ban === 0 && budgetCost(terms) <= spendableNow(state, club) && terms.later <= deferRoom(state, club);
}

/**
 * YZ kulübünün bu dönem bu mevki grubuna yeni bir oyuncu için ödeyebileceği en yüksek bedel (`transfer.sameGroup`): gruba bu
 * dönem bonservisle oyuncu aldıysa ikincisi ilkinin belli bir payını aşamaz; almadıysa sınır yoktur. Kadrodan ve katılma gününü
 * bekleyen anlaşmalardan okunur (kayıt yok).
 */
export function groupCap(state: GameState, club: Club, group: number): number {
  let top = 0;
  for (const p of squadOf(state, club)) {
    if (state.today - p.joined > T.sameGroup.days || groupOf(p) !== group) continue;
    const deal = p.deals[p.deals.length - 1];
    if (deal && deal.kind === 'transfer' && deal.to === club.id && state.today - deal.day <= T.sameGroup.days) top = Math.max(top, deal.fee);
  }
  for (const m of arrivals(state, club.id)) {
    const p = findPlayer(state, m.player);
    if (p && groupOf(p) === group) top = Math.max(top, m.deal.fee + m.deal.later);
  }
  return top > 0 ? Math.max(T.sameGroup.floor, top * T.sameGroup.share) : Infinity;
}

/** YZ kulübü bu oyuncuya bugün talip olabilir mi (kadro yeri, ilgi, yabancı sınırı, bütçe, maaş, kadro ihtiyacı, aynı mevkiye ikinci pahalı alım sınırı). */
export function canBid(state: GameState, club: Club, p: Player, price: number): boolean {
  if (club.id === state.user.clubId || ownerOf(p) === club.id || p.clubId === club.id) return false;
  if (club.squad.length >= T.squadMax) return false;
  if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return false;
  if (price * 0.5 > spendableNow(state, club)) return false;
  const squad = futureSquad(state, club);
  if (squad.length >= T.squadMax) return false;
  const group = groupOf(p);
  if (price > T.sameGroup.floor && price > groupCap(state, club, group)) return false;
  // Kadro ortalaması (saf) bir kez hesaplanır; mevki sayısına yalnızca ilk koşul tutmazsa bakılır. Bütün koşullar saf
  // olduğundan sıra sonucu değiştirmez: ucuz kadro koşulu önce bakılır, pahalı maaş yükü (`aiWeeklyLoad`) yalnızca gerekirse.
  const average = squadAverage(squad);
  if (!(p.ca >= average - C.rivalGap || (groupCounts(squad)[group]! < GROUP_TARGET[group]! && p.ca >= average - 12))) return false;
  return !(aiWeeklyLoad(state, p, club) > club.fin.wageBudget - wageBill(state, club) - promisedWages(state, club.id));
}

/** YZ kulübünün oyuncuya önereceği sözleşme (süre yaşa göre; `raise` standart maaşın üstüne konan pay). */
export function aiTerms(state: GameState, club: Club, p: Player, years: number, raise = 0): ContractTerms {
  const terms = withRelClause(state, club, p, standardTerms(state, p, club, years));
  return raise > 0 ? { ...terms, wage: roundMoney(terms.wage * (1 + raise)) } : terms;
}

/** Bedelde anlaşılan teklif için rakip talipleri bulur (en çok `maxRivals`). */
export function findRivals(state: GameState, offer: Offer, p: Player): RivalBid[] {
  if (offer.kind !== 'transfer' && offer.kind !== 'pre') return [];
  // Kiraladığımız oyuncunun satın alma opsiyonu yalnızca bizimdir.
  if (p.clubId === offer.from) return [];
  const owner = ownerOf(p);
  const direct = offer.kind === 'transfer';
  if (direct && owner !== null && !dealsOpen(state)) return [];
  const price = direct ? askingPrice(state, p) : 0;
  const rng = deriveRng(state.meta.seed, 'rivals', offer.id);
  const age = ageOn(p.birth, state.today);
  const [lo, hi] = yearsFor(age);
  const seen = new Set<number>();
  const bids: RivalBid[] = [];
  const consider = (club: Club): void => {
    if (bids.length >= C.maxRivals || seen.has(club.id)) return;
    seen.add(club.id);
    if (!canBid(state, club, p, price)) return;
    bids.push({ club: club.id, terms: aiTerms(state, club, p, rng.int(lo, hi), rng.float() * C.rivalRaise) });
  };
  for (const club of state.clubs) if (watchKnow(club, p.id) > 0) consider(club);
  for (let n = 0; n < C.rivalLook; n++) consider(state.clubs[rng.int(0, state.clubs.length - 1)]!);
  return bids;
}

/** Teklife rakipleri işler ve varsa kullanıcıya haber verir. */
export function attachRivals(state: GameState, offer: Offer, p: Player): void {
  offer.rivals = findRivals(state, offer, p);
  if (offer.rivals.length === 0) return;
  const clubs = offer.rivals.map((r) => state.clubs[r.club]!.name).join(', ');
  addInboxItem(state, 'inbox.rivalInterest', { player: fullName(p), clubs }, { t: 'offer', id: offer.id });
}

/** Hâlâ geçerli olan rakip teklifler (kadrosu dolan, sınırı aşan ya da oyuncuyu çoktan alan kulüp düşer). */
export function liveRivals(state: GameState, offer: Offer, p: Player): RivalBid[] {
  return offer.rivals.filter((r) => {
    const club = state.clubs[r.club]!;
    return futureSquad(state, club).length < T.squadMax && hasForeignRoom(state, club, p) && ownerOf(p) !== club.id;
  });
}

/** Kullanıcının önerisi (ilk sırada) ile rakipler arasında oyuncunun seçimi. */
export function chooseAmong(state: GameState, p: Player, userClub: number, terms: ContractTerms, rivals: readonly RivalBid[]): Choice {
  return choose(state, p, [{ club: userClub, terms }, ...rivals]);
}

/**
 * Oyuncuyu rakibe kaptırmamak için gereken paket: önce aynı rolde maaş adım adım yükseltilir; makul bir artışla
 * (yaklaşık iki katına kadar) kazanılamıyorsa (oyuncu forma süresini ya da kulübü tartıyor) daha önemli bir rol vaadiyle
 * aynı arama yapılır (W1b: "orada daha çok oynayacak" yanıtında da uygulanabilir bir öneri olur). Hiçbiri yetmezse null.
 */
export function beatingTerms(state: GameState, p: Player, userClub: number, terms: ContractTerms, rivals: readonly RivalBid[]): ContractTerms | null {
  for (let role = terms.role; role >= 0; role--) {
    let wage = terms.wage;
    for (let step = 0; step < 16; step++) {
      wage = roundMoney(wage * 1.05 + 1);
      const next = { ...terms, role: role as ContractTerms['role'], wage };
      if (chooseAmong(state, p, userClub, next, rivals).winner === 0) return next;
    }
  }
  return null;
}

/**
 * Sözleşme formunun başlangıcı, masada rakip paket varken: oyuncunun talebi (`terms`) rakipleri zaten geçiyorsa kendisi,
 * geçmiyorsa ilk "rakibi seçti" yanıtında söyleyeceği paket (`beatingTerms`). `beats` false: hiçbir makul paket yetmiyor.
 * Pazarlık kuralı değişmez; form, olduğu gibi gönderilince ilk turda rakibe gitmesin diye aynı hesabı önceden gösterir.
 */
export function rivalOpening(state: GameState, offer: Offer, p: Player, terms: ContractTerms): { clubs: number; ask: ContractTerms; beats: boolean } | null {
  const rivals = offer.kind === 'renew' ? [] : liveRivals(state, offer, p);
  if (rivals.length === 0) return null;
  if (chooseAmong(state, p, offer.from, terms, rivals).winner === 0) return { clubs: rivals.length, ask: terms, beats: true };
  const better = beatingTerms(state, p, offer.from, terms, rivals);
  return { clubs: rivals.length, ask: better ?? terms, beats: better !== null };
}

/** Rakibin bedeli ödeme şekli: peşin, yetmezse yarısı bir yıla yayılır; ödeme gücü o da yetmiyorsa null. */
function rivalDeal(state: GameState, club: Club, price: number): DealTerms | null {
  const cash = cashDeal(price);
  if (canPay(state, club, cash)) return cash;
  const later = roundMoney((price * 0.5) / T.laterWorth[0]);
  const split = { ...cash, fee: roundMoney(price * 0.5), later, months: 12 };
  return canPay(state, club, split) ? split : null;
}

/**
 * Oyuncu rakibi seçti ve kullanıcı masadan kalktı (ya da süre doldu): rakip transferi tamamlar. İşlem
 * gerçekleştiyse rakip kulübü döndürür.
 */
export function rivalSigns(state: GameState, offer: Offer, p: Player): Club | null {
  const live = liveRivals(state, offer, p);
  if (live.length === 0) return null;
  const pick = live[choose(state, p, live).winner]!;
  const club = state.clubs[pick.club]!;
  const owner = ownerOf(p);
  if (offer.kind === 'pre') {
    if (p.pre) return null;
    p.pre = { club: club.id, terms: pick.terms };
  } else if (owner === null) {
    executeTransfer(state, p, club, cashDeal(0), pick.terms);
  } else {
    if (!dealsOpen(state) || p.loan || isPlanned(state, p.id)) return null;
    // Satıcının bu alıcıya açılış talebi (kullanıcıya uygulanan modelin aynısı, transfer/pricing.ts).
    const stance = sellerStance(state, p, club);
    if (!stance || stance.refuse !== null) return null;
    const first = rivalDeal(state, club, stance.opening);
    const deal = first && aiPackage(state, club, stance, first, p.value, deriveRng(state.meta.seed, 'aiAsk', p.id, state.today).float());
    if (!deal) return null;
    agreeTransfer(state, p, club, deal, pick.terms);
  }
  addInboxItem(state, 'inbox.rivalSigned', { player: fullName(p), club: club.name }, { t: 'club', id: club.id });
  return club;
}
