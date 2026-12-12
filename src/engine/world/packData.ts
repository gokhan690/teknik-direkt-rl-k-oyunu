/** Paket kaydından oyuncunun veri künyesi: kalıcı kimlik, doğrulanmış alanlar ve açıklanan sözleşme. */

import { isVerifiedSource, packKeys, packSource, PACK_FACTS, type DataPack, type PackDeal, type PackSquadPlayer } from '../datapack/schema';
import { ATTR_KEYS } from '../model/attrs';
import type { DisclosedDeal, PlayerData } from '../model/state';
import { dealAmount, dealCost, dealWageFor, rateOf } from './dealCost';
import { statMeasured } from './statAttrs';

/**
 * `asOf` (YYYY-AA-GG): kaydın geçerli olduğu gün; bundan sonra açıklanan sözleşme künyeye girmez (oyuncu o gün
 * o kulübe henüz gelmemiştir). `season`: maliyeti hesaplanan sezonun başladığı yıl.
 */
export function playerDataOf(pack: DataPack, entry: PackSquadPlayer, asOf?: string, season?: number): PlayerData {
  const facts = [];
  for (const field of PACK_FACTS) {
    const f = entry.facts?.[field];
    // Kaynağı doğrulanmış sayılmayan (basın, tahmin) alan künyeye girmez: oyunda tahmin olarak kalır.
    if (f && isVerifiedSource(pack, f.src)) facts.push({ field, source: packSource(pack, f.src)!.name, date: f.date });
  }
  let deal: DisclosedDeal | null = null;
  const d = entry.deal;
  if (d && (asOf === undefined || d.date <= asOf)) {
    const year = season ?? Number(d.date.slice(0, 4));
    const cost = dealCost(pack, d, year);
    deal = {
      wage: dealWageFor({ ...d, per: undefined }, year) ?? null, signing: d.signing ?? null, bonus: d.bonus ?? null, cur: d.cur,
      net: d.net ?? null, until: d.until ?? null, option: d.option ?? null, source: packSource(pack, d.src)?.name ?? d.src,
      date: d.date, verified: isVerifiedSource(pack, d.src), wages: (d.wages ?? []).map((w) => ({ ...w })), per: d.per ?? 'year',
      guaranteed: d.guaranteed ?? null, appFee: d.appFee ?? null, goalBonus: d.goalBonus ?? null, agentPct: d.agentPct ?? null,
      fee: d.fee ?? null, feeCur: d.fee === undefined ? null : (d.feeCur ?? d.cur), cost: cost.weekly, costMethod: cost.method,
      rate: rateOf(pack.rates, d.cur) ?? null, rateDate: d.cur === 'EUR' ? null : (pack.ratesDate ?? null),
    };
  }
  return { key: packKeys(pack).get(entry) ?? '', facts, deal, bdEst: entry.bd === undefined, measured: measuredAttrs(entry) };
}

/** Pakette ölçülmüş gelen (doğrudan verilen ya da yeterli dakikalı istatistikten çıkan) özelliklerin indeksleri (artan sırada). */
export function measuredAttrs(entry: PackSquadPlayer): number[] {
  const fromStats = statMeasured(entry.stats);
  const out: number[] = [];
  for (let i = 0; i < ATTR_KEYS.length; i++) if (entry.attrs?.[ATTR_KEYS[i]!] !== undefined || fromStats.includes(i)) out.push(i);
  return out;
}

/**
 * Açıklanan tutarın oyunun para birimindeki (avro, brüt) karşılığı. Doğrulanmış ve kuru bilinen tutar çevrilir;
 * net açıklanan tutarın brütü tahmin edilir (`world/dealCost.ts`). Açıklanan tutarın kendisi değişmez.
 */
export function toGameMoney(pack: DataPack, deal: PackDeal, amount: number | undefined): number | null {
  return dealAmount(pack, deal, amount).value;
}

/** Açıklanan yıllık ücretin `season` sezonundaki haftalık brüt karşılığı; çevrilemiyorsa null. */
export function weeklyWage(pack: DataPack, deal: PackDeal, season?: number): number | null {
  return dealCost(pack, deal, season ?? Number(deal.date.slice(0, 4))).weekly;
}
