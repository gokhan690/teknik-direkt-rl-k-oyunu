/**
 * Kulüpler arası anlaşma şartları: peşinat, taksit, sonraki satış payı ve maç sayısı bonusu.
 * Taksitler ay başında ödenir; koşullu maddeler (satış payı, bonus) gerçekleşince tahsil edilir.
 * Para hiçbir adımda yoktan var olmaz: ödeyenin kasasından çıkan, alacaklının kasasına girer.
 */

import { BALANCE } from '../balance';
import { earn, L, spend } from '../finance/ledger';
import type { DealTerms, GameState, OfferKind, Player } from '../model/state';

const T = BALANCE.transfer;

export const CLAUSE_SELL_ON = 0;
export const CLAUSE_APPS = 1;

export function cashDeal(fee: number): DealTerms {
  return { fee: Math.round(fee), later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 };
}

function money(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function validDeal(terms: DealTerms, kind: OfferKind): boolean {
  if (!money(terms.fee) || !money(terms.later) || !money(terms.bonus) || !money(terms.option)) return false;
  if (!Number.isInteger(terms.months) || terms.months < 0 || terms.months > T.maxMonths) return false;
  if ((terms.later > 0) !== (terms.months > 0)) return false;
  if (!Number.isInteger(terms.sellOn) || terms.sellOn < 0 || terms.sellOn > T.maxSellOn) return false;
  if (!Number.isInteger(terms.share) || terms.share < 0 || terms.share > 100) return false;
  if (kind === 'loan') return terms.later === 0 && terms.sellOn === 0 && terms.bonus === 0;
  return terms.option === 0;
}

export function cleanDeal(terms: DealTerms): DealTerms {
  return {
    fee: Math.round(terms.fee), later: Math.round(terms.later), months: terms.months, sellOn: terms.sellOn,
    bonus: Math.round(terms.bonus), share: terms.share, option: Math.round(terms.option),
  };
}

/** Peşinat dışındaki maddelerin satıcının gözündeki değeri. */
export function extrasValue(terms: DealTerms, playerValue: number): number {
  const later = terms.later * (terms.months <= 12 ? T.laterWorth[0] : T.laterWorth[1]);
  return later + terms.bonus * T.bonusWorth + (terms.sellOn / 100) * playerValue * T.sellOnWorth;
}

/** Anlaşmanın satıcının gözündeki toplam değeri. */
export function dealValue(terms: DealTerms, playerValue: number): number {
  return terms.fee + extrasValue(terms, playerValue);
}

/** Anlaşmanın alıcıya en yüksek maliyeti (koşullu maddeler gerçekleşirse). */
export function dealCost(terms: DealTerms, playerValue: number): number {
  return terms.fee + terms.later + terms.bonus * T.bonusWorth + (terms.sellOn / 100) * playerValue * T.sellOnWorth;
}

/** Anlaşmanın alıcının transfer bütçesinden düşülen tutarı. */
export function budgetCost(terms: DealTerms): number {
  return terms.fee + Math.round(terms.later * T.laterBudgetShare);
}

/** Anlaşma gerçekleşirken: peşinat ödenir, taksitler ve koşullu maddeler kayda geçer. */
export function settleDeal(state: GameState, player: Player, buyerId: number, sellerId: number, terms: DealTerms): void {
  const buyer = state.clubs[buyerId]!;
  const seller = state.clubs[sellerId]!;
  if (terms.fee > 0) {
    spend(buyer, L.purchases, terms.fee);
    earn(seller, L.sales, terms.fee);
    // Satış gelirinin bütçeye dönen payı mali baskıda kısılır, krizde sıfırdır (sezon bütçesiyle aynı çarpan, bkz.
    // finance.ts `setBudgets`): krizdeki kulübün zorunlu satışı ona yeniden alım bütçesi açmaz.
    seller.fin.transferBudget += Math.round(terms.fee * 0.7 * BALANCE.finance.stressBudget[seller.fin.stress]!);
  }
  buyer.fin.transferBudget = Math.max(0, buyer.fin.transferBudget - budgetCost(terms));
  if (terms.later > 0 && terms.months > 0) {
    const amount = Math.max(1, Math.round(terms.later / terms.months));
    state.transfers.installments.push({ from: buyerId, to: sellerId, amount, left: terms.months });
  }
  if (terms.sellOn > 0) {
    state.transfers.clauses.push({ kind: CLAUSE_SELL_ON, player: player.id, payer: buyerId, to: sellerId, value: terms.sellOn, left: 0 });
  }
  if (terms.bonus > 0) {
    state.transfers.clauses.push({ kind: CLAUSE_APPS, player: player.id, payer: buyerId, to: sellerId, value: terms.bonus, left: T.bonusApps });
  }
}

/** Oyuncu `sellerId` kulübünden `total` bedelle satılırken: eski kulübünün satış payı ödenir. */
export function paySellOn(state: GameState, playerId: number, sellerId: number, total: number): number {
  let paid = 0;
  for (const c of state.transfers.clauses) {
    if (c.kind !== CLAUSE_SELL_ON || c.player !== playerId || c.payer !== sellerId) continue;
    const amount = Math.round((total * c.value) / 100);
    if (amount <= 0) continue;
    spend(state.clubs[sellerId]!, L.otherOut, amount);
    earn(state.clubs[c.to]!, L.sales, amount);
    paid += amount;
  }
  return paid;
}

/** Oyuncu kulübünden ayrıldığında (satış, serbest kalma, emeklilik) o kulübün bu oyuncuya bağlı maddeleri düşer. */
export function dropClauses(state: GameState, playerId: number, payer: number | null): void {
  const list = state.transfers.clauses;
  if (list.length === 0) return;
  state.transfers.clauses = list.filter((c) => c.player !== playerId || (payer !== null && c.payer !== payer));
}

/** Oyuncu kulübünde bir maça çıktı: maç sayısı bonusu dolduysa ödenir. */
export function noteAppearance(state: GameState, player: Player): void {
  const list = state.transfers.clauses;
  if (list.length === 0) return;
  let done = false;
  for (const c of list) {
    if (c.kind !== CLAUSE_APPS || c.player !== player.id || c.payer !== player.clubId) continue;
    c.left--;
    if (c.left > 0) continue;
    spend(state.clubs[c.payer]!, L.purchases, c.value);
    earn(state.clubs[c.to]!, L.sales, c.value);
    done = true;
  }
  if (done) state.transfers.clauses = list.filter((c) => c.kind !== CLAUSE_APPS || c.left > 0);
}

/** Ay başı: vadesi gelen taksitler ödenir. */
export function payInstallments(state: GameState): void {
  const list = state.transfers.installments;
  if (list.length === 0) return;
  for (const inst of list) {
    spend(state.clubs[inst.from]!, L.purchases, inst.amount);
    earn(state.clubs[inst.to]!, L.sales, inst.amount);
    inst.left--;
  }
  state.transfers.installments = list.filter((inst) => inst.left > 0);
}

/** Kulübün kalan taksit borcu ve alacağı. */
export function installmentTotals(state: GameState, clubId: number): { owed: number; due: number } {
  let owed = 0;
  let due = 0;
  for (const inst of state.transfers.installments) {
    if (inst.from === clubId) owed += inst.amount * inst.left;
    if (inst.to === clubId) due += inst.amount * inst.left;
  }
  return { owed, due };
}
