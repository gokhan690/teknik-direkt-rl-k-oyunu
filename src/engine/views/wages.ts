/**
 * Ücret ve toplam maliyet görünümleri (V4).
 *
 * - `contractCostView`: teklif ekranındaki dört canlı satır (bu sezon kasadan çıkacak, yıllık garanti, sözleşme boyunca
 *   garanti, şartlar gerçekleşirse ek maliyet). Kullanıcı şartları değiştirdikçe Worker'a sorulur; YZ kulüpleri aynı
 *   hesabı (`transfer/contractCost.ts`) kullanır.
 * - `wageInfoView`: bir oyuncu için dört ayrı nicelik: açıklanmış mevcut ücret (veri paketi), oyundaki/tahmini mevcut
 *   ücret, yeni sözleşme talebi ve kulübe toplam maliyet. Bilinmeyen kalem null'dır (arayüz "bilinmiyor" yazar), sıfır
 *   yazılmaz.
 *
 * Görünümler yalnız para tutarları ve sıralar taşır: gizli özellik, kişilik değeri ya da potansiyel çıkmaz. Soyunma
 * odası için yalnız oranın eşiği aşıp aşmadığı gösterilir; kimin nasıl tepki vereceği (kişiliğe bağlı) gösterilmez.
 */

import { BALANCE } from '../balance';
import type { ContractTerms, GameState, Offer, Player } from '../model/state';
import { renewalRole, signingEstimate, validTerms, weeklyEquivalent } from '../transfer/contract';
import { contractCostOf, termsCost, type ContractCost, type CostSeason } from '../transfer/contractCost';
import { userWageRoom } from '../transfer/acquisition';
import { ownerOf } from '../transfer/market';
import { liveRivals } from '../transfer/rivals';
import { estimateCurrentWage, freeAgentFactor, squadWages, wageRankOf } from '../transfer/wages';
import { findPlayer, squadOf } from '../world/lookup';
import { dealWageBasis, type WageBasis } from '../world/dealCost';

/** Dört maliyet satırı ve ayrıntısı. */
export interface CostLinesView {
  thisSeason: number;
  annual: number;
  total: number;
  contingent: number;
  weeklyLoad: number;
  parts: ContractCost['parts'];
  seasons: CostSeason[];
}

export interface ContractCostView extends CostLinesView {
  /** Ön anlaşma: sözleşme gelecek sezon başlar (bu sezon kasadan ücret çıkmaz). */
  pre: boolean;
  /**
   * Maaş bütçesinde kalan haftalık boşluk (oyuncunun bu kulüpteki şimdiki ücreti düşülmüş) ve öneriye izin verilip
   * verilmediği: kullanıcının önerisi de YZ kulübü de beklenen primleri içeren haftalık yükü (`weeklyLoad`) boşlukla
   * karşılaştırır (V4.1, B5.3; `offers.ts proposeContract`, transfer/acquisition.ts).
   */
  wageRoom: number;
  fits: boolean;
  /** Yeni ücretin kadrodaki ücret sırası (0 = en yüksek) ve kadrodaki sözleşmeli oyuncu sayısı (oyuncu hariç). */
  wageRank: number;
  squadSize: number;
  /** Yeni ücretin kaptanın (atanmamışsa en yüksek ücretlinin) ücretine oranı ×100; kadroda ücretli yoksa null. */
  captainRatio: number | null;
  /** Oran soyunma odası tepki eşiğini (`wage.reactRatio`) aşıyor mu. */
  reactRisk: boolean;
}

function lines(cost: ContractCost): CostLinesView {
  return {
    thisSeason: cost.thisSeason, annual: cost.annual, total: cost.total, contingent: cost.contingent, weeklyLoad: cost.weeklyLoad,
    parts: { ...cost.parts }, seasons: cost.seasons.map((s) => ({ ...s })),
  };
}

function userOfferFor(state: GameState, playerId: number, offerId: number | undefined): Offer | null {
  if (offerId === undefined) return null;
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  return offer && offer.player === playerId && offer.from === state.user.clubId ? offer : null;
}

/**
 * Kullanıcının maaş bütçesinde bu oyuncu için kalan haftalık boşluk (oyuncunun bu kulüpteki şimdiki ücreti düşülmüş).
 * Teklif ekranının maliyet kutusu, transfer masası (views/desk.ts), oyuncu araması ve sözleşme kuralı aynı ölçüyü
 * kullanır (`userWageRoom`, transfer/acquisition.ts).
 */
export function wageRoomFor(state: GameState, p: Player): number {
  return userWageRoom(state, p);
}

export interface ContractCostArgs {
  player: number;
  /** Kullanıcının teklifi (transferde bonservis ve ön anlaşma bilgisi buradan gelir). */
  offer?: number;
  terms: ContractTerms;
}

/** Teklif ekranının canlı maliyet satırları; oyuncu yoksa ya da şartlar geçersizse null. */
export function contractCostView(state: GameState, args: ContractCostArgs): ContractCostView | null {
  const p = typeof args?.player === 'number' ? findPlayer(state, args.player) : undefined;
  if (!p) return null;
  if (!args.terms || !validTerms(args.terms)) return null;
  const club = state.clubs[state.user.clubId]!;
  const offer = userOfferFor(state, p.id, args.offer);
  const pre = offer?.kind === 'pre';
  const deal = offer && offer.kind === 'transfer' ? offer.terms : null;
  const cost = termsCost(state, p, args.terms, { deal, pre });
  const wageRoom = wageRoomFor(state, p);
  const wages = squadWages(state, club, p.id);
  const captain = squadOf(state, club).find((x) => x.id === club.tactic.captain && x.id !== p.id && x.contract && x.loan === null);
  const ref = captain?.contract?.wage ?? wages[0] ?? 0;
  const captainRatio = ref > 0 ? Math.round((args.terms.wage * 100) / ref) : null;
  return {
    ...lines(cost), pre, wageRoom, fits: pre || cost.weeklyLoad <= wageRoom, wageRank: wageRankOf(wages, args.terms.wage), squadSize: wages.length,
    captainRatio, reactRisk: captainRatio !== null && captainRatio >= BALANCE.wage.reactRatio * 100,
  };
}

/** Veri paketinde açıklanan mevcut sözleşme (açıklandığı birimde) ve oyun parasıyla brüt tahmini. */
export interface DisclosedWageView {
  /** Açıklanan ücret (o sezonun; açıklandığı para biriminde ve döneminde); açıklanmadıysa null. */
  amount: number | null;
  per: 'year' | 'week';
  cur: string;
  /** Net (true), brüt (false), belirtilmemiş (null). */
  net: boolean | null;
  /** Kademeli ücret: sezon sezon açıklananlar. */
  steps: { season: number; wage: number }[];
  signing: number | null;
  appFee: number | null;
  goalBonus: number | null;
  bonus: number | null;
  guaranteed: boolean | null;
  /** Kur (1 avro kaç `cur`) ve kurun tarihi; bilinmiyorsa null. */
  rate: number | null;
  rateDate: string | null;
  /** Başlangıç sezonunun oyun parasıyla haftalık brüt tahmini ve yöntemi (`world/dealCost.ts`); çevrilemediyse null. */
  weekly: number | null;
  method: string;
  verified: boolean;
  source: string;
  date: string;
  /** `amount` hangi sezonun açıklanan tutarı (sezon sezon verildiyse o sezon; tek tutarsa null). */
  amountSeason: number | null;
  /**
   * Dayanak (V4.1 W2): kaynağın kendi tutarı (`amount`, `cur`, `net`, `per`) ile oyundaki çalışma tutarı (`weekly`)
   * arasındaki varsayımlar. `exactGross` dışında oyundaki karşılık tahmindir. `netTaxPct`: net → brüt varsayımının
   * vergi payı (%); yalnız `netAssumed` iken anlamlıdır.
   */
  basis: WageBasis;
  netTaxPct: number;
}

export interface WageInfoView {
  disclosed: DisclosedWageView | null;
  /**
   * Oyundaki yürürlükteki sözleşme (haftalık brüt): `basis` ücretin açıklamadan mı yoksa model tahmini mi olduğu.
   * İmza parası açıklanmış sözleşmede açıklanmadıysa null (bilinmiyor). Sözleşme yoksa null.
   */
  current: {
    weekly: number;
    annual: number;
    /** `disclosed`: yalnız kesin brüt avro açıklama; `derived`: kaynak tutardan kurla/varsayımla; `estimate`: model. */
    basis: 'disclosed' | 'derived' | 'estimate';
    appFee: number;
    goalBonus: number;
    bonusBasis: 'disclosed' | 'derived' | 'estimate';
    signing: number | null;
    steps: { season: number; wage: number }[];
    agentBp: number;
  } | null;
  /** Modelin tahmini mevcut ücreti: bugünkü kulübünde, pazarlık payı ve kişilik olmadan (haftalık karşılık). */
  estimate: number | null;
  /** Yeni sözleşme talebi (kullanıcının kulübü; kendi oyuncusunda yenileme talebi). */
  demand: {
    /**
     * Söyleyeceği ilk talebin aralığı (`signingEstimate`, sözleşme formuyla aynı): `weekly` alt uç, `high` ilk turda
     * imzaladığı haftalık karşılık (masadaki oyuncuda ikisi aynı). `weekly` "kabul edeceği en az ücret" değildir.
     */
    weekly: number;
    high: number;
    /** Oyuncu az tanınıyor: görüşmede söyleyeceği talep aralığın dışına çıkabilir. */
    loose: boolean;
    ask: ContractTerms;
    renewal: boolean;
    /** Kulüpsüz oyuncu ve talebine uygulanan çarpan (×100). */
    free: boolean;
    freeFactor: number;
    /** Önceki (yürürlükteki) sözleşmenin haftalık ücreti; talep bunun altına kolay inmez. */
    previous: number | null;
    /** Kullanıcının teklifindeki canlı rakip paket sayısı ve en iyisinin haftalık karşılığı (seçimde karşılaştırılır). */
    rivals: number;
    rivalBest: number | null;
    /** Talebin kullanıcının kadrosundaki ücret sırası (0 = en yüksek) ve kadro büyüklüğü. */
    wageRank: number;
    squadSize: number;
  } | null;
  /** Yürürlükteki sözleşmenin kulübüne kalan maliyeti ve talebin (açılış şartları) kullanıcının kulübüne maliyeti. */
  currentCost: CostLinesView | null;
  demandCost: CostLinesView | null;
}

/** Sezon sezon açıklanan ücrette `season` için geçerli kademenin sezonu (ilk kademe en erken). */
function disclosedSeasonOf(wages: readonly { season: number; wage: number }[], season: number | undefined): number {
  const sorted = [...wages].sort((a, b) => a.season - b.season);
  let pick = sorted[0]!.season;
  if (season !== undefined) for (const w of sorted) if (w.season <= season) pick = w.season;
  return pick;
}

/** Bir oyuncunun dört ücret niceliği; oyuncu yoksa null. */
export function wageInfoView(state: GameState, playerId: number | undefined): WageInfoView | null {
  const p = typeof playerId === 'number' ? findPlayer(state, playerId) : undefined;
  if (!p) return null;
  const userClub = state.clubs[state.user.clubId]!;
  const deal = p.data?.deal ?? null;
  const c = p.contract;
  const disclosedContract = c !== null && c.disclosed && deal !== null;
  const disclosed: DisclosedWageView | null = deal
    ? {
        amount: deal.wage, per: deal.per, cur: deal.cur, net: deal.net, steps: deal.wages.map((w) => ({ ...w })), signing: deal.signing,
        appFee: deal.appFee, goalBonus: deal.goalBonus, bonus: deal.bonus, guaranteed: deal.guaranteed, rate: deal.rate,
        rateDate: deal.rateDate, weekly: deal.cost, method: deal.costMethod, verified: deal.verified, source: deal.source, date: deal.date,
        amountSeason: deal.wages.length > 0 ? disclosedSeasonOf(deal.wages, c?.wageSeason) : null, basis: dealWageBasis(deal),
        netTaxPct: Math.round(BALANCE.world.dealNetTax * 100),
      }
    : null;
  const current = c
    ? {
        weekly: c.wage, annual: c.wage * 52,
        basis: disclosedContract && deal.cost !== null ? (dealWageBasis(deal).exactGross ? ('disclosed' as const) : ('derived' as const)) : ('estimate' as const),
        appFee: c.appFee, goalBonus: c.goalBonus,
        bonusBasis: disclosedContract && (deal.appFee !== null || deal.goalBonus !== null)
          ? (dealWageBasis(deal).exactGross ? ('disclosed' as const) : ('derived' as const))
          : ('estimate' as const),
        // Açıklanmış sözleşmede imza parası açıklanmadıysa oyundaki 0 bilinmeyen demektir.
        signing: disclosedContract && deal.signing === null ? null : c.signing, steps: c.steps.map((s) => ({ ...s })), agentBp: c.agentBp,
      }
    : null;
  const owned = ownerOf(p) === userClub.id;
  // Görüşme öncesi beklenti (W1b: masa ve süzgeçle aynı, `signingEstimate`): `weekly` ilk talebin alt ucu, `ask` üst uca
  // yükseltilmiş şartlar. Pazarlığın varacağı en düşük ücret gösterilmez (R1b-K1).
  const est = signingEstimate(state, p, userClub, owned ? renewalRole(state, p, userClub) : undefined);
  const ask = est.terms;
  const weekly = est.low;
  const offer = state.transfers.offers.find((o) => o.player === p.id && o.from === userClub.id && o.status === 'agreed') ?? null;
  const rivals = offer && offer.kind !== 'renew' ? liveRivals(state, offer, p) : [];
  let rivalBest: number | null = null;
  for (const r of rivals) rivalBest = Math.max(rivalBest ?? 0, Math.round(weeklyEquivalent(p, r.terms)));
  const wages = squadWages(state, userClub, p.id);
  const demand: WageInfoView['demand'] = {
    weekly, high: Math.max(weekly, est.high), loose: !est.firm, ask, renewal: owned, free: p.clubId === null, freeFactor: Math.round(freeAgentFactor(state, p) * 100), previous: c ? c.wage : null,
    rivals: rivals.length, rivalBest, wageRank: wageRankOf(wages, ask.wage), squadSize: wages.length,
  };
  const fee = offer && offer.kind === 'transfer' ? offer.terms : null;
  const demandCost = lines(termsCost(state, p, ask, { deal: fee, pre: offer?.kind === 'pre' }));
  const currentCost = contractCostOf(state, p);
  return { disclosed, current, estimate: estimateCurrentWage(state, p), demand, currentCost: currentCost ? lines(currentCost) : null, demandCost };
}
