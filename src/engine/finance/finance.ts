/**
 * Kulüp finansı. Yayın ve ödül geliri kulübün itibarından türeyen beklenen yıllık gelirden dağıtılır;
 * sponsor anlaşmadan, bilet seyirciden, maaş gerçek sözleşmelerden gelir. Borç faizi, tesis bakımı ve
 * aylık kapanışlar burada işlenir.
 */

import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import type { Club, Competition, GameState } from '../model/state';
import { roundMoney } from '../player/value';
import { staffWages } from '../staff/staff';
import { findPlayer } from '../world/lookup';
import { packNation } from '../world/pack';
import { aiInvest, upkeep } from './facilities';
import { annualIncome } from './income';
import { settleOwner } from './owner';
import { agentFee } from '../transfer/contract';
import { installmentTotals } from '../transfer/deal';
import { earn, emptyLedger, L, ledgerExpense, ledgerIncome, spend } from './ledger';
import { signPendingSponsor, sponsorOffers } from './sponsor';
import { seasonTicketCount, seasonTicketIncome } from './tickets';

const F = BALANCE.finance;

export function expectedIncome(state: GameState, club: Club): number {
  return annualIncome(club.rep, packNation(state, club.nation).wealth);
}

/** Kulübün haftalık maaş yükü (kiralıklarda maaş payı kadar). */
export function wageBill(state: GameState, club: Club): number {
  let sum = 0;
  for (const id of club.squad) {
    const p = findPlayer(state, id);
    if (!p?.contract) continue;
    sum += p.loan ? Math.round((p.contract.wage * p.loan.share) / 100) : p.contract.wage;
  }
  // Kiralık gönderilen oyuncunun maaşının kalanını sahibi öder.
  for (const id of club.loanedOut) {
    const p = findPlayer(state, id);
    if (p?.contract && p.loan) sum += p.contract.wage - Math.round((p.contract.wage * p.loan.share) / 100);
  }
  return sum;
}

/**
 * Kulübün haftalık menajer ücreti yükü: sözleşmesinde menajer payı yazan oyuncularda brüt ücretin o payı. Maaştan
 * ayrı kalemdir (maaş yüküne ve maaş bütçesine girmez); sözleşmenin sahibi öder (kiralık gönderilende de).
 */
export function agentBill(state: GameState, club: Club): number {
  let sum = 0;
  for (const id of club.squad) {
    const p = findPlayer(state, id);
    if (p?.contract && !p.loan) sum += agentFee(p.contract);
  }
  for (const id of club.loanedOut) {
    const p = findPlayer(state, id);
    if (p?.contract) sum += agentFee(p.contract);
  }
  return sum;
}

export function debtLimit(state: GameState, club: Club): number {
  return roundMoney(expectedIncome(state, club) * F.debtLimit);
}

/** Kredinin bu ayki faizi ve zorunlu anapara ödemesi. */
export function debtPayment(state: GameState, club: Club): { interest: number; principal: number } {
  const debt = club.fin.debt;
  if (debt <= 0) return { interest: 0, principal: 0 };
  const floor = debtLimit(state, club) * F.debtRepay * 0.25;
  return { interest: Math.round((debt * F.debtRate) / 12), principal: Math.min(debt, Math.round(Math.max(debt * F.debtRepay, floor))) };
}

/** Ayı kapatır: son kapanıştan bu yana gelir ve gider, ay sonu kasası. Aynı gün ikinci kez çağrılırsa yazmaz. */
export function closeMonth(state: GameState, club: Club): void {
  const months = club.fin.months;
  const last = months[months.length - 1];
  if (last && last.day === state.today) return;
  let income = ledgerIncome(club.fin.ledger);
  let expense = ledgerExpense(club.fin.ledger);
  // Sezon içindeki önceki kapanışlar düşülür (defter sezon başında sıfırlanır).
  for (let i = months.length - 1; i >= 0 && months[i]!.day > club.fin.ledgerFrom; i--) {
    income -= months[i]!.income;
    expense -= months[i]!.expense;
  }
  months.push({ day: state.today, balance: club.fin.balance, income, expense });
  if (months.length > F.monthsKept) months.shift();
}

/** Ay başı: ay kapanışı, sonra maaşlar, sponsor, yayın geliri, işletme ve bakım gideri, borç. */
export function monthlyFinance(state: GameState): void {
  for (const club of state.clubs) closeMonth(state, club);
  for (const comp of state.comps) {
    let pool = 0;
    let total = 0;
    for (const id of comp.clubs) {
      const e = expectedIncome(state, state.clubs[id]!);
      pool += e * F.tvShare;
      total += e;
    }
    for (const id of comp.clubs) {
      const club = state.clubs[id]!;
      const e = expectedIncome(state, club);
      const tv = pool * (F.tvEqual / comp.clubs.length + ((1 - F.tvEqual) * e) / total);
      earn(club, L.tv, Math.round(tv / 12));
      earn(club, L.sponsor, Math.round(club.fin.sponsor.amount / 12));
      spend(club, L.operations, Math.round((e * F.operationsShare) / 12));
      spend(club, L.facilities, Math.round(upkeep(club, e) / 12));
      spend(club, L.wages, Math.round(((wageBill(state, club) + staffWages(club)) * 52) / 12));
      const agents = agentBill(state, club);
      if (agents > 0) spend(club, L.agent, Math.round((agents * 52) / 12));
      const due = debtPayment(state, club);
      if (due.interest > 0) spend(club, L.interest, due.interest);
      club.fin.debt -= due.principal;
      club.fin.balance -= due.principal;
      if (club.fin.balance < 0) spend(club, L.interest, Math.round((-club.fin.balance * F.overdraftRate) / 12));
    }
  }
}

/** Sezon sonu sıralama ödülleri: havuz, şampiyondan sonuncuya doğrusal azalan paylarla dağıtılır. */
export function payPrizes(state: GameState, comp: Competition): void {
  const n = comp.table.length;
  let pool = 0;
  for (const id of comp.clubs) pool += expectedIncome(state, state.clubs[id]!) * F.prizeShare;
  let weightSum = 0;
  const weight = (i: number) => (n <= 1 ? 1 : F.prizeTopRatio - ((F.prizeTopRatio - 1) * i) / (n - 1));
  for (let i = 0; i < n; i++) weightSum += weight(i);
  comp.table.forEach((row, i) => earn(state.clubs[row.club]!, L.prize, Math.round((pool * weight(i)) / weightSum)));
}

/**
 * Sezon sonu sponsor işleri: üst yarıda bitirene prim ödenir; anlaşması biten kulübe (itibar güncellendikten
 * sonra) yeni teklifler gelir. Kullanıcının kulübüne teklif geldiyse true döner.
 */
export function settleSponsors(state: GameState, comp: Competition): boolean {
  const n = comp.table.length;
  let user = false;
  comp.table.forEach((row, i) => {
    const club = state.clubs[row.club]!;
    const sponsor = club.fin.sponsor;
    if (sponsor.bonus > 0 && i < n / 2) earn(club, L.sponsor, sponsor.bonus);
    if (sponsor.until > state.season) return;
    club.fin.sponsorOffers = sponsorOffers(state, club, expectedIncome(state, club), i, n);
    if (club.id === state.user.clubId) user = true;
  });
  return user;
}

/** Sezonluk maaş / işletme geliri (bilet, yayın, sponsor, ödül). */
export function wageRatio(ledger: readonly number[]): number {
  const income = ledger[L.tickets]! + ledger[L.tv]! + ledger[L.sponsor]! + ledger[L.prize]!;
  return income <= 0 ? 0 : ledger[L.wages]! / income;
}

export interface RolloverNotes {
  /** Kullanıcı sponsor seçmediği için otomatik imzalandı. */
  sponsorAuto: boolean;
  /** Kullanıcının kulübü maaş/gelir kuralını aştı (oran ×100) ya da 0. */
  wageRule: number;
}

/**
 * Sezon devri: defter kapanır, kulüp sahibi kasayı dengeler (fazlayı çeker, açığı kapatır), yeni sponsor
 * yürürlüğe girer, kombineler satılır ve yeni sezonun bütçeleri belirlenir. Sahip müdahalesi sistemdeki
 * toplam paranın sınırsız büyümesini önler.
 */
export function rolloverFinance(state: GameState): RolloverNotes {
  const notes: RolloverNotes = { sponsorAuto: false, wageRule: 0 };
  const rng = deriveRng(state.meta.seed, 'facility', state.season);
  for (const club of state.clubs) {
    const user = club.id === state.user.clubId;
    const e = expectedIncome(state, club);
    if (!user) aiInvest(state, rng, club, e);
    const ratio = wageRatio(club.fin.ledger);
    // Sahibin müdahalesi ve mali durum (bkz. owner.ts): satış kazancı korunur, açık sahibin tutumuna göre kapanır.
    settleOwner(state, club, debtLimit(state, club), ratio);
    club.fin.warned = ratio > F.wageRule;
    if (user && club.fin.warned) notes.wageRule = Math.round(ratio * 100);
    closeMonth(state, club);
    club.fin.prev = club.fin.ledger;
    club.fin.ledger = emptyLedger();
    club.fin.ledgerFrom = state.today;
    club.fin.prevEuro = club.fin.euro;
    club.fin.euro = 0;
    if (signPendingSponsor(state, club)) notes.sponsorAuto = true;
    sellSeasonTickets(state, club);
    setBudgets(state, club);
  }
  return notes;
}

/** Sezon başı kombine satışı: bedeli peşin gelir. */
export function sellSeasonTickets(state: GameState, club: Club): void {
  const count = seasonTicketCount(state, club);
  club.fin.seasonTickets = count;
  earn(club, L.tickets, seasonTicketIncome(state, club, count, expectedIncome(state, club)));
}

/**
 * Sezonun bütçeleri. Transfer bütçesi: kasanın (önümüzdeki taksitler düşülmüş) payı, en çok beklenen gelirin payı
 * (taksit borcunun alındığı sezonda düşülmemiş payı çıkarılmış)
 * artı geçen sezonun korunan satış kazancı; maaş kuralı aşımı ve mali baskı bütçeyi kısar, krizde sıfırdır. Maaş
 * bütçesi: beklenen gelirin payı, kasadaki birikimin payı ve geçen sezonun kıta kupası gelirinin payı; baskıda
 * bugünkü yükte donar (yeni maaş yükü alınamaz), krizde yükün altına iner.
 */
export function setBudgets(state: GameState, club: Club): void {
  const fin = club.fin;
  const e = expectedIncome(state, club);
  const bill = wageBill(state, club);
  const cut = (fin.warned ? F.wageRulePenalty : 1) * F.stressBudget[fin.stress]!;
  const owed = installmentTotals(state, club.id).owed;
  const cash = fin.balance - owed;
  // Taksitin alındığı sezon bütçesinden düşülmeyen payı (bkz. transfer/deal.ts budgetCost) gelecek bütçelerden düşer.
  const cap = e * F.transferBudgetIncome + fin.reinvest * F.reinvestShare - owed * (1 - BALANCE.transfer.laterBudgetShare);
  fin.transferBudget = Math.max(0, roundMoney(Math.min(cash * F.transferBudgetCash, cap) * cut));
  // Kasasında birikmiş parası olan kulüp bunun bir kısmını maaşa ayırır: alt sıradaki kulüpler parayı
  // biriktirmek yerine kadroya yatırır, lig içi güç farkı açılmaz.
  // Birikim ödenecek taksitler düşülerek sayılır: taksitle alım yapmış kulübün kasası maaşa ayrılacak birikim değildir.
  const reserve = Math.max(0, cash) * F.reserveWageShare;
  const normal = Math.max((e * F.wageBudgetShare + reserve + fin.prevEuro * F.euroWageShare) / 52, bill * 1.02);
  fin.wageBudget = roundMoney(fin.stress === 2 ? Math.min(normal, bill * F.crisisWage) : fin.stress === 1 ? Math.min(normal, bill) : normal);
}
