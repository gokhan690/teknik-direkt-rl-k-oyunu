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

/** Oyuncunun hattı: kaleci, savunma, orta saha, hücum. */
export type PackLine = 'G' | 'D' | 'M' | 'F';

/** Hazır kadro oyuncusu: adı pakette verilir, yetenekleri kulübün gücüne göre üretilir. */
export interface PackSquadPlayer {
  first: string;
  last: string;
  pos: PackLine;
  /** Uyruk (ülke kodu); pakette olmayan ülke ise kadronun yabancı kontenjanından biri sayılır. */
  nat?: string;
  /** Asıl mevki (GK, DL, DC, DR, WBL, WBR, DM, ML, MC, MR, AML, AMC, AMR, ST); verilmezse hattan seçilir. */
  p?: string;
  /** Doğum yılı; verilmezse yaş üretilir. */
  born?: number;
  /** Kadro içi sıralama için güç (1..99) ve potansiyel; yetenek kulübün gücüne göre ölçeklenir. */
  ovr?: number;
  pot?: number;
  /** Oynayabildiği başka mevkiler (en çok 2). */
  alt?: string[];
  /** Boy (cm) ve ayak: R sağ, L sol, B iki ayak. */
  h?: number;
  foot?: string;
  /** Öne çıkan güçlü ve zayıf yönler (`PACK_TRAITS` sözcükleri). */
  plus?: string[];
  minus?: string[];
}

export const PACK_TRAITS: readonly string[] = [
  'pace', 'finishing', 'longshots', 'passing', 'crossing', 'dribbling', 'technique', 'tackling', 'heading', 'setpieces',
  'vision', 'workrate', 'strength', 'positioning', 'aggression', 'reflexes', 'handling', 'oneonones', 'aerial', 'distribution',
];

export const PACK_POSITIONS: readonly string[] = ['GK', 'DL', 'DC', 'DR', 'WBL', 'WBR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR', 'ST'];

/** Hazır kulüp: adı, şehri ve renkleri pakette verilir (kalıptan üretilmez). */
export interface PackTeam {
  name: string;
  short: string;
  city: string;
  colors: [string, string];
  /** En önemliden başlayarak; kadronun kalanı üretilir. */
  players: PackSquadPlayer[];
  /** Stadyum adı, kapasitesi ve kulüp başkanı (isteğe bağlı). */
  ground?: string;
  cap?: number;
  president?: string;
  /** Kulübün itibarı (1..10000). Verilmezse lig sırasından türetilir. Gelir ve bütçeler bundan doğar. */
  rep?: number;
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
  /** Hazır kulüpler, güçlüden zayıfa; `clubs` sayısından azsa kalan kulüpler kalıptan üretilir. */
  teams?: PackTeam[];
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

const LINES: readonly string[] = ['G', 'D', 'M', 'F'];

function validateTeam(raw: unknown, path: string): PackTeam {
  if (!isRecord(raw)) fail(path);
  if (!Array.isArray(raw.colors) || raw.colors.length !== 2) fail(`${path}.colors`);
  const team: PackTeam = {
    name: str(raw.name, `${path}.name`, 28),
    short: str(raw.short, `${path}.short`, 12),
    city: str(raw.city, `${path}.city`, 24),
    colors: [color(raw.colors[0], `${path}.colors[0]`), color(raw.colors[1], `${path}.colors[1]`)],
    players: raw.players === undefined ? [] : list(raw.players, `${path}.players`, 0, 26, (v, p): PackSquadPlayer => {
      if (!isRecord(v)) fail(p);
      if (typeof v.pos !== 'string' || !LINES.includes(v.pos)) fail(`${p}.pos`);
      const player: PackSquadPlayer = { first: str(v.first, `${p}.first`, 24), last: str(v.last, `${p}.last`, 24), pos: v.pos as PackLine };
      if (v.nat !== undefined) player.nat = str(v.nat, `${p}.nat`, 3);
      if (v.p !== undefined) {
        if (typeof v.p !== 'string' || !PACK_POSITIONS.includes(v.p)) fail(`${p}.p`);
        if ((v.p === 'GK') !== (player.pos === 'G')) fail(`${p}.p`);
        player.p = v.p;
      }
      if (v.born !== undefined) player.born = int(v.born, `${p}.born`, 1900, 2100);
      if (v.ovr !== undefined) player.ovr = int(v.ovr, `${p}.ovr`, 1, 99);
      if (v.pot !== undefined) player.pot = int(v.pot, `${p}.pot`, 1, 99);
      if (v.alt !== undefined) {
        player.alt = list(v.alt, `${p}.alt`, 0, 2, (x, xp) => {
          if (typeof x !== 'string' || !PACK_POSITIONS.includes(x) || (x === 'GK') !== (player.pos === 'G')) fail(xp);
          return x;
        });
      }
      if (v.h !== undefined) player.h = int(v.h, `${p}.h`, 140, 220);
      if (v.foot !== undefined) {
        if (v.foot !== 'R' && v.foot !== 'L' && v.foot !== 'B') fail(`${p}.foot`);
        player.foot = v.foot;
      }
      const traits = (value: unknown, tp: string) => list(value, tp, 0, 3, (x, xp) => {
        if (typeof x !== 'string' || !PACK_TRAITS.includes(x)) fail(xp);
        return x;
      });
      if (v.plus !== undefined) player.plus = traits(v.plus, `${p}.plus`);
      if (v.minus !== undefined) player.minus = traits(v.minus, `${p}.minus`);
      return player;
    }),
  };
  if (raw.ground !== undefined) team.ground = str(raw.ground, `${path}.ground`, 28);
  if (raw.cap !== undefined) team.cap = int(raw.cap, `${path}.cap`, 500, 150000);
  if (raw.president !== undefined) team.president = str(raw.president, `${path}.president`, 40);
  if (raw.rep !== undefined) team.rep = int(raw.rep, `${path}.rep`, 1, 10000);
  return team;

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
    if (v.teams !== undefined) league.teams = list(v.teams, `${p}.teams`, 0, 24, validateTeam);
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
    colors: list(raw.colors, `${path}.colors`, leagues.length > 0 ? 2 : 0, 200, (v, p): [string, string] => {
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
  // Hazır kulüp adları ülke içinde tekil olmalı ve engel listesindeki (gerçek) adlarla birebir aynı olamaz.
  const teamNames = leagues.flatMap((l) => (l.teams ?? []).map((t) => t.name));
  unique(teamNames, `${path}.leagues.teams`);
  if (teamNames.some((name) => nation.blockedClubs.includes(name))) fail(`${path}.leagues.teams`);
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
  // Ligi olan ülkeler başta durur (milli turnuvaya yalnızca onlar katılır); ligsizler yalnızca uyruktur.
  for (let i = 1; i < nations.length; i++) {
    if (nations[i]!.leagues.length > 0 && nations[i - 1]!.leagues.length === 0) fail(`nations[${i}]`);
  }
  // Hazır oyuncu adları hiçbir ülkenin engel listesindeki (gerçek) ad-soyadla birebir aynı olamaz.
  const blocked = new Set<string>();
  const codes = new Set<string>(nations.map((n) => n.code));
  for (const nation of nations) for (const name of nation.blockedNames) blocked.add(name);
  for (const nation of nations) {
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) {
        if (team.players.some((p) => blocked.has(`${p.first} ${p.last}`))) fail(`nations.${nation.code}.teams.${team.name}`);
        // Uyruk kodu paketteki bir ülkeyi göstermeli: bilinmeyen kod sessizce başka ülkeye çevrilmez.
        if (team.players.some((p) => p.nat !== undefined && !codes.has(p.nat))) fail(`nations.${nation.code}.teams.${team.name}.nat`);
      }
    }
  }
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
