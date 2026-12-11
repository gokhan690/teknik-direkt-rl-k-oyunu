/** Veri künyesi görünümleri: kariyerin veri sürümü, kapsamı ve oyuncunun alan bazında kaynak durumu. */

import { PACK_FACTS } from '../datapack/schema';
import type { DisclosedDeal, GameState, Player } from '../model/state';

export interface PlayerDataView {
  key: string;
  /** Doğrulanmış alanlar: kaynak adı ve verinin tarihi. */
  verified: { field: string; source: string; date: string }[];
  /** Kaynağı doğrulanmamış alanlar: oyunda tahmin olarak görünür. */
  estimated: string[];
  /** Açıklanan sözleşme (kalemler açıklandığı para biriminde; açıklanmayan kalem null). */
  deal: DisclosedDeal | null;
}

/** Pakette kaydı olan oyuncunun veri künyesi; üretilen oyuncuda null (onun her alanı oyunun ürettiği değerdir). */
export function playerDataView(p: Player): PlayerDataView | null {
  if (!p.data) return null;
  const verified = p.data.facts.map((f) => ({ ...f }));
  const seen = new Set<string>(verified.map((f) => f.field));
  return { key: p.data.key, verified, estimated: PACK_FACTS.filter((f) => !seen.has(f)), deal: p.data.deal ? { ...p.data.deal } : null };
}

export interface DataInfoView {
  /** Kariyerin başladığı veri sürümü ve tarihi (paket sonradan güncellense de değişmez). */
  version: string;
  date: string;
  custom: boolean;
  /** Paketten gelen (adlı) ve oyunun ürettiği oyuncu sayısı. */
  packPlayers: number;
  generated: number;
  /** Alan bazında doğrulanmış oyuncu sayısı (`fields` sırasıyla). */
  fields: string[];
  verified: number[];
  /** Açıklanan sözleşmesi olanlar: doğrulanmış kaynaklı ve doğrulanmamış. */
  deals: number;
  dealsUnverified: number;
  /** Doğrulanmış hücrelerin, paket oyuncusu × alan hücrelerine oranı (%). */
  verifiedPct: number;
}

export function dataInfoView(state: GameState): DataInfoView {
  const fields = [...PACK_FACTS] as string[];
  const verified = fields.map(() => 0);
  let packPlayers = 0;
  let generated = 0;
  let deals = 0;
  let dealsUnverified = 0;
  for (const p of state.players) {
    if (!p.data) {
      generated++;
      continue;
    }
    packPlayers++;
    for (const f of p.data.facts) {
      const index = fields.indexOf(f.field);
      if (index >= 0) verified[index]!++;
    }
    if (p.data.deal) {
      if (p.data.deal.verified) deals++;
      else dealsUnverified++;
    }
  }
  const cells = packPlayers * fields.length;
  const hit = verified.reduce((a, b) => a + b, 0);
  return {
    version: state.meta.data.version, date: state.meta.data.date, custom: state.pack !== null, packPlayers, generated, fields, verified,
    deals, dealsUnverified, verifiedPct: cells > 0 ? Math.round((hit / cells) * 1000) / 10 : 0,
  };
}
