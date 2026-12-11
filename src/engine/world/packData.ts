/** Paket kaydından oyuncunun veri künyesi: kalıcı kimlik, doğrulanmış alanlar ve açıklanan sözleşme. */

import { isVerifiedSource, packKeys, packSource, PACK_FACTS, type DataPack, type PackDeal, type PackSquadPlayer } from '../datapack/schema';
import type { DisclosedDeal, PlayerData } from '../model/state';
import { roundMoney } from '../player/value';

export function playerDataOf(pack: DataPack, entry: PackSquadPlayer): PlayerData {
  const facts = [];
  for (const field of PACK_FACTS) {
    const f = entry.facts?.[field];
    // Kaynağı doğrulanmış sayılmayan (basın, tahmin) alan künyeye girmez: oyunda tahmin olarak kalır.
    if (f && isVerifiedSource(pack, f.src)) facts.push({ field, source: packSource(pack, f.src)!.name, date: f.date });
  }
  let deal: DisclosedDeal | null = null;
  const d = entry.deal;
  if (d) {
    deal = {
      wage: d.wage ?? null, signing: d.signing ?? null, bonus: d.bonus ?? null, cur: d.cur, net: d.net, until: d.until ?? null,
      option: d.option ?? null, source: packSource(pack, d.src)?.name ?? d.src, date: d.date, verified: isVerifiedSource(pack, d.src),
    };
  }
  return { key: packKeys(pack).get(entry) ?? '', facts, deal };
}

/**
 * Açıklanan tutarın oyunun para birimindeki (avro) karşılığı. Yalnızca doğrulanmış, brüt açıklanmış ve kuru
 * bilinen tutar çevrilir; net tutar ya da kuru olmayan para birimi çevrilmez (oyundaki değer tahmin kalır).
 */
export function toGameMoney(pack: DataPack, deal: PackDeal, amount: number | undefined): number | null {
  if (amount === undefined || deal.net || !isVerifiedSource(pack, deal.src)) return null;
  const rate = deal.cur === 'EUR' ? 1 : pack.rates?.[deal.cur];
  if (rate === undefined || rate <= 0) return null;
  return amount / rate;
}

/** Açıklanan yıllık brüt ücretin haftalık karşılığı (oyun sözleşmesi haftalık tutulur); çevrilemiyorsa null. */
export function weeklyWage(pack: DataPack, deal: PackDeal): number | null {
  const annual = toGameMoney(pack, deal, deal.wage);
  return annual === null ? null : Math.max(1, roundMoney(annual / 52));
}
