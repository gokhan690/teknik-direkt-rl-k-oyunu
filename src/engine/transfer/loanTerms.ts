/**
 * Kiralama kararı: oyuncuyu veren kulüp, paketin tamamına (kiralama bedeli + üstlenilen maaş + satın alma opsiyonu) ve oyuncunun
 * kendi kadrosundaki önemine bakar. Kullanıcının teklifine satıcının yanıtı (offers.ts), YZ kulüpleri arasındaki kiralamalar
 * (youth/aiDevelop.ts, ai.ts `aiLoanOut`) ve YZ'nin kullanıcının kiralık listesindeki oyuncusuna teklifi aynı hesabı kullanır.
 *
 *   kullanım = değer × kullanım payı (kadro sırası) × kalan sezon
 *   istenen  = kullanım + maaşın en düşük payı
 *   paket    = bedel + kiralayanın ödeyeceği maaş + kullanımın küçük bir payı (istenen bedele yakın opsiyon varsa)
 *
 * Opsiyon kiralayanın hakkıdır, kullanmak zorunda değildir: payı opsiyonun tutarıyla büyümez, bedelin yerine geçemez. İlk 11
 * oyuncusunda maaşın tamamı üstlenilse de kullanımın bir payı bedel olarak istenir. Kulübün kendisi göndermek istiyorsa
 * (`wantsLoan`) kullanım payı düşer: süre bulması da kazançtır. Kadroda gerekli oyuncu hiçbir şartla verilmez (`loanRefusal`).
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import type { Club, DealTerms, GameState, Player } from '../model/state';
import { rankInSquad } from '../player/groups';
import { squadOf } from '../world/lookup';
import { cashDeal } from './deal';
import { loanShareFor } from './market';
import { roundMoneyUp, sellerStance, sellerThin, type PriceReason } from './pricing';
import { spendable } from './rivals';

const T = BALANCE.transfer;
const K = T.loan;

/** Kulüp bu oyuncuyu hiçbir şartla kiraya vermiyorsa nedeni: kadroda gerekli, alıcıda oynamaz, kadro kaldırmaz, kiralık sınırı dolu. */
export function loanRefusal(state: GameState, player: Player, seller: Club, buyer: Club): PriceReason | null {
  const age = ageOn(player.birth, state.today);
  const rank = rankInSquad(squadOf(state, seller), player);
  const willing = player.forLoan || player.listed || (age <= 23 && rank >= 14) || rank >= 20;
  if (!willing) return 'loanNeeded';
  if (!player.forLoan && rankInSquad(squadOf(state, buyer), player) >= 18) return 'loanNoPlay';
  if (sellerThin(state, seller, player)) return 'thinSquad';
  return seller.loanedOut.length >= T.loansOut ? 'loanFull' : null;
}

/** Kiralama bugün başlarsa sezon sonuna kalan gün. */
function daysLeft(state: GameState): number {
  return Math.max(0, fromYmd(state.season + 1, 6, 30) - state.today);
}

function wageUntilEnd(state: GameState, player: Player, share: number): number {
  return ((player.contract?.wage ?? 0) * share * daysLeft(state)) / 700;
}

/**
 * Kulüp bu oyuncuyu kendisi göndermek istiyor mu: kiralık listesinde ya da as kadroya giremeyen genç. Kiralayan kullanıcı da olsa YZ de
 * olsa yanıt aynıdır.
 */
export function wantsLoan(state: GameState, player: Player, lender: Club): boolean {
  return player.forLoan || (ageOn(player.birth, state.today) <= 23 && rankInSquad(squadOf(state, lender), player) >= 14);
}

/** Oyuncunun sezon sonuna kadar kullanımının karşılığı; `u` teklif başına çekiliş (0–1). */
function useOf(state: GameState, player: Player, lender: Club, rank: number, u: number): number {
  const share = rank < 11 ? K.use[0]! : rank < 20 ? K.use[1]! : K.use[2]!;
  return (player.value * share * (wantsLoan(state, player, lender) ? K.offered : 1) * (K.base + K.spread * u) * daysLeft(state)) / 365;
}

/**
 * Paketin oyuncuyu veren kulübün beklentisine göre eksiği: bedelin bu kadar yükselmesi gerekir (sıfır ya da altı = paket yeter).
 * `ask`: satıcının ekranda yazan satış talebi; opsiyon ancak ona yakınsa sayılır.
 */
export function loanGap(state: GameState, player: Player, lender: Club, terms: DealTerms, u: number, ask: number): number {
  const rank = rankInSquad(squadOf(state, lender), player);
  const use = useOf(state, player, lender, rank, u);
  const option = terms.option > 0 && terms.option >= ask * K.optionNear ? use * K.optionShare : 0;
  const gap = use + wageUntilEnd(state, player, T.loanMinShare) - terms.fee - wageUntilEnd(state, player, terms.share) - option;
  return rank < 11 ? Math.max(gap, use * K.starterFee - terms.fee) : gap;
}

/**
 * Satıcının kiralama paketine kararı: neden boşsa kabul, değilse nedenleri ve kabul edeceği karşı paket. `quote`: teklif verilirken
 * ekranda yazan satış talebi (opsiyon için söz: o rakamı karşılayan opsiyon düşük sayılmaz).
 */
export function judgeLoan(
  state: GameState, player: Player, lender: Club, borrower: Club, terms: DealTerms, u: number, quote = Infinity,
): { reasons: PriceReason[]; counter: DealTerms } {
  const reasons: PriceReason[] = [];
  const counter: DealTerms = { ...terms };
  if (terms.share < T.loanMinShare) {
    reasons.push('loanShare');
    counter.share = T.loanMinShare;
  }
  const stance = terms.option > 0 ? sellerStance(state, player, borrower)! : null;
  const ask = Math.min(quote, stance ? stance.opening : Infinity);
  if (stance?.refuse === 'settling') {
    // Kulübüne yeni katılan oyuncu satılmaz: opsiyon bu bekleyişin arka kapısı olmaz.
    reasons.push('settling');
    counter.option = 0;
  } else if (stance && terms.option < ask * K.optionNear) {
    reasons.push('loanOption');
    counter.option = ask;
  }
  const gap = loanGap(state, player, lender, counter, u, ask);
  if (gap > 0) {
    reasons.push('loanFee');
    counter.fee = roundMoneyUp(terms.fee + gap);
  }
  return { reasons, counter };
}

/**
 * YZ kiralayanın paketi: ücret payı bütçeye göre (`loanShareFor`), eksik kalanı kiralama bedeli tamamlar; bedel harcanabilir
 * parasını aşıyorsa maaşın tamamını üstlenmeyi dener. Olmuyorsa null.
 */
export function loanPackage(state: GameState, player: Player, lender: Club, borrower: Club, roll: number): DealTerms | null {
  const wage = player.contract?.wage ?? 0;
  for (const want of roll < 100 ? [roll, 100] : [roll]) {
    const share = loanShareFor(state, lender, borrower, wage, want);
    if (share <= 0) return null;
    const terms = { ...cashDeal(0), share };
    const gap = loanGap(state, player, lender, terms, 0.5, Infinity);
    if (gap <= 0) return terms;
    const fee = roundMoneyUp(gap);
    if (fee <= spendable(borrower)) return { ...terms, fee };
  }
  return null;
}
