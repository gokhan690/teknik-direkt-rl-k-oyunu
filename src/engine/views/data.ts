/** Veri künyesi görünümleri: kariyerin veri sürümü, kapsamı ve oyuncunun alan bazında kaynak durumu. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import { PACK_FACTS, packDataInfo, packKeys, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import type { DisclosedDeal, GameState, Player } from '../model/state';
import { coverageView, type CoverageView } from './coverage';

export interface PlayerDataView {
  key: string;
  /** Doğrulanmış alanlar: kaynak adı ve verinin tarihi. */
  verified: { field: string; source: string; date: string }[];
  /** Kaynağı doğrulanmamış alanlar: oyunda tahmin olarak görünür. */
  estimated: string[];
  /** Açıklanan sözleşme (kalemler açıklandığı para biriminde; açıklanmayan kalem null). */
  deal: DisclosedDeal | null;
  /** Doğum ayı ve günü pakette yok: doğum yılı içinde bir kez üretilmiş tahmindir. */
  birthdayEstimated: boolean;
  /** Pakette ölçülmüş olarak verilen özellikler (ATTR indeksleri); kalan özellikler profil tahminidir. */
  measured: number[];
  /**
   * Oyuncunun veri paketindeki genel puanı (1–99; kariyer başındaki görünen genelle aynı ölçek). Paket bu kaydı
   * ya da puanı taşımıyorsa null. Görünen genel oyuncu geliştikçe bundan ayrılır.
   */
  packOvr: number | null;
  /**
   * Açıklanan ücretin oyundaki karşılığı. `applied`: açıklanan brüt tutar kurla çevrilip sözleşmeye aynen yazıldı;
   * false: tutar net ya da kuru bilinmiyor, oyundaki ücret ayrı bir bütçe maliyeti tahminidir; null: kariyerin
   * başladığı paket artık elde değil, hangisi olduğu bilinmiyor. `weekly`: oyuncunun bugünkü haftalık sözleşme
   * ücreti (oyundaki bütçe maliyeti). Açıklanan ücret yoksa ya da oyuncu sözleşmesizse null.
   */
  dealWage: { applied: boolean | null; weekly: number } | null;
}

const entryCache = new WeakMap<DataPack, Map<string, PackSquadPlayer>>();

/**
 * Kariyerin başladığı veri: özel paket ya da kariyerle aynı sürümdeki yerleşik paket. Yerleşik paket sonradan
 * güncellenmişse null (güncel paketin puanı bu kariyerin başlangıç puanı değildir).
 */
function sourcePack(state: GameState): DataPack | null {
  if (state.pack) return state.pack;
  const info = packDataInfo(DEFAULT_PACK);
  return state.meta.data.version === info.version && state.meta.data.date === info.date ? DEFAULT_PACK : null;
}

/** Kalıcı kimlik → paket kaydı (paket başına bir kez kurulur). */
function packEntry(pack: DataPack, key: string): PackSquadPlayer | undefined {
  let map = entryCache.get(pack);
  if (!map) {
    map = new Map();
    for (const [entry, k] of packKeys(pack)) map.set(k, entry);
    entryCache.set(pack, map);
  }
  return map.get(key);
}

/** Pakette kaydı olan oyuncunun veri künyesi; üretilen oyuncuda null (onun her alanı oyunun ürettiği değerdir). */
export function playerDataView(p: Player, state?: GameState): PlayerDataView | null {
  if (!p.data) return null;
  const verified = p.data.facts.map((f) => ({ ...f }));
  const seen = new Set<string>(verified.map((f) => f.field));
  const pack = state ? sourcePack(state) : null;
  const entry = pack ? packEntry(pack, p.data.key) : undefined;
  return {
    key: p.data.key, verified, estimated: PACK_FACTS.filter((f) => !seen.has(f)), deal: p.data.deal ? { ...p.data.deal } : null,
    birthdayEstimated: p.data.bdEst, measured: [...p.data.measured], packOvr: entry?.ovr ?? null,
    dealWage: p.data.deal?.wage != null && p.contract
      ? { applied: p.data.deal.costMethod === 'none' ? null : p.data.deal.costMethod === 'gross', weekly: p.contract.wage }
      : null,
  };
}

export interface DataInfoView {
  /** Kariyerin başladığı veri sürümü ve tarihi (paket sonradan güncellense de değişmez). */
  version: string;
  date: string;
  custom: boolean;
  /** Tahminî alanların üretim sürümü (eski kayıttan gelen kariyerde 0: tahminler o kariyerin kendi tohumundandır). */
  gen: number;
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
  /** Kulüp kulüp kadro kapsamı (`views/coverage.ts`). */
  coverage: CoverageView;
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
    version: state.meta.data.version, date: state.meta.data.date, custom: state.pack !== null, gen: state.meta.data.gen, packPlayers, generated, fields, verified,
    deals, dealsUnverified, verifiedPct: cells > 0 ? Math.round((hit / cells) * 1000) / 10 : 0, coverage: coverageView(state),
  };
}
