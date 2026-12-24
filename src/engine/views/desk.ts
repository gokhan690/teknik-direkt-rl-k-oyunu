/**
 * Transfer masası (V4, D11): kullanıcı bir oyuncuya bonservis paketi hazırlarken tek ekranda karar bilgisi.
 *
 * - Tahmini değer: piyasa tahmini ve güven aralığı (oyuncu ekranıyla aynı, `valueBandOf`).
 * - Kulübün talebi: satıcının kullanıcıya açılış talebi ve en çok üç gerekçe (`sellerStance` + `reasonCodes`,
 *   transfer/pricing.ts; giden teklif kartındaki gerekçelerle aynı sıra).
 * - Sunduğum paket: nominal toplam, bugün (imza günü) ödenecek tutar ve ödeme takvimi. Takvim, anlaşma gerçekleşince
 *   motorun kurduğu ve ödediği taksitlerle aynı hesaptır (`installmentSchedule`, transfer/deal.ts): taksitler imzadan
 *   sonraki her ay başında ödenir (bkz. sim/advance.ts `payInstallments`). Maç sayısı bonusu koşullu satırdır, tarihi yoktur.
 * - Bütçe: transfer bütçesi (planlı alımlara ayrılan tutar zaten düşülmüş), planlı alımlara ayrılan tutar, diğer açık
 *   tekliflerin bütçe yükü (ayrılmaz, bilgi), bu paketin bütçeden düşecek tutarı (`budgetCost`) ve kalanı; maaş bütçesi
 *   boşluğu ve oyuncunun beklenen sözleşmesinin haftalık yükünden sonra kalan boşluk (`wageRoomFor`, views/wages.ts).
 * - Gönderme engeli: paket bugün gönderilemiyorsa nedeni (`offerBlock`, transfer/acquisition.ts).
 * - Yıllık maliyet: beklenen sözleşme + bu paket (`termsCost`, transfer/contractCost.ts).
 *
 * Satıcının gizli kabul sınırı (`reserveOf`) ve ondan türeyen hiçbir şey burada hesaplanmaz; görünüm yalnız açılış
 * talebini, gerekçe anahtarlarını ve kullanıcının kendi paketini taşır (bkz. desk.test.ts sızıntı testi).
 */

import { fromYmd, toYmd, type Day } from '../core/gameDate';
import type { ContractTerms, DealTerms, GameState, Offer } from '../model/state';
import { roundMoney, valueBandOf } from '../player/value';
import { signingEstimate, validTerms } from '../transfer/contract';
import { offerBlock, type OfferBlock } from '../transfer/acquisition';
import { termsCost } from '../transfer/contractCost';
import { BALANCE } from '../balance';
import { budgetCost, cleanDeal, installmentSchedule, sellOnValue, validDeal } from '../transfer/deal';
import { sellOnTable, type SellOnRow } from '../transfer/sellOn';
import { nextWindowDay } from '../transfer/planned';
import { PRICE_REASONS, reasonCodes, sellerStance, type PriceReason } from '../transfer/pricing';
import { findPlayer } from '../world/lookup';
import { dateView, type DateView } from './common';
import { wageRoomFor } from './wages';

/** Masada gösterilen en çok gerekçe sayısı. */
export const DESK_REASONS = 3;

export interface DeskArgs {
  player: number;
  /** Kullanıcının hazırladığı paket (henüz gönderilmemiş). */
  terms: DealTerms;
  /** Var olan giden teklif (paketi yeniden düzenlerken): kendisi talip sayılmaz, sözleşme şartları oradan okunur. */
  offer?: number;
}

/** Ödeme takviminin bir satırı. `kind`: 'down' peşinat, 'installment' taksit, 'bonus' maç sayısı bonusu (koşullu). */
export interface DeskPayment {
  kind: 'down' | 'installment' | 'bonus';
  /** Ödeme günü; koşullu satırda null. */
  date: DateView | null;
  amount: number;
  conditional: boolean;
  /** Bonus satırında kaç maç sonra ödeneceği; diğerlerinde 0. */
  apps: number;
}

export interface DeskView {
  player: number;
  /** Tahmini piyasa değeri ve güven aralığı [alt, üst]. */
  value: number;
  band: [number, number];
  /** Satıcının kullanıcıya açılış talebi ve en çok üç gerekçe anahtarı. */
  ask: number;
  reasons: PriceReason[];
  /** Satılık değil ('thin' kadro, 'noCover' yerine adam yok); satılıksa null. */
  notForSale: 'thin' | 'noCover' | 'academy' | 'settling' | null;
  /** Bağlayan serbest kalma bedeli; yoksa 0. */
  clause: number;
  /** Paket: nominal toplam (peşinat + taksitler), koşullu ek (bonus), sonraki satış payı (%). */
  package: {
    total: number;
    conditional: number;
    sellOn: number;
    /** Satış payının kulübün gözündeki bugünkü karşılığı (görünür tahmin, `transfer/sellOn.ts`); pay yoksa 0. */
    sellOnWorth: number;
    /** İmza günü ödenecek tutar (peşinat) ve o gün. */
    dueNow: number;
    dueDate: DateView;
    /** Anlaşma dönem kapalıyken yapılırsa oyuncu bir sonraki dönemin ilk günü katılır (planlı geçiş). */
    planned: boolean;
    /** Paketin açılış talebine oranı (yüzde): nominal toplam + satış payının karşılığı. */
    vsAsk: number;
  };
  /** Pay seçeneklerinin karşılığı (onar onar): form, seçilen payın kaç para ettiğini buradan yazar. */
  sellOnTable: SellOnRow[];
  calendar: DeskPayment[];
  budget: {
    /** Bugünkü transfer bütçesi (planlı alımlara ayrılan düşülmüş). */
    now: number;
    /** Planlı alımlara ayrılmış tutar. */
    reserved: number;
    /** Diğer açık tekliflerin bütçe yükü (ayrılmaz; hepsi gerçekleşirse düşer). */
    otherOffers: number;
    /** Bu paketin bütçeden düşecek tutarı (peşinat + taksitlerin bütçe payı). */
    use: number;
    /** Bu paketten sonra kalan; diğer açık teklifler de gerçekleşirse kalan. */
    left: number;
    leftAll: number;
    /** Paket bugünkü bütçeye sığıyor mu (teklif kuralıyla aynı). */
    fits: boolean;
  };
  wage: {
    /** Beklenen haftalık ücret (oyuncunun açılış talebi ya da teklifteki şartlar). */
    weekly: number;
    /** W1b: görüşme açılmadıysa tahminin aralığı (haftalık karşılık, `signingEstimate`); görüşmede null. */
    low: number | null;
    high: number | null;
    /** Oyuncu az tanınıyor: görüşmede söyleyeceği talep aralığın dışına çıkabilir. */
    loose: boolean;
    /**
     * Bu şartların maaş bütçesine haftalık yükü (ücret + menajer payı + beklenen primler); sözleşme kuralı ve YZ aynı
     * yüke bakar (transfer/acquisition.ts).
     */
    load: number;
    /** Maaş bütçesindeki haftalık boşluk ve bu yükten sonra kalan. */
    room: number;
    left: number;
    fits: boolean;
    /** Şartlar teklif sözleşmesinden mi (true) yoksa oyuncunun açılış talebinden mi (false). */
    fromOffer: boolean;
  };
  /** Beklenen sözleşme + bu paketin kulübe maliyeti. */
  cost: { thisSeason: number; annual: number; total: number; contingent: number };
  /**
   * Paket bugün gönderilemiyorsa nedeni (teklif kuralıyla aynı denetim, `offerBlock`); gönderilebiliyorsa null.
   * Arayüz "teklif gönder" düğmesini bu nedenle kapatır.
   */
  blocked: OfferBlock | null;
}

function userOffer(state: GameState, playerId: number, offerId: number | undefined): Offer | null {
  if (offerId === undefined) return null;
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  return offer && offer.player === playerId && offer.from === state.user.clubId && offer.kind === 'transfer' ? offer : null;
}

/** Bir günden sonraki ilk ay başı (taksitler ay başında, imza gününden sonra ödenir). */
function nextMonthStart(day: Day): Day {
  const { year, month } = toYmd(day);
  return month === 12 ? fromYmd(year + 1, 1, 1) : fromYmd(year, month + 1, 1);
}

/** Paketin ödeme takvimi: peşinat, her taksit (ay başı), koşullu bonus. */
export function deskCalendar(terms: DealTerms, signDay: Day): DeskPayment[] {
  const rows: DeskPayment[] = [];
  if (terms.fee > 0) rows.push({ kind: 'down', date: dateView(signDay), amount: terms.fee, conditional: false, apps: 0 });
  let day = signDay;
  for (const amount of installmentSchedule(terms)) {
    day = nextMonthStart(day);
    rows.push({ kind: 'installment', date: dateView(day), amount, conditional: false, apps: 0 });
  }
  if (terms.bonus > 0) rows.push({ kind: 'bonus', date: null, amount: terms.bonus, conditional: true, apps: BALANCE.transfer.bonusApps });
  return rows;
}

/** Transfer masası; oyuncu yoksa, satıcısı yoksa (serbest oyuncu) ya da paket geçersizse null. */
export function deskView(state: GameState, args: DeskArgs): DeskView | null {
  const p = typeof args?.player === 'number' ? findPlayer(state, args.player) : undefined;
  if (!p || !args.terms || !validDeal(args.terms, 'transfer')) return null;
  const club = state.clubs[state.user.clubId]!;
  if (p.clubId === club.id) return null;
  const offer = userOffer(state, p.id, args.offer);
  const stance = sellerStance(state, p, club, offer ? { offerId: offer.id } : {});
  if (!stance) return null;
  const terms = cleanDeal(args.terms);

  const reasons = reasonCodes(stance)
    .map((i) => PRICE_REASONS[i])
    .filter((k): k is PriceReason => k !== undefined)
    .slice(0, DESK_REASONS);

  const signDay = nextWindowDay(state);
  const calendar = deskCalendar(terms, signDay);
  const total = terms.fee + terms.later;
  const sellOnWorth = roundMoney(sellOnValue(terms.sellOn, p.value, stance.resale));

  let reserved = 0;
  for (const m of state.transfers.moves) if (m.to === club.id) reserved += m.reserved;
  let otherOffers = 0;
  for (const o of state.transfers.offers) {
    if (o.from !== club.id || o.player === p.id || (offer && o.id === offer.id)) continue;
    if (o.status !== 'pending' && o.status !== 'countered' && o.status !== 'agreed') continue;
    if (o.kind === 'transfer') otherOffers += budgetCost(o.counter ?? o.terms);
    else if (o.kind === 'loan') otherOffers += (o.counter ?? o.terms).fee;
  }
  const use = budgetCost(terms);
  const budgetNow = club.fin.transferBudget;

  const fromOffer = offer !== null && (offer.contract !== null || offer.talks !== null);
  // Görüşme başlamadıysa oyuncunun açılış talebinin görünür tahmini (gerçek taban saklı, R1b-K1).
  // W1b: görüşme yoksa süzgeç ve karşılaştırmayla aynı tahmin (`signingEstimate`, üst uç; alt uç ayrıca gösterilir).
  const est = offer?.contract ?? offer?.talks?.ask ? null : signingEstimate(state, p, club);
  const contract: ContractTerms = offer?.contract ?? offer?.talks?.ask ?? est!.terms;
  const room = wageRoomFor(state, p);
  const cost = validTerms(contract) ? termsCost(state, p, contract, { deal: terms }) : null;
  const load = cost ? cost.weeklyLoad : contract.wage;

  return {
    player: p.id,
    value: p.value,
    band: valueBandOf(state, p),
    ask: stance.opening,
    reasons,
    notForSale: stance.refuse,
    clause: stance.clause,
    package: {
      total, conditional: terms.bonus, sellOn: terms.sellOn, sellOnWorth, dueNow: terms.fee, dueDate: dateView(signDay), planned: signDay > state.today,
      vsAsk: stance.opening > 0 ? Math.round(((total + sellOnWorth) * 100) / stance.opening) : 0,
    },
    sellOnTable: sellOnTable(p.value, stance.resale),
    calendar,
    budget: { now: budgetNow, reserved, otherOffers, use, left: budgetNow - use, leftAll: budgetNow - use - otherOffers, fits: use <= budgetNow },
    wage: { weekly: contract.wage, low: est ? est.low : null, high: est ? est.high : null, loose: est !== null && !est.firm, load, room, left: room - load, fits: load <= room, fromOffer },
    cost: cost
      ? { thisSeason: cost.thisSeason, annual: cost.annual, total: cost.total, contingent: cost.contingent }
      : { thisSeason: 0, annual: 0, total: 0, contingent: 0 },
    blocked: offerBlock(state, p, club, terms, stance, offer),
  };
}

