/** Veri künyesi görünümleri: kariyerin veri sürümü, kapsamı ve oyuncunun alan bazında kaynak durumu. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import { withOuter } from '../datapack/outer';
import { PACK_FACTS, packDataInfo, packJoin, packKeys, packRecordRef, packRecordUrl, packSource, packSquadTeams, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import {
  addToMeasure, allLabels, entryLabels, groupLabels, newMeasure, DATA_LABELS, LABEL_FIELDS, type DataLabel, type DataMeasure, type FieldLabels, type GroupLabel,
  type LabelField,
} from '../datapack/provenance';
import { toYmd } from '../core/gameDate';
import { clubPackName } from '../names/active';
import { prevSeasonOf, type PackPrevSeason } from '../world/packData';
import { dealWageBasis, type WageBasis } from '../world/dealCost';
import { citedDirections, packCited } from '../datapack/citedTraits';
import { ATTR_COUNT } from '../model/attrs';
import type { DisclosedDeal, GameState, Player } from '../model/state';
import { worldCensus, type CensusView } from './census';
import { coverageView, type CoverageView } from './coverage';
import { displayClubText } from '../names/active';

export interface PlayerDataView {
  key: string;
  /** Kaynak kimliği (dış kayıttaki kişi numarası); görünen addan ayrıdır. Eşleşmemiş oyuncuda null. */
  sid: string | null;
  /** Doğrulanmış alanlar: kaynak adı, verinin tarihi, kaynağın bağlantısı ve türü (güven düzeyi). */
  verified: { field: string; source: string; date: string; url?: string; kind?: string; rec?: string; fp?: string }[];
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
  dealWage: { applied: boolean | null; weekly: number; inForce: boolean; season: number; disclosed: number | null; basis: WageBasis } | null;
  /**
   * Ansiklopedinin de teyit ettiği (basın düzeyi, doğrulanmış sayılmayan) temel alanlar ve kaynağı. Kariyerin başladığı
   * paket elde değilse ya da teyitli alan yoksa null. Buradaki alanlar `estimated` listesinde yer almaz.
   */
  press: DataSourceRef & { fields: string[] } | null;
  /** Kaynaklı biyografi (paketteki kayıttan): forma numarası, kulübe katılış, ikinci uyruk, A takım kariyeri, milli takım. */
  bio: PlayerBioView | null;
  /**
   * Yönü kaynakta yazılı özellikler (V4.1 V3): özellik indeksi ve yön (1 güçlü, −1 zayıf yön). Sayı yine tahmindir.
   * Yalnız görünen özellikler; gizli özellikler (sakatlık yatkınlığı, çok yönlülük) bu yolla yazılmaz ve görünmez.
   * Kariyerin başladığı paket elde değilse boş.
   */
  cited: { attr: number; dir: number }[];
}

/** Bir veri bloğunun kaynağı: kaynak adı, verinin tarihi, oyuncunun kaynaktaki sayfası (varsa). */
export interface DataSourceRef {
  source: string;
  date: string;
  url: string | null;
  /** Adresi paketlenmeyen kaynakta (K1): kaynağın nötr kimliği ve parmak izinin ilk 12 hanesi. */
  rec?: string;
  fp?: string;
}

export interface PlayerBioView extends DataSourceRef {
  no: number | null;
  /** Bugünkü kulübüne katıldığı gün ya da yıl ("YYYY-AA-GG" ya da "YYYY"); kiralık ve kulüpsüz oyuncuda null. */
  since: string | null;
  /**
   * Katılış günü bilinmiyor (kaynakta yalnız yıl var ve o yıl kariyerin başladığı yıl): oyuncu kariyer başında
   * kulübünde sayıldı; bu bir tahmindir (V4 A1).
   */
  sinceEst: boolean;
  /** İkinci uyruğun ülke adı (paketteki adıyla; pakette yoksa kodu). */
  nat2: string | null;
  /** A takım kariyeri, eskiden yeniye: kulüp paketteki (benzetilmiş) adıyla, pakette olmayan kulüpte null. */
  career: { from: number; to: number | null; club: string | null; apps: number | null; goals: number | null; loan: boolean }[];
  /** A milli maç ve gol; genç milli takımlarda toplam maç. Milli geçmişi yoksa null. */
  intl: { caps: number; goals: number; youth: number | null } | null;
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
  return state.meta.data.version === info.version && state.meta.data.date === info.date ? withOuter(state.world.outer) : null;
}

/** Biyografi ve basın teyidinin kaynağı: kaydın `bio`'su, verilmezse paketin ansiklopedi kaynağı (madde numarasıyla). */
function bioSource(pack: DataPack, entry: PackSquadPlayer): DataSourceRef | null {
  const src = entry.bio?.src ?? (entry.wiki !== undefined ? pack.sources?.find((s) => s.key === 'wiki')?.id : undefined);
  const source = src === undefined ? null : packSource(pack, src);
  if (!source) return null;
  const ref = packRecordRef(pack, source.id);
  return { source: source.name, date: entry.bio?.date ?? source.date ?? '', url: packRecordUrl(pack, source.id, entry), ...(ref ? { rec: ref.id, fp: ref.fp } : {}) };
}

function pressOf(pack: DataPack, entry: PackSquadPlayer, verified: ReadonlySet<string>): PlayerDataView['press'] {
  const fields = (entry.press ?? []).filter((f) => !verified.has(f));
  if (fields.length === 0) return null;
  const ref = bioSource(pack, entry);
  return ref ? { ...ref, fields: PACK_FACTS.filter((f) => fields.includes(f)) } : null;
}

const iso = (day: number): string => {
  const d = toYmd(day);
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
};

const homeCache = new WeakMap<DataPack, Map<PackSquadPlayer, string>>();

/** Oyuncu paketteki kulübünde mi (hafif kıta kulüpleri dahil)? */
function inPackClub(state: GameState, clubId: number, pack: DataPack, entry: PackSquadPlayer): boolean {
  let homes = homeCache.get(pack);
  if (!homes) {
    homes = new Map();
    for (const { nation, name, players } of packSquadTeams(pack.nations)) for (const x of players) homes.set(x, `${nation.code}/${name}`);
    homeCache.set(pack, homes);
  }
  const club = state.clubs[clubId]!;
  return homes.get(entry) === `${state.nations[club.nation]!.code}/${clubPackName(club)}`;
}

/**
 * Bugünkü kulübüne katıldığı gün ya da yıl. Kariyerde kulüp değiştirdiyse oyundaki gün, değiştirmediyse paketteki. Paketteki gün
 * kariyerin başlangıcından sonraysa (güncel kadro) oyuncu kariyer başında kulüpte sayılmıştır: yalnız yıl verilir. Kiralık ve kulüpsüz
 * oyuncuda null (paketteki gün sahibi olan kulübündür).
 */
function sinceOf(state: GameState, p: Player, pack: DataPack, entry: PackSquadPlayer): string | null {
  if (p.clubId === null || p.loan !== null) return null;
  if (p.joined > state.meta.startDay) return iso(p.joined);
  // Güncel kadro oyuncuyu başka kulübe taşıdıysa paketteki gün eski kulübünündür; yenisine geldiği gün bilinmez.
  if (entry.since === undefined || !inPackClub(state, p.clubId, pack, entry)) return null;
  return entry.since.length === 10 && entry.since > iso(state.meta.startDay) ? entry.since.slice(0, 4) : entry.since;
}

function bioOf(state: GameState, p: Player, pack: DataPack, entry: PackSquadPlayer): PlayerBioView | null {
  const startYear = toYmd(state.meta.startDay).year;
  const nation = state.nations[p.nation]?.code ?? '';
  if (entry.no === undefined && entry.since === undefined && entry.nat2 === undefined && entry.car === undefined && entry.intl === undefined) return null;
  const ref = bioSource(pack, entry);
  if (!ref) return null;
  return {
    ...ref, no: entry.no ?? null, since: sinceOf(state, p, pack, entry), sinceEst: packJoin(entry, startYear).est,
    // Eski kariyerde oyuncu hâlâ öteki ülkesinin adına kayıtlı olabilir: aynı uyruk iki kez yazılmaz.
    nat2: entry.nat2 === undefined || entry.nat2 === nation ? null : (pack.nations.find((n) => n.code === entry.nat2)?.name ?? entry.nat2),
    // Kariyerin ilk sezonunda başlayan satırın maç ve gol sayısı verilmez: o sezonu oyuncu burada oynar, paketteki sayı da çekildiği günde kalmıştır.
    career: (entry.car ?? []).map((c) => ({
      from: c.y, to: c.to ?? null, club: c.c === undefined ? null : displayClubText(c.c),
      apps: c.y >= startYear ? null : c.a ?? null, goals: c.y >= startYear ? null : c.g ?? null, loan: c.l === 1,
    })),
    intl: entry.intl ? { caps: entry.intl.a, goals: entry.intl.g, youth: entry.intl.y ?? null } : null,
  };
}

/** Paket kaydındaki kaynaklı yönler (özellik sırasıyla). */
function citedOf(entry: PackSquadPlayer | undefined): PlayerDataView['cited'] {
  if (!entry) return [];
  const dirs = citedDirections(packCited(entry), entry.pos === 'G', ATTR_COUNT);
  const out: PlayerDataView['cited'] = [];
  dirs.forEach((dir, attr) => {
    if (dir !== 0) out.push({ attr, dir });
  });
  return out;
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

/**
 * Kariyer başlangıcından önceki son sezonun paketteki lig satırı (V4.1 V1b/V3; kaynaklı olgu, ör. ansiklopedi kariyer
 * tablosu). Kayda yazılmaz: kariyerin paketinden (özel paket ya da aynı sürümdeki yerleşik paket) sorgu anında okunur.
 * Yalnız `season` başlangıçtan önceki sezonsa verilir (sonraki sezonları oyun kendisi oynar); paket bağı olmayan
 * (üretilmiş, altyapı) oyuncuda ya da paket değiştiyse null.
 */
export function packPrevSeason(state: GameState, p: Player, season: number): PackPrevSeason | null {
  if (!p.data || season !== toYmd(state.meta.startDay).year - 1) return null;
  const pack = sourcePack(state);
  const entry = pack ? packEntry(pack, p.data.key) : undefined;
  return pack && entry ? prevSeasonOf(pack, entry, season) : null;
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
  const press = entry && pack ? pressOf(pack, entry, seen) : null;
  const pressed = new Set<string>(press?.fields ?? []);
  return {
    key: p.data.key, sid: p.data.sid ?? null, terms: termsOf(p, state), verified, estimated: PACK_FACTS.filter((f) => !seen.has(f) && !pressed.has(f)),
    deal: p.data.deal ? { ...p.data.deal } : null, press, cited: citedOf(entry), bio: entry && pack && state ? bioOf(state, p, pack, entry) : null,
    birthdayEstimated: p.data.bdEst, measured: [...p.data.measured], packOvr: entry?.ovr ?? null,
    dealWage: p.data.deal?.wage != null && p.contract
      ? {
          applied: p.data.deal.costMethod === 'none' ? null : p.data.deal.costMethod === 'gross', weekly: p.contract.wage,
          inForce: p.contract.disclosed, season: p.contract.wageSeason,
          disclosed: p.contract.disclosed ? disclosedWageIn(p.data.deal, p.contract.wageSeason) : null,
          basis: dealWageBasis(p.data.deal),
        }
      : null,
  };
}

/** Alan bazında veri künyesi etiketleri (V4 A2): her alan beş etiketten birini taşır; değer taşımaz. */
export interface PlayerLabelsView {
  /** Oyuncu pakette kayıtlı mı? Değilse oyunun ürettiği oyuncudur ve her alanı `model` etiketlidir. */
  pack: boolean;
  fields: { field: LabelField; label: DataLabel }[];
  /** Özellik grupları: çoğunluk etiketi ve etiket başına özellik sayısı (`DATA_LABELS` sırasıyla, yalnız sıfırdan büyükler). */
  groups: { group: GroupLabel['group']; label: DataLabel; counts: { label: DataLabel; count: number }[] }[];
  /** Görünen özelliklerin etiketi (`ATTR_KEYS` sırası). Saklı özellikler ve gerçek potansiyel burada yer almaz. */
  attrs: DataLabel[];
}

/**
 * Oyuncunun etiketleri. Paket kaydı elde ise kayıttan (`entryLabels`), sonra kariyerin kendi olguları uygulanır:
 * kariyerde imzalanan sözleşme ve kariyerde değişen kulüp oyunun ürettiği değerdir (`model`); kariyer başında
 * uygulanmamış ölçüm etiket almaz. Kariyerin başladığı paket elde değilse doğrulanmamış alanın nereden geldiği
 * saptanamaz (`unknown`). Girdi olarak yalnızca künye (`p.data`), sözleşme ve transfer geçmişi okunur: saklı
 * özellikler, gerçek potansiyel ve gözlem düzeyi etiketi etkilemez.
 */
function labelsOf(p: Player, state: GameState | undefined, entry: PackSquadPlayer | undefined, pack: DataPack | null): FieldLabels {
  if (!p.data) return allLabels('model');
  let labels: FieldLabels;
  const measured = new Set<number>(p.data.measured);
  if (entry && pack) {
    labels = entryLabels(pack, entry);
    // Kaynaklı yön ölçüm değildir: ölçülmemiş özellikte de etiketi korunur (sayı tahmindir, yalnız yön kaynaklıdır).
    labels.attrs = labels.attrs.map((label, i) => (measured.has(i) ? (label === 'model' ? 'unknown' : label) : label === 'cited' ? 'cited' : 'model'));
  } else {
    labels = allLabels('unknown');
    labels.attrs = labels.attrs.map((_, i) => (measured.has(i) ? 'unknown' : 'model'));
    if (p.data.bdEst) labels.fields.birthday = 'model';
  }
  // Künyedeki doğrulanmış alanlar kayıttan bağımsız olarak açıklanmıştır (kariyer başında yazıldı).
  const fields: Partial<Record<string, LabelField>> = { club: 'club', born: 'born', nat: 'nat', pos: 'pos', height: 'height', weight: 'weight', foot: 'foot' };
  for (const f of p.data.facts) {
    const field = fields[f.field];
    if (field) labels.fields[field] = 'disclosed';
    if (f.field === 'born' && !p.data.bdEst) labels.fields.birthday = 'disclosed';
  }
  if (p.deals.length > 0) labels.fields.club = 'model';
  const terms = termsOf(p, state);
  const c = p.contract;
  const deal = p.data.deal;
  const term = (source: TermSource, match: boolean): DataLabel =>
    source === 'verified' ? 'disclosed' : source === 'estimate' && deal !== null && !deal.verified && match ? 'editor' : 'model';
  labels.fields.contractEnd = terms && c ? term(terms.end, deal?.until != null && toYmd(c.end).year === deal.until) : 'unknown';
  labels.fields.wage = terms && c ? term(terms.wage, deal?.cost != null && deal.cost === c.wage) : 'unknown';
  // Kur çevirisi ya da net/belirtilmemiş varsayımı içeren ücret "açıklanmış" rozeti almaz (V4.1 W2).
  if (labels.fields.wage === 'disclosed' && deal !== null && dealWageBasis(deal).estimate) labels.fields.wage = 'derived';
  // Serbest kalma bedeli hiçbir pakette açıklanmaz (şemada alan yok): sözleşme varsa oyunun değeridir (model), yoksa ya
  // da kariyerin paketi elde değilse bilinmiyor; ücret ve bitişle aynı ayrım.
  labels.fields.clause = terms && c ? 'model' : 'unknown';
  return labels;
}

export function playerLabelsView(p: Player, state?: GameState): PlayerLabelsView {
  const pack = state ? sourcePack(state) : null;
  const entry = pack && p.data ? packEntry(pack, p.data.key) : undefined;
  const labels = labelsOf(p, state, entry, pack);
  const groups = groupLabels(labels.attrs).map((g) => ({
    group: g.group, label: g.label, counts: DATA_LABELS.map((label, i) => ({ label, count: g.counts[i]! })).filter((x) => x.count > 0),
  }));
  return { pack: p.data !== null, fields: LABEL_FIELDS.map((field) => ({ field, label: labels.fields[field] })), groups, attrs: labels.attrs };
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
  /**
   * Alan bazında etiket ölçümü (V4 A2): temel alan hücrelerinin resmî / basın / tahmin dağılımı, açıklanmış sözleşme
   * bitişi ve ücret, ölçülmüş özellik ve etiket sayıları. Kariyerin başladığı paket elde değilse null.
   */
  measure: DataMeasure | null;
  /** Etiket sırası (`measure.labels[].counts` sütunları). */
  labels: string[];
  /** Dünya sayımı (`views/census.ts`): denetim raporuyla aynı sorgu. */
  census: CensusView;
}

/** Kariyerdeki paket oyuncularının etiket ölçümü (rapor ve veri ekranı aynı sorguyu kullanır: `dataInfo`). */
function measureOf(state: GameState): DataMeasure | null {
  const pack = sourcePack(state);
  if (!pack) return null;
  const measure = newMeasure();
  // Rezerv (kadro dışı) listedeki gerçek oyuncular da kariyerdeki paket oyuncusudur.
  for (const p of [...state.players, ...state.clubs.flatMap((c) => c.reserve)]) {
    const entry = p.data ? packEntry(pack, p.data.key) : undefined;
    if (entry) addToMeasure(measure, pack, entry, labelsOf(p, state, entry, pack));
  }
  return measure;
}

export function dataInfoView(state: GameState): DataInfoView {
  const fields = [...PACK_FACTS] as string[];
  const verified = fields.map(() => 0);
  let packPlayers = 0;
  let generated = 0;
  let deals = 0;
  let dealsUnverified = 0;
  for (const p of [...state.players, ...state.clubs.flatMap((c) => c.reserve)]) {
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
    measure: measureOf(state), labels: [...DATA_LABELS],
    version: state.meta.data.version, date: state.meta.data.date, custom: state.pack !== null, gen: state.meta.data.gen, packPlayers, generated, fields, verified,
    deals, dealsUnverified, verifiedPct: cells > 0 ? Math.round((hit / cells) * 1000) / 10 : 0, coverage: coverageView(state), census: worldCensus(state),
  };
}
