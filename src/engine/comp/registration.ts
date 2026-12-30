/**
 * Yarışma başına oynama hakkı (V4.1 / A1.2) ve yetişmiş oyuncu kuralı (D9.1). Anlaşma, kulübe katılma ve oynama hakkı
 * ayrı tarihlerdir (`PlannedMove.agreed` / `join` / `eligible`); oynama hakkı da yarışmaya göre ayrıdır:
 *
 * - lig (kapsam 0): federasyon tescili (`Player.eligible`) ve ligin kayıt listesi kuralı varsa listede olmak
 *   (`Club.lg`; ör. 25 kişilik, en az 8 yetişmiş oyunculu liste). Liste transfer dönemlerinde değişir.
 * - ulusal kupa (kapsam 1): yalnızca federasyon tescili. Lig listesi kupada aranmaz (gerçekte de lig listesi ligindir).
 * - kıta kupası (kapsam 2): federasyon tescili ve kıta listesi (`Club.euro`; 25 kişi, en az 8 yerel yetişmiş, bunların
 *   en az 4'ü kulüpte yetişmiş). Liste kapandıktan sonra gelen oyuncu ligde oynar ama kıta kupasında sonraki liste
 *   dönemine kadar oynayamaz.
 *
 * Maç günü seçimi (`world/lookup.ts` `canPlay`), YZ ilk 11 seçimi ve kullanıcı ekranları (`views/eligibility.ts`)
 * aynı fonksiyonları okur. Bu modül `world/lookup.ts` tarafından içe aktarılır: döngü olmasın diye kadro aramasını
 * kendisi yapmaz (oyuncu listesi çağıran taraftan gelir).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { daysInMonth as daysInMonth_i, fromYmd as fromYmd_i, toYmd as toYmd_i, type Day } from '../core/gameDate';
import type { Club, ClubId, Cup, GameState, Player, PlayerId } from '../model/state';
import { contListRule as contListRule_i, leagueListRule as leagueListRule_i, ruleFact as ruleFact_i, type ListRule } from './ruleBook';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const daysInMonth = daysInMonth_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const contListRule = contListRule_i;
const leagueListRule = leagueListRule_i;
const ruleFact = ruleFact_i;

/** Kapsamlar: lig, ulusal kupa, kıta kupası (`susp` dizisiyle aynı sıra). */
export const REG_LEAGUE = 0;
export const REG_CUP = 1;
export const REG_CONT = 2;

/**
 * Kayıt nedenleri (oyuncu listede değilse): `*Off` liste açık ve yer var; `*Full` liste açık ama dolu; `*Local` liste
 * açık, yer var ama yetişmiş oyuncu kotası izin vermiyor; `*Closed` liste kapalı; `euroLate` liste kapandıktan sonra
 * kulübe katıldı (kayıt süresi geçti).
 */
export const REG_REASONS = ['leagueOff', 'leagueFull', 'leagueLocal', 'leagueClosed', 'euroOff', 'euroFull', 'euroLocal', 'euroLate', 'euroClosed'] as const;
export type RegReason = (typeof REG_REASONS)[number];

// --- liste dışı genç ---
/**
 * Listeye yazılmadan oynayabilen genç (kıta kupasında B listesi, lig listesinde 21 yaş altı): sezonun başladığı yıldan
 * `BALANCE.cup.listYouthAge` yıl önceki 1 Ocak'ta ya da sonra doğmuş oyuncu (2026/27: 1 Ocak 2005 ve sonrası).
 * Sınır sezon boyunca değişmez; gerçek kuraldaki "kulüpte iki yıl" koşulu oyunda aranmaz (tahmin).
 */
export function isListYouth(state: GameState, player: Pick<Player, 'birth'>): boolean {
  return player.birth >= youthBound(state.season, BALANCE.cup.listYouthAge);
}

/** Genç sınırının günü: aynı (sezon, yaş) için bir kez hesaplanır (kadro başına binlerce kez sorulur; saf önbellek). */
let boundSeason = Number.NaN;
let boundAge = Number.NaN;
let boundDay = 0;

function youthBound(season: number, age: number): Day {
  if (season !== boundSeason || age !== boundAge) {
    boundDay = fromYmd(season - age, 1, 1);
    boundSeason = season;
    boundAge = age;
  }
  return boundDay;
}

// --- kıta listesi ---
/** Kulübün bu sezon oynadığı kıta kupası; yoksa undefined (ön elemede düşen kulüpte sonuncusu). */
export function contCupOf(state: GameState, club: ClubId): Cup | undefined {
  let found: Cup | undefined;
  for (const cup of state.cups) if (cup.nation < 0 && cup.clubs.includes(club)) found = cup;
  return found;
}

/** Kıta listesi değişikliğe açık mı: lig aşamasının ilk maçı oynanana kadar ve transfer dönemi açıkken. */
export function euroListOpen(state: GameState, club: Club): boolean {
  const cup = contCupOf(state, club.id);
  if (!cup) return false;
  if (state.transfers.window !== 0) return true;
  for (const f of state.fixtures) if (f.cup === cup.id && f.round >= 1 && f.played) return false;
  return true;
}

/** Hata ayıklama: hızlı yolun cevabı `euroListOpen` ile karşılaştırılır (testler açar; üretimde kapalı). */
export const euroOpenAudit = { on: false, checks: 0 };

/** Bir günlük eşitlemenin kıta kupası bağlamı: kulüp → kupası ve oynanmış lig aşaması maçı olan kupalar (durum eşitleme süresince değişmez). */
export interface EuroContext {
  cupOf: Map<ClubId, Cup>;
  started: Set<number> | null;
}

export function euroContext(state: GameState): EuroContext {
  const cupOf = new Map<ClubId, Cup>();
  for (const cup of state.cups) if (cup.nation < 0) for (const id of cup.clubs) cupOf.set(id, cup);
  // Dönem açıkken liste her zaman açıktır: fikstür taranmaz.
  let started: Set<number> | null = null;
  if (state.transfers.window === 0) {
    started = new Set<number>();
    for (const f of state.fixtures) if (f.cup >= 0 && f.round >= 1 && f.played) started.add(f.cup);
  }
  return { cupOf, started };
}

/** `euroListOpen` ile aynı cevap; kupa ve fikstür taraması bağlamdan gelir. */
export function euroListOpenIn(state: GameState, club: Club, ctx: EuroContext): boolean {
  const cup = ctx.cupOf.get(club.id);
  const open = cup === undefined ? false : state.transfers.window !== 0 ? true : !ctx.started!.has(cup.id);
  if (euroOpenAudit.on) {
    euroOpenAudit.checks++;
    if (open !== euroListOpen(state, club)) throw new Error(`kıta listesi bağlamı eskidi: kulüp ${club.id}`);
  }
  return open;
}

/**
 * Listenin en son kapandığı gün; liste hiç kapanmadıysa -1. Liste lig aşamasının ilk maçı oynanınca (yaz dönemi hâlâ
 * açıksa dönem kapanınca) kilitlenir; kış döneminde yeniden açılır ve dönemle birlikte kapanır. Kapanış günleri
 * oyunun takvimidir (1 Eylül, 1 Şubat): gerçek kayıt son günleri okunamadı, tahmindir.
 */
export function euroLockDay(state: GameState, club: Club): Day {
  const cup = contCupOf(state, club.id);
  if (!cup) return -1;
  let first = -1;
  for (const f of state.fixtures) if (f.cup === cup.id && f.round >= 1 && f.played && (first < 0 || f.day < first)) first = f.day;
  if (first < 0) return -1;
  let lock = Math.max(first, fromYmd(state.season, 9, 1));
  const winter = fromYmd(state.season + 1, 2, 1);
  if (state.today >= winter) lock = Math.max(lock, winter);
  return lock;
}

// --- yetişmiş oyuncu ---
/** Yetişme düzeyi: 0 yok, 1 federasyonda (aynı ülkenin kulüplerinde) yetişmiş, 2 kulüpte yetişmiş. */
export const TRAINED_NONE = 0;
export const TRAINED_ASSOC = 1;
export const TRAINED_CLUB = 2;

export interface Trained {
  level: number;
  /** Sonuç kariyer öncesi bilinmeyen geçmişe dayanan varsayımla mı çıktı (tahmin). */
  est: boolean;
}

function birthdayIn(birth: Day, years: number): Day {
  const { year, month, day } = toYmd(birth);
  return fromYmd(year + years, month, Math.min(day, daysInMonth(year + years, month)));
}

/**
 * Doğum gününden türeyen üç gün (kural yaş aralığının başı ve sonu, 24. yaş günü): yalnızca doğum gününe ve kuralın yaşlarına
 * bağlıdır; her `trainedFor` çağrısında yeniden çevrilmek yerine doğum günü başına bir kez hesaplanır (saf önbellek). 0 =
 * hesaplanmadı değil, `birthSet` bayrağı ayrıdır (gün 0 geçerli bir gündür).
 */
const BIRTH_SHIFT = 50000;
const BIRTH_SPAN = 100000;
const birthSet = new Uint8Array(BIRTH_SPAN);
const birthStart = new Int32Array(BIRTH_SPAN);
const birthEnd = new Int32Array(BIRTH_SPAN);
const birth24 = new Int32Array(BIRTH_SPAN);
let birthFrom = Number.NaN;
let birthTo = Number.NaN;

/** Doğum gününün önbellek yuvası (üç gün hesaplanmış olarak); aralık dışı gün için -1. */
function birthSlot(birth: Day, from: number, to: number): number {
  const slot = birth + BIRTH_SHIFT;
  if (!(slot >= 0 && slot < BIRTH_SPAN) || slot !== (slot | 0)) return -1;
  if (from !== birthFrom || to !== birthTo) {
    birthSet.fill(0);
    birthFrom = from;
    birthTo = to;
  }
  if (birthSet[slot] === 0) {
    birthStart[slot] = birthdayIn(birth, from);
    birthEnd[slot] = birthdayIn(birth, to);
    birth24[slot] = birthdayIn(birth, 24);
    birthSet[slot] = 1;
  }
  return slot;
}

/** Yetişmiş oyuncu kotasının künyesi (ilk kullanımda bir kez aranır; künye nesnesi sabittir). */
let quotaFact: ReturnType<typeof ruleFact> = null;

/**
 * Oyuncu `clubId` kulübü için yetişmiş mi: `from`–`to` yaşları arasında (gerçek kural: 15–21) en az `years` yıl
 * (3) o kulüpte (kulüpte yetişmiş) ya da kulübün ülkesindeki kulüplerde (federasyonda yetişmiş) kayıtlı kalmış olmak.
 * Kariyer içindeki süre oyuncunun işlem geçmişinden (`deals`) ve kulübe katılma gününden sayılır. Kariyer başlangıcından
 * önceki geçmiş bilinmez; o dönem için varsayım (tahmin): oyuncu kendi ülkesinde yetişmiştir, kariyer başında hâlâ ilk
 * kulübündeki kendi ülkesinden 24 yaş ve altı oyuncu o kulüpte yetişmiştir.
 */
export function trainedFor(state: GameState, p: Player, clubId: ClubId): Trained {
  const level = trainedLevel(state, p, clubId);
  return { level, est: trainedEst };
}

/** Son `trainedLevel` çağrısının "tahmin" bayrağı (çağıran düzeyi döndürülenden, bayrağı buradan okur; nesne üretilmez). */
let trainedEst = false;

/**
 * `trainedFor`un nesnesiz hali (sıcak döngüler için: kadro başına her gün sorulur): düzeyi döndürür, tahmin bayrağını
 * `trainedEst`e yazar. Aritmetik `trainedFor`un eski kapanışlı hesabıyla aynıdır (aynı işlemler, aynı sıra).
 */
function trainedLevel(state: GameState, p: Player, clubId: ClubId): number {
  const club = state.clubs[clubId];
  trainedEst = false;
  if (!club) return TRAINED_NONE;
  const q = (quotaFact ??= ruleFact('contA', 'quota')!).real;
  const slot = birthSlot(p.birth, q.from!, q.to!);
  const start = slot >= 0 ? birthStart[slot]! : birthdayIn(p.birth, q.from!);
  const end = Math.min(slot >= 0 ? birthEnd[slot]! : birthdayIn(p.birth, q.to!), state.today + 1);
  const need = q.years! * 365;
  if (end <= start) return TRAINED_NONE;
  const clubs = state.clubs;
  const nation = club.nation;
  let atClub = 0;
  let inNation = 0;
  // Bilinen dönem: ilk işlemden (işlem yoksa kulübe katılma gününden) bugüne.
  const deals = p.deals;
  // Başlangıç kadrosunun geçmişe yayılan katılım günü (`world/joinDay.ts`) burada kullanılmaz: kariyer öncesi bilinmeyen dönemdir.
  const joined = Math.max(p.joined, state.meta.startDay);
  const known = deals.length > 0 ? deals[0]!.day : joined;
  const origin = deals.length > 0 ? deals[0]!.from : p.clubId;
  const last = state.today + 1;
  if (deals.length === 0) {
    const days = Math.max(0, Math.min(last, end) - Math.max(joined, start));
    const at = p.clubId;
    if (days > 0 && at !== null) {
      if (at === clubId) atClub += days;
      if ((clubs[at]?.nation ?? -1) === nation) inNation += days;
    }
  } else {
    for (let i = 0; i < deals.length; i++) {
      const d = deals[i]!;
      const days = Math.max(0, Math.min(i + 1 < deals.length ? deals[i + 1]!.day : last, end) - Math.max(d.day, start));
      const at = d.to;
      if (days <= 0 || at === null) continue;
      if (at === clubId) atClub += days;
      if ((clubs[at]?.nation ?? -1) === nation) inNation += days;
    }
  }
  // Bilinmeyen dönem (kariyer öncesi): varsayımla sayılır.
  const unknown = Math.max(0, Math.min(known, end) - Math.max(-1e9, start));
  if (unknown > 0) {
    const clubBefore = atClub;
    const nationBefore = inNation;
    if (p.nation === nation) inNation += unknown;
    if (deals.length === 0 && origin === clubId && p.nation === nation && (slot >= 0 ? birth24[slot]! : birthdayIn(p.birth, 24)) >= known) atClub += unknown;
    trainedEst = (clubBefore >= need) !== (atClub >= need) || (nationBefore >= need) !== (inNation >= need);
  }
  return atClub >= need ? TRAINED_CLUB : inNation >= need ? TRAINED_ASSOC : TRAINED_NONE;
}

// --- liste kuralı ---
export interface ListCount {
  total: number;
  /** Kulüpte yetişmiş, yalnızca federasyonda yetişmiş, yetişmemiş. */
  club: number;
  assoc: number;
  other: number;
  /** Bu bileşimle listeye yazılabilecek en çok oyuncu. */
  cap: number;
}

/** Bileşimin taşıyabileceği en çok oyuncu: (en çok − yerel) + min(yerel, kulüpte + min(federasyonda, yerel − kulüp)). */
export function listCap(rule: ListRule, club: number, assoc: number): number {
  if (rule.local <= 0) return rule.max;
  return rule.max - rule.local + Math.min(rule.local, club + Math.min(assoc, rule.local - rule.club));
}

export function countList(state: GameState, clubId: ClubId, players: readonly Player[], rule: ListRule): ListCount {
  let club = 0;
  let assoc = 0;
  let other = 0;
  for (const p of players) {
    const level = rule.local > 0 ? trainedLevel(state, p, clubId) : TRAINED_NONE;
    if (level === TRAINED_CLUB) club++;
    else if (level === TRAINED_ASSOC) assoc++;
    else other++;
  }
  return { total: players.length, club, assoc, other, cap: listCap(rule, club, assoc) };
}

export function listValid(count: ListCount): boolean {
  return count.total <= count.cap;
}

/**
 * Geçerli liste kurar: `keep` içindekiler (kadroda ve liste dışı genç olmayan) korunur, kota bozuluyorsa önce yetişmemiş
 * en zayıflar çıkarılır; boş yerler en güçlü oyuncularla, kotayı bozmayacak biçimde dolar. Kalecilerden en çok üçü
 * listeye girer (en az ikisi). Sonuç kimlik sırasıyladır.
 */
export function buildList(state: GameState, clubId: ClubId, squad: readonly Player[], rule: ListRule, keep: readonly PlayerId[]): PlayerId[] {
  const n = squad.length;
  if (keep.length > 0) {
    const levels = new Map<Player, number>();
    for (const p of squad) levels.set(p, rule.local > 0 ? trainedLevel(state, p, clubId) : TRAINED_NONE);
    return buildListFrom(state, squad, rule, keep, levels);
  }
  // Baştan kurulan liste (YZ kulübünün günlük eşitlemesi) yalnızca kadronun kimlik, yetenek, yetişme düzeyi, genç ve kaleci
  // bilgisine bağlıdır: bunlar bir önceki kuruluştakiyle aynıysa sonuç da aynıdır (imza karşılaştırması; sonuç kopyalanır).
  // İmza ve düzeyler yeniden kullanılan tamponlara yazılır (günde kulüp başına bir Map ve dizi ayrılmaz); Map yalnızca
  // bellek kaçırıldığında kurulur.
  if (sigScratch.length < n * 5) {
    sigScratch = new Float64Array(n * 10);
    levelScratch = new Int8Array(n * 2);
  }
  const sig = sigScratch;
  const lv = levelScratch;
  const local = rule.local > 0;
  for (let i = 0; i < n; i++) {
    const p = squad[i]!;
    const level = local ? trainedLevel(state, p, clubId) : TRAINED_NONE;
    lv[i] = level;
    const b = i * 5;
    sig[b] = p.id;
    sig[b + 1] = p.ca;
    sig[b + 2] = level;
    sig[b + 3] = isListYouth(state, p) ? 1 : 0;
    sig[b + 4] = p.pos[0]! >= 15 ? 1 : 0;
  }
  const hit = listMemo.get(clubId);
  if (hit !== undefined && hit.rule === rule && sameNumbers(hit.sig, sig, n * 5)) {
    if (listMemoAudit.on) {
      listMemoAudit.hits++;
      if (JSON.stringify(buildListFrom(state, squad, rule, keep, levelsOf(squad, lv))) !== JSON.stringify(hit.result)) throw new Error(`liste belleği eskidi: kulüp ${clubId}`);
    }
    return hit.result.slice();
  }
  const result = buildListFrom(state, squad, rule, keep, levelsOf(squad, lv));
  listMemo.set(clubId, { rule, sig: sig.slice(0, n * 5), result: result.slice() });
  return result;
}

let sigScratch = new Float64Array(0);
let levelScratch = new Int8Array(0);

function levelsOf(squad: readonly Player[], lv: Int8Array): Map<Player, number> {
  const levels = new Map<Player, number>();
  for (let i = 0; i < squad.length; i++) levels.set(squad[i]!, lv[i]!);
  return levels;
}

const listMemo = new Map<ClubId, { rule: ListRule; sig: Float64Array; result: PlayerId[] }>();
/** Hata ayıklama: bellekten gelen her liste baştan kurulanla karşılaştırılır (testler açar; üretimde kapalı). */
export const listMemoAudit = { on: false, hits: 0 };

function sameNumbers(a: Float64Array, b: Float64Array, length: number): boolean {
  if (a.length !== length) return false;
  for (let i = 0; i < length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function buildListFrom(state: GameState, squad: readonly Player[], rule: ListRule, keep: readonly PlayerId[], levels: Map<Player, number>): PlayerId[] {
  const ranked = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id);
  // Korunanlar: kullanıcının listeye yazdığı genç de korunur; boş yerlere yalnızca liste dışı genç olmayanlar girer.
  const list: Player[] = keep.length === 0 ? [] : ranked.filter((p) => keep.includes(p.id));
  const byCa = ranked.filter((p) => !isListYouth(state, p));
  // Listedeki yetişmiş sayıları ve kaleci sayısı liste değiştikçe güncellenir (her karar için baştan sayılmaz).
  const inList = new Set<Player>(list);
  let clubN = 0;
  let assocN = 0;
  let keeperN = 0;
  const isKeeper = (p: Player) => p.pos[0]! >= 15;
  const bump = (p: Player, by: number): void => {
    const level = levels.get(p)!;
    if (level === TRAINED_CLUB) clubN += by;
    else if (level === TRAINED_ASSOC) assocN += by;
    if (isKeeper(p)) keeperN += by;
  };
  for (const p of list) bump(p, 1);
  const fits = (extra: Player | null): boolean => {
    let c = clubN;
    let a = assocN;
    if (extra) {
      const level = levels.get(extra)!;
      if (level === TRAINED_CLUB) c++;
      else if (level === TRAINED_ASSOC) a++;
    }
    return list.length + (extra ? 1 : 0) <= Math.min(rule.max, listCap(rule, c, a));
  };
  const removeAt = (i: number): void => {
    const [gone] = list.splice(i, 1);
    inList.delete(gone!);
    bump(gone!, -1);
  };
  const push = (p: Player): void => {
    list.push(p);
    inList.add(p);
    bump(p, 1);
  };
  // Korunan liste kotayı bozuyorsa: en zayıf yetişmemiş (sonra federasyonda yetişmiş) oyuncular çıkar.
  while (!fits(null) && list.length > 0) {
    let drop = -1;
    for (let i = list.length - 1; i >= 0 && drop < 0; i--) if (levels.get(list[i]!) === TRAINED_NONE) drop = i;
    for (let i = list.length - 1; i >= 0 && drop < 0; i--) if (levels.get(list[i]!) === TRAINED_ASSOC) drop = i;
    removeAt(drop < 0 ? list.length - 1 : drop);
  }
  // İki geçiş: sonradan eklenen yetişmiş oyuncu kotayı açınca ilk geçişte giremeyen yetişmemiş oyuncu girebilir.
  for (let pass = 0; pass < 2; pass++) {
    for (const p of byCa) {
      if (list.length >= rule.max) break;
      if (inList.has(p)) continue;
      if (isKeeper(p) && keeperN >= 3) continue;
      if (fits(p)) push(p);
    }
  }
  // En az iki kaleci: yer yoksa en zayıf kaleci olmayan çıkar (kotayı bozmayacak biçimde).
  if (keeperN < 2) {
    for (const gk of byCa) {
      if (!isKeeper(gk)) continue;
      if (keeperN >= 2) break;
      if (inList.has(gk)) continue;
      if (list.length >= rule.max || !fits(gk)) {
        let at = -1;
        for (let i = list.length - 1; i >= 0; i--) {
          const q = list[i]!;
          if (!isKeeper(q) && levels.get(q)! <= levels.get(gk)!) {
            at = i;
            break;
          }
        }
        if (at < 0) continue;
        removeAt(at);
      }
      if (fits(gk)) push(gk);
    }
  }
  return list.map((p) => p.id).sort((a, b) => a - b);
}

// --- lig listesi ---
/** Kulübün liginin kayıt listesi kuralı; ligde liste yoksa (ya da kuralı kaynaklı değilse) null. */
export function leagueRuleOf(state: GameState, club: Club): ListRule | null {
  const comp = state.comps[club.comp];
  if (!comp || state.world.light.includes(comp.nation)) return null;
  const code = state.nations[comp.nation]?.code;
  return code ? leagueListRule(code, comp.tier) : null;
}

/** Lig listesi değişikliğe açık mı: transfer dönemleri (gerçek kural: liste yalnızca dönemlerde değişir). */
export function leagueListOpen(state: GameState): boolean {
  return state.transfers.window !== 0;
}

// --- maç hakkı ---
function leagueListed(club: Club): readonly PlayerId[] {
  return club.lg ?? [];
}

/** Hızlı yol: kayıt listeleri oyuncunun bu kapsamdaki maçta oynamasına izin veriyor mu (`regBlock` boşken doğru). */
export function regAllowed(state: GameState, club: Club, p: Player, disc: number): boolean {
  if (disc === REG_CONT) return club.euro.length === 0 || club.euro.includes(p.id) || isListYouth(state, p);
  if (disc === REG_LEAGUE) {
    const lg = leagueListed(club);
    if (lg.length === 0 || lg.includes(p.id) || isListYouth(state, p)) return true;
    return leagueRuleOf(state, club) === null;
  }
  return true;
}

/** Oyuncu listedeki kulüp oyuncularıyla birlikte kotayı bozmadan listeye eklenebilir mi. */
function wouldFit(state: GameState, club: Club, ids: readonly PlayerId[], p: Player, rule: ListRule, players: (id: PlayerId) => Player | undefined): boolean {
  const list: Player[] = [];
  for (const id of ids) {
    const q = players(id);
    if (q && q.clubId === club.id && !isListYouth(state, q)) list.push(q);
  }
  list.push(p);
  return listValid(countList(state, club.id, list, rule));
}

/**
 * Kayıt listesinden gelen engel (yoksa null). `players`: kimlikten oyuncu (kotanın hesabı için). Kapsam 1'de (ulusal
 * kupa) liste yoktur. Kıta listesi yalnızca kurulduysa (lig aşamasından itibaren), lig listesi yalnızca ligin kuralı
 * varsa ve liste kurulduysa uygulanır.
 */
export function regBlock(state: GameState, club: Club, p: Player, disc: number, players: (id: PlayerId) => Player | undefined): RegReason | null {
  if (regAllowed(state, club, p, disc)) return null;
  if (disc === REG_CONT) {
    if (euroListOpen(state, club)) {
      const listed = club.euro.filter((id) => club.squad.includes(id));
      const rule = contListRule(contCupOf(state, club.id));
      if (listed.length >= rule.max) return 'euroFull';
      return wouldFit(state, club, listed, p, rule, players) ? 'euroOff' : 'euroLocal';
    }
    const lock = euroLockDay(state, club);
    return lock >= 0 && p.joined >= lock ? 'euroLate' : 'euroClosed';
  }
  const rule = leagueRuleOf(state, club)!;
  if (!leagueListOpen(state)) return 'leagueClosed';
  const listed = leagueListed(club).filter((id) => club.squad.includes(id));
  if (listed.length >= rule.max) return 'leagueFull';
  return wouldFit(state, club, listed, p, rule, players) ? 'leagueOff' : 'leagueLocal';
}
