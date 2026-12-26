/**
 * Kullanıcının bir oyuncuyu alma maliyeti (V4.1, B5.3): oyuncu aramasındaki "yalnız bütçeme uyanlar" süzgeci, transfer
 * masası ve sözleşme önerisinin maaş kuralı için TEK hesap.
 *
 * - Bonservis: satıcının kullanıcıya bugünkü açılış talebi (`sellerStance`, transfer/pricing.ts); serbest oyuncuda 0.
 *   Bütçeye yükü teklif kuralıyla aynıdır (`budgetCost`, transfer/deal.ts): peşin paket talebin tamamıdır.
 * - Maaş: oyuncunun bu kulübe açılış sözleşme talebinin görünür TAHMİNİ (`openingAskEstimate`, oyuncunun istediği süreyle: `askedYears`; saklı kişilik
 *   ortalama sayılır, gerçek taban görüşmede ortaya çıkar) ve onun maaş bütçesine haftalık YÜKÜ
 *   (`termsCost(...).weeklyLoad`: ücret + menajer payı + beklenen primlerin haftalığı). YZ kulübü de aynı yükle
 *   karar verir (`aiWeeklyLoad`, `fitsWageRoom`).
 * - Maaş boşluğu: maaş bütçesi − maaş yükü + oyuncunun bu kulüpteki şimdiki payı (kendi oyuncusunda).
 *
 * Satıcının gizli kabul sınırı burada kullanılmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { wageBill as wageBill_i } from '../finance/finance';
import type { Club, ContractTerms, DealTerms, GameState, Offer, Player } from '../model/state';
import { signingEstimate as signingEstimate_i } from './contract';
import { promisedWages, termsCost as termsCost_i } from './contractCost';
import { budgetCost as budgetCost_i } from './deal';
import { hasForeignRoom as hasForeignRoom_i, ownerOf as ownerOf_i } from './market';
import { isExternalLoan as isExternalLoan_i } from './owner';
import { closedBlock } from './pending';
import { isPlanned as isPlanned_i } from './planned';
import { sellerStance as sellerStance_i, type SellerStance } from './pricing';

const BALANCE = BALANCE_i;
const wageBill = wageBill_i;
const signingEstimate = signingEstimate_i;
const termsCost = termsCost_i;
const budgetCost = budgetCost_i;
const hasForeignRoom = hasForeignRoom_i;
const ownerOf = ownerOf_i;
const isExternalLoan = isExternalLoan_i;
const isPlanned = isPlanned_i;
const sellerStance = sellerStance_i;

/** Kullanıcının kulübündeki oyuncunun şimdiki ücret payı (kiralıkta paylaşılan oran); başka kulübün oyuncusunda 0. */
export function currentWageShare(state: GameState, player: Player): number {
  if (player.clubId !== state.user.clubId || !player.contract) return 0;
  return Math.round((player.contract.wage * (player.loan ? player.loan.share : 100)) / 100);
}

/** Kullanıcının maaş bütçesinde bu oyuncu için kalan haftalık boşluk (oyuncunun şimdiki payı ve anlaşılmış alımların yükü düşülmüş). */
export function userWageRoom(state: GameState, player: Player): number {
  const club = state.clubs[state.user.clubId]!;
  return club.fin.wageBudget - wageBill(state, club) - promisedWages(state, club.id) + currentWageShare(state, player);
}

/** Şartların maaş bütçesine haftalık yükü (kullanıcı ve YZ için aynı ölçü). */
export function wageLoadOf(state: GameState, player: Player, terms: ContractTerms): number {
  return termsCost(state, player, terms).weeklyLoad;
}

export interface Acquisition {
  /** Satıcının bugünkü açılış talebi; serbest oyuncuda 0. */
  ask: number;
  /** Satılık değil nedeni (serbest kalma bedeli yoksa); satılıksa null. */
  refuse: SellerStance['refuse'];
  /** Açılış sözleşme talebi: haftalık ücret ve maaş bütçesine haftalık yükü. */
  wage: number;
  /** W1b: görüşme öncesi tahminin aralığı (haftalık karşılık): kişilik ortalamayla taban, en talepkâr kişilikte ilk talep. */
  wageLow: number;
  wageHigh: number;
  load: number;
  /** V4.1: açılış talebinin süresi (`askedYears`) ve tam şartları (karşılaştırma ekranının yıllık maliyeti için). */
  years: number;
  terms: ContractTerms;
  /** Bugünkü transfer bütçesi ve maaş boşluğu. */
  budget: number;
  room: number;
  fitsBudget: boolean;
  fitsWage: boolean;
}

export interface AcquisitionOptions {
  /** Satıcının kayıtlı talip sayımı için önceden kurulmuş izleme dizini (`watcherIndex`); aramada bir kez kurulur. */
  watchers?: ReadonlyMap<number, readonly number[]>;
}

/** Kullanıcının bu oyuncuyu bugün alma maliyeti; kendi oyuncusunda null. */
export function userAcquisition(state: GameState, player: Player, options: AcquisitionOptions = {}): Acquisition | null {
  const club = state.clubs[state.user.clubId]!;
  if (player.clubId === club.id && !player.loan) return null;
  const stance = ownerOf(player) === null ? null : sellerStance(state, player, club, options.watchers ? { watchers: options.watchers } : {});
  const ask = stance ? stance.opening : 0;
  // V4.1 (D11.1): oyuncunun gerçekten isteyeceği süreyle (karşılaştırma ekranı da aynı işlevi kullanır).
  // W1b: masa, süzgeç ve sözleşme formuyla tek hesap (`signingEstimate`); süzgeç tahminin üst ucuyla sayar.
  const est = signingEstimate(state, player, club);
  const years = est.years;
  const wage = est.terms;
  const load = wageLoadOf(state, player, wage);
  const budget = club.fin.transferBudget;
  const room = userWageRoom(state, player);
  return {
    ask, refuse: stance ? stance.refuse : null, wage: wage.wage, wageLow: est.low, wageHigh: est.high, load, budget, room, years, terms: wage,
    fitsBudget: budgetCost({ fee: ask, later: 0, months: 0, sellOn: 0, bonus: 0, share: 0, option: 0 }) <= budget,
    fitsWage: load <= room,
  };
}

/** Oyuncu son görüşmede masadan kalktı mı (offers.ts `inCooldown` ile aynı kural). */
export function inCooldown(state: GameState, playerId: number, clubId: number): boolean {
  return state.transfers.offers.some(
    (o) => o.player === playerId && o.from === clubId && o.status === 'rejected' && o.talks !== null &&
      o.talks.patience === 0 && state.today - o.day < BALANCE.contract.cooldownDays,
  );
}

/** Teklifin gönderilemeyeceği neden (teklif kuralıyla aynı sıra, transfer/offers.ts `makeOffer`/`reviseOffer`). */
export type OfferBlock = 'notForSale' | 'offerExists' | 'cooldown' | 'onLoan' | 'foreignLimit' | 'planned' | 'budget' | 'windowClosed' | 'preSigned' | 'transferBan';

/**
 * Bonservis paketini bugün gönderebilir mi: gönderilemiyorsa nedeni, gönderilebiliyorsa null. `revising` var olan
 * teklifi yeniden düzenlerken verilir (o zaman açık teklif ve bekleme süresi engel değildir). Satılık olmayan oyuncuya
 * (serbest kalma bedeli yoksa) gönderilen her paket reddedileceği için masada gönderme kapalıdır.
 */
export function offerBlock(
  state: GameState, player: Player, club: Club, terms: DealTerms, stance: SellerStance | null, revising: Offer | null,
): OfferBlock | null {
  if (stance && stance.refuse !== null) return 'notForSale';
  if (!revising) {
    const open = state.transfers.offers.some(
      (o) => o.player === player.id && o.from === club.id && o.kind !== 'renew' &&
        (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed'),
    );
    if (open) return 'offerExists';
    if (inCooldown(state, player.id, club.id)) return 'cooldown';
    if (isExternalLoan(player)) return 'onLoan';
    if (!hasForeignRoom(state, club, player)) return 'foreignLimit';
    if (player.loan) return 'onLoan';
    if (isPlanned(state, player.id)) return 'planned';
  }
  const closed = ownerOf(player) === null || player.clubId === club.id ? null : closedBlock(state, 'transfer', player);
  if (closed) return closed;
  if (budgetCost(terms) > club.fin.transferBudget) return 'budget';
  return null;
}
