/**
 * Başlangıç sezonunun (2026/27) yarışma kuralları ve künyeleri (V4 / D9.1). Her satır oyunun uyguladığı bir kuralı,
 * gerçek kuralın değerini, kaynağını (nötr kaynak kimliği), kaynağın okunduğu günü ve kuralın geçerli olduğu sezonu
 * taşır. Kaynağa bağlanamayan kural "tahmin"dir (oyun varsayımı); kaynaklı kuralın oyundaki karşılığı gerçeğinden
 * farklıysa bu açıkça "basitleştirildi" diye işaretlenir. Metin yoktur: değerler sayıdır, açıklamayı arayüz verir.
 *
 * Kaynak bağlantıları depoda tutulmaz (gerçek yarışma adları geçer); kimlik → bağlantı listesi V4.1 taslak raporundadır.
 * Kaynak türleri veri paketindekiyle aynıdır (`PackSourceKind`): buradaki bütün kaynaklar ansiklopedi düzeyindedir
 * (`press`), resmî yönetmelik metni okunamadı. Paketteki lig kurallarında olduğu gibi ansiklopedi kaynağı "kaynaklı"
 * sayılır ama "resmî" sayılmaz.
 *
 * Yarışma kodları oyunun adlarıdır: `contA` / `contB` / `contC` üst, orta, alt kıta kupası; `cup:<ülke>` ulusal kupa;
 * `league:<ülke>:<kademe>` lig. Ülke kodları paketteki kodlardır.
 */

import { BALANCE } from '../balance';
import type { PackSourceKind } from '../datapack/schema';
import { regionOf } from './regions';

/**
 * Doğrulama durumu kodları, veri paketindekilerle aynı (`datapack/schema` `RULE_SOURCED`, `RULE_GUESS`; eşitliği test
 * korur). Paket şeması ağır bir modül olduğu için (bu modül maç günü yolundan da okunur) burada yeniden tanımlıdır.
 */
export const RULE_SOURCED = 0;
export const RULE_GUESS = 1;

/** Kuralların ait olduğu sezon (başlangıç yılı). */
export const RULE_SEASON = 2026;

export interface RuleSource {
  /** Nötr kaynak kimliği (gerçek ad içermez). */
  id: string;
  kind: PackSourceKind;
  /** Kaynağın okunduğu gün (YYYY-AA-GG). */
  read: string;
}

/** Okunan kaynaklar. Bağlantılar taslak rapordadır (`docs` dışı); burada yalnızca kimlik, tür ve okuma günü durur. */
export const RULE_SOURCES: readonly RuleSource[] = [
  { id: 'ans-k1-2627', kind: 'press', read: '2026-12-14' },
  { id: 'ans-k1-lig-2627', kind: 'press', read: '2026-12-14' },
  { id: 'ans-k2-2627', kind: 'press', read: '2026-12-14' },
  { id: 'ans-k3-2627', kind: 'press', read: '2026-12-14' },
  { id: 'ans-yetisme-k', kind: 'press', read: '2026-12-14' },
  { id: 'ans-yetisme-eng', kind: 'press', read: '2026-12-14' },
  { id: 'ans-lig-eng', kind: 'press', read: '2026-12-14' },
  { id: 'ans-kupa-tur-2627', kind: 'press', read: '2026-12-14' },
];

/**
 * Kural aileleri (D9.1'in saydığı başlıklar): katılım, kura / seri başı, puan eşitliği, tescil / liste büyüklüğü,
 * yabancı ve yetişmiş oyuncu kotası, kart ve ceza, sonraki sezona geçiş; ayrıca biçim ve takvim.
 */
export const RULE_FAMILIES = ['format', 'access', 'draw', 'tie', 'list', 'quota', 'cards', 'next', 'calendar'] as const;
export type RuleFamily = (typeof RULE_FAMILIES)[number];

/** Gerçek kuralla oyundaki uygulamanın ilişkisi: 0 aynı, 1 bilerek basitleştirildi, 2 bilinmiyor (kural tahmin). */
export const RULE_SAME = 0;
export const RULE_SIMPLIFIED = 1;
export const RULE_UNKNOWN = 2;

export interface RuleFact {
  /** Yarışma kodu (bkz. modül açıklaması). */
  target: string;
  family: RuleFamily;
  /** Gerçek kuralın sayısal değerleri (kaynakta okunan; tahminde boş). Anahtarların anlamı `RULE_VALUE_KEYS` içindedir. */
  real: Record<string, number>;
  /** Kaynak kimliği (`RULE_SOURCES`); tahminde null. */
  src: string | null;
  /** Kuralın geçerli olduğu sezon. */
  season: number;
  /** `RULE_SOURCED` kaynaklı, `RULE_GUESS` tahmin. */
  status: number;
  /** `RULE_SAME`, `RULE_SIMPLIFIED` ya da `RULE_UNKNOWN`. */
  game: number;
}

const S = RULE_SEASON;
const fact = (target: string, family: RuleFamily, real: Record<string, number>, src: string | null, game: number): RuleFact => ({
  target, family, real, src, season: S, status: src ? RULE_SOURCED : RULE_GUESS, game: src ? game : RULE_UNKNOWN,
});

/** Kıta kupası listesi (A listesi): en çok oyuncu, yerel yetişmiş en az, bunun kulüpte yetişmiş en az payı. */
const CONT_LIST = { max: 25, local: 8, club: 4 };

/**
 * Kural tablosu. Değer anahtarları:
 * - format: `teams` lig aşaması takımı, `matches` takım başına maç, `pots` torba, `top` son 16'ya doğrudan çıkan,
 *   `playoff` eleme play-off'u oynayan; ulusal kupada `legs` tur başına maç (1), `semiLegs` yarı final maç sayısı.
 * - access: `direct` lig aşamasına doğrudan giren, `poWinners` play-off kazananı, `fromUpper` üst kupadan düşen,
 *   `qualRounds` ön eleme turu sayısı (play-off dahil).
 * - draw: `pots`, `perPot` her torbadan rakip, `homeAway` torba başına bir iç bir dış saha (1).
 * - tie: `criteria` gerçek zincirdeki ölçüt sayısı, `game` oyunun zincirindeki ölçüt sayısı.
 * - list / quota: `max` liste üst sınırı, `local` yetişmiş en az, `club` kulüpte yetişmiş en az, `years` yetişme süresi
 *   (yıl), `from` / `to` yetişme yaş aralığı, `under` liste dışı serbest yaş sınırı.
 * - next: `holderTo` unvan sahibinin ertesi sezon girdiği kupa (0 üst, 1 orta), `cupWinnerTo` ulusal kupa şampiyonunun
 *   kıta kupası yeri (1 orta kupa play-off'u).
 * - calendar: ön eleme turlarının ilk maç ayı ve günü (`q1m`, `q1d`, …, `pom`, `pod`).
 */
export const RULE_FACTS: readonly RuleFact[] = [
  // Üst kıta kupası.
  fact('contA', 'format', { teams: 36, matches: 8, pots: 4, top: 8, playoff: 16 }, 'ans-k1-lig-2627', RULE_SAME),
  fact('contA', 'access', { direct: 29, poWinners: 7, qualRounds: 4 }, 'ans-k1-2627', RULE_SIMPLIFIED),
  fact('contA', 'draw', { pots: 4, perPot: 2, homeAway: 1 }, 'ans-k1-lig-2627', RULE_SIMPLIFIED),
  fact('contA', 'tie', { criteria: 10, game: 3 }, 'ans-k1-lig-2627', RULE_SIMPLIFIED),
  fact('contA', 'list', CONT_LIST, 'ans-yetisme-k', RULE_SAME),
  fact('contA', 'quota', { local: 8, club: 4, years: 3, from: 15, to: 21 }, 'ans-yetisme-k', RULE_SIMPLIFIED),
  fact('contA', 'cards', {}, null, RULE_UNKNOWN),
  fact('contA', 'next', { holderTo: 0 }, 'ans-k1-2627', RULE_SAME),
  fact('contA', 'calendar', { q1m: 7, q1d: 7, q2m: 7, q2d: 21, q3m: 8, q3d: 4, pom: 8, pod: 18 }, 'ans-k1-2627', RULE_SAME),
  // Orta kıta kupası.
  fact('contB', 'format', { teams: 36, top: 8, playoff: 16 }, 'ans-k2-2627', RULE_SAME),
  fact('contB', 'access', { direct: 13, poWinners: 12, fromUpper: 11, qualRounds: 4 }, 'ans-k2-2627', RULE_SIMPLIFIED),
  fact('contB', 'draw', {}, null, RULE_UNKNOWN),
  fact('contB', 'tie', {}, null, RULE_UNKNOWN),
  fact('contB', 'list', CONT_LIST, 'ans-yetisme-k', RULE_SAME),
  fact('contB', 'quota', { local: 8, club: 4, years: 3, from: 15, to: 21 }, 'ans-yetisme-k', RULE_SIMPLIFIED),
  fact('contB', 'cards', {}, null, RULE_UNKNOWN),
  fact('contB', 'next', { holderTo: 0 }, 'ans-k1-2627', RULE_SAME),
  fact('contB', 'calendar', { q1m: 7, q1d: 9, q2m: 7, q2d: 23, q3m: 8, q3d: 6, pom: 8, pod: 20 }, 'ans-k2-2627', RULE_SAME),
  // Alt kıta kupası.
  fact('contC', 'format', { teams: 36, top: 8, playoff: 16 }, 'ans-k3-2627', RULE_SAME),
  fact('contC', 'access', { direct: 0, poWinners: 24, fromUpper: 12, qualRounds: 4 }, 'ans-k3-2627', RULE_SIMPLIFIED),
  fact('contC', 'draw', {}, null, RULE_UNKNOWN),
  fact('contC', 'tie', {}, null, RULE_UNKNOWN),
  fact('contC', 'list', CONT_LIST, 'ans-yetisme-k', RULE_SAME),
  fact('contC', 'quota', { local: 8, club: 4, years: 3, from: 15, to: 21 }, 'ans-yetisme-k', RULE_SIMPLIFIED),
  fact('contC', 'cards', {}, null, RULE_UNKNOWN),
  fact('contC', 'next', { holderTo: 1 }, 'ans-k3-2627', RULE_SAME),
  fact('contC', 'calendar', { q1m: 7, q1d: 9, q2m: 7, q2d: 23, q3m: 8, q3d: 6, pom: 8, pod: 20 }, 'ans-k3-2627', RULE_SIMPLIFIED),
  // Türkiye ulusal kupası.
  fact('cup:TUR', 'format', { legs: 1, semiLegs: 2 }, 'ans-kupa-tur-2627', RULE_SIMPLIFIED),
  fact('cup:TUR', 'next', { cupWinnerTo: 1 }, 'ans-kupa-tur-2627', RULE_SIMPLIFIED),
  // İngiltere birinci ligi: 25 kişilik liste (21 yaş üstü), en az 8 yetişmiş; 21 yaş altı liste dışı.
  fact('league:ENG:1', 'list', { max: 25, local: 8, club: 0, under: 21 }, 'ans-lig-eng', RULE_SAME),
  fact('league:ENG:1', 'quota', { local: 8, years: 3, to: 21 }, 'ans-yetisme-eng', RULE_SIMPLIFIED),
];

/** Kuralın künyesi; tabloda yoksa null (kural tahmindir). */
export function ruleFact(target: string, family: RuleFamily): RuleFact | null {
  // Kural tablosu sabittir: (hedef, aile) araması bir kez yapılır (günlük kayıt eşitlemesi her kulüp için sorar).
  let byFamily = factIndex.get(target);
  if (byFamily === undefined) {
    byFamily = new Map();
    factIndex.set(target, byFamily);
  }
  let hit = byFamily.get(family);
  if (hit === undefined) {
    hit = RULE_FACTS.find((f) => f.target === target && f.family === family) ?? null;
    byFamily.set(family, hit);
  }
  return hit;
}

const factIndex = new Map<string, Map<string, RuleFact | null>>();

/** Hata ayıklama (testler): belleksiz arama. */
export function ruleFactUncached(target: string, family: RuleFamily): RuleFact | null {
  return RULE_FACTS.find((f) => f.target === target && f.family === family) ?? null;
}

export function ruleSource(id: string | null): RuleSource | null {
  return id === null ? null : (RULE_SOURCES.find((s) => s.id === id) ?? null);
}

/**
 * Kayıt listesi kuralı (yetişmiş oyuncu kotasıyla): en çok `max` oyuncu, en az `local` yerel yetişmiş yer; bu yerlerin
 * en az `club` tanesi kulüpte yetişmiş oyuncuya ayrılır (yani federasyonda yetişmiş en çok `local − club` yer tutar).
 * `local` 0 ise kota yoktur.
 */
export interface ListRule {
  max: number;
  local: number;
  club: number;
  /** Kural kaynaklı mı (`RULE_SOURCED`) yoksa oyun varsayımı mı. */
  status: number;
}

/** Kıta kupası listesinin kuralı: üç Avrupa kupasında aynı; Avrupa dışı kupalarda yetişmiş oyuncu şartı yoktur (`cup` verilmezse Avrupa). */
export function contListRule(cup?: { kind: number; nation: number }): ListRule {
  if (cup && regionOf(cup)) return REGION_LIST;
  // Kural nesnesi okunur (çağıranlar değiştirmez): her çağrıda yeniden kurulmaz.
  if (contRule === null) {
    const f = ruleFact('contA', 'list')!;
    contRule = { max: f.real.max!, local: f.real.local!, club: f.real.club!, status: f.status };
  }
  return contRule;
}

let contRule: ListRule | null = null;
const REGION_LIST: ListRule = { max: BALANCE.cup.listSizeRegion, local: 0, club: 0, status: RULE_GUESS };
const leagueRules = new Map<string, Map<number, ListRule | null>>();

/** Ligin kayıt listesi kuralı; ligde liste modellenmiyorsa (kaynağı olan kural yoksa) null. */
export function leagueListRule(nationCode: string, tier: number): ListRule | null {
  let byTier = leagueRules.get(nationCode);
  if (byTier === undefined) {
    byTier = new Map();
    leagueRules.set(nationCode, byTier);
  }
  let hit = byTier.get(tier);
  if (hit === undefined) {
    const f = ruleFact(`league:${nationCode}:${tier}`, 'list');
    hit = !f || f.status !== RULE_SOURCED ? null : { max: f.real.max!, local: f.real.local!, club: f.real.club!, status: f.status };
    byTier.set(tier, hit);
  }
  return hit;
}
