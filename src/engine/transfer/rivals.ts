/**
 * Rakip talipler: kullanıcı bir oyuncu için bedelde anlaştığında aynı oyuncuyu isteyen başka kulüpler de
 * paketlerini koyar; oyuncu paketler arasında seçer (`choice.ts`). Rakipler önce oyuncuyu izleme listesinde
 * tutan kulüplerden, sonra düzeyi ve bütçesi uyan diğer kulüplerden çıkar.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { expectedIncome, wageBill } from '../finance/finance';
import type { Club, ContractTerms, DealTerms, GameState, Offer, Player, RivalBid } from '../model/state';
import { groupCounts, groupOf, GROUP_TARGET } from '../player/groups';
import { roundMoney } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { squadOf } from '../world/lookup';
import { choose, type Choice } from './choice';
import { isInterested, standardTerms, wageDemandFor } from './contract';
import { budgetCost, cashDeal, installmentTotals } from './deal';
import { watchKnow } from './insight';
import { askingPrice, executeTransfer, fullName, hasForeignRoom, isWindowOpen, ownerOf } from './market';
import { yearsFor } from './policy';

const T = BALANCE.transfer;
const C = T.choice;
const F = BALANCE.finance;

export function squadAverage(squad: readonly Player[]): number {
  if (squad.length === 0) return 0;
  const top = [...squad].sort((a, b) => b.ca - a.ca).slice(0, 16);
  return top.reduce((s, p) => s + p.ca, 0) / top.length;
}

/** Kulübün harcayabileceği para: transfer bütçesi, kasadaki parayı aşamaz. */
export function spendable(club: Club): number {
  return Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));
}

/**
 * Kulübün taksitle üstlenebileceği tutar: gelecek sezonun beklenen transfer payı (beklenen gelirin
 * `transferBudgetIncome` payı, mali baskıyla kısılır; krizde sıfır), süren taksit borcu düşülmüş. Taksitler gelecek
 * bütçelerden düşüldüğü için (bkz. finance.ts setBudgets) bu odayı aşan vade, kulübün ödeyemeyeceği paradır.
 */
export function deferRoom(state: GameState, club: Club): number {
  const next = expectedIncome(state, club) * F.transferBudgetIncome * F.stressBudget[club.fin.stress]!;
  return Math.max(0, Math.round(next - installmentTotals(state, club.id).owed));
}

/**
 * YZ alıcının ödeme gücü: anlaşmanın bütçeden düşülen payı bugün harcanabilecek paraya (transfer bütçesi, kasayla
 * sınırlı), taksitli kısmı gelecek bütçelerin odasına sığmalı. Toplam bedel ikisinin toplamını aşamaz.
 */
export function canPay(state: GameState, club: Club, terms: DealTerms): boolean {
  return budgetCost(terms) <= spendable(club) && terms.later <= deferRoom(state, club);
}

/** YZ kulübü bu oyuncuya bugün talip olabilir mi (kadro yeri, ilgi, yabancı sınırı, bütçe, maaş, kadro ihtiyacı). */
export function canBid(state: GameState, club: Club, p: Player, price: number): boolean {
  if (club.id === state.user.clubId || ownerOf(p) === club.id || p.clubId === club.id) return false;
  if (club.squad.length >= T.squadMax) return false;
  if (!isInterested(state, p, club) || !hasForeignRoom(state, club, p)) return false;
  if (price * 0.5 > spendable(club)) return false;
  if (wageDemandFor(state, p, club) > club.fin.wageBudget - wageBill(state, club)) return false;
  const squad = squadOf(state, club);
  const group = groupOf(p);
  return p.ca >= squadAverage(squad) - C.rivalGap || (groupCounts(squad)[group]! < GROUP_TARGET[group]! && p.ca >= squadAverage(squad) - 12);
}

/** YZ kulübünün oyuncuya önereceği sözleşme (süre yaşa göre; `raise` standart maaşın üstüne konan pay). */
export function aiTerms(state: GameState, club: Club, p: Player, years: number, raise = 0): ContractTerms {
  const terms = standardTerms(state, p, club, years);
  return raise > 0 ? { ...terms, wage: roundMoney(terms.wage * (1 + raise)) } : terms;
}

/** Bedelde anlaşılan teklif için rakip talipleri bulur (en çok `maxRivals`). */
export function findRivals(state: GameState, offer: Offer, p: Player): RivalBid[] {
  if (offer.kind !== 'transfer' && offer.kind !== 'pre') return [];
  // Kiraladığımız oyuncunun satın alma opsiyonu yalnızca bizimdir.
  if (p.clubId === offer.from) return [];
  const owner = ownerOf(p);
  const direct = offer.kind === 'transfer';
  if (direct && owner !== null && !isWindowOpen(state)) return [];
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
    return club.squad.length < T.squadMax && hasForeignRoom(state, club, p) && ownerOf(p) !== club.id;
  });
}

/** Kullanıcının önerisi (ilk sırada) ile rakipler arasında oyuncunun seçimi. */
export function chooseAmong(state: GameState, p: Player, userClub: number, terms: ContractTerms, rivals: readonly RivalBid[]): Choice {
  return choose(state, p, [{ club: userClub, terms }, ...rivals]);
}

/**
 * Oyuncuyu rakibe kaptırmamak için gereken paket: maaş adım adım yükseltilir. Makul bir artışla (yaklaşık
 * iki katına kadar) kazanılamıyorsa null — oyuncu parayla ikna olmuyor demektir.
 */
export function beatingTerms(state: GameState, p: Player, userClub: number, terms: ContractTerms, rivals: readonly RivalBid[]): ContractTerms | null {
  let wage = terms.wage;
  for (let step = 0; step < 16; step++) {
    wage = roundMoney(wage * 1.05 + 1);
    const next = { ...terms, wage };
    if (chooseAmong(state, p, userClub, next, rivals).winner === 0) return next;
  }
  return null;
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
    if (!isWindowOpen(state) || p.loan) return null;
    const deal = rivalDeal(state, club, askingPrice(state, p));
    if (!deal) return null;
    executeTransfer(state, p, club, deal, pick.terms);
  }
  addInboxItem(state, 'inbox.rivalSigned', { player: fullName(p), club: club.name }, { t: 'club', id: club.id });
  return club;
}
