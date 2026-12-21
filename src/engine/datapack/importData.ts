/**
 * Sürümlü veri içe aktarma (V4 A2): dışarıda derlenmiş istatistik, ölçülmüş özellik, açıklanmış ücret ve sözleşme
 * bitişi satırlarını bir veri paketine işler. Saf hesaptır: dosya okumaz, ağa çıkmaz; metni çözer, satırları
 * doğrular ve paketin bir kopyasına yazar. Komut satırı girişi `tests/veri/aktar/aktar.test.ts` (`npm run import:data`).
 *
 * Kurallar:
 *  - Biçim `tdimport`, sürüm 1 ya da 2; JSON ve CSV aynı sütunları taşır (`IMPORT_COLUMNS`; sürüm 2 ek olarak
 *    `IMPORT_COLUMNS_V2`). Sürüm 2 sezon istatistiği ölçütlerini (`s.<ölçüt>`, `seasonStats.ts`) getirir; sürüm 1 dosyaları
 *    aynen işlenmeye devam eder.
 *  - Oyuncu ada göre EŞLEŞTİRİLMEZ: kalıcı paket kimliği, kaynak kimliği (`alan:numara`) ya da `wiki:<n>` gerekir.
 *    Adaşlar (türetilmiş kimliği "~2" ile ayrışanlar) kendiliğinden birleştirilmez; kaynak kimliği istenir.
 *  - Her değer künyesiyle saklanır (`PackSquadPlayer.imp`): kaynak, geçerlilik tarihi, sezon, güven, dakika, özgün birim.
 *  - Eski kaynak yenisini ezemez: önce geçerlilik tarihi, eşitse güven düzeyi karşılaştırılır; tam eşitlikte paketteki
 *    değer kalır. Aynı dosya ikinci kez işlenince paket değişmez.
 *  - Birim çevrimi açıktır: 90 dakika başına → toplam (`toTotal`), yıllık ↔ haftalık ücret (`convertWage`).
 */

import { daysInMonth } from '../core/gameDate';
import { SEASON_DECIMAL, SEASON_METRICS, SEASON_PARTS, SEASON_PEAK, packSeasons, seasonMetricMax, type PackSeasonStats, type SeasonMetric } from './seasonStats';
import {
  isVerifiedSource, PACK_POSITIONS, packBase, packKeys, packSource, packSquadTeams, validatePack, PACK_ATTRS, PACK_STAT_COUNTS, PACK_STAT_PCTS,
  type DataPack, type PackDeal, type PackImported, type PackImportUnit, type PackPlayerStats, type PackSource, type PackSourceKind, type PackSquadPlayer,
} from './schema';

export const IMPORT_FORMAT = 'tdimport';
/** İlk sürüm (şablonlar ve eski dosyalar). */
export const IMPORT_VERSION = 1;
/** Sürüm 2 (V4.1): sezon istatistiği ölçütleri (`s.<ölçüt>`) ve `comp`, `level`, `poss`, `pos` sütunları. */
export const IMPORT_VERSION_2 = 2;
export const IMPORT_VERSIONS: readonly number[] = [IMPORT_VERSION, IMPORT_VERSION_2];

/** Sütunlar (CSV başlığı ve JSON satır anahtarları). İlk dokuzu zorunludur; `team`, `minutes`, `url`, `sourceName` isteğe bağlıdır. */
export const IMPORT_COLUMNS = ['player', 'season', 'metric', 'value', 'unit', 'source', 'kind', 'date', 'conf', 'team', 'minutes', 'url', 'sourceName'] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];
const REQUIRED_COLUMNS: readonly ImportColumn[] = ['player', 'season', 'metric', 'value', 'unit', 'source', 'kind', 'date', 'conf'];
/** Sürüm 2 sütunları: yarışma, yarışma düzeyi (1..99), takımın topa sahip olma oranı, oynadığı mevki (hepsi isteğe bağlı). */
export const IMPORT_COLUMNS_V2 = [...IMPORT_COLUMNS, 'comp', 'level', 'poss', 'pos'] as const;
export type ImportColumnV2 = (typeof IMPORT_COLUMNS_V2)[number];
const columnsOf = (version: number): readonly ImportColumnV2[] => (version >= IMPORT_VERSION_2 ? IMPORT_COLUMNS_V2 : IMPORT_COLUMNS);

/** İçe aktarılabilen kaynak türleri (`unreached` içe aktarılmaz: okunamayan kaynaktan değer gelmez). */
export const IMPORT_SOURCE_KINDS: readonly PackSourceKind[] = ['kap', 'club', 'federation', 'provider', 'press', 'estimate'];
const VERIFIED_KINDS: readonly PackSourceKind[] = ['kap', 'club', 'federation', 'provider'];

/** Haftalık ↔ yıllık ücret çevriminde bir yıldaki hafta sayısı. */
export const WEEKS_PER_YEAR = 52;

export interface ImportMetric {
  metric: string;
  /** Pakette yazıldığı alan yolu (`PACK_IMPORT_FIELDS`). */
  field: string;
  units: readonly PackImportUnit[];
  /** Dakika zorunlu mu (maç istatistikleri)? */
  minutes: boolean;
  /** Sezon kaydı ölçütü (sürüm 2): `seasons[]` kaydına yazılır. */
  season?: SeasonMetric;
}

/** Sezon kaydı ölçütünün dosyadaki adı. */
export const seasonMetricName = (m: SeasonMetric): string => `s.${m}`;

/** Ölçütler (kapalı liste): maç istatistikleri, yüzdeler, doğrudan ölçülmüş özellikler, açıklanmış ücret, sözleşme bitişi. */
export const IMPORT_METRICS: readonly ImportMetric[] = [
  ...PACK_STAT_COUNTS.map((k): ImportMetric => ({ metric: k, field: `stats.${k}`, units: ['total', 'per90'], minutes: true })),
  ...PACK_STAT_PCTS.map((k): ImportMetric => ({ metric: k, field: `stats.${k}`, units: ['percent'], minutes: true })),
  ...PACK_ATTRS.map((k): ImportMetric => ({ metric: `attr.${k}`, field: `attrs.${k}`, units: ['rating_1_20'], minutes: false })),
  { metric: 'wage', field: 'deal.wage', units: ['eur_week', 'eur_year'], minutes: false },
  { metric: 'contractEnd', field: 'deal.until', units: ['year'], minutes: false },
  ...SEASON_METRICS.map((k): ImportMetric => ({
    metric: seasonMetricName(k), field: `seasons.${k}`, units: SEASON_PEAK.includes(k) || k === 'apps' || k === 'starts' ? ['total'] : ['total', 'per90'], minutes: false, season: k,
  })),
];
const METRIC_BY_NAME = new Map<string, ImportMetric>(IMPORT_METRICS.map((m) => [m.metric, m]));

/** Bir satır. Boş hücre null; sayıya çevrilemeyen hücre NaN (doğrulama `badNumber` verir). */
export interface ImportRow {
  player: string;
  season: number | null;
  metric: string;
  value: number | null;
  unit: string;
  source: string;
  kind: string;
  date: string;
  conf: number | null;
  team: string | null;
  minutes: number | null;
  url: string | null;
  sourceName: string | null;
  /** Sürüm 2: yarışma anahtarı, yarışma düzeyi, topa sahip olma, mevki (sürüm 1'de hep null). */
  comp?: string | null;
  level?: number | null;
  poss?: number | null;
  pos?: string | null;
}

export interface ImportFile {
  format: typeof IMPORT_FORMAT;
  version: number;
  rows: ImportRow[];
}

export const IMPORT_ISSUE_CODES = [
  // dosya düzeyi
  'format', 'version', 'columns', 'rowShape',
  // satır düzeyi (hata)
  'badNumber', 'playerMissing', 'unknownPlayer', 'ambiguousPlayer', 'namesake', 'unknownMetric', 'badUnit', 'outOfRange', 'sourceMissing',
  'badSourceKind', 'sourceKindMismatch', 'sourceUrlMissing', 'badUrl', 'dateMissing', 'badDate', 'badConf', 'badSeason', 'minutesMissing',
  'badMinutes', 'minutesConflict', 'duplicateRow', 'dealCurrency', 'dealSeasonWages', 'dealSourceConflict',
  // sürüm 2 (sezon kaydı)
  'metricVersion', 'badComp', 'badLevel', 'badPoss', 'badPos', 'recordConflict', 'partExceeds',
  // uyarı
  'repeatedRow', 'teamMismatch', 'tie',
] as const;
export type ImportIssueCode = (typeof IMPORT_ISSUE_CODES)[number];

export interface ImportIssue {
  level: 'error' | 'warning';
  code: ImportIssueCode;
  /** Satırın `rows` içindeki sırası (0'dan); dosya düzeyindeki sorunda -1. */
  row: number;
  /** Sorunlu sütun ya da değer (varsa). */
  detail?: string;
}

export type ImportOutcome = 'added' | 'updated' | 'unchanged' | 'skippedOlder' | 'rejected';
export type ImportCounts = Record<ImportOutcome, number>;

export interface ImportReport {
  dryRun: boolean;
  rows: number;
  totals: ImportCounts;
  /** Ölçüt başına sayılar (dosyada geçen ölçütler, ad sırasıyla). */
  metrics: { metric: string; counts: ImportCounts }[];
  /** Değeri eklenen ya da güncellenen oyuncu sayısı; pakete eklenen kaynak kimlikleri. */
  players: number;
  sourcesAdded: string[];
  issues: ImportIssue[];
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NUMBER = /^-?\d+(\.\d+)?$/;
const HTTPS = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i;
const SOURCE_ID = /^[a-z0-9][a-z0-9:._-]*$/;
const WIKI_REF = /^wiki:(\d+)$/;

// ---------------------------------------------------------------------------------------------
// Birim çevrimi
// ---------------------------------------------------------------------------------------------

/** 90 dakika başına değeri, oynanan dakikayla toplam sayıya çevirir (en yakın tam sayı). */
export function toTotal(per90: number, minutes: number): number {
  return Math.round((per90 * minutes) / 90);
}

/** Ücreti istenen döneme çevirir: yıllık → haftalık 52'ye bölünür (en yakın tam sayı), haftalık → yıllık 52 ile çarpılır. */
export function convertWage(value: number, unit: 'eur_week' | 'eur_year', per: 'week' | 'year'): number {
  if (unit === 'eur_year') return per === 'year' ? value : Math.round(value / WEEKS_PER_YEAR);
  return per === 'week' ? value : value * WEEKS_PER_YEAR;
}

// ---------------------------------------------------------------------------------------------
// Çözümleme (JSON / CSV)
// ---------------------------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

function numberOf(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const s = text(value);
  if (s === '') return value === undefined || value === null || typeof value === 'string' ? null : NaN;
  return NUMBER.test(s) ? Number(s) : NaN;
}

function rowOf(cells: Record<string, unknown>, version: number): ImportRow {
  const opt = (v: unknown): string | null => (text(v) === '' ? null : text(v));
  const row: ImportRow = {
    player: text(cells.player), season: numberOf(cells.season), metric: text(cells.metric), value: numberOf(cells.value), unit: text(cells.unit),
    source: text(cells.source), kind: text(cells.kind), date: text(cells.date), conf: numberOf(cells.conf), team: opt(cells.team),
    minutes: numberOf(cells.minutes), url: opt(cells.url), sourceName: opt(cells.sourceName),
  };
  if (version >= IMPORT_VERSION_2) {
    row.comp = opt(cells.comp);
    row.level = numberOf(cells.level);
    row.poss = numberOf(cells.poss);
    row.pos = opt(cells.pos);
  }
  return row;
}

/** CSV satırını hücrelere böler (virgül ayırıcı; çift tırnaklı hücrede virgül ve "" kaçışı). */
function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      out.push(cell);
      cell = '';
    } else cell += ch;
  }
  out.push(cell);
  return out;
}

export interface ParsedImport {
  /** Biçim ya da sürüm okunamadıysa null. */
  file: ImportFile | null;
  issues: ImportIssue[];
}

function checkVersion(format: unknown, version: unknown, issues: ImportIssue[]): boolean {
  if (format !== IMPORT_FORMAT) {
    issues.push({ level: 'error', code: 'format', row: -1 });
    return false;
  }
  if (typeof version !== 'number' || !IMPORT_VERSIONS.includes(version)) {
    issues.push({ level: 'error', code: 'version', row: -1, detail: String(version) });
    return false;
  }
  return true;
}

function parseJson(source: string): ParsedImport {
  const issues: ImportIssue[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch {
    return { file: null, issues: [{ level: 'error', code: 'format', row: -1 }] };
  }
  if (!isRecord(raw) || !checkVersion(raw.format, raw.version, issues)) return { file: null, issues: issues.length > 0 ? issues : [{ level: 'error', code: 'format', row: -1 }] };
  if (!Array.isArray(raw.rows)) return { file: null, issues: [{ level: 'error', code: 'columns', row: -1, detail: 'rows' }] };
  const version = raw.version as number;
  const allowed: readonly string[] = columnsOf(version);
  const rows: ImportRow[] = [];
  raw.rows.forEach((r, index) => {
    if (!isRecord(r)) {
      issues.push({ level: 'error', code: 'rowShape', row: index });
      rows.push(rowOf({}, version));
      return;
    }
    for (const key of Object.keys(r)) if (!allowed.includes(key)) issues.push({ level: 'error', code: 'columns', row: index, detail: key });
    rows.push(rowOf(r, version));
  });
  return { file: { format: IMPORT_FORMAT, version, rows }, issues };
}

function parseCsv(source: string): ParsedImport {
  const issues: ImportIssue[] = [];
  const lines = (source.charCodeAt(0) === 0xfeff ? source.slice(1) : source).split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  // İlk satır biçim ve sürümü taşır: "# tdimport,1". Öbür "#" satırları açıklamadır.
  const head = /^#\s*([a-z]+)\s*[,; ]\s*(\d+)\s*,*$/.exec(lines[0] ?? '');
  if (!head || !checkVersion(head[1], Number(head[2]), issues)) return { file: null, issues: issues.length > 0 ? issues : [{ level: 'error', code: 'format', row: -1 }] };
  const version = Number(head[2]);
  const allowed: readonly string[] = columnsOf(version);
  const body = lines.slice(1).filter((l) => !l.startsWith('#'));
  const columns = splitCsv(body[0] ?? '').map((c) => c.trim());
  for (const c of columns) if (!allowed.includes(c)) issues.push({ level: 'error', code: 'columns', row: -1, detail: c });
  for (const c of REQUIRED_COLUMNS) if (!columns.includes(c)) issues.push({ level: 'error', code: 'columns', row: -1, detail: c });
  if (new Set(columns).size !== columns.length) issues.push({ level: 'error', code: 'columns', row: -1, detail: 'tekrar' });
  if (issues.length > 0) return { file: null, issues };
  const rows: ImportRow[] = [];
  body.slice(1).forEach((line, index) => {
    const cells = splitCsv(line);
    if (cells.length !== columns.length) issues.push({ level: 'error', code: 'rowShape', row: index });
    const record: Record<string, unknown> = {};
    columns.forEach((c, i) => {
      record[c] = cells[i] ?? '';
    });
    rows.push(rowOf(record, version));
  });
  return { file: { format: IMPORT_FORMAT, version, rows }, issues };
}

/** İçe aktarma metnini çözer. Değerlerin anlamı burada denetlenmez (bkz. `validateImport`). */
export function parseImport(source: string, kind: 'json' | 'csv'): ParsedImport {
  return kind === 'json' ? parseJson(source) : parseCsv(source);
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Dosyayı metne çevirir (şablon ve örnek üretimi; `parseImport` ile gidiş-dönüş aynı satırları verir). */
export function formatImport(file: ImportFile, kind: 'json' | 'csv', comments: readonly string[] = []): string {
  const columns = columnsOf(file.version);
  const cell = (r: ImportRow, c: ImportColumnV2): string | number | null => (r as unknown as Record<string, string | number | null | undefined>)[c] ?? null;
  if (kind === 'json') {
    const rows = file.rows.map((r) => {
      const out: Record<string, string | number> = {};
      for (const c of columns) if (cell(r, c) !== null) out[c] = cell(r, c)!;
      return out;
    });
    return `${JSON.stringify({ format: file.format, version: file.version, rows }, null, 2)}\n`;
  }
  const lines = [`# ${file.format},${file.version}`, ...comments.map((c) => `# ${c}`), columns.join(',')];
  for (const r of file.rows) lines.push(columns.map((c) => (cell(r, c) === null ? '' : csvCell(String(cell(r, c))))).join(','));
  return `${lines.join('\n')}\n`;
}

/** Boş şablon: yalnızca biçim satırı ve sütun başlıkları (verilmezse sürüm 1). */
export function importTemplate(kind: 'json' | 'csv', comments: readonly string[] = [], version = IMPORT_VERSION): string {
  return formatImport({ format: IMPORT_FORMAT, version, rows: [] }, kind, comments);
}

// ---------------------------------------------------------------------------------------------
// Oyuncu eşleştirme
// ---------------------------------------------------------------------------------------------

interface PlayerIndex {
  byKey: Map<string, PackSquadPlayer>;
  bySid: Map<string, PackSquadPlayer>;
  byWiki: Map<number, PackSquadPlayer>;
  /** Türetilmiş kimliği adaşlarla paylaşılan tabana dayanan kayıtlar. */
  namesakes: Set<PackSquadPlayer>;
  teamOf: Map<PackSquadPlayer, string>;
}

function indexPlayers(pack: DataPack): PlayerIndex {
  const index: PlayerIndex = { byKey: new Map(), bySid: new Map(), byWiki: new Map(), namesakes: new Set(), teamOf: new Map() };
  const derived: [string, PackSquadPlayer][] = [];
  for (const [entry, key] of packKeys(pack)) {
    index.byKey.set(key, entry);
    if (entry.sid !== undefined) index.bySid.set(entry.sid, entry);
    if (entry.wiki !== undefined) index.byWiki.set(entry.wiki, entry);
    if (entry.id === undefined) derived.push([key, entry]);
  }
  // Adaş: türetilmiş kimliği "taban~n" olan kayıt ve aynı tabanı taşıyan ilk kayıt.
  const bases = new Set<string>();
  for (const [key] of derived) {
    const cut = key.lastIndexOf('~');
    if (cut > 0) bases.add(key.slice(0, cut));
  }
  for (const [key, entry] of derived) {
    const cut = key.lastIndexOf('~');
    if (bases.has(cut > 0 ? key.slice(0, cut) : key)) index.namesakes.add(entry);
  }
  for (const team of packSquadTeams(packBase(pack).nations)) for (const p of team.players) index.teamOf.set(p, team.name);
  return index;
}

type Resolved = { entry: PackSquadPlayer } | { error: 'playerMissing' | 'unknownPlayer' | 'ambiguousPlayer' | 'namesake' };

function resolvePlayer(index: PlayerIndex, ref: string): Resolved {
  if (ref === '') return { error: 'playerMissing' };
  const found = new Set<PackSquadPlayer>();
  const byKey = index.byKey.get(ref);
  if (byKey) found.add(byKey);
  const bySid = index.bySid.get(ref);
  if (bySid) found.add(bySid);
  const wiki = WIKI_REF.exec(ref);
  const byWiki = wiki ? index.byWiki.get(Number(wiki[1])) : undefined;
  if (byWiki) found.add(byWiki);
  if (found.size === 0) return { error: 'unknownPlayer' };
  if (found.size > 1) return { error: 'ambiguousPlayer' };
  const entry = [...found][0]!;
  // Adaşların türetilmiş kimliği paket sürümleri arasında yer değiştirebilir: yalnız kaynak kimliğiyle kabul edilir.
  if (byKey === entry && bySid !== entry && byWiki !== entry && index.namesakes.has(entry)) return { error: 'namesake' };
  return { entry };
}

// ---------------------------------------------------------------------------------------------
// Doğrulama
// ---------------------------------------------------------------------------------------------

function validDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return year >= 1900 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

const isInt = (n: number): boolean => Number.isInteger(n);

/** Satırın pakete yazılacak değeri (çevrilmiş); aralık dışıysa null. Ücret, haftalık avro olarak denetlenir. */
function storedValue(metric: ImportMetric, unit: PackImportUnit, value: number, minutes: number | null): number | null {
  if (metric.season !== undefined) {
    const k = metric.season;
    const decimal = SEASON_DECIMAL.includes(k);
    let total = value;
    if (unit === 'per90') {
      if (minutes === null || value < 0 || value > 200) return null;
      total = decimal ? Math.round((value * minutes * 100) / 90) / 100 : toTotal(value, minutes);
    }
    if (total < 0 || total > seasonMetricMax(k) || (!decimal && !isInt(total))) return null;
    return total;
  }
  if (metric.field.startsWith('attrs.')) return isInt(value) && value >= 1 && value <= 20 ? value : null;
  if (metric.metric === 'contractEnd') return isInt(value) && value >= 1900 && value <= 2100 ? value : null;
  if (metric.metric === 'wage') return value >= 0 && value <= 1e9 && isInt(value) ? value : null;
  if (unit === 'percent') return value >= 0 && value <= 100 ? value : null;
  if (unit === 'per90') {
    if (value < 0 || value > 60 || minutes === null) return null;
    const total = toTotal(value, minutes);
    return total <= 5000 ? total : null;
  }
  return isInt(value) && value >= 0 && value <= 5000 ? value : null;
}

interface Checked {
  row: ImportRow;
  index: number;
  entry: PackSquadPlayer;
  metric: ImportMetric;
  unit: PackImportUnit;
  /** Pakete yazılacak değer (ücrette haftalık/yıllık çevrim yazarken yapılır: burada dosyadaki değer). */
  stored: number;
  season: number;
  conf: number;
  /** Sezon kaydı satırı: yarışma ve kayıt bilgileri (sürüm 2). */
  rec?: { comp: string; lvl?: number; poss?: number; pos?: string };
}

const COMP_KEY = /^[a-z0-9][a-z0-9_-]{0,15}$/;
/** Sürüm 1 satırında sürüm 2 sütunları hiç yoktur (`comp` özelliği tanımsız). */
const isV1Row = (row: ImportRow): boolean => row.comp === undefined;

interface Analysis {
  issues: ImportIssue[];
  /** Hatasız satırlar (dosya sırasıyla). */
  ok: Checked[];
  /** Hatalı satırların sırası. */
  bad: Set<number>;
}

function sourceVerified(pack: DataPack, row: Pick<ImportRow, 'source' | 'kind' | 'url'>): boolean {
  const known = packSource(pack, row.source);
  if (known) return isVerifiedSource(pack, known.id);
  return VERIFIED_KINDS.includes(row.kind as PackSourceKind) && row.url !== null;
}

function blockKey(player: number, c: Checked): string {
  return `${player}|${c.season}|${c.rec!.comp}|${c.row.source}|${c.row.date}|${c.conf}`;
}

function blockMetrics(block: readonly Checked[]): Partial<Record<SeasonMetric, number>> {
  const m: Partial<Record<SeasonMetric, number>> = {};
  for (const c of block) m[c.metric.season!] = c.stored;
  return m;
}

/** Bozuk alt-üst ilişkisi (ör. isabetli pas > pas ya da pas verilmeden isabetli pas); yoksa null. */
function partBroken(m: Partial<Record<SeasonMetric, number>>): string | null {
  for (const [part, whole] of SEASON_PARTS) {
    const a = m[part];
    const b = m[whole];
    if (a !== undefined && (b === undefined || a > b)) return seasonMetricName(part);
  }
  if (m.pens !== undefined && m.penAtt !== undefined && m.pens > m.penAtt) return seasonMetricName('pens');
  return null;
}

function analyse(pack: DataPack, rows: readonly ImportRow[]): Analysis {
  const index = indexPlayers(pack);
  const issues: ImportIssue[] = [];
  const bad = new Set<number>();
  const ok: Checked[] = [];
  const err = (row: number, code: ImportIssueCode, detail?: string): void => {
    issues.push({ level: 'error', code, row, ...(detail !== undefined ? { detail } : {}) });
    bad.add(row);
  };
  rows.forEach((row, i) => {
    const before = issues.length;
    for (const column of ['season', 'value', 'conf', 'minutes'] as const) if (Number.isNaN(row[column])) err(i, 'badNumber', column);
    const who = resolvePlayer(index, row.player);
    if ('error' in who) err(i, who.error, row.player);
    const metric = METRIC_BY_NAME.get(row.metric);
    if (!metric) err(i, 'unknownMetric', row.metric);
    const unitOk = metric !== undefined && (metric.units as readonly string[]).includes(row.unit);
    if (metric && !unitOk) err(i, 'badUnit', row.unit);
    if (row.season === null || !isInt(row.season) || row.season < 1900 || row.season > 2100) {
      if (!Number.isNaN(row.season)) err(i, 'badSeason');
    }
    if (row.conf === null || !isInt(row.conf) || row.conf < 1 || row.conf > 3) {
      if (!Number.isNaN(row.conf)) err(i, 'badConf');
    }
    if (row.date === '') err(i, 'dateMissing');
    else if (!validDate(row.date)) err(i, 'badDate', row.date);
    // Kaynak: kimlik ve tür zorunlu; pakette aynı kimlik varsa türü tutmalı; doğrulanmış türde yeni kaynak bağlantı ister.
    if (row.source === '' || !SOURCE_ID.test(row.source) || row.source.length > 24) err(i, 'sourceMissing', row.source);
    else if (!(IMPORT_SOURCE_KINDS as readonly string[]).includes(row.kind)) err(i, 'badSourceKind', row.kind);
    else {
      const known = packSource(pack, row.source);
      if (known && known.kind !== row.kind) err(i, 'sourceKindMismatch', known.kind);
      if (row.url !== null && (!HTTPS.test(row.url) || row.url.length > 300)) err(i, 'badUrl');
      if (!known && VERIFIED_KINDS.includes(row.kind as PackSourceKind) && row.url === null) err(i, 'sourceUrlMissing');
      if (row.sourceName !== null && row.sourceName.length > 80) err(i, 'sourceMissing', 'sourceName');
    }
    if (row.minutes !== null && !Number.isNaN(row.minutes) && (!isInt(row.minutes) || row.minutes < 1 || row.minutes > 50000)) err(i, 'badMinutes');
    if (metric?.minutes && row.minutes === null) err(i, 'minutesMissing');
    let stored: number | null = null;
    if (metric && unitOk && row.value !== null && !Number.isNaN(row.value)) {
      const minutes = row.minutes !== null && isInt(row.minutes) && row.minutes >= 1 ? row.minutes : null;
      stored = storedValue(metric, row.unit as PackImportUnit, row.value, minutes);
      // Dakikası eksik "90 dakika başına" değer zaten `minutesMissing` aldı; ikinci kez aralık hatası yazılmaz.
      if (stored === null && !(row.unit === 'per90' && minutes === null)) err(i, 'outOfRange', String(row.value));
      if (metric.metric === 'contractEnd' && stored !== null && row.season !== null && stored < row.season) err(i, 'outOfRange', String(row.value));
    } else if (row.value === null) err(i, 'outOfRange', 'value');
    if (row.team !== null && row.team.length > 28) err(i, 'outOfRange', 'team');
    let rec: Checked['rec'];
    if (metric?.season !== undefined) {
      if (isV1Row(row)) err(i, 'metricVersion', row.metric);
      else {
        const comp = row.comp ?? 'lig';
        if (!COMP_KEY.test(comp)) err(i, 'badComp', comp);
        rec = { comp };
        if (row.level !== null && row.level !== undefined) {
          if (Number.isNaN(row.level) || !isInt(row.level) || row.level < 1 || row.level > 99) err(i, 'badLevel');
          else rec.lvl = row.level;
        }
        if (row.poss !== null && row.poss !== undefined) {
          if (Number.isNaN(row.poss) || row.poss < 20 || row.poss > 80) err(i, 'badPoss');
          else rec.poss = row.poss;
        }
        if (row.pos !== null && row.pos !== undefined) {
          if (!PACK_POSITIONS.includes(row.pos)) err(i, 'badPos', row.pos);
          else rec.pos = row.pos;
        }
      }
    }
    if (issues.length === before && 'entry' in who && metric && stored !== null) {
      ok.push({ row, index: i, entry: who.entry, metric, unit: row.unit as PackImportUnit, stored, season: row.season!, conf: row.conf!, ...(rec ? { rec } : {}) });
      // Takım yalnızca denetimdir (sezon içinde kulüp değişmiş olabilir): tutmuyorsa uyarı, satır yine işlenir.
      if (row.team !== null && index.teamOf.get(who.entry) !== row.team) issues.push({ level: 'warning', code: 'teamMismatch', row: i, detail: row.team });
    }
  });
  // Aynı oyuncu + ölçüt + sezon iki kez: birebir aynıysa uyarı, farklıysa ikisi de reddedilir (hangisinin doğru olduğu bilinemez).
  const groups = new Map<string, Checked[]>();
  const frames = new Map<string, Checked[]>();
  const ids = new Map<PackSquadPlayer, number>();
  const idOf = (entry: PackSquadPlayer): number => {
    if (!ids.has(entry)) ids.set(entry, ids.size);
    return ids.get(entry)!;
  };
  const blocks = new Map<string, Checked[]>();
  for (const c of ok) {
    const key = `${idOf(c.entry)}|${c.metric.metric}|${c.season}${c.rec ? `|${c.rec.comp}` : ''}`;
    if (c.rec) {
      const block = blockKey(idOf(c.entry), c);
      blocks.set(block, [...(blocks.get(block) ?? []), c]);
    }
    groups.set(key, [...(groups.get(key) ?? []), c]);
    if (c.metric.minutes) {
      const frame = `${idOf(c.entry)}|${c.season}`;
      frames.set(frame, [...(frames.get(frame) ?? []), c]);
    }
  }
  const same = (a: ImportRow, b: ImportRow): boolean =>
    IMPORT_COLUMNS_V2.every((col) => (a as unknown as Record<string, unknown>)[col] === (b as unknown as Record<string, unknown>)[col]);
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    if (group.every((c) => same(c.row, group[0]!.row))) {
      for (const c of group.slice(1)) issues.push({ level: 'warning', code: 'repeatedRow', row: c.index });
    } else for (const c of group) err(c.index, 'duplicateRow');
  }
  // Aynı oyuncunun aynı sezon istatistikleri tek bir dakika toplamına dayanmalı.
  for (const frame of frames.values()) {
    if (frame.some((c) => c.row.minutes !== frame[0]!.row.minutes)) for (const c of frame) if (!bad.has(c.index)) err(c.index, 'minutesConflict');
  }
  // Sezon kaydı (sürüm 2): aynı kaynak satırları tek kayıttır. Dakika, düzey, sahip olma ve mevki tutarlı olmalı; dakika
  // yoksa maç sayısı (s.apps) gerekir; alt ölçüt üstünü aşamaz ve üstü aynı kayıtta verilmelidir.
  for (const block of blocks.values()) {
    const first = block[0]!;
    const fail = (code: ImportIssueCode, detail?: string): void => {
      for (const c of block) if (!bad.has(c.index)) err(c.index, code, detail);
    };
    if (block.some((c) => c.row.minutes !== first.row.minutes)) fail('minutesConflict');
    else if (block.some((c) => c.rec!.lvl !== first.rec!.lvl || c.rec!.poss !== first.rec!.poss || c.rec!.pos !== first.rec!.pos)) fail('recordConflict');
    else if (first.row.minutes === null && !block.some((c) => c.metric.season === 'apps')) fail('minutesMissing');
    else {
      const m = blockMetrics(block);
      const broken = partBroken(m);
      if (broken !== null) fail('partExceeds', broken);
    }
  }
  return { issues, ok: ok.filter((c) => !bad.has(c.index)), bad };
}

/** Var olan sözleşmeye yazmayı engelleyen durum (yoksa null). */
function dealBlock(pack: DataPack, c: Checked): ImportIssueCode | null {
  const deal = c.entry.deal;
  if (!c.metric.field.startsWith('deal.') || !deal) return null;
  if (c.metric.metric === 'wage' && deal.cur !== 'EUR') return 'dealCurrency';
  if (c.metric.metric === 'wage' && deal.wages !== undefined) return 'dealSeasonWages';
  // Sözleşme kaydının tek kaynağı vardır: doğrulanmış kayda doğrulanmamış değer (ya da tersi) karıştırılmaz.
  if (sourceVerified(pack, c.row) !== isVerifiedSource(pack, deal.src)) return 'dealSourceConflict';
  return null;
}

function sortIssues(issues: ImportIssue[]): ImportIssue[] {
  return issues.sort((a, b) => a.row - b.row || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

/**
 * Satırları pakete karşı doğrular: bilinmeyen ya da iki kayda uyan oyuncu, adaş, ölçüte uymayan birim, aralık dışı
 * değer, eksik kaynak/tarih, takım uyuşmazlığı (uyarı), dakikasız istatistik, çelişen tekrar satır, sözleşme
 * kaydıyla çelişki. Hata alan satır işlenmez; uyarı alan işlenir.
 */
export function validateImport(rows: readonly ImportRow[], pack: DataPack): ImportIssue[] {
  const base = packBase(pack);
  const a = analyse(base, rows);
  for (const c of a.ok) {
    const block = dealBlock(base, c);
    if (block) a.issues.push({ level: 'error', code: block, row: c.index });
  }
  return sortIssues(a.issues);
}

// ---------------------------------------------------------------------------------------------
// Uygulama
// ---------------------------------------------------------------------------------------------

interface Stamp {
  date: string;
  conf: number;
}

/** a, b'den yeni mi? Önce geçerlilik tarihi, sonra güven düzeyi. (>0: a yeni, 0: eşit, <0: a eski) */
function compareStamp(a: Stamp, b: Stamp): number {
  if (a.date !== b.date) return a.date > b.date ? 1 : -1;
  return a.conf - b.conf;
}

function sourceConf(pack: DataPack, id: string): number {
  const source = packSource(pack, id);
  if (!source) return 1;
  return source.conf ?? (VERIFIED_KINDS.includes(source.kind) ? 3 : source.kind === 'press' ? 2 : 1);
}

function stampOf(c: Checked, value = c.row.value!, unit = c.unit): PackImported {
  const out: PackImported = { src: c.row.source, date: c.row.date, season: c.season, conf: c.conf, unit, value };
  if (c.row.minutes !== null) out.min = c.row.minutes;
  if (c.row.team !== null) out.team = c.row.team;
  return out;
}

function sameStamp(a: PackImported, b: PackImported): boolean {
  return a.src === b.src && a.date === b.date && a.season === b.season && a.conf === b.conf && a.unit === b.unit && a.value === b.value
    && a.min === b.min && a.team === b.team;
}

const emptyCounts = (): ImportCounts => ({ added: 0, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 0 });

export interface ImportOptions {
  /** Deneme modu: paket değişmez, yalnızca rapor üretilir. Verilmezse deneme modudur. */
  dryRun?: boolean;
}

/**
 * Dosyayı pakete uygular. Girdi paketi değiştirilmez; sonuç yeni bir pakettir (deneme modunda girdinin kendisi döner).
 * Hatalı satırlar reddedilir, kalanlar geçerlilik tarihi sırasıyla işlenir. Sonuç paket `validatePack`'ten geçer.
 */
/** Oyuncunun sezon kayıtlarını açık biçimde yazar (kısa yazım kalkar; ikisi aynı kaydı tutmasın). */
function setSeasons(entry: PackSquadPlayer, list: PackSeasonStats[]): void {
  entry.seasons = list;
  delete entry.sl;
}

export function applyImport(input: DataPack, file: ImportFile, options: ImportOptions = {}): { pack: DataPack; report: ImportReport } {
  const dryRun = options.dryRun !== false;
  const pack = JSON.parse(JSON.stringify(packBase(input))) as DataPack;
  const a = analyse(pack, file.rows);
  const issues = a.issues;
  const outcomes = new Map<number, ImportOutcome>();
  for (const i of a.bad) outcomes.set(i, 'rejected');
  const sourcesAdded: string[] = [];
  const touched = new Set<PackSquadPlayer>();

  const ensureSource = (row: ImportRow): void => {
    if (packSource(pack, row.source)) return;
    const source: PackSource = { id: row.source, name: row.sourceName ?? row.source, kind: row.kind as PackSourceKind };
    if (row.url !== null) source.url = row.url;
    pack.sources = [...(pack.sources ?? []), source];
    sourcesAdded.push(source.id);
  };
  const imp = (entry: PackSquadPlayer): Partial<Record<string, PackImported>> => (entry.imp ??= {});
  const warnTie = (c: Checked): void => {
    issues.push({ level: 'warning', code: 'tie', row: c.index });
  };

  /** Tek alanı "yeni olan kazanır" kuralıyla yazar. `legacy`: künyesi olmayan eski değerin damgası (yoksa içe aktarma kazanır). */
  const writeField = (c: Checked, field: string, value: number, stamp: PackImported, current: number | undefined, legacy: Stamp | undefined, set: (v: number) => void): ImportOutcome => {
    const prev = c.entry.imp?.[field];
    if (prev && current === value && sameStamp(prev, stamp)) return 'unchanged';
    const against: Stamp | undefined = prev ?? (current !== undefined ? legacy : undefined);
    if (against) {
      const cmp = compareStamp(stamp, against);
      if (cmp < 0) return 'skippedOlder';
      if (cmp === 0) {
        warnTie(c);
        return 'skippedOlder';
      }
    }
    ensureSource(c.row);
    set(value);
    imp(c.entry)[field] = stamp;
    touched.add(c.entry);
    return current === undefined ? 'added' : 'updated';
  };

  const applyStat = (c: Checked): ImportOutcome => {
    const entry = c.entry;
    const name = c.metric.field.slice('stats.'.length) as Exclude<keyof PackPlayerStats, 'min' | 'lvl' | 'role'>;
    const minutes = c.row.minutes!;
    const frame = entry.imp?.['stats.min'];
    const minStamp = stampOf(c, minutes, 'total');
    const had = entry.stats?.[name];
    if (!(entry.stats && frame && frame.season === c.season && entry.stats.min === minutes)) {
      // Başka bir sezonun ya da başka bir dakika toplamının istatistiği: sayılar karıştırılmaz, blok bütün olarak yenilenir.
      if (frame) {
        const cmp = compareStamp(minStamp, frame) || c.season - frame.season;
        if (cmp < 0) return 'skippedOlder';
        if (cmp === 0) {
          warnTie(c);
          return 'skippedOlder';
        }
      }
      ensureSource(c.row);
      const stats: PackPlayerStats = { min: minutes };
      if (entry.stats?.lvl !== undefined) stats.lvl = entry.stats.lvl;
      if (entry.stats?.role !== undefined) stats.role = entry.stats.role;
      stats[name] = c.stored;
      entry.stats = stats;
      const marks = imp(entry);
      for (const key of Object.keys(marks)) if (key.startsWith('stats.')) delete marks[key];
      marks['stats.min'] = minStamp;
      marks[c.metric.field] = stampOf(c);
      touched.add(entry);
      return had === undefined ? 'added' : 'updated';
    }
    const stats = entry.stats;
    const outcome = writeField(c, c.metric.field, c.stored, stampOf(c), had, undefined, (v) => {
      stats[name] = v;
    });
    if ((outcome === 'added' || outcome === 'updated') && compareStamp(minStamp, frame) > 0) imp(entry)['stats.min'] = minStamp;
    return outcome;
  };

  const applyAttr = (c: Checked): ImportOutcome => {
    const name = c.metric.field.slice('attrs.'.length);
    return writeField(c, c.metric.field, c.stored, stampOf(c), c.entry.attrs?.[name], undefined, (v) => {
      c.entry.attrs = { ...(c.entry.attrs ?? {}), [name]: v };
    });
  };

  const applyDeal = (c: Checked): ImportOutcome => {
    const block = dealBlock(pack, c);
    if (block) {
      issues.push({ level: 'error', code: block, row: c.index });
      return 'rejected';
    }
    const entry = c.entry;
    const old = entry.deal;
    const legacy: Stamp | undefined = old ? { date: old.date, conf: sourceConf(pack, old.src) } : undefined;
    const deal = (): PackDeal => (entry.deal ??= { cur: 'EUR', src: c.row.source, date: c.row.date });
    if (c.metric.metric === 'contractEnd') {
      return writeField(c, 'deal.until', c.stored, stampOf(c), old?.until, legacy, (v) => {
        deal().until = v;
      });
    }
    // Ücret, kaydın dönemine çevrilir: yeni kayıt haftalık tutulur, var olan kayıt kendi dönemini korur.
    // (Ücreti ve dönemi olmayan kayıt, ör. yalnız bitiş yılı içe aktarılmış olan, yeni kayıt gibi haftalık tutulur.)
    const fresh = !old || (old.wage === undefined && old.per === undefined);
    const per = fresh ? 'week' : (old.per ?? 'year');
    const value = convertWage(c.stored, c.unit as 'eur_week' | 'eur_year', per);
    return writeField(c, 'deal.wage', value, stampOf(c), old?.wage, legacy, (v) => {
      const d = deal();
      d.wage = v;
      if (fresh) d.per = 'week';
    });
  };

  /**
   * Sezon kaydı (sürüm 2): aynı kaynak, tarih ve güvenle gelen satırlar tek kayıttır (oyuncu + sezon + yarışma).
   * Yeni damga eski kaydın tamamını yeniler (sayılar başka dakika toplamıyla karışmaz); eski damga atlanır; aynı damga
   * ve aynı kaynakta yalnız eksik ölçütler eklenir, farklı değer `tie` uyarısıyla atlanır.
   */
  const applySeasonBlock = (block: Checked[]): void => {
    const first = block[0]!;
    const entry = first.entry;
    const rec = first.rec!;
    const fresh: PackSeasonStats = { season: first.season, comp: rec.comp, src: first.row.source, date: first.row.date, conf: first.conf, m: blockMetrics(block) };
    if (first.row.minutes !== null) fresh.min = first.row.minutes;
    if (rec.lvl !== undefined) fresh.lvl = rec.lvl;
    if (rec.poss !== undefined) fresh.poss = rec.poss;
    if (rec.pos !== undefined) fresh.pos = rec.pos;
    // Kısa yazımlı kayıtlar (`sl`) da sayılır; yazma, oyuncunun bütün kayıtlarını açık biçime çevirir (`setSeasons`).
    const list = packSeasons(entry).slice();
    const at = list.findIndex((x) => x.season === fresh.season && x.comp === fresh.comp);
    const set = (outcome: (c: Checked) => ImportOutcome): void => {
      for (const c of block) outcomes.set(c.index, outcome(c));
    };
    const sort = (xs: PackSeasonStats[]): PackSeasonStats[] => xs.sort((x, y) => x.season - y.season || (x.comp < y.comp ? -1 : x.comp > y.comp ? 1 : 0));
    if (at < 0) {
      if (list.length >= 60) {
        for (const c of block) issues.push({ level: 'error', code: 'outOfRange', row: c.index, detail: 'seasons' });
        set(() => 'rejected');
        return;
      }
      ensureSource(first.row);
      setSeasons(entry, sort([...list, fresh]));
      touched.add(entry);
      set(() => 'added');
      return;
    }
    const old = list[at]!;
    const cmp = compareStamp({ date: fresh.date, conf: fresh.conf }, { date: old.date, conf: old.conf });
    if (cmp < 0) {
      set(() => 'skippedOlder');
      return;
    }
    if (cmp > 0) {
      ensureSource(first.row);
      const next = list.slice();
      next[at] = fresh;
      setSeasons(entry, next);
      touched.add(entry);
      set((c) => (old.m[c.metric.season!] === undefined ? 'added' : 'updated'));
      return;
    }
    // Aynı damga: aynı kaynak ve aynı kayıt bilgileriyse eksik ölçütler eklenir; çelişen değer atlanır.
    const sameMeta = old.src === fresh.src && old.min === fresh.min && old.lvl === fresh.lvl && old.poss === fresh.poss && old.pos === fresh.pos;
    if (!sameMeta) {
      for (const c of block) warnTie(c);
      set(() => 'skippedOlder');
      return;
    }
    const merged: Partial<Record<SeasonMetric, number>> = { ...old.m };
    const outs = new Map<number, ImportOutcome>();
    for (const c of block) {
      const k = c.metric.season!;
      if (old.m[k] === c.stored) outs.set(c.index, 'unchanged');
      else if (old.m[k] === undefined) {
        merged[k] = c.stored;
        outs.set(c.index, 'added');
      } else {
        warnTie(c);
        outs.set(c.index, 'skippedOlder');
      }
    }
    const broken = partBroken(merged);
    if (broken !== null) {
      for (const c of block) issues.push({ level: 'error', code: 'partExceeds', row: c.index, detail: broken });
      set(() => 'rejected');
      return;
    }
    if ([...outs.values()].some((o) => o === 'added')) {
      const next = list.slice();
      next[at] = { ...old, m: merged };
      setSeasons(entry, next);
      touched.add(entry);
    }
    set((c) => outs.get(c.index)!);
  };

  // Eskiden yeniye işlenir: aynı dosyadaki iki sezonun sonuncusu kalır ve sonuç satır sırasından bağımsızdır.
  const byStamp = (x: Checked, y: Checked): number => compareStamp({ date: x.row.date, conf: x.conf }, { date: y.row.date, conf: y.conf }) || x.season - y.season || x.index - y.index;
  const seasonBlocks = new Map<string, Checked[]>();
  const ids = new Map<PackSquadPlayer, number>();
  for (const c of [...a.ok].sort(byStamp)) {
    if (!c.rec) continue;
    if (!ids.has(c.entry)) ids.set(c.entry, ids.size);
    const key = blockKey(ids.get(c.entry)!, c);
    seasonBlocks.set(key, [...(seasonBlocks.get(key) ?? []), c]);
  }
  for (const block of seasonBlocks.values()) applySeasonBlock(block);
  const order = a.ok.filter((c) => !c.rec).sort(byStamp);
  for (const c of order) {
    const outcome = c.metric.field.startsWith('stats.') ? applyStat(c) : c.metric.field.startsWith('attrs.') ? applyAttr(c) : applyDeal(c);
    outcomes.set(c.index, outcome);
  }

  const totals = emptyCounts();
  const byMetric = new Map<string, ImportCounts>();
  file.rows.forEach((row, i) => {
    const outcome = outcomes.get(i) ?? 'rejected';
    const name = METRIC_BY_NAME.has(row.metric) ? row.metric : '?';
    if (!byMetric.has(name)) byMetric.set(name, emptyCounts());
    byMetric.get(name)![outcome]++;
    totals[outcome]++;
  });
  const metrics = [...byMetric.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([metric, counts]) => ({ metric, counts }));
  const report: ImportReport = { dryRun, rows: file.rows.length, totals, metrics, players: touched.size, sourcesAdded, issues: sortIssues(issues) };
  if (touched.size > 0) validatePack(pack);
  return { pack: dryRun || touched.size === 0 ? input : pack, report };
}
