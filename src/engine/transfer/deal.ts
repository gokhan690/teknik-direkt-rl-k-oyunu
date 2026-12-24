/**
 * Kulüpler arası anlaşma şartları: peşinat, taksit, sonraki satış payı ve maç sayısı bonusu.
 * Taksitler ay başında ödenir; koşullu maddeler (satış payı, bonus) gerçekleşince tahsil edilir.
 * Para hiçbir adımda yoktan var olmaz: ödeyenin kasasından çıkan, alacaklının kasasına girer.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { fromYmd as fromYmd_i } from '../core/gameDate';
import { earn as earn_i, L as L_i, spend as spend_i } from '../finance/ledger';
import type { DealTerms, GameState, OfferKind, Player, TransferPayment } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { saleReinvestShare as saleReinvestShare_i } from './identity';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const fromYmd = fromYmd_i;
const earn = earn_i;
const L = L_i;
const spend = spend_i;
const saleReinvestShare = saleReinvestShare_i;
const addInboxItem = addInboxItem_i;
const findPlayer = findPlayer_i;

const T = BALANCE.transfer;

export const CLAUSE_SELL_ON = 0;
export const CLAUSE_APPS = 1;

/** Ödeme defterinin kalem türleri (bkz. `TransferPayment`). */
export const PAY = { down: 0, installment: 1, bonus: 2, sellOn: 3, loanFee: 4, option: 5, abroad: 6 } as const;

/**
 * Kulüpler arası bonservis ödemesi: ödeyenin gideri ve alacaklının geliri aynı gün, aynı tutarla yazılır ve deftere tek
 * satır olarak girer. Taraflardan biri dünya dışındaysa (`null`) yalnız dünyadaki taraf yazılır. Sonraki satış payı
 * ödeyenin "diğer gider" kalemine, öbür bütün kalemler alım / satış kalemlerine yazılır.
 */
export function payClub(state: GameState, payer: number | null, payee: number | null, kind: number, amount: number, player: number): void {
  if (amount <= 0) return;
  if (payer !== null) spend(state.clubs[payer]!, kind === PAY.sellOn ? L.otherOut : L.purchases, amount);
  if (payee !== null) earn(state.clubs[payee]!, L.sales, amount);
  const book = (state.transfers.book ??= []);
  const from = fromYmd(state.season, 7, 1);
  if (book.length > 0 && (book[0]!.day < from || book.length >= T.pricing.bookMax)) {
    let cut = 0;
    while (cut < book.length && book[cut]!.day < from) cut++;
    if (book.length - cut >= T.pricing.bookMax) cut = book.length - T.pricing.bookMax + 1;
    book.splice(0, cut);
  }
  const row: TransferPayment = { day: state.today, payer: payer ?? -1, payee: payee ?? -1, player, kind, amount };
  book.push(row);
}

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

/**
 * Sonraki satış payının (%) bugünkü değeri: oyuncunun beklenen sonraki satış bedelinden (`playerValue` × `rate`, bkz.
 * `sellOn.ts resaleRate`) düşen pay. Payı alan kulüp satışı zorlayamaz: pay büyüdükçe bu belirsizlik
 * daha ağır sayılır, değeri orantısından az artar.
 */
export function sellOnValue(share: number, playerValue: number, rate: number): number {
  const p = share / 100;
  return p * (1 - T.sellOn.damp * p) * playerValue * rate;
}

/** Peşinat dışındaki maddelerin satıcının gözündeki değeri; `rate`: beklenen sonraki satış (`sellOn.ts resaleRate`). */
export function extrasValue(terms: DealTerms, playerValue: number, rate: number): number {
  const later = terms.later * (terms.months <= 12 ? T.laterWorth[0] : T.laterWorth[1]);
  return later + terms.bonus * T.bonusWorth + sellOnValue(terms.sellOn, playerValue, rate);
}

/** Anlaşmanın satıcının gözündeki toplam değeri. */
export function dealValue(terms: DealTerms, playerValue: number, rate: number): number {
  return terms.fee + extrasValue(terms, playerValue, rate);
}

/** Anlaşmanın alıcıya beklenen maliyeti; satış payı satıcının saydığı değerle aynıdır. */
export function dealCost(terms: DealTerms, playerValue: number, rate: number): number {
  return terms.fee + terms.later + terms.bonus * T.bonusWorth + sellOnValue(terms.sellOn, playerValue, rate);
}

/** Anlaşmanın alıcının transfer bütçesinden düşülen tutarı. */
export function budgetCost(terms: DealTerms): number {
  return terms.fee + Math.round(terms.later * T.laterBudgetShare);
}

/**
 * Taksit toplamının parçaları (her parça bir taksit satırı: aylık tutar × kalan ay): bölünmeyen artık birer birim
 * olarak ayrı bir parçaya konur, böylece parçaların toplamı anlaşmadaki taksit tutarına birebir eşittir. Anlaşma
 * gerçekleşirken (`settleDeal`) ve transfer masasının ödeme takviminde (`installmentSchedule`, views/desk.ts) aynı
 * hesap kullanılır.
 */
export function installmentParts(terms: Pick<DealTerms, 'later' | 'months'>): { amount: number; count: number }[] {
  if (!(terms.later > 0 && terms.months > 0)) return [];
  const later = Math.round(terms.later);
  const base = Math.floor(later / terms.months);
  const extra = later - base * terms.months;
  // Bölünmeyen artık (ay sayısından küçük birkaç birim) ilk taksitle birlikte ödenir: süre tam `months` ay kalır,
  // hiçbir ay çift taksit ödenmez.
  const parts: { amount: number; count: number }[] = [];
  if (base > 0) parts.push({ amount: base, count: terms.months });
  if (extra > 0) parts.push({ amount: extra, count: 1 });
  return parts;
}

/**
 * Taksitlerin ay ay ödenecek tutarları, `payInstallments` nasıl ödüyorsa öyle: her ay başında kalan sayısı bitmemiş her
 * parça bir kez ödenir (parçalar aynı aylarda, eş zamanlı işler). Transfer masasının ödeme takvimi bunu gösterir.
 */
export function installmentSchedule(terms: Pick<DealTerms, 'later' | 'months'>): number[] {
  const parts = installmentParts(terms);
  let months = 0;
  for (const part of parts) months = Math.max(months, part.count);
  const out: number[] = [];
  for (let k = 0; k < months; k++) {
    let amount = 0;
    for (const part of parts) if (part.count > k) amount += part.amount;
    out.push(amount);
  }
  return out;
}

/**
 * Anlaşma gerçekleşirken: peşinat ödenir, taksitler ve koşullu maddeler kayda geçer. `downKind`: peşinatın defterdeki
 * türü (kiralık oyuncunun satın alma opsiyonunda `PAY.option`). Taksit toplamı anlaşmadaki tutara kuruşu kuruşuna
 * eşittir: bölünmeyen artık ilk taksitle birlikte ödenir (bkz. `installmentParts`).
 */
export function settleDeal(state: GameState, player: Player, buyerId: number, sellerId: number, terms: DealTerms, downKind: number = PAY.down): void {
  const buyer = state.clubs[buyerId]!;
  const seller = state.clubs[sellerId]!;
  if (terms.fee > 0) {
    payClub(state, buyerId, sellerId, downKind, terms.fee, player.id);
    // Satış gelirinin bütçeye dönen payı mali baskıda kısılır, krizde sıfırdır (sezon bütçesiyle aynı çarpan, bkz.
    // finance.ts `setBudgets`): krizdeki kulübün zorunlu satışı ona yeniden alım bütçesi açmaz. YZ kulübünde pay kimliğe
    // göredir (V4.1 / T1, `clubIdent.saleReinvest`): geliştir-sat kulübü satışının bir kısmını kasada tutar.
    seller.fin.transferBudget += Math.round(terms.fee * saleReinvestShare(state, seller) * BALANCE.finance.stressBudget[seller.fin.stress]!);
  }
  buyer.fin.transferBudget = Math.max(0, buyer.fin.transferBudget - budgetCost(terms));
  for (const part of installmentParts(terms)) {
    state.transfers.installments.push({ from: buyerId, to: sellerId, amount: part.amount, left: part.count, player: player.id });
  }
  if (terms.sellOn > 0) {
    state.transfers.clauses.push({ kind: CLAUSE_SELL_ON, player: player.id, payer: buyerId, to: sellerId, value: terms.sellOn, left: 0 });
  }
  if (terms.bonus > 0) {
    state.transfers.clauses.push({ kind: CLAUSE_APPS, player: player.id, payer: buyerId, to: sellerId, value: terms.bonus, left: T.bonusApps });
  }
}

/**
 * Oyuncu `sellerId` kulübünden `total` bedelle satılırken: eski kulübünün satış payı ödenir. Kullanıcının kulübü alıyor ya da
 * ödüyorsa gelen kutusuna yazılır (tutar aynı gün kasaya işler).
 *
 * Pay yalnız başka kulübe satışta doğar: `buyer` payın sahibiyse (oyuncusunu geri alıyorsa) ödenmez ve madde düşer. Yoksa oyuncusunu
 * yüksek payla satıp hemen geri alan kulüp bedelin yarısını kendinden geri alırdı (ölçüldü: %50 payla sat-geri al, oyuncu değerinin
 * %15'i kadar net kasa kazancı bırakıyordu).
 */
export function paySellOn(state: GameState, playerId: number, sellerId: number, total: number, buyer: number | null = null): number {
  let paid = 0;
  for (const c of state.transfers.clauses) {
    if (c.kind !== CLAUSE_SELL_ON || c.player !== playerId || c.payer !== sellerId || c.to === buyer) continue;
    const amount = Math.round((total * c.value) / 100);
    if (amount <= 0) continue;
    payClub(state, sellerId, c.to, PAY.sellOn, amount, playerId);
    paid += amount;
    const user = state.user.clubId;
    if (c.to !== user && sellerId !== user) continue;
    const p = findPlayer(state, playerId);
    const params = { player: p ? `${p.first} ${p.last}`.trim() : '', share: c.value, fee: amount };
    if (c.to === user) addInboxItem(state, 'inbox.sellOnReceived', { ...params, club: state.clubs[sellerId]!.name }, { t: 'finance', id: 0 });
    else addInboxItem(state, 'inbox.sellOnPaid', { ...params, club: state.clubs[c.to]!.name }, { t: 'finance', id: 0 });
  }
  return paid;
}

/** Oyuncu kulübünden ayrıldığında (satış, serbest kalma, emeklilik) o kulübün bu oyuncuya bağlı maddeleri düşer. */
export function dropClauses(state: GameState, playerId: number, payer: number | null): void {
  const list = state.transfers.clauses;
  if (list.length === 0) return;
  state.transfers.clauses = list.filter((c) => c.player !== playerId || (payer !== null && c.payer !== payer));
}

/** Oyuncunun kimliği değişti (rezervden A takıma yeni kimlikle döner): maddeleri ve süren taksitleri yeni kimliğe taşınır. */
export function renameInDeals(state: GameState, oldId: number, newId: number): void {
  for (const c of state.transfers.clauses) if (c.player === oldId) c.player = newId;
  for (const inst of state.transfers.installments) if (inst.player === oldId) inst.player = newId;
}

/** Oyuncunun sahibi `owner` kulübünden sonraki satışına bağlı paylar: payı alacak kulüp ve yüzde. */
export function sellOnClauses(state: GameState, playerId: number, owner: number): { to: number; share: number }[] {
  const out: { to: number; share: number }[] = [];
  for (const c of state.transfers.clauses) {
    if (c.kind === CLAUSE_SELL_ON && c.player === playerId && c.payer === owner) out.push({ to: c.to, share: c.value });
  }
  return out;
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
    payClub(state, c.payer, c.to, PAY.bonus, c.value, player.id);
    done = true;
  }
  if (done) state.transfers.clauses = list.filter((c) => c.kind !== CLAUSE_APPS || c.left > 0);
}

/** Ay başı: vadesi gelen taksitler ödenir. */
export function payInstallments(state: GameState): void {
  const list = state.transfers.installments;
  if (list.length === 0) return;
  for (const inst of list) {
    payClub(state, inst.from, inst.to, PAY.installment, inst.amount, inst.player ?? -1);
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
