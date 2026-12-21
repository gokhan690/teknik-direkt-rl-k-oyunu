/**
 * Açıklanmış sözleşmenin oyundaki bütçe maliyeti. Açıklanan tutar olduğu gibi pakette kalır; burada yalnızca
 * oyunun para birimindeki (avro, yıllık brüt) tahminî karşılığı ve hesap yöntemi çıkar:
 * - `gross`: brüt açıklanmış, kur biliniyor — tutar kurla çevrilir.
 * - `netGrossUp`: net açıklanmış — brüt = net / (1 − `world.dealNetTax`), sonra kur (tahmin).
 * - `unstated`: net mi brüt mü belirtilmemiş — açıklanan tutar brüt sayılır (tahmin; gerçek maliyet daha yüksek olabilir).
 * - `noRate`: para biriminin kuru pakette yok — çevrilmez.
 * - `none`: kaynak doğrulanmamış ya da tutar açıklanmamış.
 */

import { BALANCE } from '../balance';
import { isVerifiedSource, type DataPack, type PackDeal } from '../datapack/schema';
import type { WageStep } from '../model/state';
import { roundMoney } from '../player/value';

export type DealCostMethod = 'gross' | 'netGrossUp' | 'unstated' | 'noRate' | 'none';

export interface DealCost {
  /** Yıllık brüt maliyet (oyun parası); çevrilemiyorsa null. */
  annual: number | null;
  /** Haftalık brüt ücret (oyun sözleşmesi haftalık tutulur). */
  weekly: number | null;
  /** İmza parasının brüt karşılığı. */
  signing: number | null;
  method: DealCostMethod;
}

/** Kur tablosu: 1 avro kaç birim. Avronun kendisi her zaman 1'dir. */
export type Rates = Readonly<Record<string, number | undefined>> | undefined;

export function rateOf(rates: Rates, cur: string): number | undefined {
  return cur === 'EUR' ? 1 : rates?.[cur];
}

/** Sezonun (başladığı yıl) açıklanan yıllık ücreti: sezon sezon verildiyse o sezonun, yoksa en yakın önceki/ilk sezonun. */
export function dealWageFor(deal: Pick<PackDeal, 'wage' | 'wages' | 'per'>, season: number): number | undefined {
  let wage = deal.wage;
  if (deal.wages && deal.wages.length > 0) {
    const sorted = [...deal.wages].sort((a, b) => a.season - b.season);
    wage = sorted[0]!.wage;
    for (const w of sorted) if (w.season <= season) wage = w.wage;
  }
  if (wage === undefined) return undefined;
  return deal.per === 'week' ? wage * 52 : wage;
}

/**
 * Açıklanan bir tutarın brüt oyun parası karşılığı ve yöntemi (kaynak denetimi yapılmaz). `net`: true net, false brüt,
 * null/undefined kaynakta belirtilmemiş.
 */
export function convertAmount(
  rates: Rates, cur: string, net: boolean | null | undefined, amount: number,
): { value: number | null; method: DealCostMethod } {
  const rate = rateOf(rates, cur);
  if (rate === undefined || rate <= 0) return { value: null, method: 'noRate' };
  const inEur = amount / rate;
  if (net === true) return { value: inEur / (1 - BALANCE.world.dealNetTax), method: 'netGrossUp' };
  return { value: inEur, method: net === false ? 'gross' : 'unstated' };
}

/** Açıklanan bir tutarın brüt oyun parası karşılığı ve yöntemi. */
export function dealAmount(pack: DataPack, deal: PackDeal, amount: number | undefined): { value: number | null; method: DealCostMethod } {
  if (amount === undefined || !isVerifiedSource(pack, deal.src)) return { value: null, method: 'none' };
  return convertAmount(pack.rates, deal.cur, deal.net, amount);
}

/** Yıllık brüt tutarın haftalık sözleşme ücreti. */
function weeklyOf(annual: number): number {
  return Math.max(1, roundMoney(annual / 52));
}

export function dealCost(pack: DataPack, deal: PackDeal, season: number): DealCost {
  const wage = dealAmount(pack, deal, dealWageFor(deal, season));
  const signing = dealAmount(pack, deal, deal.signing);
  return {
    annual: wage.value === null ? null : roundMoney(wage.value),
    weekly: wage.value === null ? null : weeklyOf(wage.value),
    signing: signing.value === null ? null : roundMoney(signing.value),
    method: wage.value !== null || signing.value === null ? wage.method : signing.method,
  };
}

/**
 * Sezon sezon açıklanan ücretin haftalık brüt tarifesi (sezon artan sırada). Ücret tek tutarsa, kur bilinmiyorsa ya da
 * hiç açıklanmamışsa boş döner (sabit ücret). Kaynak denetimi çağıranındır: yalnızca doğrulanmış açıklamadan
 * tarife kurulur. Her sezon aynı kurla (paketin kur tarihi) çevrilir; kur zamanla oynatılmaz.
 */
export function wageSteps(
  rates: Rates, deal: { wages?: readonly { season: number; wage: number }[]; per?: 'year' | 'week'; cur: string; net?: boolean | null },
): WageStep[] {
  if (!deal.wages || deal.wages.length < 2) return [];
  const out: WageStep[] = [];
  for (const w of [...deal.wages].sort((a, b) => a.season - b.season)) {
    const cost = convertAmount(rates, deal.cur, deal.net, deal.per === 'week' ? w.wage * 52 : w.wage);
    if (cost.value === null) return [];
    out.push({ season: w.season, wage: weeklyOf(cost.value) });
  }
  return out;
}

/** Paketteki doğrulanmış açıklamanın tarifesi (bkz. `wageSteps`). */
export function dealSteps(pack: DataPack, deal: PackDeal): WageStep[] {
  return isVerifiedSource(pack, deal.src) ? wageSteps(pack.rates, deal) : [];
}

/**
 * Açıklanan ücretin dayanağı (V4.1 W2). Kaynağın yazdığı tutar ile oyundaki karşılığı arasındaki varsayımları ayrı
 * bayraklar olarak söyler; oyuncuya "gerçek" rozeti yalnız `exactGross` iken verilir:
 *  - `exactGross`: kaynak avro ve brüt yazıyor; oyundaki tutar yalnız haftaya bölünmüştür (varsayım yok).
 *  - `converted`: para birimi avrodan farklı; tutar paketin kur tarihindeki kurla çevrildi.
 *  - `netAssumed`: kaynak net yazıyor; brüt, vergi varsayımıyla (`world.dealNetTax`) hesaplandı.
 *  - `unspecified`: kaynak net mi brüt mü yazmıyor; tutar brüt sayıldı (varsayım).
 *  - `noRate`: para biriminin kuru yok; çevrilemedi (oyundaki ücret modelin tahminidir).
 * `kind`: tek sözcüklü sınıf; öncelik netAssumed > unspecified > converted (yalnız brüt ama yabancı para) > exactGross.
 */
export type WageBasisKind = 'exactGross' | 'converted' | 'netAssumed' | 'unspecified';

export interface WageBasis {
  exactGross: boolean;
  converted: boolean;
  netAssumed: boolean;
  unspecified: boolean;
  noRate: boolean;
  kind: WageBasisKind;
  /** Oyundaki karşılık tahmin mi (kesin brüt değilse). */
  estimate: boolean;
}

export function wageBasisOf(cur: string, net: boolean | null | undefined, rate: number | null | undefined): WageBasis {
  const converted = cur !== 'EUR';
  const netAssumed = net === true;
  const unspecified = net !== true && net !== false;
  const noRate = converted && !(typeof rate === 'number' && rate > 0);
  const exactGross = !converted && net === false;
  const kind: WageBasisKind = netAssumed ? 'netAssumed' : unspecified ? 'unspecified' : converted ? 'converted' : 'exactGross';
  return { exactGross, converted, netAssumed, unspecified, noRate, kind, estimate: !exactGross };
}

/** Paketteki bir açıklamanın dayanağı (kur paketin kur tablosundan). */
export function packWageBasis(pack: DataPack, deal: Pick<PackDeal, 'cur' | 'net'>): WageBasis {
  return wageBasisOf(deal.cur, deal.net, rateOf(pack.rates, deal.cur));
}

/** Oyun durumundaki açıklamanın dayanağı (durumda kur saklıdır). */
export function dealWageBasis(deal: { cur: string; net: boolean | null; rate: number | null }): WageBasis {
  return wageBasisOf(deal.cur, deal.net, deal.rate);
}
