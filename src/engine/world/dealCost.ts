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

/** Sezonun (başladığı yıl) açıklanan yıllık ücreti: sezon sezon verildiyse o sezonun, yoksa en yakın önceki/ilk sezonun. */
export function dealWageFor(deal: PackDeal, season: number): number | undefined {
  let wage = deal.wage;
  if (deal.wages && deal.wages.length > 0) {
    const sorted = [...deal.wages].sort((a, b) => a.season - b.season);
    wage = sorted[0]!.wage;
    for (const w of sorted) if (w.season <= season) wage = w.wage;
  }
  if (wage === undefined) return undefined;
  return deal.per === 'week' ? wage * 52 : wage;
}

/** Açıklanan bir tutarın brüt oyun parası karşılığı ve yöntemi. */
export function dealAmount(pack: DataPack, deal: PackDeal, amount: number | undefined): { value: number | null; method: DealCostMethod } {
  if (amount === undefined || !isVerifiedSource(pack, deal.src)) return { value: null, method: 'none' };
  const rate = deal.cur === 'EUR' ? 1 : pack.rates?.[deal.cur];
  if (rate === undefined || rate <= 0) return { value: null, method: 'noRate' };
  const inEur = amount / rate;
  if (deal.net === true) return { value: inEur / (1 - BALANCE.world.dealNetTax), method: 'netGrossUp' };
  return { value: inEur, method: deal.net === false ? 'gross' : 'unstated' };
}

export function dealCost(pack: DataPack, deal: PackDeal, season: number): DealCost {
  const wage = dealAmount(pack, deal, dealWageFor(deal, season));
  const signing = dealAmount(pack, deal, deal.signing);
  return {
    annual: wage.value === null ? null : roundMoney(wage.value),
    weekly: wage.value === null ? null : Math.max(1, roundMoney(wage.value / 52)),
    signing: signing.value === null ? null : roundMoney(signing.value),
    method: wage.value !== null || signing.value === null ? wage.method : signing.method,
  };
}
