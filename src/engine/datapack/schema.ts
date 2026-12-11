/**
 * Veri paketi: dünyanın tohumdan üretildiği ham veri (ülkeler, ad havuzları, şehirler, kulüp adı
 * kalıpları, lig şablonları). Paket düz JSON'dur; içe/dışa aktarılabilir ve burada doğrulanır.
 */

import { EngineError } from '../model/errors';

export const PACK_FORMAT = 'tdpack';
/** Paket biçimi sürümü. 2: veri sürümü, veri tarihi, kaynaklar, kalıcı oyuncu kimliği ve alan bazında doğrulama. */
export const PACK_VERSION = 2;

/**
 * Kaynak türü. Resmî açıklama (KAP bildirimi, kulüp duyurusu, federasyon kaydı) ve lisanslı veri sağlayıcı
 * doğrulanmış sayılır; basın haberi ve elle tahmin doğrulanmış sayılmaz (oyunda "tahmini" görünür).
 */
export const PACK_SOURCE_KINDS = ['kap', 'club', 'federation', 'provider', 'press', 'estimate'] as const;
export type PackSourceKind = (typeof PACK_SOURCE_KINDS)[number];
const VERIFIED_KINDS: readonly PackSourceKind[] = ['kap', 'club', 'federation', 'provider'];

export interface PackSource {
  id: string;
  name: string;
  kind: PackSourceKind;
}

/** Kaynağı ve tarihi ayrı ayrı tutulabilen oyuncu alanları. */
export const PACK_FACTS = ['name', 'born', 'nat', 'pos', 'height', 'foot', 'club'] as const;
export type PackFactField = (typeof PACK_FACTS)[number];

/** Bir alanın dayandığı kaynak (paketin `sources` listesindeki kimlik) ve verinin tarihi (YYYY-AA-GG). */
export interface PackFact {
  src: string;
  date: string;
}

export const PACK_CURRENCIES = ['EUR', 'TRY', 'USD', 'GBP'] as const;
export type PackCurrency = (typeof PACK_CURRENCIES)[number];

/**
 * Açıklanan sözleşme (KAP bildirimi ya da kulüp duyurusu). Kalemler ayrı ayrı girilir; açıklanmayan kalem
 * boş bırakılır. Tutarlar yıllıktır (imza parası tek seferlik), açıklandığı para biriminde ve açıklandığı
 * gibi net ya da brüt yazılır; oyun bunları kendi para birimine yalnızca brüt ve kur biliniyorsa çevirir.
 */
export interface PackDeal {
  /** Yıllık garanti ücret. */
  wage?: number;
  /** İmza parası (tek seferlik). */
  signing?: number;
  /** Yıllık azami bonus (maç başı, başarı primi vb. toplamı). */
  bonus?: number;
  cur: PackCurrency;
  /** Tutarlar net mi (true) brüt mü (false). */
  net: boolean;
  /** Sözleşmenin bittiği sezonun yılı (30 Haziran). */
  until?: number;
  /** Uzatma opsiyonu (yıl). */
  option?: number;
  src: string;
  date: string;
}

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
  /** Paket sürümleri arasında değişmeyen kimlik. Verilmezse uyruk, ad ve doğum yılından türetilir. */
  id?: string;
  /** Kaynağı gösterilen alanlar; burada olmayan her alan tahmindir. */
  facts?: Partial<Record<PackFactField, PackFact>>;
  /** Açıklanan sözleşme. */
  deal?: PackDeal;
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
  /** Puan eşitliğinde ikili averaj (aralarındaki maçlar) genel averajdan önce gelir. Verilmezse genel averaj. */
  h2h?: boolean;
  /** Yükselme play-off'u: son yükselme yeri için oynayan kulüp sayısı (0 ya da 4). Verilmezse play-off yoktur. */
  playoff?: number;
  /** Sezona göre değişen kurallar: `from` sezonundan (başlangıç yılı) itibaren geçerlidir. */
  changes?: PackLeagueChange[];
  /** Hazır kulüpler, güçlüden zayıfa; `clubs` sayısından azsa kalan kulüpler kalıptan üretilir. */
  teams?: PackTeam[];
}

/** Bir ligin belli bir sezondan itibaren değişen kuralları (verilmeyen alan önceki değerini korur). */
export interface PackLeagueChange {
  from: number;
  promoted?: number;
  relegated?: number;
  h2h?: boolean;
  playoff?: number;
  yellowLimit?: number;
  subs?: number;
  bench?: number;
}

/** Ligin bir sezonda geçerli kuralları (paketten çözülür; puanlama ve varsayılanlar motorda eklenir). */
export interface PackSeasonRules {
  promoted: number;
  relegated: number;
  h2h: boolean;
  playoff: number;
  yellowLimit?: number;
  subs?: number;
  bench?: number;
}

/** Ligin `season` sezonundaki kuralları: temel değerlerin üstüne, o sezona kadar başlamış değişiklikler sırayla işlenir. */
export function leagueSeasonRules(league: Omit<PackLeague, 'teams'>, season: number): PackSeasonRules {
  const out: PackSeasonRules = { promoted: league.promoted, relegated: league.relegated, h2h: league.h2h === true, playoff: league.playoff ?? 0 };
  for (const change of league.changes ?? []) {
    if (change.from > season) continue;
    if (change.promoted !== undefined) out.promoted = change.promoted;
    if (change.relegated !== undefined) out.relegated = change.relegated;
    if (change.h2h !== undefined) out.h2h = change.h2h;
    if (change.playoff !== undefined) out.playoff = change.playoff;
    if (change.yellowLimit !== undefined) out.yellowLimit = change.yellowLimit;
    if (change.subs !== undefined) out.subs = change.subs;
    if (change.bench !== undefined) out.bench = change.bench;
  }
  return out;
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
  /** Verinin sürümü (ör. "2026.12") ve derlendiği gün (YYYY-AA-GG). Kariyer başlarken kayda yazılır. */
  dataVersion?: string;
  dataDate?: string;
  sources?: PackSource[];
  /** Veri tarihindeki kurlar: 1 avro kaç birim (TRY, USD, GBP). Oyunun para birimi avrodur. */
  rates?: Partial<Record<PackCurrency, number>>;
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
const KEY = /^[a-z0-9][a-z0-9:._-]*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isoDate(value: unknown, path: string): string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) fail(path);
  return value;
}

function fact(raw: unknown, path: string): PackFact {
  if (!isRecord(raw)) fail(path);
  return { src: str(raw.src, `${path}.src`, 24), date: isoDate(raw.date, `${path}.date`) };
}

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
      if (v.id !== undefined) {
        player.id = str(v.id, `${p}.id`, 48);
        if (!KEY.test(player.id)) fail(`${p}.id`);
      }
      if (v.facts !== undefined) {
        if (!isRecord(v.facts)) fail(`${p}.facts`);
        const facts: Partial<Record<PackFactField, PackFact>> = {};
        for (const field of Object.keys(v.facts)) {
          if (!(PACK_FACTS as readonly string[]).includes(field)) fail(`${p}.facts.${field}`);
          facts[field as PackFactField] = fact(v.facts[field], `${p}.facts.${field}`);
        }
        player.facts = facts;
      }
      if (v.deal !== undefined) {
        const d = v.deal;
        if (!isRecord(d)) fail(`${p}.deal`);
        if (typeof d.cur !== 'string' || !(PACK_CURRENCIES as readonly string[]).includes(d.cur)) fail(`${p}.deal.cur`);
        if (typeof d.net !== 'boolean') fail(`${p}.deal.net`);
        const deal: PackDeal = { cur: d.cur as PackCurrency, net: d.net, ...fact(d, `${p}.deal`) };
        if (d.wage !== undefined) deal.wage = num(d.wage, `${p}.deal.wage`, 0, 1e12);
        if (d.signing !== undefined) deal.signing = num(d.signing, `${p}.deal.signing`, 0, 1e12);
        if (d.bonus !== undefined) deal.bonus = num(d.bonus, `${p}.deal.bonus`, 0, 1e12);
        if (d.until !== undefined) deal.until = int(d.until, `${p}.deal.until`, 1900, 2100);
        if (d.option !== undefined) deal.option = int(d.option, `${p}.deal.option`, 1, 5);
        player.deal = deal;
      }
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
    if (v.h2h !== undefined) {
      if (typeof v.h2h !== 'boolean') fail(`${p}.h2h`);
      league.h2h = v.h2h;
    }
    if (v.playoff !== undefined) league.playoff = int(v.playoff, `${p}.playoff`, 0, 4);
    if (v.changes !== undefined) {
      league.changes = list(v.changes, `${p}.changes`, 0, 20, (c, cp): PackLeagueChange => {
        if (!isRecord(c)) fail(cp);
        const change: PackLeagueChange = { from: int(c.from, `${cp}.from`, 1900, 2200) };
        if (c.promoted !== undefined) change.promoted = int(c.promoted, `${cp}.promoted`, 0, 6);
        if (c.relegated !== undefined) change.relegated = int(c.relegated, `${cp}.relegated`, 0, 6);
        if (c.h2h !== undefined) {
          if (typeof c.h2h !== 'boolean') fail(`${cp}.h2h`);
          change.h2h = c.h2h;
        }
        if (c.playoff !== undefined) change.playoff = int(c.playoff, `${cp}.playoff`, 0, 4);
        if (c.yellowLimit !== undefined) change.yellowLimit = int(c.yellowLimit, `${cp}.yellowLimit`, 2, 10);
        if (c.subs !== undefined) change.subs = int(c.subs, `${cp}.subs`, 3, 5);
        if (c.bench !== undefined) change.bench = int(c.bench, `${cp}.bench`, 7, 12);
        return change;
      });
      // Değişiklikler sezon sırasıyla okunur.
      for (let c = 1; c < league.changes.length; c++) if (league.changes[c]!.from <= league.changes[c - 1]!.from) fail(`${p}.changes[${c}].from`);
    }
    if (v.teams !== undefined) league.teams = list(v.teams, `${p}.teams`, 0, 24, validateTeam);
    return league;
  });
  // Kurallar her sezon için ayrı ayrı tutarlı olmalı: temel düzen ve her değişikliğin başladığı sezon denetlenir.
  const seasons = new Set<number>([0]);
  for (const league of leagues) for (const change of league.changes ?? []) seasons.add(change.from);
  for (const season of seasons) {
    const rules = leagues.map((l) => leagueSeasonRules(l, season));
    for (let i = 0; i < leagues.length; i++) {
      const p = `${path}.leagues[${i}]`;
      const r = rules[i]!;
      const below = rules[i + 1];
      // Komşu kademelerde düşen ve çıkan sayısı eşleşmeli; en alt kademeden düşme, en üstten çıkma olmaz.
      if (i === 0 && r.promoted !== 0) fail(`${p}.promoted`);
      if (below ? r.relegated !== below.promoted : r.relegated !== 0) fail(`${p}.relegated`);
      if (r.promoted + r.relegated >= leagues[i]!.clubs) fail(`${p}.relegated`);
      // Play-off dört kulüple oynanır: son yükselme yeri onundur; play-off sıraları düşme hattıyla çakışamaz.
      if (r.playoff !== 0 && r.playoff !== 4) fail(`${p}.playoff`);
      if (r.playoff > 0 && (r.promoted < 1 || r.promoted - 1 + r.playoff + r.relegated > leagues[i]!.clubs)) fail(`${p}.playoff`);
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
  const pack: DataPack = { format: PACK_FORMAT, version, id: str(raw.id, 'id', 40), name: str(raw.name, 'name'), nations };
  if (raw.dataVersion !== undefined) pack.dataVersion = str(raw.dataVersion, 'dataVersion', 24);
  if (raw.dataDate !== undefined) pack.dataDate = isoDate(raw.dataDate, 'dataDate');
  if (raw.sources !== undefined) {
    pack.sources = list(raw.sources, 'sources', 0, 64, (v, p): PackSource => {
      if (!isRecord(v)) fail(p);
      if (typeof v.kind !== 'string' || !(PACK_SOURCE_KINDS as readonly string[]).includes(v.kind)) fail(`${p}.kind`);
      const id = str(v.id, `${p}.id`, 24);
      if (!KEY.test(id)) fail(`${p}.id`);
      return { id, name: str(v.name, `${p}.name`, 80), kind: v.kind as PackSourceKind };
    });
    unique(pack.sources.map((x) => x.id), 'sources');
  }
  if (raw.rates !== undefined) {
    if (!isRecord(raw.rates)) fail('rates');
    const rates: Partial<Record<PackCurrency, number>> = {};
    for (const cur of Object.keys(raw.rates)) {
      if (cur === 'EUR' || !(PACK_CURRENCIES as readonly string[]).includes(cur)) fail(`rates.${cur}`);
      rates[cur as PackCurrency] = num(raw.rates[cur], `rates.${cur}`, 0.0001, 1e6);
    }
    pack.rates = rates;
  }
  // Her kaynak göstergesi paketin kaynak listesinde olmalı; verilen kalıcı kimlikler tekil olmalı.
  const known = new Set<string>((pack.sources ?? []).map((x) => x.id));
  const ids = new Set<string>();
  for (const nation of nations) {
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) {
        for (const p of team.players) {
          const where = `nations.${nation.code}.teams.${team.name}.${p.first} ${p.last}`;
          if (p.id !== undefined) {
            if (ids.has(p.id)) fail(`${where}.id`);
            ids.add(p.id);
          }
          for (const f of Object.values(p.facts ?? {})) if (!known.has(f.src)) fail(`${where}.facts`);
          if (p.deal && !known.has(p.deal.src)) fail(`${where}.deal`);
        }
      }
    }
  }
  return pack;
}

// ---------------------------------------------------------------------------------------------
// Veri kimliği, doğrulama durumu ve kapsam
// ---------------------------------------------------------------------------------------------

export interface PackDataInfo {
  version: string;
  date: string;
}

/**
 * Kariyer boyunca sabit kalması gereken ülke kuralları: ekonomi ölçeği, yabancı sınırı ve lig düzeni
 * (takım sayısı, çıkan/düşen, maç günü). Yerleşik paketle başlayan kariyer bunları kayda yazar; paket sonradan
 * güncellense de süren kariyer başladığı kurallarla oynanır.
 */
export interface PackRules {
  code: string;
  wealth: number;
  foreignLimit: number;
  leagues: Omit<PackLeague, 'teams'>[];
}

export function packRules(pack: DataPack): PackRules[] {
  return pack.nations.map((n) => ({
    code: n.code, wealth: n.wealth, foreignLimit: n.foreignLimit,
    leagues: n.leagues.map((l) => {
      const out: Omit<PackLeague, 'teams'> = {
        name: l.name, short: l.short, clubs: l.clubs, promoted: l.promoted, relegated: l.relegated, weekday: l.weekday, repTop: l.repTop,
        repBottom: l.repBottom,
      };
      if (l.h2h !== undefined) out.h2h = l.h2h;
      if (l.playoff !== undefined) out.playoff = l.playoff;
      if (l.changes !== undefined) out.changes = l.changes.map((c) => ({ ...c }));
      return out;
    }),
  }));
}

const frozenCache = new WeakMap<DataPack, WeakMap<PackRules[], DataPack>>();

/**
 * Güncel paketin, kayıttaki kurallarla okunan hali: ülke sırası ve kurallar kayıttan, ad havuzları ve hazır
 * kulüp künyeleri güncel paketten gelir. Güncel pakette artık olmayan ülke, ilk ülkenin ad havuzunu kullanır.
 */
export function withRules(live: DataPack, rules: PackRules[]): DataPack {
  let perLive = frozenCache.get(live);
  if (!perLive) frozenCache.set(live, (perLive = new WeakMap()));
  const cached = perLive.get(rules);
  if (cached) return cached;
  const byCode = new Map(live.nations.map((n) => [n.code, n] as const));
  const nations = rules.map((r) => {
    const base = byCode.get(r.code);
    const from = base ?? live.nations[0]!;
    return {
      ...from, code: r.code, name: base ? base.name : r.code, wealth: r.wealth, foreignLimit: r.foreignLimit,
      leagues: r.leagues.map((l) => {
        const teams = base?.leagues.find((x) => x.name === l.name)?.teams;
        return teams ? { ...l, teams } : { ...l };
      }),
    };
  });
  const frozen: DataPack = { ...live, nations };
  perLive.set(rules, frozen);
  return frozen;
}

/** Paketin veri sürümü ve tarihi; verilmemişse biçim sürümü ve boş tarih. */
export function packDataInfo(pack: DataPack): PackDataInfo {
  return { version: pack.dataVersion ?? `v${pack.version}`, date: pack.dataDate ?? '' };
}

export function packSource(pack: DataPack, id: string): PackSource | null {
  return pack.sources?.find((x) => x.id === id) ?? null;
}

/** Kaynak doğrulanmış sayılır mı? (Resmî açıklama ya da lisanslı sağlayıcı.) */
export function isVerifiedSource(pack: DataPack, id: string): boolean {
  const source = packSource(pack, id);
  return source !== null && VERIFIED_KINDS.includes(source.kind);
}

const FOLD: Record<string, string> = {
  ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e', è: 'e', ê: 'e', ë: 'e', á: 'a', à: 'a', ä: 'a',
  ã: 'a', å: 'a', í: 'i', ì: 'i', ï: 'i', ó: 'o', ò: 'o', ô: 'o', õ: 'o', ø: 'o', ú: 'u', ù: 'u', ñ: 'n', ß: 'ss', ć: 'c', č: 'c',
  š: 's', ž: 'z', ł: 'l', đ: 'd', ý: 'y', ř: 'r', ě: 'e', ń: 'n', ś: 's', ź: 'z', ż: 'z', ă: 'a', ș: 's', ț: 't', æ: 'ae', œ: 'oe',
};

function slug(text: string): string {
  let out = '';
  // "İ" küçültülünce birleşik nokta bırakır; önce düz "i" yapılır.
  for (const ch of text.replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase()) {
    const c = FOLD[ch] ?? ch;
    if (/^[a-z0-9]+$/.test(c)) out += c;
    else if (out.length > 0 && !out.endsWith('-')) out += '-';
  }
  return out.replace(/-+$/, '') || 'x';
}

const keyCache = new WeakMap<DataPack, Map<PackSquadPlayer, string>>();

/**
 * Paketteki her hazır oyuncunun kalıcı kimliği. Pakette `id` verilmişse odur; verilmemişse uyruk, ad-soyad ve
 * doğum yılından türetilir (kulüp kimliğe girmez: oyuncu sonraki veri sürümünde kulüp değiştirse de aynı kalır).
 * Türetilen kimlik çakışırsa paket sırasına göre sonradan gelene "~2", "~3" eklenir.
 */
export function packKeys(pack: DataPack): Map<PackSquadPlayer, string> {
  const cached = keyCache.get(pack);
  if (cached) return cached;
  const keys = new Map<PackSquadPlayer, string>();
  const taken = new Set<string>();
  const each = (visit: (nation: PackNation, p: PackSquadPlayer) => void) => {
    for (const nation of pack.nations) for (const league of nation.leagues) for (const team of league.teams ?? []) for (const p of team.players) visit(nation, p);
  };
  each((_, p) => {
    if (p.id !== undefined) {
      keys.set(p, p.id);
      taken.add(p.id);
    }
  });
  each((nation, p) => {
    if (p.id !== undefined) return;
    const base = `${(p.nat ?? nation.code).toLowerCase()}:${slug(p.first)}-${slug(p.last)}:${p.born ?? 0}`;
    let key = base;
    for (let n = 2; taken.has(key); n++) key = `${base}~${n}`;
    keys.set(p, key);
    taken.add(key);
  });
  keyCache.set(pack, keys);
  return keys;
}

export interface PackCoverage {
  version: string;
  date: string;
  sources: number;
  /** Hazır (adlı) oyuncu sayısı. */
  players: number;
  /** Pakette açık kimliği olanlar (kalanların kimliği türetilir). */
  withId: number;
  /** Alan bazında doğrulanmış kayıt sayısı (`PACK_FACTS` sırasıyla). */
  verified: number[];
  /** Kaynak gösterilmiş ama doğrulanmış sayılmayan (basın, tahmin) kayıt sayısı, aynı sırayla. */
  sourced: number[];
  /** Açıklanan sözleşmesi olan oyuncular: doğrulanmış ve doğrulanmamış. */
  deals: number;
  dealsUnverified: number;
  /** Doğrulanmış alanların, tüm oyuncu × alan hücrelerine oranı (%). */
  verifiedPct: number;
}

/** Paketin veri kapsamı: hangi alanın kaç oyuncuda doğrulandığı. Teslim raporu ve paket ekranı bunu gösterir. */
export function packCoverage(pack: DataPack): PackCoverage {
  const info = packDataInfo(pack);
  const verified = PACK_FACTS.map(() => 0);
  const sourced = PACK_FACTS.map(() => 0);
  let players = 0;
  let withId = 0;
  let deals = 0;
  let dealsUnverified = 0;
  for (const nation of pack.nations) {
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) {
        for (const p of team.players) {
          players++;
          if (p.id !== undefined) withId++;
          PACK_FACTS.forEach((field, index) => {
            const f = p.facts?.[field];
            if (!f) return;
            if (isVerifiedSource(pack, f.src)) verified[index]!++;
            else sourced[index]!++;
          });
          if (p.deal) {
            if (isVerifiedSource(pack, p.deal.src)) deals++;
            else dealsUnverified++;
          }
        }
      }
    }
  }
  const cells = players * PACK_FACTS.length;
  const hit = verified.reduce((a, b) => a + b, 0);
  return {
    version: info.version, date: info.date, sources: pack.sources?.length ?? 0, players, withId, verified, sourced, deals,
    dealsUnverified, verifiedPct: cells > 0 ? Math.round((hit / cells) * 1000) / 10 : 0,
  };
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
