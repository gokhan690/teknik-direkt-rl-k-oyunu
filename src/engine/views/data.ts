/** Veri künyesi görünümleri: kariyerin veri sürümü, kapsamı ve oyuncunun alan bazında kaynak durumu. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import { PACK_FACTS, packDataInfo, packKeys, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import { toYmd } from '../core/gameDate';
import type { DisclosedDeal, GameState, Player } from '../model/state';
import { coverageView, type CoverageView } from './coverage';

export interface PlayerDataView {
  key: string;
  /** Kaynak kimliği (dış kayıttaki kişi numarası); görünen addan ayrıdır. Eşleşmemiş oyuncuda null. */
  sid: string | null;
  /** Doğrulanmış alanlar: kaynak adı, verinin tarihi, kaynağın bağlantısı ve türü (güven düzeyi). */
  verified: { field: string; source: string; date: string; url?: string; kind?: string }[];
  /**
   * Bugünkü sözleşmenin bitişi ve ücreti nereden geliyor: `verified` doğrulanmış kaynaktan (kulübü doğrulanmış olması
   * yetmez; ikisi ayrı ayrı kaynak ister), `estimate` oyunun tahmini (kulübün ödeme gücü, rol ve emsal ücretler),
   * `career` kariyer içinde imzalandı. Sözleşmesiz oyuncuda null.
   */
  terms: { end: TermSource; wage: TermSource } | null;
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
   * `inForce`: açıklanan sözleşme hâlâ yürürlükte mi; false ise oyuncu transfer olmuş ya da yeni sözleşme imzalamıştır,
   * açıklama geçmiş bilgisidir ve `weekly` başka bir sözleşmenin ücretidir. `season`: `weekly` ücretinin sezonu;
   * `disclosed`: o sezon için açıklanan tutar (açıklandığı para biriminde ve döneminde; yürürlükte değilse null).
   */
  dealWage: { applied: boolean | null; weekly: number; inForce: boolean; season: number; disclosed: number | null } | null;
}

export type TermSource = 'verified' | 'estimate' | 'career';

const entryCache = new WeakMap<DataPack, Map<string, PackSquadPlayer>>();

function termsOf(p: Player, state: GameState | undefined): PlayerDataView['terms'] {
  const c = p.contract;
  if (!c || !p.data) return null;
  // Başlangıç sözleşmesi kariyerin ilk günü yazılır; sonradan başlayan her sözleşme kariyerde imzalanmıştır.
  if (state && c.start !== state.meta.startDay) return { end: 'career', wage: 'career' };
  const deal = p.data.deal;
  const sure = deal !== null && deal.verified;
  return {
    end: sure && deal.until !== null && toYmd(c.end).year === deal.until ? 'verified' : 'estimate',
    wage: sure && deal.cost !== null && deal.cost === c.wage ? 'verified' : 'estimate',
  };
}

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

/** Açıklanan sözleşmenin `season` sezonu için açıkladığı tutar (açıklandığı dönemde): sezon sezon verildiyse o sezonun. */
function disclosedWageIn(deal: DisclosedDeal, season: number): number | null {
  if (deal.wages.length === 0) return deal.wage;
  const sorted = [...deal.wages].sort((a, b) => a.season - b.season);
  let wage = sorted[0]!.wage;
  for (const w of sorted) if (w.season <= season) wage = w.wage;
  return wage;
}

/** Pakette kaydı olan oyuncunun veri künyesi; üretilen oyuncuda null (onun her alanı oyunun ürettiği değerdir). */
export function playerDataView(p: Player, state?: GameState): PlayerDataView | null {
  if (!p.data) return null;
  const verified = p.data.facts.map((f) => ({ ...f }));
  const seen = new Set<string>(verified.map((f) => f.field));
  const pack = state ? sourcePack(state) : null;
  const entry = pack ? packEntry(pack, p.data.key) : undefined;
  return {
    key: p.data.key, sid: p.data.sid ?? null, terms: termsOf(p, state), verified, estimated: PACK_FACTS.filter((f) => !seen.has(f)), deal: p.data.deal ? { ...p.data.deal } : null,
    birthdayEstimated: p.data.bdEst, measured: [...p.data.measured], packOvr: entry?.ovr ?? null,
    dealWage: p.data.deal?.wage != null && p.contract
      ? {
          applied: p.data.deal.costMethod === 'none' ? null : p.data.deal.costMethod === 'gross', weekly: p.contract.wage,
          inForce: p.contract.disclosed, season: p.contract.wageSeason,
          disclosed: p.contract.disclosed ? disclosedWageIn(p.data.deal, p.contract.wageSeason) : null,
        }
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
