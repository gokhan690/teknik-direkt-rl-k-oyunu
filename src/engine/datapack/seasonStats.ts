/**
 * Sezon istatistiği kayıtları (V4.1 V1): bir oyuncunun bir sezonda bir yarışmadaki sayıları, künyesiyle birlikte.
 * Eski tek bloklu `stats` alanının yerine değil yanına gelir: birden çok sezon ve yarışma ayrı kayıt olarak tutulur,
 * özellik hesabı (`statMethods.ts`) bunları yakın sezona daha çok ağırlık vererek birleştirir.
 *
 * Bu modül yalnızca ölçüt sözlüğünü, kayıt tipini ve doğrulamayı taşır. Şemaya bağımlı değildir (döngü olmasın diye
 * `schema.ts` bunu içe aktarır, tersi değil).
 *
 * Ölçüt sözlüğü (hepsi sezon TOPLAMIDIR; 90 dakikaya hesap çevirir). `xg` ile biten ölçütler ondalıklıdır; öbürleri tam sayı.
 */

/** Ölçüt adları ve anlamları. Sıra rapor ve dosya sırasıdır; yeni ölçüt yalnızca sona eklenir. */
export const SEASON_METRICS = [
  // kimlik ve süre
  'apps', 'starts',
  // pas
  'passes', 'passesCmp', 'longPasses', 'longPassesCmp', 'keyPasses', 'throughBalls', 'crosses', 'crossesCmp',
  'passesPress', 'passesPressCmp',
  // bitiricilik (penaltı ayrı)
  'goals', 'pens', 'penAtt', 'shots', 'shotsOn', 'npxg',
  // top sürme ve top kaybı
  'dribbles', 'dribbleAtt', 'touches', 'miscontrols', 'dispossessed',
  // savunma
  'tackles', 'tackleAtt', 'interceptions', 'blocks', 'clearances', 'recoveries', 'pressures', 'dribbledPast',
  // ikili mücadele
  'aerialWon', 'aerialLost', 'duelsWon', 'duelsLost',
  // disiplin
  'fouls', 'yellows', 'reds',
  // kaleci
  'shotsFaced', 'saves', 'goalsConceded', 'psxg', 'claims', 'punches', 'sweeps', 'gkLongPasses', 'gkLongPassesCmp',
  'penFaced', 'penSaved',
  // izleme (tracking) ölçümleri: en yüksek hız (km/sa), sprint sayısı, koşulan mesafe (km)
  'topSpeed', 'sprints', 'distance',
] as const;
export type SeasonMetric = (typeof SEASON_METRICS)[number];

/** Ondalık değer alabilen ölçütler (beklenen gol, en yüksek hız, mesafe). Öbürleri tam sayıdır. */
export const SEASON_DECIMAL: readonly SeasonMetric[] = ['npxg', 'psxg', 'topSpeed', 'distance'];

/** Toplam değil, sezon içindeki en yüksek ölçüm olan ölçüt (90 dakikaya çevrilmez). */
export const SEASON_PEAK: readonly SeasonMetric[] = ['topSpeed'];

/** Bir ölçütün kabul edilen en büyük değeri (sezon toplamı; hız km/sa). */
export function seasonMetricMax(metric: SeasonMetric): number {
  if (metric === 'topSpeed') return 45;
  if (metric === 'distance') return 600;
  if (metric === 'npxg' || metric === 'psxg') return 200;
  return 20000;
}

/** Alt-üst ilişkileri: ilk ölçüt ikincisini aşamaz (isabetli pas ≤ pas, penaltı golü ≤ gol…). */
export const SEASON_PARTS: readonly (readonly [SeasonMetric, SeasonMetric])[] = [
  ['passesCmp', 'passes'], ['longPassesCmp', 'longPasses'], ['crossesCmp', 'crosses'], ['passesPressCmp', 'passesPress'],
  ['pens', 'goals'], ['shotsOn', 'shots'], ['dribbles', 'dribbleAtt'], ['tackles', 'tackleAtt'],
  ['saves', 'shotsFaced'], ['gkLongPassesCmp', 'gkLongPasses'], ['penSaved', 'penFaced'], ['starts', 'apps'],
];

/**
 * Bir sezonun bir yarışmadaki kaydı. Kimlik `season` + `comp`; aynı kimlikte yeni kaynak eski kaydın tamamını yeniler
 * (sayılar başka bir dakika toplamıyla karışmaz). Dakika bilinmiyorsa (ör. ansiklopedi tablosunda yalnız maç sayısı)
 * `min` verilmez ve `apps` zorunludur; hesap dakikayı maç sayısından tahmin eder ve güveni düşürür.
 */
export interface PackSeasonStats {
  /** Sezonun başladığı yıl. */
  season: number;
  /** Yarışma anahtarı (ör. "lig", "kupa", "avrupa", "milli"); boşluksuz küçük harf. */
  comp: string;
  /** Oynanan dakika (bilinmiyorsa yok). */
  min?: number;
  /** Yarışmanın düzeyi: ortalama oyuncunun genel gücü (1..99). Verilmezse orta düzey sayılır ve güven düşer. */
  lvl?: number;
  /** Takımın o yarışmadaki topa sahip olma oranı (20..80). */
  poss?: number;
  /** Bu kayıtta en çok oynadığı mevki (`PACK_POSITIONS`); verilmezse oyuncunun asıl mevkisi. */
  pos?: string;
  /** Kaynak kimliği (paketin `sources` listesinde), geçerlilik tarihi ve güven (1..3). */
  src: string;
  date: string;
  conf: number;
  /** Sayılar (ölçüt → sezon toplamı). */
  m: Partial<Record<SeasonMetric, number>>;
}

const COMP = /^[a-z0-9][a-z0-9_-]{0,15}$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Sezon kayıtlarını doğrular ve kopyalar. `fail` şemanın hata işlevidir (yol ile birlikte fırlatır). Aynı sezon +
 * yarışma iki kez verilemez; alt-üst ilişkisi bozuk kayıt reddedilir; dakika ya da maç sayısından biri gerekir.
 */
export function checkSeasons(raw: unknown, path: string, positions: readonly string[], fail: (path: string) => never): PackSeasonStats[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 60) fail(path);
  const seen = new Set<string>();
  return raw.map((v, i): PackSeasonStats => {
    const p = `${path}.${i}`;
    if (!isRecord(v)) fail(p);
    for (const k of Object.keys(v)) if (!['season', 'comp', 'min', 'lvl', 'poss', 'pos', 'src', 'date', 'conf', 'm'].includes(k)) fail(`${p}.${k}`);
    const intIn = (x: unknown, q: string, lo: number, hi: number): number => {
      if (typeof x !== 'number' || !Number.isInteger(x) || x < lo || x > hi) fail(q);
      return x;
    };
    const season = intIn(v.season, `${p}.season`, 1900, 2100);
    if (typeof v.comp !== 'string' || !COMP.test(v.comp)) fail(`${p}.comp`);
    if (typeof v.src !== 'string' || v.src.length < 1 || v.src.length > 24) fail(`${p}.src`);
    if (typeof v.date !== 'string' || !ISO.test(v.date)) fail(`${p}.date`);
    const out: PackSeasonStats = { season, comp: v.comp, src: v.src, date: v.date, conf: intIn(v.conf, `${p}.conf`, 1, 3), m: {} };
    if (v.min !== undefined) out.min = intIn(v.min, `${p}.min`, 1, 50000);
    if (v.lvl !== undefined) out.lvl = intIn(v.lvl, `${p}.lvl`, 1, 99);
    if (v.poss !== undefined) {
      if (typeof v.poss !== 'number' || !Number.isFinite(v.poss) || v.poss < 20 || v.poss > 80) fail(`${p}.poss`);
      out.poss = v.poss;
    }
    if (v.pos !== undefined) {
      if (typeof v.pos !== 'string' || !positions.includes(v.pos)) fail(`${p}.pos`);
      out.pos = v.pos;
    }
    if (!isRecord(v.m)) fail(`${p}.m`);
    for (const k of Object.keys(v.m)) {
      if (!(SEASON_METRICS as readonly string[]).includes(k)) fail(`${p}.m.${k}`);
      const metric = k as SeasonMetric;
      const x = v.m[k];
      const max = seasonMetricMax(metric);
      if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > max) fail(`${p}.m.${k}`);
      if (!SEASON_DECIMAL.includes(metric) && !Number.isInteger(x)) fail(`${p}.m.${k}`);
      out.m[metric] = x;
    }
    for (const [part, whole] of SEASON_PARTS) {
      const a = out.m[part];
      const b = out.m[whole];
      if (a !== undefined && (b === undefined || a > b)) fail(`${p}.m.${part}`);
    }
    // Penaltı denemesi bilinmeyebilir; biliniyorsa penaltı golü onu aşamaz.
    if (out.m.pens !== undefined && out.m.penAtt !== undefined && out.m.pens > out.m.penAtt) fail(`${p}.m.pens`);
    if (out.min === undefined && out.m.apps === undefined) fail(`${p}.min`);
    const key = `${season}|${out.comp}`;
    if (seen.has(key)) fail(`${p}.comp`);
    seen.add(key);
    return out;
  });
}

/**
 * Sıkıştırılmış sezon satırları (V4.1 V3): yalnız maç/gol taşıyan kayıtların (ör. ansiklopedi kariyer tablosu) pakette
 * kısa yazımı. Aynı bilgiyi `PackSeasonStats` listesinden çok daha az yerde tutar; okuma her zaman `packSeasons` ile
 * yapılır (iki biçim birlikte bulunabilir).
 *
 * Biçim: `"<kaynak> <tarih> <güven>;<sezon> <yarışma> <maç> <gol|-> [l<düzey>] [m<dakika>];…"`. Başlık bütün kayıtların
 * ortak künyesidir; gol bilinmiyorsa `-`. Örnek: `"ansiklopedi-kariyer 2026-11-16 3;2024 lig 32 0 l69;2025 lig 30 4 l69"`.
 * Kayıtlar sezon, sonra yarışma sırasıyla yazılır; aynı sezon + yarışma iki kez geçemez.
 */
export const SEASON_LINE_SEP = ';';

/** Sıkıştırılmış yazıma girebilen kayıt: maç sayısı var, ölçütleri yalnız maç ve gol, topa sahip olma ve mevki yok. */
export function seasonLineFits(rec: PackSeasonStats): boolean {
  const keys = Object.keys(rec.m);
  return rec.m.apps !== undefined && keys.every((k) => k === 'apps' || k === 'goals') && rec.poss === undefined && rec.pos === undefined;
}

const lineOrder = (x: PackSeasonStats, y: PackSeasonStats): number => x.season - y.season || (x.comp < y.comp ? -1 : x.comp > y.comp ? 1 : 0);

/**
 * Kayıtları sıkıştırır. Başlık, sıkıştırılabilen ilk kaydın (sezon sırasıyla) künyesidir; aynı künyeyi taşıyan
 * sıkıştırılabilen kayıtlar `sl`'ye, kalanlar `rest`'e (açık biçimde) gider. Sıkıştırılacak kayıt yoksa `sl` yoktur.
 */
export function encodeSeasonLines(recs: readonly PackSeasonStats[]): { sl?: string; rest: PackSeasonStats[] } {
  const sorted = [...recs].sort(lineOrder);
  const head = sorted.find(seasonLineFits);
  if (!head) return { rest: sorted };
  const parts = [`${head.src} ${head.date} ${head.conf}`];
  const rest: PackSeasonStats[] = [];
  for (const r of sorted) {
    if (!seasonLineFits(r) || r.src !== head.src || r.date !== head.date || r.conf !== head.conf) {
      rest.push(r);
      continue;
    }
    let s = `${r.season} ${r.comp} ${r.m.apps} ${r.m.goals ?? '-'}`;
    if (r.lvl !== undefined) s += ` l${r.lvl}`;
    if (r.min !== undefined) s += ` m${r.min}`;
    parts.push(s);
  }
  return { sl: parts.join(SEASON_LINE_SEP), rest };
}

const SL_HEAD = /^([a-z0-9][a-z0-9-]{0,23}) (\d{4}-\d{2}-\d{2}) ([123])$/;
const SL_REC = /^(\d{4}) ([a-z0-9][a-z0-9_-]{0,15}) (\d{1,5}) (\d{1,5}|-)((?: [lm]\d{1,5})*)$/;

/**
 * Sıkıştırılmış satırları kayıtlara açar ve doğrular (`checkSeasons` kurallarıyla). Bozuk yazım `fail(path)` ile
 * reddedilir: yol `<path>.<parça sırası>` (0 başlık).
 */
export function decodeSeasonLines(text: unknown, path: string, positions: readonly string[], fail: (path: string) => never): PackSeasonStats[] {
  if (typeof text !== 'string' || text.length > 4000) fail(path);
  const parts = text.split(SEASON_LINE_SEP);
  const head = SL_HEAD.exec(parts[0]!);
  if (!head || parts.length < 2) fail(`${path}.0`);
  const raw: Record<string, unknown>[] = [];
  let last: PackSeasonStats | null = null;
  for (let i = 1; i < parts.length; i++) {
    const m = SL_REC.exec(parts[i]!);
    if (!m) fail(`${path}.${i}`);
    const rec: Record<string, unknown> = { season: Number(m[1]), comp: m[2], src: head[1], date: head[2], conf: Number(head[3]), m: { apps: Number(m[3]) } };
    if (m[4] !== '-') (rec.m as Record<string, number>).goals = Number(m[4]);
    const seen = new Set<string>();
    for (const opt of m[5]!.trim().split(' ').filter((x) => x.length > 0)) {
      const k = opt[0] === 'l' ? 'lvl' : 'min';
      if (seen.has(k)) fail(`${path}.${i}`);
      seen.add(k);
      rec[k] = Number(opt.slice(1));
    }
    // Sıra kanonik olmalı (aynı içerik tek yazımla saklanır).
    const cur = { season: rec.season as number, comp: rec.comp as string } as PackSeasonStats;
    if (last !== null && lineOrder(last, cur) >= 0) fail(`${path}.${i}`);
    last = cur;
    raw.push(rec);
  }
  // `checkSeasons` kayıt sırasıyla (0'dan) yol verir; satırda kayıtlar başlıktan sonra gelir (1'den).
  const shift = (q: string): never => {
    const m = /^\.(\d+)(.*)$/.exec(q.slice(path.length));
    return fail(q.startsWith(path) && m ? `${path}.${Number(m[1]) + 1}${m[2]}` : q);
  };
  return checkSeasons(raw, path, positions, shift);
}

/**
 * Doğrulanmış yazımı hızlı açar (oyun içi okuma; doğrulama paket yüklenirken `decodeSeasonLines` ile yapılır).
 * Biçim dışı parça görülürse tam doğrulamaya düşer (hata yolu ile fırlatır).
 */
function quickLines(text: string): PackSeasonStats[] {
  const parts = text.split(SEASON_LINE_SEP);
  const head = parts[0]!.split(' ');
  if (head.length !== 3) return decodeSeasonLines(text, 'sl', [], noFail);
  const src = head[0]!;
  const date = head[1]!;
  const conf = Number(head[2]);
  const out: PackSeasonStats[] = [];
  for (let i = 1; i < parts.length; i++) {
    const f = parts[i]!.split(' ');
    if (f.length < 4) return decodeSeasonLines(text, 'sl', [], noFail);
    const m: Partial<Record<SeasonMetric, number>> = { apps: Number(f[2]) };
    if (f[3] !== '-') m.goals = Number(f[3]);
    const rec: PackSeasonStats = { season: Number(f[0]), comp: f[1]!, src, date, conf, m };
    for (let j = 4; j < f.length; j++) {
      const v = Number(f[j]!.slice(1));
      if (f[j]![0] === 'l') rec.lvl = v;
      else rec.min = v;
    }
    out.push(rec);
  }
  return out;
}

/**
 * Oyuncunun bütün sezon kayıtları sıkıştırılmış satırdadır ve hiçbirinde dakika yoktur (yalnız maç/gol sayısı). Satırı
 * açmadan bilinir; oyun üretimi ve etiketler bunu, sonucu değiştirmeyen kısa yol için kullanır (V3).
 */
export function onlyCountLines(entry: SeasonHolder): boolean {
  return entry.sl !== undefined && (entry.seasons === undefined || entry.seasons.length === 0) && !/ m\d+(?:;|$)/.test(entry.sl);
}

/** Sezon kayıtları taşıyabilen paket oyuncusu (iki biçim). */
export interface SeasonHolder {
  seasons?: PackSeasonStats[];
  sl?: string;
}

const decoded = new WeakMap<SeasonHolder, { sl: string | undefined; seasons: PackSeasonStats[] | undefined; out: readonly PackSeasonStats[] }>();
const noFail = (path: string): never => {
  throw new Error(`sezon satırı bozuk: ${path}`);
};

/**
 * Oyuncunun bütün sezon kayıtları (açık + sıkıştırılmış), sezon ve yarışma sırasıyla. Sonuç oyuncu başına önbelleğe
 * alınır (alanlar değişirse yeniden açılır); döndürülen liste değiştirilmemelidir.
 */
export function packSeasons(entry: SeasonHolder): readonly PackSeasonStats[] {
  if (entry.sl === undefined) return entry.seasons ?? [];
  const hit = decoded.get(entry);
  if (hit && hit.sl === entry.sl && hit.seasons === entry.seasons) return hit.out;
  const lines = quickLines(entry.sl);
  const out = [...(entry.seasons ?? []), ...lines].sort(lineOrder);
  decoded.set(entry, { sl: entry.sl, seasons: entry.seasons, out });
  return out;
}
