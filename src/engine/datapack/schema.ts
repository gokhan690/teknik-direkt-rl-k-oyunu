/**
 * Veri paketi: dünyanın tohumdan üretildiği ham veri (ülkeler, ad havuzları, şehirler, kulüp adı
 * kalıpları, lig şablonları). Paket düz JSON'dur; içe/dışa aktarılabilir ve burada doğrulanır.
 */

import { EngineError } from '../model/errors';

export const PACK_FORMAT = 'tdpack';
export const PACK_VERSION = 1;

export interface PackCity {
  name: string;
  /** Nüfus (bin kişi); kulüp sayısı ve itibar dağılımını etkiler. */
  pop: number;
}

export interface PackLeague {
  name: string;
  short: string;
  clubs: number;
  promoted: number;
  relegated: number;
  /** Maç günü: 0 pazartesi … 6 pazar. */
  weekday: number;
  /** En güçlü ve en zayıf kulübün başlangıç itibarı (1..10000). */
  repTop: number;
  repBottom: number;
}

export interface PackNation {
  code: string;
  name: string;
  firstNames: string[];
  lastNames: string[];
  /** Üretilmemesi gereken ad-soyad birleşimleri (tanınmış gerçek kişiler). */
  blockedNames: string[];
  cities: PackCity[];
  /** Kulüp adı kalıpları: `{city}` ve `{word}` yer tutucuları. */
  clubPatterns: string[];
  clubWords: string[];
  /** Üretilmemesi gereken kulüp adları (gerçek kulüpler). */
  blockedClubs: string[];
  colors: [string, string][];
  /** Üst kademeden alta doğru; boşsa ülke yalnızca oyuncu milliyeti olarak kullanılır. */
  leagues: PackLeague[];
  /** Ekonomi ölçeği (1 = taban). */
  wealth: number;
  /** Bir kulübün kadrosundaki en fazla yabancı oyuncu (0 = sınır yok). */
  foreignLimit: number;
}

export interface DataPack {
  format: typeof PACK_FORMAT;
  version: number;
  id: string;
  name: string;
  nations: PackNation[];
}

function fail(path: string): never {
  throw new EngineError('pack.invalid', { path });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function str(value: unknown, path: string, max = 60): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) fail(path);
  return value;
}

function int(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) fail(path);
  return value;
}

function num(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail(path);
  return value;
}

function list<T>(value: unknown, path: string, min: number, max: number, item: (v: unknown, p: string) => T): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(path);
  return value.map((v, i) => item(v, `${path}[${i}]`));
}

const COLOR = /^#[0-9a-f]{6}$/;

function color(value: unknown, path: string): string {
  if (typeof value !== 'string' || !COLOR.test(value)) fail(path);
  return value;
}

function unique(values: string[], path: string): void {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) fail(path);
    seen.add(v);
  }
}

function validateNation(raw: unknown, path: string): PackNation {
  if (!isRecord(raw)) fail(path);
  const leagues = list(raw.leagues, `${path}.leagues`, 0, 6, (v, p): PackLeague => {
    if (!isRecord(v)) fail(p);
    const league: PackLeague = {
      name: str(v.name, `${p}.name`),
      short: str(v.short, `${p}.short`, 8),
      clubs: int(v.clubs, `${p}.clubs`, 4, 24),
      promoted: int(v.promoted, `${p}.promoted`, 0, 6),
      relegated: int(v.relegated, `${p}.relegated`, 0, 6),
      weekday: int(v.weekday, `${p}.weekday`, 0, 6),
      repTop: int(v.repTop, `${p}.repTop`, 1, 10000),
      repBottom: int(v.repBottom, `${p}.repBottom`, 1, 10000),
    };
    if (league.clubs % 2 !== 0) fail(`${p}.clubs`);
    if (league.repBottom > league.repTop) fail(`${p}.repBottom`);
    if (league.promoted + league.relegated >= league.clubs) fail(`${p}.relegated`);
    return league;
  });
  // Komşu kademelerde düşen ve çıkan sayısı eşleşmeli; en alt kademeden düşme, en üstten çıkma olmaz.
  for (let i = 0; i < leagues.length; i++) {
    const below = leagues[i + 1];
    if (i === 0 && leagues[i]!.promoted !== 0) fail(`${path}.leagues[0].promoted`);
    if (below ? leagues[i]!.relegated !== below.promoted : leagues[i]!.relegated !== 0) {
      fail(`${path}.leagues[${i}].relegated`);
    }
  }
  const clubCount = leagues.reduce((n, l) => n + l.clubs, 0);
  const nation: PackNation = {
    code: str(raw.code, `${path}.code`, 3),
    name: str(raw.name, `${path}.name`),
    firstNames: list(raw.firstNames, `${path}.firstNames`, 20, 2000, (v, p) => str(v, p, 24)),
    lastNames: list(raw.lastNames, `${path}.lastNames`, 20, 2000, (v, p) => str(v, p, 24)),
    blockedNames: list(raw.blockedNames, `${path}.blockedNames`, 0, 2000, (v, p) => str(v, p)),
    cities: list(raw.cities, `${path}.cities`, leagues.length > 0 ? 4 : 0, 500, (v, p): PackCity => {
      if (!isRecord(v)) fail(p);
      return { name: str(v.name, `${p}.name`, 24), pop: num(v.pop, `${p}.pop`, 1, 100000) };
    }),
    clubPatterns: list(raw.clubPatterns, `${path}.clubPatterns`, leagues.length > 0 ? 1 : 0, 50, (v, p) => {
      const pattern = str(v, p);
      if (!pattern.includes('{city}')) fail(p);
      return pattern;
    }),
    clubWords: list(raw.clubWords, `${path}.clubWords`, 0, 500, (v, p) => str(v, p, 20)),
    blockedClubs: list(raw.blockedClubs, `${path}.blockedClubs`, 0, 2000, (v, p) => str(v, p)),
    colors: list(raw.colors, `${path}.colors`, 2, 200, (v, p): [string, string] => {
      if (!Array.isArray(v) || v.length !== 2) fail(p);
      return [color(v[0], `${p}[0]`), color(v[1], `${p}[1]`)];
    }),
    leagues,
    wealth: num(raw.wealth, `${path}.wealth`, 0.05, 20),
    foreignLimit: raw.foreignLimit === undefined ? 0 : int(raw.foreignLimit, `${path}.foreignLimit`, 0, 40),
  };
  unique(nation.firstNames, `${path}.firstNames`);
  unique(nation.lastNames, `${path}.lastNames`);
  unique(nation.cities.map((c) => c.name), `${path}.cities`);
  unique(nation.clubWords, `${path}.clubWords`);
  // Yeterince farklı kulüp adı üretilebilmeli.
  if (clubCount > 0 && nation.clubPatterns.some((p) => p.includes('{word}')) && nation.clubWords.length < clubCount) {
    fail(`${path}.clubWords`);
  }
  return nation;
}

/** Bilinmeyen bir değeri veri paketi olarak doğrular; geçersizse `pack.invalid` hatası fırlatır. */
export function validatePack(raw: unknown): DataPack {
  if (!isRecord(raw) || raw.format !== PACK_FORMAT) fail('format');
  const version = int(raw.version, 'version', 1, PACK_VERSION);
  const nations = list(raw.nations, 'nations', 1, 300, validateNation);
  unique(nations.map((n) => n.code), 'nations');
  if (!nations.some((n) => n.leagues.length > 0)) fail('nations');
  return { format: PACK_FORMAT, version, id: str(raw.id, 'id', 40), name: str(raw.name, 'name'), nations };
}

export interface PackStats {
  nations: number;
  /** Ligi olan (oynanabilir) ülke sayısı. */
  playable: number;
  leagues: number;
  clubs: number;
}

/** Paketi doğrular ve özetini verir (editörün "kaydet" denetimi). */
export function packStats(raw: unknown): PackStats {
  const pack = validatePack(raw);
  let leagues = 0;
  let clubs = 0;
  let playable = 0;
  for (const nation of pack.nations) {
    if (nation.leagues.length > 0) playable++;
    leagues += nation.leagues.length;
    for (const league of nation.leagues) clubs += league.clubs;
  }
  return { nations: pack.nations.length, playable, leagues, clubs };
}
