/**
 * Kulüp finansı. Yayın ve ödül geliri kulübün itibarından türeyen beklenen yıllık gelirden dağıtılır;
 * sponsor anlaşmadan, bilet seyirciden, maaş gerçek sözleşmelerden gelir. Borç faizi, tesis bakımı ve
 * aylık kapanışlar burada işlenir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { deriveRng as deriveRng_i } from '../core/rng';
import type { Club, Competition, GameState } from '../model/state';
import { roundMoney as roundMoney_i } from '../player/value';
import { staffWages as staffWages_i } from '../staff/staff';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { packNation as packNation_i } from '../world/pack';
import { aiInvest as aiInvest_i, upkeep as upkeep_i } from './facilities';
import { annualIncome as annualIncome_i } from './income';
import { longDebtDue as longDebtDue_i, longDebtLoad as longDebtLoad_i } from './longDebt';
import { settlePenalty as settlePenalty_i } from './penalty';
import { aiRestructure as aiRestructure_i } from './restructure';
import { relegatedNow as relegatedNow_i, settleOwner as settleOwner_i } from './owner';
import { agentFee as agentFee_i } from '../transfer/contract';
import { installmentTotals as installmentTotals_i } from '../transfer/deal';
import { earn as earn_i, emptyLedger as emptyLedger_i, L as L_i, ledgerExpense as ledgerExpense_i, ledgerIncome as ledgerIncome_i, spend as spend_i } from './ledger';
import { signPendingSponsor as signPendingSponsor_i, sponsorOffers as sponsorOffers_i } from './sponsor';
import { seasonTicketCount as seasonTicketCount_i, seasonTicketIncome as seasonTicketIncome_i } from './tickets';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const deriveRng = deriveRng_i;
const roundMoney = roundMoney_i;
const staffWages = staffWages_i;
const findPlayer = findPlayer_i;
const packNation = packNation_i;
const aiInvest = aiInvest_i;
const upkeep = upkeep_i;
const annualIncome = annualIncome_i;
const settleOwner = settleOwner_i;
const longDebtDue = longDebtDue_i;
const longDebtLoad = longDebtLoad_i;
const settlePenalty = settlePenalty_i;
const aiRestructure = aiRestructure_i;
const relegatedNow = relegatedNow_i;
const agentFee = agentFee_i;
const installmentTotals = installmentTotals_i;
const earn = earn_i;
const emptyLedger = emptyLedger_i;
const L = L_i;
const ledgerExpense = ledgerExpense_i;
const ledgerIncome = ledgerIncome_i;
const spend = spend_i;
const signPendingSponsor = signPendingSponsor_i;
const sponsorOffers = sponsorOffers_i;
const seasonTicketCount = seasonTicketCount_i;
const seasonTicketIncome = seasonTicketIncome_i;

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
  // Rezerv (kadro dışı) oyuncular da sözleşmelidir: maaşları ödenir (`youth/reserve.ts`).
  for (const p of club.reserve) if (p.contract) sum += p.contract.wage;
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
  for (const p of club.reserve) if (p.contract && !p.loan) sum += agentFee(p.contract);
  return sum;
}

/**
 * Kredi sınırı: beklenen gelirin payı. Banka, uzun vadeli borcun yıllık ödemesi düşüldükten sonra kalan gelire borç verir:
 * geliri önceden bağlanmış kulübün kredi odası o ölçüde daralır (ödeme gelirle sınırlı olduğu için hiç sıfırlanmaz).
 */
export function debtLimit(state: GameState, club: Club): number {
  const e = expectedIncome(state, club);
  return roundMoney((e - longDebtLoad(club.fin.longDebt, e, club.fin.longPlan)) * F.debtLimit);
}

/** Kredinin bu ayki faizi ve zorunlu anapara ödemesi. */
export function debtPayment(state: GameState, club: Club): { interest: number; principal: number } {
  return loanDue(club.fin.debt, club.fin.debt > 0 ? debtLimit(state, club) : 0);
}

/** `limit` sınırlı kulüpte `debt` tutarındaki kredinin bir aylık ödemesi. */
function loanDue(debt: number, limit: number): { interest: number; principal: number } {
  if (debt <= 0) return { interest: 0, principal: 0 };
  const floor = limit * F.debtRepay * 0.25;
  return { interest: Math.round((debt * F.debtRate) / 12), principal: Math.min(debt, Math.round(Math.max(debt * F.debtRepay, floor))) };
}

/** Kredinin önümüzdeki on iki aydaki ödemesi (faiz + anapara). */
export function loanYear(debt: number, limit: number): number {
  let left = debt;
  let sum = 0;
  for (let month = 0; month < 12 && left > 0; month++) {
    const due = loanDue(left, limit);
    sum += due.interest + due.principal;
    left -= due.principal;
  }
  return sum;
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
    const tvYear = tvShares(state, comp);
    for (const id of comp.clubs) {
      const club = state.clubs[id]!;
      const e = expectedIncome(state, club);
      earn(club, L.tv, Math.round(tvYear(e) / 12));
      earn(club, L.sponsor, Math.round(club.fin.sponsor.amount / 12));
      spend(club, L.operations, Math.round((e * F.operationsShare) / 12));
      spend(club, L.facilities, Math.round(upkeep(club, e) / 12));
      spend(club, L.wages, Math.round(((wageBill(state, club) + staffWages(club)) * 52) / 12));
      const agents = agentBill(state, club);
      if (agents > 0) spend(club, L.agent, Math.round((agents * 52) / 12));
      const due = debtPayment(state, club);
      if (due.interest > 0) spend(club, L.interest, due.interest);
      if (due.principal > 0) spend(club, L.principal, due.principal);
      club.fin.debt -= due.principal;
      if (club.fin.longDebt > 0) {
        const long = longDebtDue(club.fin.longDebt, e, club.fin.longPlan);
        if (long.interest > 0) spend(club, L.interest, long.interest);
        if (long.principal > 0) spend(club, L.principal, long.principal);
        club.fin.longDebt += long.added - long.principal;
      }
      if (club.fin.balance < 0) spend(club, L.interest, Math.round((-club.fin.balance * F.overdraftRate) / 12));
    }
  }
}

/** Ligin yayın havuzundan, beklenen geliri `e` olan kulübün yıllık payı. */
function tvShares(state: GameState, comp: Competition): (e: number) => number {
  let pool = 0;
  let total = 0;
  for (const id of comp.clubs) {
    const e = expectedIncome(state, state.clubs[id]!);
    pool += e * F.tvShare;
    total += e;
  }
  return (e) => pool * (F.tvEqual / comp.clubs.length + ((1 - F.tvEqual) * e) / total);
}

/** Kulübün aylık yayın geliri. */
export function tvMonth(state: GameState, club: Club): number {
  return tvShares(state, state.comps[club.comp]!)(expectedIncome(state, club)) / 12;
}

/** Sezon sonu sıralama ödülleri: havuz, şampiyondan sonuncuya doğrusal azalan paylarla dağıtılır. */
export function payPrizes(state: GameState, comp: Competition): void {
  const share = prizeShares(state, comp);
  comp.table.forEach((row, i) => earn(state.clubs[row.club]!, L.prize, share(i)));
}

/** Ligin sıraya göre ödülü (0 tabanlı sıra). */
function prizeShares(state: GameState, comp: Competition): (index: number) => number {
  const n = comp.table.length;
  let pool = 0;
  for (const id of comp.clubs) pool += expectedIncome(state, state.clubs[id]!) * F.prizeShare;
  let weightSum = 0;
  const weight = (i: number) => (n <= 1 ? 1 : F.prizeTopRatio - ((F.prizeTopRatio - 1) * i) / (n - 1));
  for (let i = 0; i < n; i++) weightSum += weight(i);
  return (i) => Math.round((pool * weight(i)) / weightSum);
}

/** Kulübün bugünkü sırasında bitirirse alacağı lig ödülü; ligde hiç maç oynanmadıysa sıra itibara göre alınır. */
export function prizeShareOf(state: GameState, club: Club): number {
  const comp = state.comps[club.comp]!;
  let index = comp.table.findIndex((r) => r.club === club.id);
  if (index >= 0 && comp.table.every((r) => r.p === 0)) {
    index = 0;
    for (const id of comp.clubs) {
      const rival = state.clubs[id]!;
      if (rival.rep > club.rep || (rival.rep === club.rep && id < club.id)) index++;
    }
  }
  return index < 0 ? 0 : prizeShares(state, comp)(index);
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
  /** Kullanıcının kulübü düştü ve sözleşmelerinde düşme maddesi işledi: sözleşme sayısı ve haftalık ücret tasarrufu. */
  relegation: { count: number; weekly: number };
}

/**
 * Sezon devri: defter kapanır, kulüp sahibi kasayı dengeler (fazlayı çeker, açığı kapatır), yeni sponsor
 * yürürlüğe girer, kombineler satılır ve yeni sezonun bütçeleri belirlenir. Sahip müdahalesi sistemdeki
 * toplam paranın sınırsız büyümesini önler.
 */
export function rolloverFinance(state: GameState): RolloverNotes {
  const notes: RolloverNotes = { sponsorAuto: false, wageRule: 0, relegation: { count: 0, weekly: 0 } };
  const rng = deriveRng(state.meta.seed, 'facility', state.season);
  for (const club of state.clubs) {
    const user = club.id === state.user.clubId;
    const e = expectedIncome(state, club);
    if (!user) aiInvest(state, rng, club, e);
    const ratio = wageRatio(club.fin.ledger);
    // Sahibin müdahalesi ve mali durum (bkz. owner.ts): satış kazancı korunur, açık sahibin tutumuna göre kapanır.
    settleOwner(state, club, debtLimit(state, club), ratio);
    club.fin.warned = ratio > F.wageRule;
    settlePenalty(club, ratio);
    // Yapılandırma bütçelerden önce: yeni sezonun planı yeni ödemeye göre kurulur.
    if (!user) aiRestructure(state, club);
    if (user && club.fin.warned) notes.wageRule = Math.round(ratio * 100);
    closeMonth(state, club);
    const fullSeason = state.today - club.fin.ledgerFrom >= F.planMinDays;
    const clause = relegationClause(state, club);
    if (user && clause.count > 0) notes.relegation = clause;
    club.fin.prev = club.fin.ledger;
    club.fin.ledger = emptyLedger();
    club.fin.ledgerFrom = state.today;
    club.fin.prevEuro = club.fin.euro;
    club.fin.euro = 0;
    if (signPendingSponsor(state, club)) notes.sponsorAuto = true;
    sellSeasonTickets(state, club);
    setBudgets(state, club, fullSeason);
  }
  return notes;
}

/**
 * V4.1 / EKONOMI-2: küme düşme maddesinin uygulanışı. Alt lige düşen kulüpte (kullanıcının ya da YZ'nin: ayrım yoktur),
 * yalnız maddesi olan sözleşmelerin ücreti (basamaklar, maç başı ücret ve gol primi dahil) maddedeki yüzde kadar iner;
 * maddesiz sözleşmeye dokunulmaz. Madde imza anında pazarlıkla belirlenmiştir (`transfer/relClause.ts`); kaynaklı başlangıç
 * sözleşmelerinde yoktur. Kiralık oyuncunun ücreti sahibinindir: sözleşme sahibi kulüp düşmüşse (oyuncu başka kulüpte
 * kiralıkta olsa da) madde işler. Uygulanan madde tüketilir (bir düşme için bir kez). Dönen: indirilen sözleşme sayısı ve
 * haftalık ücret tasarrufu.
 */
export function relegationClause(state: GameState, club: Club): { count: number; weekly: number } {
  const out = { count: 0, weekly: 0 };
  if (!relegatedNow(state, club)) return out;
  for (const p of state.players) {
    const c = p.contract;
    if (!c || c.relCut <= 0 || (p.loan ? p.loan.from : p.clubId) !== club.id) continue;
    const k = (100 - c.relCut) / 100;
    const before = c.wage;
    c.wage = Math.round(c.wage * k);
    c.appFee = Math.round(c.appFee * k);
    c.goalBonus = Math.round(c.goalBonus * k);
    for (const step of c.steps) step.wage = Math.round(step.wage * k);
    c.relCut = 0;
    out.count++;
    out.weekly += before - c.wage;
  }
  return out;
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
/**
 * Bütçe kurarken dayanılan gelir: beklenen gelir ile geçen sezon gerçekleşen düzenli gelirin (bilet, yayın, sponsor, ödül;
 * kıta kupası geliri çıkarılmış) küçüğü. `full` false ise (geçen sezonun defteri tam bir sezon değil: oyunun ilk devri, kısa sezon)
 * beklenen gelir.
 */
export function planIncome(fin: Club['fin'], expected: number, full = false): number {
  if (!full) return expected;
  const prev = fin.prev;
  const last = (prev[L.tickets] ?? 0) + (prev[L.tv] ?? 0) + (prev[L.sponsor] ?? 0) + (prev[L.prize] ?? 0) - fin.prevEuro;
  return last > 0 ? Math.min(expected, last) : expected;
}

export function setBudgets(state: GameState, club: Club, fullSeason = false): void {
  const fin = club.fin;
  const e = expectedIncome(state, club);
  const plan = planIncome(fin, e, fullSeason);
  const bill = wageBill(state, club);
  const cut = (fin.warned ? F.wageRulePenalty : 1) * F.stressBudget[fin.stress]!;
  const owed = installmentTotals(state, club.id).owed;
  // Uzun vadeli borcun önümüzdeki yılki ödemesi (faiz + anapara) sabit giderdir: transfer bütçesinde hem kasadan (taksitler
  // gibi ayrılmış para) hem gelir payından, maaş bütçesinde işletme ve bakım gideriyle birlikte gelirden düşer. Borçsuz
  // kulüpte 0'dır.
  const load = longDebtLoad(fin.longDebt, e, fin.longPlan);
  const cash = fin.balance - owed - load;
  // Taksitin alındığı sezon bütçesinden düşülmeyen payı (bkz. transfer/deal.ts budgetCost) gelecek bütçelerden düşer.
  const cap = plan * F.transferBudgetIncome - load + fin.reinvest * F.reinvestShare - owed * (1 - BALANCE.transfer.laterBudgetShare);
  fin.transferBudget = Math.max(0, roundMoney(Math.min(cash * F.transferBudgetCash, cap) * cut));
  // Kasasında birikmiş parası olan kulüp bunun bir kısmını maaşa ayırır: alt sıradaki kulüpler parayı
  // biriktirmek yerine kadroya yatırır, lig içi güç farkı açılmaz.
  // Birikim ödenecek taksitler düşülerek sayılır: taksitle alım yapmış kulübün kasası maaşa ayrılacak birikim değildir.
  const reserve = Math.max(0, cash) * F.reserveWageShare;
  // V4.1 / EKONOMI: maaş bütçesi, kulübün gerçekten kazandığı düzenli gelirden (geçen sezon, kıta kupası hariç) fazla
  // beklenen gelire dayanamaz: stadyumu itibarının gerisinde kalan ya da ödülü beklentinin altındaki kulüp (beklenen
  // gelirin %75'ini kazanan büyük kulüp) eksik geliri sezon boyu hesaba katmadan bütçe kuruyordu. Ayrıca bütçe, sabit
  // giderler (işletme + tesis bakımı, beklenen gelire bağlı) düşüldükten sonra kalan payın `wageHeadroom` katını aşamaz:
  // eskiden maaş bütçesi (gelirin ~%68'i) işletme giderleriyle (~%28) birlikte geliri tek başına aşabiliyordu.
  const headroom = (Math.max(0, plan - e * F.operationsShare - upkeep(club, e) - load) + fin.prevEuro * F.euroWageShare) * F.wageHeadroom;
  const target = Math.min((plan * F.wageBudgetShare + reserve + fin.prevEuro * F.euroWageShare) / 52, headroom / 52);
  // V4.1 / P1c: sürdürülebilir payın üstündeki kulübün bütçesi bugünkü yükte kalmaz, her sezon `wageGlide` payına iner
  // (yenilemeler ve alımlar bütçeye sığmalıdır, yük kendiliğinden düşer); altındaki kulüpte yük tabanı eskisi gibi.
  // Önceden taban her zaman yük × 1,02 idi: küme düşen ya da geliri azalan kulübün yükü bütçenin tabanı olup taşınıyordu.
  const normal = bill <= target ? Math.max(target, bill * 1.02) : Math.max(target, bill * F.wageGlide);
  fin.wageBudget = roundMoney(fin.stress === 2 ? Math.min(normal, bill * F.crisisWage) : fin.stress === 1 ? Math.min(normal, bill) : normal);
  // Geçen sezonun kaydırması yeni bütçelerle birlikte kapanır (`budgetShift.ts`).
  fin.wageShift = 0;
  fin.shiftCovered = 0;
}
