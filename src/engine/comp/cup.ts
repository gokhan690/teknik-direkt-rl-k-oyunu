/**
 * Kupalar: ulusal kupa, süper kupa ve üç kıta kupası. Her sezon başında yeniden kurulur.
 *
 * Eleme turlarının fikstürleri sezon başında yer tutucu olarak açılır (iki taraf -1); bir tur bitince sonraki
 * turun kurası çekilir ve yer tutucular doldurulur. Böylece fikstür kimlikleri sezon boyunca değişmez.
 * Tek maçlı eleme 90 dakikada berabere biterse penaltı atışlarıyla sonuçlanır; çift maçlı elemede toplam skora
 * bakılır (deplasman golü kuralı yoktur), eşitlikte rövanşın sonunda penaltılara gidilir.
 *
 * Kıta kupaları (2026/27 düzeninin yüklenen dünyaya ölçeklenmiş hâli): ülke sırasına göre katılım, çift maçlı
 * ön eleme (kaybeden bir alt kupanın lig aşamasına düşer), tek tablolu lig aşaması (her takım farklı rakiplerle
 * oynar), üst dilim doğrudan, orta dilim çift maçlı play-off ile eleme turlarına çıkar, alt dilim elenir;
 * finale kadar turlar çift maçlı, final tek maçtır.
 */

import { fromYmd as fromYmd_i, nextWeekday as nextWeekday_i, type Day, type Weekday } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { BALANCE as BALANCE_i } from '../balance';
import { penSideOfPlayers as penSideOfPlayers_i, runShootout as runShootout_i, type PenSide } from '../match/shootout';
import type { Shootout } from '../match/types';
import { EngineError as EngineError_i } from '../model/errors';
import { isFriendly } from '../model/friendly';
import { earnEuro as earnEuro_i } from '../finance/owner';
import { P as P_i } from '../model/attrs';
import { discOf as discOf_i, fixtureDisc as fixtureDisc_i } from '../player/stats';
import type {
  Club, ClubId, Competition, Cup, CupRound, CupTie, Fixture, GameState, LeagueRules, PreRound, SeasonArchive, SeasonCompSummary, SeasonCupSummary,
} from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';
import { packNation } from '../world/pack';
import { repLeague } from '../world/worldgen';
import { cardRules as cardRules_i, wipeCupYellows as wipeCupYellows_i, wipesAfterRound as wipesAfterRound_i } from '../player/discipline';
import { canPlay as canPlay_i, isListYouth as isListYouth_i, squadOf as squadOf_i } from '../world/lookup';
import { contIndex as contIndex_i, hasPlayoffRound as hasPlayoffRound_i, isEuropean as isEuropean_i, REGION_CUPS, REGION_KIND, regionOf as regionOf_i, type RegionCup } from './regions';
import { buildList as buildList_i, contCupOf as contCupOf_i, countList as countList_i, euroListOpen as euroListOpen_i } from './registration';
import { contListRule as contListRule_i } from './ruleBook';
import { accessCup as accessCup_i, CUP_WINNER_LETTERS, DROP, LEVEL, planEurope, slotOf, type EuroPre, type EuroSlot } from './europePlan';
import { doubleRoundRobin as doubleRoundRobin_i, leaguePhaseBy as leaguePhaseBy_i, pottedPhase as pottedPhase_i, roundDays as roundDays_i } from './schedule';
import { applyHeadToHead as applyHeadToHead_i, applyResult as applyResult_i, createTable as createTable_i, positionOf as positionOf_i } from './table';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const fromYmd = fromYmd_i;
const nextWeekday = nextWeekday_i;
const deriveRng = deriveRng_i;
const BALANCE = BALANCE_i;
const penSideOfPlayers = penSideOfPlayers_i;
const runShootout = runShootout_i;
const EngineError = EngineError_i;
const earnEuro = earnEuro_i;
const P = P_i;
const discOf = discOf_i;
const fixtureDisc = fixtureDisc_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;
const cardRules = cardRules_i;
const wipeCupYellows = wipeCupYellows_i;
const wipesAfterRound = wipesAfterRound_i;
const canPlay = canPlay_i;
const isListYouth = isListYouth_i;
const squadOf = squadOf_i;
const buildList = buildList_i;
const contCupOf = contCupOf_i;
const countList = countList_i;
const contListRule = contListRule_i;
const contIndex = contIndex_i;
const hasPlayoffRound = hasPlayoffRound_i;
const isEuropean = isEuropean_i;
const regionOf = regionOf_i;
const doubleRoundRobin = doubleRoundRobin_i;
const leaguePhaseBy = leaguePhaseBy_i;
const pottedPhase = pottedPhase_i;
const roundDays = roundDays_i;
const applyHeadToHead = applyHeadToHead_i;
const applyResult = applyResult_i;
const createTable = createTable_i;
const positionOf = positionOf_i;
/** Erişim satırı harfinin kupası (`comp/europePlan.ts`). */
export const accessCup = accessCup_i;


export const CUP = { national: 0, super: 1, contA: 2, contB: 3, contC: 4, playoff: 5, ...REGION_KIND } as const;
const C = BALANCE.cup;

/** Grup aşamasında puanlama (küme değişimi alanları kullanılmaz). */
const GROUP_RULES: LeagueRules = {
  pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 0, subs: 5, bench: 9, yellowLimit: 0, h2h: false, playoff: 0,
  // Grup tablosu yalnızca puanlama için bu kuralı kullanır; kupanın kart kuralları `Cup.cards` içindedir.
  cards: { redBan: [1, 2], carryRed: true, wipeAfterTies: 0, wipeAfterQual: false },
};

/** Kupa haftaları: 1 Ağustos'tan sonraki ilk pazartesiden sayılan hafta numaraları (lig hafta sonu oynanır). */
const NATIONAL_WEEKS = [3, 7, 12, 17, 23, 29, 35, 40];
const NATIONAL_WEEKDAY = 2;
const SUPER_WEEK = 0;
/** Kıta kupaları: play-off turu (ilk maç, rövanş), lig aşaması ve eleme turları (son tur final, tek maç). */
const CONT_QUAL_WEEKS = [2, 3];
/**
 * Play-off turundan önceki ön eleme turları (yalnız kıta havuzlu dünyada): tur başına [ilk maç, rövanş] haftası. Kupada
 * en çok üç ön tur oynanır; daha azı varsa sondaki haftaları kullanır. Haftalar 2026/27 takvimidir: ilk maçlar
 * 7–9 Temmuz, 21–23 Temmuz, 4–6 Ağustos, play-off 18–20 Ağustos (üst kupa salı, öbürleri perşembe).
 */
export const CONT_PRE_WEEKS: readonly (readonly number[])[] = [[-4, -3], [-2, -1], [0, 1]];
const CONT_PHASE_WEEKS = [6, 8, 11, 13, 16, 18, 24, 25];
/** Lig aşamasında takım başına maç sayısı, kupaya göre [üst, orta, alt] (2026/27 düzeni: 8, 8, 6). */
const CONT_PHASE_MATCHES = [8, 8, 6];
const CONT_KO_WEEKS: readonly (readonly number[])[] = [[27, 28], [31, 32], [37, 38], [42]];
// --- ligler başlangıç ---
/**
 * 36 takımlı lig aşamasından sonra beş tur oynanır (play-off, son 16, çeyrek final, yarı final, final): 2026/27
 * takvimindeki gibi play-off şubatta, son 16 martta, çeyrek ve yarı final nisan–mayısta art arda haftalarda.
 * Ulusal kupa haftalarıyla (29, 35, 40) çakışmaz.
 */
const CONT_KO_WEEKS_FULL: readonly (readonly number[])[] = [[27, 28], [31, 32], [36, 37], [38, 39], [42]];
/** Unvan sahibinin ertesi sezon doğrudan girdiği kupa (üst kupa şampiyonu üst, orta kupa şampiyonu üst, alt kupa şampiyonu orta). */
const HOLDER_CUP = [0, 0, 1];
// --- ligler son ---
const CONT_WEEKDAY = [1, 3, 3];
const CONT_KINDS = [CUP.contA, CUP.contB, CUP.contC] as const;
/** Avrupa dışı kıta kupaları salı oynanır; elemeleri Avrupa kupalarının haftalarındadır (`CONT_KO_WEEKS`, kulüp kümeleri ayrıktır). */
const REGION_WEEKDAY = 1;
const CONT_MIN_NATIONS = 4;
const CONT_MIN_CLUBS = 8;
/** Yükselme play-off'u: ligin son haftasından sonra yarı finalin (hafta içi) ve finalin (ligin maç günü) gün farkı. */
const PLAYOFF_DAYS = [3, 7];

/** Şampiyonluk play-off'unun tur sayısı (haftada bir tur; 16 kulüpte 4), play-off'suz ligde 0. */
export function titleRounds(rules: LeagueRules): number {
  let rounds = 0;
  for (let n = (rules.title ?? 0) * 2; n > 1; n /= 2) rounds++;
  return rounds;
}

/** Sezonun lig şampiyonu: play-off'la belirlenen ligde onun galibi, öbürlerinde birinci. */
export function championOf(summary: SeasonCompSummary): ClubId {
  return summary.champ ?? summary.order[0]!;
}

/** Tur adı kodları (`roundSize` ve görünümler): ön eleme (ulusal), play-off turu, kıta ön elemesi, lig aşaması. */
export const STAGE_PRELIM = -1;
export const STAGE_PLAYOFF = -2;
export const STAGE_QUAL = -3;
export const STAGE_PHASE = -4;
/** Dörderli grup maçı (Güney Amerika). */
export const STAGE_GROUP = 0;
/** Kıta kupası ön turu (V4.1 / D9.2): ilk ön tur `STAGE_PRE`, ikincisi `STAGE_PRE - 1` … (arayüz "1. ön tur" yazar). */
export const STAGE_PRE = -10;

function cupDay(year: number, week: number, weekday: number): Day {
  const anchor = nextWeekday(fromYmd(year, 8, 1), 0 as Weekday);
  return anchor + week * 7 + weekday;
}

/** Eleme planı: tur başına eşleşme sayısı. Kulüp sayısı ikinin kuvveti değilse ilk tur ön elemedir. */
export function knockoutPlan(clubs: number): number[] {
  if (clubs < 2) return [];
  let power = 1;
  while (power * 2 <= clubs) power *= 2;
  const out: number[] = [];
  if (clubs > power) out.push(clubs - power);
  for (let ties = power / 2; ties >= 1; ties /= 2) out.push(ties);
  return out;
}

/** Lig aşamasından sonraki eleme ağacının büyüklüğü (4, 8 …): katılımcıların en çok yarısı ağaca girer. */
export function phaseBracket(clubs: number): number {
  let power = 2;
  while (power * 4 <= clubs) power *= 2;
  return power;
}

export function isContinental(cup: Cup): boolean {
  return cup.nation < 0;
}

/** Maçta video hakem var mı: ülkenin en üst ligi ya da kıta kupası (hazırlık maçında ve ulusal kupada yok). */
export function hasVar(state: GameState, fixture: Fixture): boolean {
  if (fixture.cup >= 0) return isContinental(state.cups[fixture.cup]!);
  return state.comps[fixture.comp]?.tier === 1;
}

/**
 * Maçın kuralları (yedek/değişiklik): lig maçında ligin, ulusal kupada ev sahibinin liginin kuralları; kıta
 * kupasının kendi kuralı vardır (daha geniş yedek kulübesi).
 */
export function fixtureRules(state: GameState, fixture: Fixture): LeagueRules {
  // Hazırlık maçı ev sahibinin lig kurallarıyla oynanır (değişiklik hakkı, yedek kulübesi).
  if (isFriendly(fixture)) return state.comps[state.clubs[fixture.home]!.comp]!.rules;
  if (fixture.cup < 0) return state.comps[fixture.comp]!.rules;
  const league = state.comps[state.clubs[fixture.home]!.comp]!.rules;
  if (!isContinental(state.cups[fixture.cup]!)) return league;
  return { ...league, subs: C.contSubs, bench: C.contBench };
}

/** Kıta kupası finali tarafsız sahada oynanır: ev sahibi avantajı yoktur. */
export function isNeutral(state: GameState, fixture: Fixture): boolean {
  const cup = fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
  if (!cup || !isContinental(cup) || cup.rounds.length === 0) return false;
  return fixture.round === cup.groupRounds + cup.rounds.length;
}

/**
 * Büyük maç (V3, kişiliğin "büyük maç karakteri" devreye girer): süper kupa, kıta kupası maçı, ulusal kupa ve play-off'un
 * yarı finali ve finali, ligde en itibarlı `personality.bigTop` kulüpten ikisinin karşılaşması.
 */
export function isBigMatch(state: GameState, fixture: Fixture): boolean {
  const cup = fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
  if (cup) {
    if (cup.kind === CUP.super || isContinental(cup)) return true;
    const stage = stageOf(cup, fixture);
    return stage === 1 || stage === 2;
  }
  const comp = state.comps[fixture.comp];
  if (!comp) return false;
  const top = BALANCE.personality.bigTop;
  const rep = (id: number): number => state.clubs[id]!.rep;
  const above = [0, 0];
  for (const id of comp.clubs) {
    if (rep(id) > rep(fixture.home) || (rep(id) === rep(fixture.home) && id < fixture.home)) above[0]!++;
    if (rep(id) > rep(fixture.away) || (rep(id) === rep(fixture.away) && id < fixture.away)) above[1]!++;
  }
  return above[0]! < top && above[1]! < top;
}

/** Kulübün bu sezon oynadığı kıta kupası; yoksa undefined (ön elemede elenip alt kupaya düşende sonuncusu). */
export function continentalCupOf(state: GameState, club: ClubId): Cup | undefined {
  return contCupOf(state, club);
}

/**
 * Kıta kupası listesini kurar ya da onarır (V4.1: yetişmiş oyuncu kotasıyla, `comp/registration.ts` `buildList`):
 * ayrılan oyuncular düşer, kota bozuluyorsa yetişmemiş en zayıflar çıkar, boş yerler kotayı bozmadan en güçlü
 * oyuncularla dolar (liste dışı gençler yer tutmaz). Kullanıcının seçtikleri olabildiğince korunur.
 */
export function refreshEuroList(state: GameState, club: Club): void {
  club.euro = buildList(state, club.id, squadOf(state, club), contListRule(contCupOf(state, club.id)), club.euro);
}

/** Liste değişikliğe açık mı: lig aşamasının ilk maç gününe kadar ve transfer dönemi açıkken. */
export const euroListOpen = euroListOpen_i;

/**
 * Kullanıcı bir oyuncusunu kıta kupası listesine alır ya da listeden çıkarır. Geçersiz liste gönderilemez: liste
 * doluysa (`euroListFull`) ya da oyuncu yetişmiş oyuncu kotasını bozacaksa (`euroListLocal`) ekleme reddedilir.
 */
export function setEuroList(state: GameState, playerId: number, on: boolean): void {
  const bad = (reason: string): never => {
    throw new EngineError('game.badCommand', { reason });
  };
  const club = state.clubs[state.user.clubId]!;
  const cup = continentalCupOf(state, club.id);
  if (club.euro.length === 0 || !cup) bad('noEuroList');
  if (!euroListOpen(state, club)) bad('euroListClosed');
  if (!club.squad.includes(playerId)) bad('noPlayer');
  const index = club.euro.indexOf(playerId);
  if (!on) {
    if (index < 0) return;
    // Liste boşalırsa kısıt kalkardı: en az on bir oyuncu kalmalı.
    if (club.euro.length <= 11) bad('euroListMin');
    club.euro.splice(index, 1);
    return;
  }
  if (index >= 0) return;
  // Kadrodan ayrılanların yeri boş sayılır.
  club.euro = club.euro.filter((id) => club.squad.includes(id));
  const rule = contListRule(cup);
  if (club.euro.length >= rule.max) bad('euroListFull');
  const next = squadOf(state, club).filter((p) => club.euro.includes(p.id) || p.id === playerId).filter((p) => !isListYouth(state, p) || p.id === playerId);
  const count = countList(state, club.id, next, rule);
  if (count.total > count.cap) bad('euroListLocal');
  club.euro.push(playerId);
  club.euro.sort((a, b) => a - b);
}

/** Kış transfer dönemi kapandı: listeler yenilenir (YZ kulübü baştan kurar, kullanıcınınki onarılır). */
export function refreshEuroLists(state: GameState): void {
  for (const club of state.clubs) {
    if (club.euro.length === 0) continue;
    if (club.id !== state.user.clubId) club.euro = [];
    refreshEuroList(state, club);
  }
}

/** Maç tam motorla mı oynanır: lig ve ulusal kupada ülke etkinse, kıta kupasında iki kulüpten biri etkin ülkedense. */
export function fixtureIsActive(state: GameState, fixture: Fixture): boolean {
  const active = state.world.active;
  if (fixture.cup < 0) return active.includes(state.comps[fixture.comp]!.nation);
  const cup = state.cups[fixture.cup]!;
  if (cup.nation >= 0) return active.includes(cup.nation);
  return active.includes(state.clubs[fixture.home]!.nation) || active.includes(state.clubs[fixture.away]!.nation);
}

interface Draft {
  cup: Cup;
  /** Eleme turu başına ilk maçın günü ve (çift maçlıysa) rövanşın günü. */
  days: Day[];
  returnDays: Day[];
  plan: number[];
  groupDays: Day[];
  /** Lig aşamasına girecek takım sayısı (lig aşaması yoksa 0) ve ön elemenin günleri. */
  phaseSize: number;
  qualDays: Day[];
  /** Play-off (ön eleme) turunun eşleşme sayısı ve ön turların [ilk maç, rövanş] günleri (V4.1 / D9.2). */
  qualTies: number;
  preDays: Day[][];
}

function emptyFixture(cup: number, round: number, day: Day, home: ClubId, away: ClubId): Fixture {
  return { id: 0, comp: -1, cup, round, day, home, away, played: false, hg: 0, ag: 0, att: 0, goals: [] };
}

function emptyTie(home: ClubId, away: ClubId): CupTie {
  return { fixture: -1, second: -1, home, away, winner: -1, pens: [], extra: [], memo: [] };
}

function byRep(state: GameState, ids: readonly ClubId[]): ClubId[] {
  return [...ids].sort((a, b) => state.clubs[b]!.rep - state.clubs[a]!.rep || a - b);
}

function tierOne(state: GameState, nation: number) {
  return state.comps.find((c) => c.nation === nation && c.tier === 1);
}

/** Ülkenin birinci liginin geçen sezonki sırası; arşiv yoksa (ilk sezon) itibar sırası. */
function lastOrder(state: GameState, nation: number, archive: SeasonArchive | undefined): ClubId[] {
  const comp = tierOne(state, nation);
  if (!comp) return [];
  const summary = archive?.comps.find((c) => c.comp === comp.id);
  if (summary) return summary.champ === undefined ? [...summary.order] : [summary.champ, ...summary.order.filter((id) => id !== summary.champ)];
  return prevOrder(state, nation, comp.clubs);
}

// --- b9 başlangıç ---
/**
 * İlk sezon: paketteki önceki sezon sırası (kaynağı gösterilen gerçek sonuçlar) önce gelir; sırada olmayan
 * kulüpler (yeni yükselenler) itibar sırasıyla sona eklenir. Kayıt yoksa bütün lig itibar sırasındadır.
 */
function prevOrder(state: GameState, nation: number, clubs: readonly ClubId[]): ClubId[] {
  const prev = state.world.prev.find((p) => p.nation === nation);
  const head = prev ? prev.order.filter((id) => clubs.includes(id)) : [];
  return [...head, ...byRep(state, clubs.filter((id) => !head.includes(id)))];
}

/** Kulübün ülkesi arka plan ülkesi mi (yalnızca kıta kupası rakibi olarak dünyada). */
export function isBackground(state: GameState, nation: number): boolean {
  return state.world.background.includes(nation);
}
// --- b9 son ---

function lastWinner(state: GameState, archive: SeasonArchive | undefined, kind: number, nation: number): ClubId {
  // İlk sezonda ulusal kupanın şampiyonu paketteki önceki sezon kaydından gelir.
  if (!archive) return kind === CUP.national ? (state.world.prev.find((p) => p.nation === nation)?.cup ?? -1) : -1;
  return archive.cups.find((c) => c.kind === kind && c.nation === nation)?.winner ?? -1;
}

/** Avrupa kıta havuzu dünyada mı (hafif Avrupa ülkeleri); Avrupa dışı kupaların havuz ülkeleri sayılmaz. */
export function hasEuroPool(state: GameState): boolean {
  return state.world.light.some((n) => !state.world.outer.includes(n));
}

/** Katsayı sırasına göre ülkeler (toplam katsayı büyükten küçüğe). */
export function nationRanking(state: GameState): number[] {
  const sum = (n: number) => state.nations[n]!.coef.reduce((a, b) => a + b, 0);
  const loaded: number[] = [];
  // Avrupa dışı ülkeler kıta kupalarına katılmaz: sıralamada yoktur.
  for (const comp of state.comps) if (!loaded.includes(comp.nation) && !state.world.outer.includes(comp.nation)) loaded.push(comp.nation);
  return loaded.sort((a, b) => sum(b) - sum(a) || a - b);
}

/** Bir kupanın kuruluşu: doğrudan lig aşamasına girenler, ön eleme oynayanlar ve turların boyu. */
export interface ContEntry {
  direct: ClubId[];
  /** Play-off'a doğrudan girenler. */
  qual: ClubId[];
  /** Ön elemeyi şampiyonlar yolundan oynayanlar (`qual` ya da `pre` içindedirler); öbürleri lig yolundadır. */
  champs: ClubId[];
  /** Play-off eşleşmesi ve lig aşamasındaki takım sayısı (üst kupadan düşenler dahil). */
  ties: number;
  size: number;
  /** Play-off'tan önceki ön turlar, oynanış sırasıyla (`comp/europePlan.ts`). */
  pre: EuroPre[];
  /** Üst kupaların ön turlarından düşecek kulüp sayısı: varsa play-off kurası onlar belli olunca çekilir. */
  arrivals: number;
}

/**
 * Ülkenin kıta kupası yerleri (erişim satırı, ülke sırasına göre; harflerin anlamı `comp/europePlan.ts` içinde): büyük
 * harf doğrudan lig aşaması, küçük harf ön elemedir; K / k / h / g / f ulusal kupa şampiyonunun yeridir. Yerler lig
 * sırasıyla dolar; kupa şampiyonu ligden daha üst bir kupaya girdiyse yeri sıradaki kulübe geçer.
 */
function nationSlots(row: string, order: readonly ClubId[], winner: ClubId, out: EuroSlot[]): void {
  const taken = new Set<ClubId>();
  const cupIndex = row.search(CUP_WINNER_LETTERS);
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]!;
    const cup = accessCup(ch);
    if (cup < 0) continue;
    // Kupa şampiyonu kendi yerini bekler; ondan önce yalnızca daha üst kupanın yeri ona ligden verilir.
    const waits = winner >= 0 && !taken.has(winner) && cupIndex > i && cup >= 1;
    let club = i === cupIndex && winner >= 0 && !taken.has(winner) ? winner : -1;
    if (club < 0) club = order.find((c) => !taken.has(c) && !(waits && c === winner)) ?? -1;
    if (club < 0) continue;
    taken.add(club);
    out.push(slotOf(ch, i, club)!);
  }
}

/**
 * Kıta kupalarına katılacak kulüpler: [üst, orta, alt] kupa. Yeterli ülke yoksa boş. Ön eleme çift sayıda
 * kulüple oynanır; lig aşaması çift sayıda takımla kurulur (sayı tutmazsa son sıradaki kulüp dışarıda kalır).
 */
export function continentalEntrants(state: GameState, archive: SeasonArchive | undefined): ContEntry[] {
  const ranking = nationRanking(state);
  if (ranking.length < CONT_MIN_NATIONS) return [];
  if (hasEuroPool(state)) return fullEntrants(state, archive, ranking);
  const slots: EuroSlot[] = [];
  ranking.forEach((nation, rank) => {
    const row = C.access[Math.min(rank, C.access.length - 1)]!;
    const winner = lastWinner(state, archive, CUP.national, nation);
    nationSlots(row, lastOrder(state, nation, archive), winner >= 0 && state.clubs[winner]?.nation === nation ? winner : -1, slots);
  });
  const held: ContEntry[] = [];
  for (let k = 0; k < CONT_KINDS.length; k++) {
    const own = slots.filter((x) => x.cup === k);
    const direct = own.filter((x) => x.level === LEVEL.league).map((x) => x.club);
    const qual = own.filter((x) => x.level !== LEVEL.league).map((x) => x.club);
    if (qual.length % 2 === 1) direct.push(qual.shift()!);
    const dropIn = k > 0 && held.length === k ? held[k - 1]!.ties : 0;
    if ((direct.length + qual.length / 2 + dropIn) % 2 === 1 && direct.length > 0) direct.pop();
    const size = direct.length + qual.length / 2 + dropIn;
    if (size < CONT_MIN_CLUBS) break;
    held.push({ direct, qual, champs: [], ties: qual.length / 2, size, pre: [], arrivals: 0 });
  }
  return held;
}

// --- ligler başlangıç ---
/**
 * Kıta havuzlu dünyada katılım (2026/27 düzeni): yerler `BALANCE.cup.accessFull` satırlarıyla dağıtılır, unvan
 * sahipleri ertesi sezonun lig aşamasına doğrudan girer; turların boyu ve elenenlerin yolu `planEurope` hesabındandır.
 */
function fullEntrants(state: GameState, archive: SeasonArchive | undefined, ranking: readonly number[]): ContEntry[] {
  let slots: EuroSlot[] = [];
  ranking.forEach((nation, rank) => {
    const row = C.accessFull[Math.min(rank, C.accessFull.length - 1)]!;
    const winner = lastWinner(state, archive, CUP.national, nation);
    nationSlots(row, lastOrder(state, nation, archive), winner >= 0 && state.clubs[winner]?.nation === nation ? winner : -1, slots);
  });
  CONT_KINDS.forEach((kind, k) => {
    const holder = lastWinner(state, archive, kind, -1);
    if (holder < 0 || !state.clubs[holder]) return;
    const target = HOLDER_CUP[k]!;
    const at = slots.find((x) => x.club === holder);
    // Ligden aynı ya da daha iyi bir yer aldıysa unvan yeri kullanılmaz (sığdırma boşalan yeri sıradakine verir).
    if (at && (at.cup < target || (at.cup === target && at.level === LEVEL.league))) return;
    slots = [{ club: holder, cup: target, level: LEVEL.league, champ: false, swing: 0 }, ...slots.filter((x) => x.club !== holder)];
  });
  return planEurope(slots);
}

/**
 * Bir kıta kupasının kuruluş biçimi: lig aşamasındaki takım, takım başına maç, play-off eşleşmesi sayısı ve
 * play-off'tan önceki ön turlar (tur başına eşleşme; ön tur yoksa boş).
 */
export interface EuropeShape {
  teams: number;
  matches: number;
  ties: number;
  pre: number[];
}

/**
 * Kıta kupalarının ilk sezondaki biçimi, dünya kurulmadan (yeni oyun ekranı için): `clubCounts` ülkelerin üst lig
 * kulüp sayılarıdır, kıta sırasıyla. `continentalEntrants` ile aynı hesabı yalnızca sayılarla yapar (unvan sahibi
 * yerleri ilk sezonda yoktur); ikisinin uyumu testle korunur.
 */
export function europeShape(clubCounts: readonly number[], pool: boolean): EuropeShape[] {
  if (clubCounts.length < CONT_MIN_NATIONS) return [];
  const table = pool ? C.accessFull : C.access;
  const slots: EuroSlot[] = [];
  let next = 0;
  clubCounts.forEach((count, rank) => {
    const order = Array.from({ length: count }, () => next++);
    nationSlots(table[Math.min(rank, table.length - 1)]!, order, -1, slots);
  });
  if (pool) {
    return planEurope(slots).map((plan, k) => ({ teams: plan.size, matches: phaseMatches(CONT_KINDS[k]!, plan.size), ties: plan.ties, pre: plan.pre.map((x) => x.size) }));
  }
  const out: EuropeShape[] = [];
  let drop = 0;
  for (let k = 0; k < CONT_KINDS.length; k++) {
    let d = slots.filter((x) => x.cup === k && x.level === LEVEL.league).length;
    let q = slots.filter((x) => x.cup === k && x.level !== LEVEL.league).length;
    if (q % 2 === 1) { d++; q--; }
    if ((d + q / 2 + drop) % 2 === 1 && d > 0) d--;
    const size = d + q / 2 + drop;
    if (size < CONT_MIN_CLUBS) break;
    out.push({ teams: size, matches: phaseMatches(CONT_KINDS[k]!, size), ties: q / 2, pre: [] });
    drop = q / 2;
  }
  return out;
}
// --- ligler son ---

function draftKnockout(state: GameState, kind: number, nation: number, clubs: ClubId[], weeks: number[], weekday: number): Draft {
  const plan = knockoutPlan(clubs.length);
  const ranked = byRep(state, clubs);
  // Ön eleme varsa en düşük itibarlı kulüpler oynar, kalanlar ikinci turdan başlar.
  const prelim = plan.length > 0 && clubs.length > plan[0]! * 2 ? plan[0]! * 2 : 0;
  const byes = prelim > 0 ? ranked.slice(0, clubs.length - prelim) : [];
  const days = plan.map((_, i) => cupDay(state.season, weeks[weeks.length - plan.length + i]!, weekday));
  return {
    cup: {
      id: 0, kind, nation, clubs: ranked.sort((a, b) => a - b), byes: byes.sort((a, b) => a - b), groups: [], groupRounds: 0,
      direct: 0, qual: null, rounds: [], winner: -1, yellowLimit: C.yellowLimit[kind]!, cards: cardRules(discOf(kind + 1)),
    },
    days, returnDays: [], plan, groupDays: [], phaseSize: 0, qualDays: [], qualTies: 0, preDays: [],
  };
}

// --- b9 başlangıç ---
/**
 * Ön eleme kurasında aynı ülkenin iki kulübü eşleşmez: çakışan eşleşmenin seri başı olmayan kulübü, takası iki
 * eşleşmeyi de farklı ülkeli yapan ilk eşleşmeninkiyle yer değiştirir. Çözüm yoksa (ör. bütün kulüpler aynı
 * ülkedense) kura olduğu gibi kalır.
 */
function separateNations(state: GameState, seeded: readonly ClubId[], others: ClubId[]): void {
  const nation = (id: ClubId) => state.clubs[id]!.nation;
  for (let i = 0; i < seeded.length; i++) {
    if (nation(seeded[i]!) !== nation(others[i]!)) continue;
    for (let j = 0; j < seeded.length; j++) {
      if (j === i || nation(seeded[i]!) === nation(others[j]!) || nation(seeded[j]!) === nation(others[i]!)) continue;
      [others[i], others[j]] = [others[j]!, others[i]!];
      break;
    }
  }
}

/** Lig aşamasında takım başına maç: kupanın maç sayısı, katılımcı sayısının elverdiği en büyük çift sayıyla sınırlı. */
function phaseMatches(kind: number, size: number): number {
  const most = Math.min(CONT_PHASE_MATCHES[kind - CUP.contA] ?? CONT_PHASE_WEEKS.length, CONT_PHASE_WEEKS.length, size - 1);
  return most > 2 && most % 2 === 1 ? most - 1 : most;
}
// --- b9 son ---

/**
 * Kıta kupası play-off (ön eleme) kurası: itibarı yüksek yarı seri başıdır ve rövanşı kendi sahasında oynar. Şampiyonlar
 * yolu ile lig yolu ayrı çekilir (iki yolda da çift sayıda kulüp varsa); yoksa tek kura.
 */
function drawQual(state: GameState, kind: number, clubs: readonly ClubId[], champs: readonly ClubId[]): CupTie[] {
  const rng = deriveRng(state.meta.seed, 'cupqual', state.season, kind);
  const draw = (list: readonly ClubId[]): CupTie[] => {
    const ranked = byRep(state, list);
    const seeded = ranked.slice(0, ranked.length / 2);
    const others = rng.shuffle(ranked.slice(ranked.length / 2));
    separateNations(state, seeded, others);
    return seeded.map((club, i) => emptyTie(others[i]!, club));
  };
  const path = clubs.filter((id) => champs.includes(id));
  const league = clubs.filter((id) => !champs.includes(id));
  const split = path.length >= 2 && league.length >= 2 && path.length % 2 === 0;
  return split ? [...draw(path), ...draw(league)] : draw(clubs);
}

function draftContinental(state: GameState, kind: number, entry: ContEntry): Draft {
  const weekday = CONT_WEEKDAY[kind - CUP.contA]!;
  const size = entry.size;
  const bracket = phaseBracket(size);
  // Eleme: play-off turu (ağacın yarısı kadar eşleşme), ardından ağacın turları.
  const plan = [bracket / 2];
  for (let ties = bracket / 2; ties >= 1; ties /= 2) plan.push(ties);
  // Beş turlu eleme (36 takımlı lig aşaması) kendi takvimini kullanır; daha küçük ağaçların günleri değişmez.
  const weeks = plan.length > CONT_KO_WEEKS.length ? CONT_KO_WEEKS_FULL : CONT_KO_WEEKS;
  const slots = weeks.slice(weeks.length - plan.length);
  const qualDays = CONT_QUAL_WEEKS.map((w) => cupDay(state.season, w, weekday));
  const preDays = CONT_PRE_WEEKS.slice(CONT_PRE_WEEKS.length - entry.pre.length).map((w) => w.map((x) => cupDay(state.season, x, weekday)));
  // Ön turlu ya da üst kupadan kulüp bekleyen kupada play-off kurası onlar bitince çekilir (yer tutucular kadar).
  const waits = entry.ties > 0 && (entry.pre.length > 0 || entry.arrivals > 0);
  let qual: CupRound | null = null;
  if (entry.ties > 0) qual = { day: qualDays[0]!, legs: 2, fixtures: [], ties: waits ? [] : drawQual(state, kind, entry.qual, entry.champs) };
  const cup: Cup = {
    id: 0, kind, nation: -1, clubs: [...entry.direct, ...entry.qual, ...entry.pre.flatMap((x) => x.enter)].sort((a, b) => a - b),
    byes: [], groups: [], groupRounds: phaseMatches(kind, size), direct: bracket / 2, qual, rounds: [], winner: -1,
    yellowLimit: C.yellowLimit[kind]!, cards: cardRules(discOf(kind + 1)),
  };
  if (entry.pre.length > 0) {
    cup.pre = entry.pre.map((x, j): PreRound => {
      const round: PreRound = { day: preDays[j]![0]!, legs: 2, fixtures: [], ties: [], enter: [...x.enter], size: x.size, to: dropCodes(x.to) };
      if (x.champs < x.size) round.path = x.champs;
      return round;
    });
  }
  if (waits) {
    cup.wait = [...entry.qual];
    cup.champs = [...entry.champs];
  }
  return {
    cup,
    days: slots.map((weeks) => cupDay(state.season, weeks[0]!, weekday)),
    returnDays: slots.map((weeks) => (weeks.length > 1 ? cupDay(state.season, weeks[1]!, weekday) : -1)),
    plan,
    groupDays: CONT_PHASE_WEEKS.map((w) => cupDay(state.season, w, weekday)),
    phaseSize: size,
    qualDays,
    qualTies: entry.ties,
    preDays,
  };
}

/**
 * Avrupa dışı kıta kupasının katılımcıları: yerler ülkenin geçen sezonki lig sırasıyla dolar. Kupanın son şampiyonu ile ulusal kupa
 * şampiyonu ligden yer alamadıysa ülkesinin son yerlerini alır (gerçekte ek yer açılır; burada kupa hep aynı sayıda kulüple oynanır).
 * İkisinden biri son yeri ligden aldıysa yerini korur, ondan önceki sıradaki kulüp yerini verir.
 * Bölgenin bütün ülkeleri dünyada değilse boş döner: kupa yalnız kariyer başında o ülkeler alındıysa kurulur.
 */
export function regionEntrants(state: GameState, region: RegionCup, archive: SeasonArchive | undefined): ClubId[] {
  const out: ClubId[] = [];
  const holder = lastWinner(state, archive, region.kind, -1);
  for (const [code, count] of region.slots) {
    const nation = state.nations.findIndex((n) => n.code === code);
    const order = nation < 0 ? [] : lastOrder(state, nation, archive);
    if (order.length < count) return [];
    const picked = order.slice(0, count);
    const winners = [...new Set([holder, lastWinner(state, archive, CUP.national, nation)])].filter((id) => id >= 0 && state.clubs[id]?.nation === nation);
    let at = count - 1;
    for (const id of winners) {
      if (picked.includes(id)) continue;
      while (at >= 0 && winners.includes(picked[at]!)) at--;
      if (at >= 0) picked[at] = id;
    }
    out.push(...picked);
  }
  return out;
}

/** Dörderli grupların kurası: her gruba itibar torbalarının her birinden bir kulüp; aynı ülkenin kulüpleri olabildiğince ayrılır. */
function drawGroups(state: GameState, clubs: readonly ClubId[], rng: ReturnType<typeof deriveRng>): ClubId[][] {
  const ranked = byRep(state, clubs);
  const count = clubs.length / 4;
  let best: ClubId[][] = [];
  let low = -1;
  for (let attempt = 0; attempt < C.groupTries && low !== 0; attempt++) {
    const groups: ClubId[][] = Array.from({ length: count }, () => []);
    for (let pot = 0; pot < 4; pot++) rng.shuffle(ranked.slice(pot * count, (pot + 1) * count)).forEach((id, g) => groups[g]!.push(id));
    let clash = 0;
    // Aynı ülkeden her kulüp çifti bir çakışmadır: aynı grupta üç kulüp, iki ayrı gruptaki ikişer kulüpten kötüdür.
    for (const group of groups) for (let i = 1; i < group.length; i++) for (let j = 0; j < i; j++) if (state.clubs[group[i]!]!.nation === state.clubs[group[j]!]!.nation) clash++;
    if (low < 0 || clash < low) {
      best = groups;
      low = clash;
    }
  }
  return best;
}

function draftRegion(state: GameState, region: RegionCup, clubs: readonly ClubId[]): Draft {
  const table = region.form === 'table';
  const groups = region.form === 'groups' ? drawGroups(state, clubs, deriveRng(state.meta.seed, 'cupgroups', state.season, region.kind)) : [];
  // Tabloda ilk yarı, gruplarda ilk ikiler elemeye çıkar; baştan elemede bütün kulüpler oynar.
  const through = region.form === 'knockout' ? clubs.length : clubs.length / 2;
  const plan = knockoutPlan(through);
  const slots = CONT_KO_WEEKS.slice(CONT_KO_WEEKS.length - plan.length);
  return {
    cup: {
      id: 0, kind: region.kind, nation: -1, clubs: [...clubs].sort((a, b) => a - b), byes: [],
      groups: groups.map((g) => ({ clubs: g, table: createTable(g) })), groupRounds: region.matches, direct: table ? through : 0, qual: null,
      rounds: [], winner: -1, yellowLimit: C.yellowLimit[region.kind]!, cards: cardRules(discOf(region.kind + 1)),
    },
    days: slots.map((weeks) => cupDay(state.season, weeks[0]!, REGION_WEEKDAY)),
    returnDays: slots.map((weeks) => (weeks.length > 1 ? cupDay(state.season, weeks[1]!, REGION_WEEKDAY) : -1)),
    plan,
    groupDays: CONT_PHASE_WEEKS.map((w) => cupDay(state.season, w, REGION_WEEKDAY)),
    phaseSize: table ? clubs.length : 0, qualDays: [], qualTies: 0, preDays: [],
  };
}

/** Grup ya da baştan eleme düzenindeki bölge kupası başlıyor: katılım payı, kupa listeleri ve (gruptaysa) kullanıcıya rakipleri. */
function startRegion(state: GameState, cup: Cup): void {
  payEntryMoney(state, cup, cup.clubs, false);
  for (const id of cup.clubs) refreshEuroList(state, state.clubs[id]!);
  const user = state.user.clubId;
  const at = cup.groups.findIndex((g) => g.clubs.includes(user));
  if (at < 0) return;
  const opps = cup.groups[at]!.clubs.filter((id) => id !== user).map((id) => state.clubs[id]!.name).join(', ');
  addInboxItem(state, 'inbox.cupGroupDraw', { cup: cup.kind, nation: '', group: at, matches: cup.groupRounds, opps }, { t: 'cup', id: cup.id });
}

/** Plandaki düşme yerleri (kupa sırası) kupa türüne çevrilir: [tür, aşama, tür, aşama]; −1 elenir. */
function dropCodes(to: readonly number[]): number[] {
  return to.map((v, i) => (i % 2 === 0 && v >= 0 ? CONT_KINDS[v]! : v));
}

/**
 * Yükselme play-off'u: katılanlar lig bitince belli olur (`startPlayoff`), o yüzden kupa boş kurulur. Yarı final
 * ve final tek maçtır, ligde üstte bitirenin sahasında oynanır; kart cezaları ligle ortaktır.
 */
function draftPlayoff(state: GameState, comp: Competition): Draft {
  const rounds = titleRounds(comp.rules);
  const days = roundDays(state.season, comp.weekday, comp.rounds, rounds);
  let end = days[days.length - 1]!;
  if (rounds > 0) {
    // Şampiyonluk play-off'u: ligin maç gününde haftada bir tur, tek maç, ligde üstte bitirenin sahasında.
    const plan: number[] = [];
    for (let n = comp.rules.title!; n >= 1; n /= 2) plan.push(n);
    return {
      cup: {
        id: 0, kind: CUP.playoff, nation: comp.nation, clubs: [], byes: [], groups: [], groupRounds: 0, direct: 0, qual: null,
        rounds: [], winner: -1, yellowLimit: comp.rules.yellowLimit,
        cards: { ...comp.rules.cards, redBan: [...comp.rules.cards.redBan] },
      },
      days: plan.map((_, i) => end + 7 * (i + 1)), returnDays: [], plan, groupDays: [], phaseSize: 0, qualDays: [], qualTies: 0, preDays: [],
    };
  }
  // --- ligler başlangıç ---
  if (hasRelPlayoff(state, comp)) {
    // Düşme play-off'u: tek eşleşme, çift maç; iki lig de bittikten sonra oynanır.
    const lower = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier + 1)!;
    const lowerDays = roundDays(state.season, lower.weekday, lower.rounds);
    end = Math.max(end, lowerDays[lowerDays.length - 1]!);
    return {
      cup: {
        id: 0, kind: CUP.playoff, nation: comp.nation, clubs: [], byes: [], groups: [], groupRounds: 0, direct: 0, qual: null,
        rounds: [], winner: -1, yellowLimit: comp.rules.yellowLimit,
        cards: { ...comp.rules.cards, redBan: [...comp.rules.cards.redBan] },
      },
      days: [end + PLAYOFF_DAYS[0]!], returnDays: [end + PLAYOFF_DAYS[1]!], plan: [1], groupDays: [], phaseSize: 0, qualDays: [], qualTies: 0, preDays: [],
    };
  }
  // --- ligler son ---
  return {
    cup: {
      id: 0, kind: CUP.playoff, nation: comp.nation, clubs: [], byes: [], groups: [], groupRounds: 0, direct: 0, qual: null,
      rounds: [], winner: -1, yellowLimit: comp.rules.yellowLimit,
      // Play-off ligin devamıdır: kart kuralları da ligin o sezonki kurallarıdır.
      cards: { ...comp.rules.cards, redBan: [...comp.rules.cards.redBan] },
    },
    days: PLAYOFF_DAYS.map((d) => end + d), returnDays: [], plan: [2, 1], groupDays: [], phaseSize: 0, qualDays: [], qualTies: 0, preDays: [],
  };
}

/** Play-off oynanan ligler (ülke ve kademe sırasıyla): üst kademesi olan ve kuralında play-off bulunanlar. */
function playoffComps(state: GameState, nation: number): Competition[] {
  return state.comps
    .filter((c) => c.nation === nation && ((c.rules.title ?? 0) > 0 || hasRelPlayoff(state, c) || (c.rules.playoff > 0 && c.rules.promoted > 0 && state.comps.some((u) => u.nation === nation && u.tier === c.tier - 1))))
    .sort((a, b) => a.tier - b.tier);
}

// --- ligler başlangıç ---
/** Ligin düşme play-off'u var mı: kuralı açık, düşen yeri ve alt ligi olan lig. Play-off kupası bu lige bağlıdır. */
export function hasRelPlayoff(state: GameState, comp: Competition): boolean {
  return (comp.rules.relPlayoff ?? 0) > 0 && comp.rules.relegated > 0 && state.comps.some((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
}

/** Düşme play-off'unun iki kulübü: [üst ligin son düşme yerindeki, alt ligin son yükselme yerindeki]; ligler bitmeden null. */
export function relPlayoffPair(state: GameState, comp: Competition): [ClubId, ClubId] | null {
  const lower = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
  if (!lower || !hasRelPlayoff(state, comp)) return null;
  const places = Math.min(comp.rules.relegated, lower.rules.promoted);
  const upperRow = comp.table[comp.table.length - places];
  const lowerRow = lower.table[places - 1];
  if (places < 1 || !upperRow || !lowerRow) return null;
  return [upperRow.club, lowerRow.club];
}

/**
 * Düşme play-off'u: üst lig ve alt lig bitince eşleşme belli olur. İlk maç üst lig kulübünün, rövanş alt lig
 * kulübünün sahasındadır; toplam skor eşitse uzatma ve penaltılar (çift maçlı kupa turu gibi).
 */
function startRelPlayoff(state: GameState, comp: Competition): void {
  const cup = playoffCupOf(state, comp);
  const lower = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
  if (!cup || !lower || cup.clubs.length > 0 || cup.rounds.length === 0) return;
  if (!comp.table.every((r) => r.p >= comp.rounds) || !lower.table.every((r) => r.p >= lower.rounds)) return;
  const pair = relPlayoffPair(state, comp);
  if (!pair) return;
  cup.clubs = [...pair].sort((a, b) => a - b);
  fillRound(state, cup, cup.rounds[0]!, 1, [pair]);
  addNews(state, 'news.relPlayoffStart', { comp: comp.name, club: state.clubs[pair[0]]!.name, opp: state.clubs[pair[1]]!.name }, { t: 'cup', id: cup.id });
}
// --- ligler son ---

/** Ligin (o sezonki) yükselme play-off'u; lig play-off oynamıyorsa undefined. */
export function playoffCupOf(state: GameState, comp: Competition): Cup | undefined {
  const index = playoffComps(state, comp.nation).indexOf(comp);
  if (index < 0) return undefined;
  return state.cups.filter((c) => c.kind === CUP.playoff && c.nation === comp.nation)[index];
}

/** Play-off kupasının ligi. */
export function playoffCompOf(state: GameState, cup: Cup): Competition | undefined {
  if (cup.kind !== CUP.playoff) return undefined;
  const index = state.cups.filter((c) => c.kind === CUP.playoff && c.nation === cup.nation).indexOf(cup);
  return playoffComps(state, cup.nation)[index];
}

/** Eleme tablosunda seribaşlarının yeri: [0], [0, 1], [0, 3, 2, 1] … (komşu eşleşmelerin en iyileri bir sonraki turda buluşur). */
function bracket(size: number): number[] {
  let out = [0];
  while (out.length < size) out = out.flatMap((k, i) => (i % 2 === 0 ? [k, out.length * 2 - 1 - k] : [out.length * 2 - 1 - k, k]));
  return out;
}

/** Kupanın gösterilen türü: iki konferanslı ligin şampiyonluk play-off'u kendi adını taşır (6), öbürleri kendi türüdür. */
export function shownKind(state: GameState, cup: Cup): number {
  const league = playoffCompOf(state, cup);
  return league && titleRounds(league.rules) > 0 ? 6 : cup.kind;
}

/**
 * Lig bitti: doğrudan çıkanlardan sonraki dört kulüp play-off'a girer. Yarı finalde üstteki iki kulüp ev sahibidir
 * (ilk sıradaki sonuncuyla, ikinci üçüncüyle eşleşir).
 */
function startPlayoff(state: GameState, comp: Competition): void {
  const cup = playoffCupOf(state, comp);
  if (!cup || cup.clubs.length > 0 || cup.rounds.length === 0) return;
  const title = comp.rules.title ?? 0;
  if (title > 0 && comp.conf) {
    // Şampiyonluk play-off'u: konferansın ilk `title` kulübü (birinci sonuncuyla …). Tablo sabittir: komşu iki eşleşmenin
    // galipleri karşılaşır, konferansın birincisiyle ikincisi ancak konferans finalinde buluşur; finali iki konferansın galibi oynar.
    const pairs: [ClubId, ClubId][] = [];
    for (const conf of comp.conf) {
      const seeds = comp.table.filter((r) => conf.includes(r.club)).slice(0, title).map((r) => r.club);
      for (const k of bracket(title / 2)) pairs.push([seeds[k]!, seeds[title - 1 - k]!]);
    }
    cup.clubs = pairs.flat().sort((a, b) => a - b);
    fillRound(state, cup, cup.rounds[0]!, title, pairs);
    addNews(state, 'news.titleStart', { comp: comp.name, count: cup.clubs.length }, { t: 'cup', id: cup.id });
    return;
  }
  const first = comp.rules.promoted - 1;
  const seeds = comp.table.slice(first, first + comp.rules.playoff).map((r) => r.club);
  if (seeds.length < 4) return;
  cup.clubs = [...seeds].sort((a, b) => a - b);
  fillRound(state, cup, cup.rounds[0]!, 2, [[seeds[0]!, seeds[3]!], [seeds[1]!, seeds[2]!]]);
  addNews(state, 'news.playoffStart', { comp: comp.name, clubs: seeds.map((id) => state.clubs[id]!.name).join(', ') }, { t: 'cup', id: cup.id });
}

/**
 * Oynanan lig maçını puan durumuna işler: sıralama (kural ikili averajsa o da), lig bittiyse play-off eşleşmeleri.
 * Fikstürün skoru ve `played` alanı önceden yazılmış olmalıdır.
 */
export function applyLeagueResult(state: GameState, fixture: Fixture): void {
  if (fixture.cup >= 0) return;
  const comp = state.comps[fixture.comp]!;
  applyResult(comp.table, comp.rules, fixture.home, fixture.away, fixture.hg, fixture.ag);
  applyHeadToHead(comp.table, comp.rules, state.fixtures, comp.id);
  if ((comp.rules.playoff > 0 || (comp.rules.title ?? 0) > 0) && comp.table.every((r) => r.p >= comp.rounds)) startPlayoff(state, comp);
  // Düşme play-off'u iki ligin bitişine bakar: lig ya da bir üst kademesi bu kuralı taşıyorsa denenir.
  if (hasRelPlayoff(state, comp)) startRelPlayoff(state, comp);
  const upper = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier - 1);
  if (upper && hasRelPlayoff(state, upper)) startRelPlayoff(state, upper);
}

/**
 * Süper kupanın [hafta, gün] yeri: sezon öncesinin son çarşambası. İki kulüpten biri o hafta kıta kupasının üçüncü ön eleme
 * turunu oynuyorsa (ya da oraya çıkabilir, düşebilirse) maç bir önceki hafta sonuna alınır: iki tarafında da en az üç gün
 * kalsın diye üst kupadaki kulüp için cumartesi (salı oynar), orta kupadaki için pazar (perşembe oynar).
 */
function superSlot(entries: readonly ContEntry[], champion: ClubId, rival: ClubId): [number, number] {
  const inPre = (entry: ContEntry | undefined): boolean => entry !== undefined && entry.pre.some((x) => x.enter.includes(champion) || x.enter.includes(rival));
  if (inPre(entries[0])) return [SUPER_WEEK - 1, 5];
  if (inPre(entries[1])) return [SUPER_WEEK - 1, 6];
  return [SUPER_WEEK, NATIONAL_WEEKDAY];
}

/**
 * Sezonun kupalarını kurar; kupa fikstürlerini (ön eleme, lig aşaması ve eleme yer tutucuları) döndürür.
 * Fikstürlerin kimlikleri çağıran tarafından verilir; ardından `bindCupFixtures` çağrılmalıdır.
 */
export function buildCups(state: GameState, archive: SeasonArchive | undefined): Fixture[] {
  // Kıta kupası listeleri sezonluktur: yenisi lig aşaması kurasında kurulur.
  for (const club of state.clubs) club.euro = [];
  const drafts: Draft[] = [];
  const nations: number[] = [];
  for (const comp of state.comps) if (!nations.includes(comp.nation)) nations.push(comp.nation);
  nations.sort((a, b) => a - b);
  const entries = continentalEntrants(state, archive);
  for (const nation of nations) {
    // Arka plan ülkesi yalnızca kıta kupası rakibidir: ulusal kupası ve süper kupası kurulmaz.
    if (isBackground(state, nation)) continue;
    const clubs: ClubId[] = [];
    for (const comp of state.comps) if (comp.nation === nation) clubs.push(...comp.clubs);
    if (clubs.length >= 2) drafts.push(draftKnockout(state, CUP.national, nation, clubs, NATIONAL_WEEKS, NATIONAL_WEEKDAY));
    // Süper kupa: lig şampiyonu ile kupa şampiyonu (aynı kulüpse lig ikincisi).
    const order = packNation(state, nation).noSuper ? [] : lastOrder(state, nation, archive);
    if (order.length >= 2) {
      const champion = order[0]!;
      let rival = lastWinner(state, archive, CUP.national, nation);
      if (rival < 0 || rival === champion || !state.clubs[rival]) rival = order[1]!;
      const [week, weekday] = superSlot(entries, champion, rival);
      drafts.push(draftKnockout(state, CUP.super, nation, [champion, rival], [week], weekday));
    }
  }
  entries.forEach((entry, k) => drafts.push(draftContinental(state, CONT_KINDS[k]!, entry)));
  // Yükselme play-off'ları Avrupa kupalarından sonra, Avrupa dışı kıta kupaları en sonda kurulur (kupa kimlikleri öbür kupaların kurasını etkilemesin).
  for (const nation of nations) for (const comp of playoffComps(state, nation)) drafts.push(draftPlayoff(state, comp));
  for (const region of REGION_CUPS) {
    const clubs = regionEntrants(state, region, archive);
    if (clubs.length > 0) drafts.push(draftRegion(state, region, clubs));
  }

  const fixtures: Fixture[] = [];
  state.cups = drafts.map((draft, id) => {
    const cup = draft.cup;
    cup.id = id;
    (cup.pre ?? []).forEach((round, j) => {
      for (const day of draft.preDays[j]!) for (let i = 0; i < round.size; i++) fixtures.push(emptyFixture(id, -(j + 1), day, -1, -1));
    });
    if (cup.qual) {
      for (const day of draft.qualDays) for (let i = 0; i < draft.qualTies; i++) fixtures.push(emptyFixture(id, 0, day, -1, -1));
    }
    // Lig aşaması: kura ön elemeden sonra çekilir, o yüzden maçlar yer tutucudur.
    for (let round = 1; round <= (draft.phaseSize > 0 ? cup.groupRounds : 0); round++) {
      for (let i = 0; i < draft.phaseSize / 2; i++) fixtures.push(emptyFixture(id, round, draft.groupDays[round - 1]!, -1, -1));
    }
    cup.groups.forEach((group, g) => {
      const rng = deriveRng(state.meta.seed, 'cupfixtures', state.season, id, g);
      for (const pairing of doubleRoundRobin(group.clubs, rng)) {
        fixtures.push(emptyFixture(id, pairing.round, draft.groupDays[pairing.round - 1]!, pairing.home, pairing.away));
      }
    });
    draft.plan.forEach((ties, r) => {
      const second = draft.returnDays[r] ?? -1;
      cup.rounds.push({ day: draft.days[r]!, legs: second >= 0 ? 2 : 1, fixtures: [], ties: [] });
      for (let i = 0; i < ties; i++) fixtures.push(emptyFixture(id, cup.groupRounds + r + 1, draft.days[r]!, -1, -1));
      if (second >= 0) for (let i = 0; i < ties; i++) fixtures.push(emptyFixture(id, cup.groupRounds + r + 1, second, -1, -1));
    });
    return cup;
  });
  return fixtures;
}

/** Fikstür kimlikleri verildikten sonra: turları fikstürlerine bağlar, ilk turların ve ön elemenin kurasını işler. */
export function bindCupFixtures(state: GameState): void {
  for (const f of state.fixtures) {
    if (f.cup < 0) continue;
    const cup = state.cups[f.cup]!;
    if (f.round < 0) cup.pre?.[-f.round - 1]?.fixtures.push(f.id);
    else if (f.round === 0) cup.qual?.fixtures.push(f.id);
    else if (f.round > cup.groupRounds) cup.rounds[f.round - cup.groupRounds - 1]!.fixtures.push(f.id);
  }
  for (const cup of state.cups) {
    // Ön turlu ya da üst kupadan kulüp bekleyen kupanın kuraları sırası gelince çekilir (`drawEurope`).
    if (cup.wait || (cup.pre && cup.pre.length > 0)) continue;
    if (cup.qual) {
      const pairs = cup.qual.ties.map((t): [ClubId, ClubId] => [t.home, t.away]);
      cup.qual.ties = [];
      fillRound(state, cup, cup.qual, STAGE_QUAL, pairs);
      payEntryMoney(state, cup, pairs.flat(), true);
    } else if (cup.groupRounds === 0 && cup.kind !== CUP.playoff) drawRound(state, cup, 0);
    // Tek tablolu bölge kupasının başlangıcı lig aşaması kurasındadır (`drawLeaguePhase`).
    if (regionOf(cup) && cup.direct === 0) startRegion(state, cup);
  }
  drawEurope(state);
}

/**
 * Tur adı kodu: eşleşme sayısı (1 final, 2 yarı final …); ulusal kupanın ön eleme turunda `STAGE_PRELIM`,
 * lig aşamalı kupanın play-off turunda `STAGE_PLAYOFF`. Tur adı arayüzde bundan üretilir.
 */
export function roundSize(cup: Cup, index: number): number {
  const round = cup.rounds[index]!;
  const ties = round.fixtures.length / round.legs;
  if (index === 0 && hasPlayoffRound(cup)) return STAGE_PLAYOFF;
  const next = cup.rounds[index + 1];
  return index === 0 && next && (next.fixtures.length / next.legs) * 2 !== ties ? STAGE_PRELIM : ties;
}

/** Fikstürün turu: ön eleme, eleme turu ya da (grup / lig aşaması maçında) undefined. */
export function roundOf(cup: Cup, fixture: Fixture): CupRound | undefined {
  if (fixture.round < 0) return cup.pre?.[-fixture.round - 1];
  if (fixture.round === 0) return cup.qual ?? undefined;
  return fixture.round > cup.groupRounds ? cup.rounds[fixture.round - cup.groupRounds - 1] : undefined;
}

/** Fikstürün eşleşmesi (ilk maç ya da rövanş); kura çekilmediyse ya da grup maçıysa undefined. */
export function tieOf(state: GameState, fixture: Fixture): CupTie | undefined {
  const cup = fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
  if (!cup) return undefined;
  return roundOf(cup, fixture)?.ties.find((t) => t.fixture === fixture.id || t.second === fixture.id);
}

/**
 * Turu belirleyen eleme maçında (tek maç ya da rövanş) eşleşmenin o maçtan önceki skoru, o maçın [ev, deplasman]
 * sırasıyla (tek maçta [0, 0]). Maç bu bilgiyle oynanır: 90 dakika sonunda toplam skor eşitse uzatmaya gidilir; uzatmasız turda
 * (Güney Amerika kupasında final öncesi, `playsExtraTime`) doğrudan penaltılar atılır, hocalar yine toplam skora bakar.
 * Tur belirlemeyen maçta (lig, grup, ilk maç) ve süper kupada null.
 */
export function tieContext(state: GameState, fixture: Fixture): number[] | null {
  const tie = tieOf(state, fixture);
  if (!tie) return null;
  const cup = state.cups[fixture.cup]!;
  if (!regionOf(cup) && !playsExtraTime(cup, fixture.round)) return null;
  if (tie.second < 0) return [0, 0];
  if (tie.second !== fixture.id) return null;
  const first = state.fixtures[tie.fixture];
  return first && first.played ? [first.ag, first.hg] : null;
}

/** Kupanın bu turunda eşitlikte uzatma oynanır mı; oynanmazsa doğrudan penaltılar atılır. `round`: fikstürün tur numarası. */
export function playsExtraTime(cup: Cup, round: number): boolean {
  const region = regionOf(cup);
  if (region) return region.extra === 'all' || round === cup.groupRounds + cup.rounds.length;
  return C.extraTime[cup.kind] !== false;
}

/** İlk maçın dersi: iki takımın kendi koridorlarından yediği tehlikeli girişler eşleşmeye yazılır. */
export function noteFirstLeg(state: GameState, fixture: Fixture, danger: readonly [readonly number[], readonly number[]]): void {
  const tie = tieOf(state, fixture);
  if (!tie || tie.second < 0 || tie.fixture !== fixture.id) return;
  tie.memo = [...danger[0].slice(0, 3), ...danger[1].slice(0, 3)];
}

/** Rövanşa çıkan kulübün elindeki bilgi: ilk maçtaki fark ve (kayıtlıysa) koridor koridor tehlike. */
export interface ReturnLeg {
  /** İlk maçtan gelen fark (artı: kulüp önde). */
  lead: number;
  /** İlk maçın skoru, kulübün bakışıyla [attığı, yediği]. */
  first: [number, number];
  /** Kulübün ilk maçta kendi sol, orta, sağ koridorundan yediği tehlikeli giriş; kayıt yoksa null. */
  conceded: number[] | null;
  /** Kulübün ilk maçta kendi sol, orta, sağ kanadından yaptığı tehlikeli giriş; kayıt yoksa null. */
  created: number[] | null;
}

/** Fikstür bir rövanşsa ve ilk maç oynandıysa kulübün rövanş bilgisi; değilse null. */
export function returnLegOf(state: GameState, fixture: Fixture, clubId: ClubId): ReturnLeg | null {
  const tie = tieOf(state, fixture);
  if (!tie || tie.second !== fixture.id) return null;
  const first = state.fixtures[tie.fixture];
  if (!first || !first.played) return null;
  const wasHome = tie.home === clubId;
  if (!wasHome && tie.away !== clubId) return null;
  const gf = wasHome ? first.hg : first.ag;
  const ga = wasHome ? first.ag : first.hg;
  let conceded: number[] | null = null;
  let created: number[] | null = null;
  if (tie.memo.length === 6) {
    const own = wasHome ? tie.memo.slice(0, 3) : tie.memo.slice(3, 6);
    const other = wasHome ? tie.memo.slice(3, 6) : tie.memo.slice(0, 3);
    conceded = own;
    // Rakibin sağ koridoru bizim sol kanadımızdır.
    created = [other[2]!, other[1]!, other[0]!];
  }
  return { lead: gf - ga, first: [gf, ga], conceded, created };
}

/** Fikstürün tur adı kodu (`roundSize` ile aynı ölçek; grup maçında 0). */
export function stageOf(cup: Cup, fixture: Fixture): number {
  if (fixture.round < 0) return STAGE_PRE + fixture.round + 1;
  if (fixture.round === 0) return STAGE_QUAL;
  if (fixture.round <= cup.groupRounds) return cup.direct > 0 ? STAGE_PHASE : STAGE_GROUP;
  return roundSize(cup, fixture.round - cup.groupRounds - 1);
}

function roundEntrants(cup: Cup, index: number): ClubId[] {
  if (index === 0) {
    if (cup.groupRounds > 0) return [];
    return cup.clubs.filter((id) => !cup.byes.includes(id));
  }
  const winners = cup.rounds[index - 1]!.ties.map((t) => t.winner);
  return index === 1 ? [...winners, ...cup.byes] : winners;
}

function announceDraw(state: GameState, cup: Cup, round: CupRound, stage: number, tie: CupTie): void {
  const user = state.user.clubId;
  if (tie.home !== user && tie.away !== user) return;
  const opp = state.clubs[tie.home === user ? tie.away : tie.home]!;
  addInboxItem(
    state, round.legs === 2 ? 'inbox.cupDrawLegs' : 'inbox.cupDraw',
    { cup: shownKind(state, cup), nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: stage, opp: opp.name, home: tie.home === user ? 1 : 0 },
    { t: 'cup', id: cup.id },
  );
}

/** Eşleşmeleri turun fikstürlerine yazar: çift maçlı turda ilk maçın ev sahibi rövanşta deplasmandadır. */
function fillRound(state: GameState, cup: Cup, round: CupRound, stage: number, pairs: [ClubId, ClubId][]): void {
  round.ties = pairs.map(([home, away], i) => {
    const first = state.fixtures[round.fixtures[i]!]!;
    first.home = home;
    first.away = away;
    const tie = emptyTie(home, away);
    tie.fixture = first.id;
    if (round.legs === 2) {
      const ret = state.fixtures[round.fixtures[pairs.length + i]!]!;
      ret.home = away;
      ret.away = home;
      tie.second = ret.id;
    }
    return tie;
  });
  for (const tie of round.ties) announceDraw(state, cup, round, stage, tie);
}

/**
 * Eleme turunun kurası: kalan kulüpler karıştırılır, sırayla eşleşir (ilk çekilen ev sahibi). Lig aşamalı
 * kupada play-off'tan sonraki turda doğrudan çıkanlar play-off'u geçenlerle eşleşir ve rövanşı içeride oynar.
 */
export function drawRound(state: GameState, cup: Cup, index: number): void {
  const round = cup.rounds[index];
  if (!round || round.ties.length > 0) return;
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, index);
  const pairs: [ClubId, ClubId][] = [];
  const league = playoffCompOf(state, cup);
  if (league) {
    // Ligde üstte bitiren ev sahibidir. Yükselme play-off'unda galipler sıralarına göre, şampiyonluk play-off'unda (tablosu
    // sabittir) komşu eşleşmelerin galipleri karşılaşır.
    const winners = cup.rounds[index - 1]!.ties.map((t) => t.winner);
    if (titleRounds(league.rules) === 0) winners.sort((a, b) => positionOf(league.table, a) - positionOf(league.table, b));
    for (let i = 0; i + 1 < winners.length; i += 2) {
      pairs.push([winners[i]!, winners[i + 1]!].sort((a, b) => positionOf(league.table, a) - positionOf(league.table, b)) as [ClubId, ClubId]);
    }
  } else if (regionOf(cup) && index === 0) {
    // Baştan eleme (Kuzey Amerika): itibarı yüksek yarı seri başıdır, rövanşı içeride oynar; aynı ülkenin kulüpleri olabildiğince ayrılır.
    const ranked = byRep(state, cup.clubs);
    const seeded = ranked.slice(0, ranked.length / 2);
    const others = rng.shuffle(ranked.slice(ranked.length / 2));
    separateNations(state, seeded, others);
    seeded.forEach((club, i) => pairs.push([others[i]!, club]));
  } else if (hasPlayoffRound(cup) && index === 1) {
    const winners = rng.shuffle(cup.rounds[0]!.ties.map((t) => t.winner));
    const seeded = rng.shuffle([...cup.byes]);
    winners.forEach((club, i) => pairs.push([club, seeded[i]!]));
  } else {
    const pool = rng.shuffle(roundEntrants(cup, index));
    for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i]!, pool[i + 1]!]);
  }
  fillRound(state, cup, round, roundSize(cup, index), pairs);
}

/** Gruplardan sonra ilk eleme turu: grup birincileri, başka grupların ikincileriyle eşleşir (birinciler ev sahibi; çift maçlı turda rövanşta). */
function drawAfterGroups(state: GameState, cup: Cup): void {
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, 0);
  const count = cup.groups.length;
  const shift = count > 1 ? rng.int(1, count - 1) : 0;
  const pairs: [ClubId, ClubId][] = [];
  for (let g = 0; g < count; g++) {
    const first = cup.groups[g]!.table[0]!.club;
    const second = cup.groups[(g + shift) % count]!.table[1]!.club;
    pairs.push(cup.rounds[0]!.legs === 2 ? [second, first] : [first, second]);
  }
  payReach(state, cup, 0, pairs.flat());
  fillRound(state, cup, cup.rounds[0]!, roundSize(cup, 0), rng.shuffle(pairs));
}

/**
 * Lig aşaması bitti: ilk `direct` takım ikinci eleme turuna çıkar, sonraki takımlar play-off oynar (üst yarı
 * seri başıdır ve rövanşı içeride oynar), kalanlar elenir.
 */
function drawAfterPhase(state: GameState, cup: Cup): void {
  const order = cup.groups[0]!.table.map((r) => r.club);
  const round = cup.rounds[0]!;
  const ties = round.fixtures.length / round.legs;
  if (!hasPlayoffRound(cup)) {
    drawFromTable(state, cup, order);
    return;
  }
  cup.byes = order.slice(0, cup.direct).sort((a, b) => a - b);
  const seeded = order.slice(cup.direct, cup.direct + ties);
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, 0);
  const others = rng.shuffle(order.slice(cup.direct + ties, cup.direct + ties * 2));
  const pairs: [ClubId, ClubId][] = [];
  seeded.forEach((club, i) => {
    if (others[i] !== undefined) pairs.push([others[i], club]);
  });
  fillRound(state, cup, round, STAGE_PLAYOFF, pairs);
  const user = state.user.clubId;
  const pos = order.indexOf(user) + 1;
  if (pos === 0) return;
  if (pos <= cup.direct) addInboxItem(state, 'inbox.cupPhaseDirect', { cup: cup.kind, nation: '', pos }, { t: 'cup', id: cup.id });
  else if (pos > cup.direct + ties * 2) addInboxItem(state, 'inbox.cupPhaseOut', { cup: cup.kind, nation: '', pos }, { t: 'cup', id: cup.id });
}

/**
 * Play-off turu olmayan lig aşaması (Asya) bitti: ilk `direct` takım eleme turuna çıkar. Birinci sonuncuyla, ikinci bir üstündekiyle …
 * eşleşir; tabloda üstte bitiren rövanşı içeride oynar. Kalanlar elenir.
 */
function drawFromTable(state: GameState, cup: Cup, order: readonly ClubId[]): void {
  const through = order.slice(0, cup.direct);
  const pairs = bracket(cup.direct / 2).map((k): [ClubId, ClubId] => [through[cup.direct - 1 - k]!, through[k]!]);
  payReach(state, cup, 0, through);
  fillRound(state, cup, cup.rounds[0]!, roundSize(cup, 0), pairs);
  const pos = order.indexOf(state.user.clubId) + 1;
  if (pos === 0) return;
  addInboxItem(state, pos <= cup.direct ? 'inbox.cupTableThrough' : 'inbox.cupTableOut', { cup: cup.kind, nation: '', pos, count: cup.direct }, { t: 'cup', id: cup.id });
}

// --- ligler başlangıç ---
/**
 * Lig aşamasının torbaları (kıta havuzlu dünyada, 36 takım): kulüpler itibar sırasıyla torbalara ayrılır; üst
 * kupada unvan sahibi birinci torbanın başındadır. 8 maçlı kupada dört torba (her torbadan iki rakip, biri içeride
 * biri dışarıda), 6 maçlı kupada altı torba (her torbadan bir rakip). Başka ölçüde boş döner.
 */
export function phasePotList(state: GameState, cup: Cup, clubs: readonly ClubId[]): ClubId[][] {
  const count = cup.groupRounds === 8 ? 4 : cup.groupRounds === 6 ? 6 : 0;
  if (!hasEuroPool(state) || !isEuropean(cup) || count === 0 || clubs.length !== C.phaseSize || clubs.length % count !== 0) return [];
  const ranked = byRep(state, clubs);
  const archive = state.archive[state.archive.length - 1];
  const holder = cup.kind === CUP.contA && archive && archive.season === state.season - 1 ? lastWinner(state, archive, cup.kind, -1) : -1;
  const at = ranked.indexOf(holder);
  if (at > 0) ranked.unshift(ranked.splice(at, 1)[0]!);
  const size = clubs.length / count;
  const pots: ClubId[][] = [];
  for (let p = 0; p < count; p++) pots.push(ranked.slice(p * size, (p + 1) * size));
  return pots;
}

function phasePots(state: GameState, cup: Cup, clubs: readonly ClubId[], rng: ReturnType<typeof deriveRng>, nationOf: (id: ClubId) => number) {
  const pots = phasePotList(state, cup, clubs);
  return pots.length > 0 ? pottedPhase(pots, cup.groupRounds, rng, nationOf, C.potCap, C.potSearch) : null;
}
// --- ligler son ---

function tieLoser(tie: CupTie): ClubId {
  return tie.winner === tie.home ? tie.away : tie.home;
}

function qualDone(cup: Cup | undefined): boolean {
  // Ön turlu kupada play-off kurası geç çekilir: kurası çekilmemiş play-off bitmiş sayılmaz.
  return !cup || !cup.qual || (cup.qual.ties.length > 0 && cup.qual.ties.every((t) => t.winner >= 0));
}

/** Ön tur `index` kuraya giren kulüpler: turda ilk kez girenler, önceki ön turun bay geçenleri ve kazananları. */
function prePool(cup: Cup, index: number): ClubId[] {
  const round = cup.pre![index]!;
  if (index === 0) return [...round.enter];
  const prev = cup.pre![index - 1]!;
  const played = new Set(prev.ties.flatMap((t) => [t.home, t.away]));
  const byes = prePool(cup, index - 1).filter((id) => !played.has(id));
  return [...round.enter, ...byes, ...prev.ties.map((t) => t.winner)];
}

/** Bu sezon herhangi bir kıta kupasının ön turunda eşleşen kulüpler (ön eleme katılım primi bir kez ödenir). */
function prePlayers(state: GameState): Set<ClubId> {
  const out = new Set<ClubId>();
  for (const cup of state.cups) for (const round of cup.pre ?? []) for (const tie of round.ties) out.add(tie.home).add(tie.away);
  return out;
}

/** Ön turun bir yolunun kurası: üst yarı seri başıdır ve rövanşı kendi sahasında oynar; sığmayan en güçlüler bay geçer. */
function preRoundPairs(state: GameState, pool: readonly ClubId[], size: number, rng: ReturnType<typeof deriveRng>): [ClubId, ClubId][] {
  const ranked = byRep(state, pool);
  const players = ranked.slice(ranked.length - 2 * size);
  const seeded = players.slice(0, size);
  const others = rng.shuffle(players.slice(size));
  separateNations(state, seeded, others);
  return seeded.map((club, i): [ClubId, ClubId] => [others[i]!, club]);
}

/**
 * Ön turun kurası (V4.1 / D9.2): kulüpler itibar sırasına dizilir, üst yarısı seri başıdır (aynı ülkeden eşleşme
 * olabildiğince ayrılır). Üst kupada şampiyonlar yolu ile lig yolu ayrı çekilir (`PreRound.path`). Katılım primi kulübün o
 * sezonki ilk ön eleme eşleşmesinde bir kez yazılır: üst kupadan düşen ikinci kez almaz.
 */
function drawPre(state: GameState, cup: Cup, index: number): void {
  const round = cup.pre![index]!;
  if (round.ties.length > 0) return;
  const paid = prePlayers(state);
  const pool = prePool(cup, index);
  const rng = deriveRng(state.meta.seed, 'cuppre', state.season, cup.kind, index);
  const champs = pool.filter((id) => cup.champs?.includes(id));
  const league = pool.filter((id) => !cup.champs?.includes(id));
  const own = round.path ?? round.size;
  const split = own < round.size && champs.length === 2 * own && league.length === 2 * (round.size - own);
  const pairs = split
    ? [...preRoundPairs(state, champs, own, rng), ...preRoundPairs(state, league, round.size - own, deriveRng(state.meta.seed, 'cuppre', state.season, cup.kind, index, 1))]
    : preRoundPairs(state, pool, round.size, rng);
  fillRound(state, cup, round, STAGE_PRE - index, pairs);
  payEntryMoney(state, cup, pairs.flat().filter((id) => !paid.has(id)), true);
}

/** Play-off kurası: doğrudan girenler (üst kupalardan düşenler dahil) ile son ön turdan çıkanlar. */
function drawPlayoffRound(state: GameState, cup: Cup): void {
  const paid = prePlayers(state);
  const pre = cup.pre ?? [];
  const last = pre[pre.length - 1];
  const played = new Set((last?.ties ?? []).flatMap((t) => [t.home, t.away]));
  const through = last ? [...prePool(cup, pre.length - 1).filter((id) => !played.has(id)), ...last.ties.map((t) => t.winner)] : [];
  const ties = drawQual(state, cup.kind, [...(cup.wait ?? []), ...through], cup.champs ?? []);
  const pairs = ties.map((t): [ClubId, ClubId] => [t.home, t.away]);
  fillRound(state, cup, cup.qual!, STAGE_QUAL, pairs);
  payEntryMoney(state, cup, pairs.flat().filter((id) => !paid.has(id)), true);
}

const roundDone = (round: CupRound): boolean => round.ties.length > 0 && round.ties.every((t) => t.winner >= 0);

/** Bu kupanın bu aşamasına (`DROP` ölçeği) kulüp düşüren bütün ön turlar bitti mi. */
function arrivalsDone(state: GameState, cup: Cup, stage: number): boolean {
  for (const upper of state.cups) {
    if (!isContinental(upper) || upper.kind >= cup.kind) continue;
    for (const round of upper.pre ?? []) {
      if (roundDone(round)) continue;
      if (!round.to) {
        // Şema 24 ve öncesinde kurulmuş kupa: üst kupanın bütün ön turları alt kupaya (`Cup.late`) düşer.
        if ((cup.late ?? 0) > 0) return false;
        continue;
      }
      for (let i = 0; i < round.to.length; i += 2) if (round.to[i] === cup.kind && round.to[i + 1] === stage) return false;
    }
  }
  return true;
}

/** Sırası gelen bütün kıta kupası kuraları: ön turlar, play-off, lig aşaması. Çekilmiş kuraya dokunmaz. */
function drawEurope(state: GameState): void {
  for (const cup of state.cups) {
    if (!isContinental(cup)) continue;
    const pre = cup.pre ?? [];
    let ready = true;
    for (let j = 0; j < pre.length && ready; j++) {
      if (pre[j]!.ties.length === 0 && arrivalsDone(state, cup, -(j + 1))) drawPre(state, cup, j);
      ready = roundDone(pre[j]!);
    }
    if (ready && cup.wait && cup.qual && cup.qual.ties.length === 0 && arrivalsDone(state, cup, DROP.playoff)) drawPlayoffRound(state, cup);
  }
  drawLeaguePhases(state);
}

/** Kullanıcı bir ön turda elendi: nereye düştüğü (ya da yolun bittiği) gelen kutusuna yazılır. */
function preOutNews(state: GameState, cup: Cup, index: number, winner: ClubId, lower: Cup | undefined, stage: number): void {
  const opp = state.clubs[winner]!.name;
  if (!lower) addInboxItem(state, 'inbox.cupOut', { cup: cup.kind, nation: '', left: STAGE_PRE - index, opp }, { t: 'cup', id: cup.id });
  else {
    const left = stage < 0 ? STAGE_PRE + stage + 1 : stage === DROP.playoff ? STAGE_QUAL : STAGE_PHASE;
    addInboxItem(state, 'inbox.cupPreDrop', { cup: cup.kind, nation: '', opp, lower: lower.kind, left }, { t: 'cup', id: lower.id });
  }
}

/** Ön tur bitti: elenenler planlandıkları kupaya ve tura geçer (`PreRound.to`). */
function dropFromPre(state: GameState, cup: Cup, index: number): void {
  const round = cup.pre![index]!;
  if (!round.to) {
    if (index === cup.pre!.length - 1) dropFromOldPre(state, cup);
    return;
  }
  const user = state.user.clubId;
  const own = round.path ?? round.size;
  round.ties.forEach((tie, i) => {
    const at = i < own ? 0 : 2;
    const loser = tieLoser(tie);
    const stage = round.to![at + 1]!;
    const lower = round.to![at]! >= 0 ? state.cups.find((c) => isContinental(c) && c.kind === round.to![at]) : undefined;
    if (lower && !lower.clubs.includes(loser)) {
      lower.clubs.push(loser);
      lower.clubs.sort((a, b) => a - b);
      if (stage < 0) lower.pre![-stage - 1]!.enter.push(loser);
      else if (stage === DROP.playoff) lower.wait!.push(loser);
    }
    if (loser === user) preOutNews(state, cup, index, tie.winner, lower, stage);
  });
}

/**
 * Şema 24 ve öncesinde kurulmuş kupa (V4.1 / D9.2; süren sezonda biter): üst kupanın ön turlarında elenenler, bütün ön
 * turlar bitince alt kupanın play-off'una (yoksa lig aşamasına) yer kadar, itibar sırasıyla düşer.
 */
function dropFromOldPre(state: GameState, cup: Cup): void {
  const pre = cup.pre!;
  const lower = cup.kind === CUP.contA ? state.cups.find((c) => c.kind === CUP.contC && c.nation < 0 && (c.late ?? 0) > 0 && c.groups.length === 0) : undefined;
  const all = pre.flatMap((r) => r.ties.map(tieLoser));
  const losers = lower ? byRep(state, all).slice(0, lower.late ?? 0) : [];
  for (const id of losers) {
    if (!lower!.clubs.includes(id)) lower!.clubs.push(id);
    lower!.wait?.push(id);
  }
  lower?.clubs.sort((a, b) => a - b);
  const user = state.user.clubId;
  const j = pre.findIndex((r) => r.ties.some((t) => tieLoser(t) === user));
  if (j < 0) return;
  preOutNews(state, cup, j, pre[j]!.ties.find((t) => tieLoser(t) === user)!.winner, losers.includes(user) ? lower : undefined, lower?.wait ? DROP.playoff : DROP.league);
}

/** Lig aşamasının kurası: ön elemeyi geçenler, doğrudan girenler ve üst kupanın ön elemesinden düşenler. */
function drawLeaguePhase(state: GameState, cup: Cup): void {
  const losers = new Set(cup.qual ? cup.qual.ties.map(tieLoser) : []);
  // Ön turda elenenler (V4.1 / D9.2) de lig aşamasına girmez.
  for (const round of cup.pre ?? []) for (const tie of round.ties) losers.add(tieLoser(tie));
  const clubs = cup.clubs.filter((id) => !losers.has(id));
  if (clubs.length % 2 === 1) clubs.pop();
  cup.groups = [{ clubs, table: createTable(clubs) }];
  // Kura: aynı ülkenin kulüpleri eşleşmez, bir kulüp aynı ülkeden en çok iki rakiple oynar (olabildiğince).
  const phaseRng = deriveRng(state.meta.seed, 'cupphase', state.season, cup.id);
  const nationOf = (id: ClubId) => state.clubs[id]!.nation;
  const pairings = phasePots(state, cup, clubs, phaseRng, nationOf) ?? leaguePhaseBy(clubs, cup.groupRounds, phaseRng, nationOf);
  const user = state.user.clubId;
  const opponents: string[] = [];
  for (let round = 1; round <= cup.groupRounds; round++) {
    const slots = state.fixtures.filter((f) => f.cup === cup.id && f.round === round);
    pairings.filter((p) => p.round === round).forEach((p, i) => {
      const fixture = slots[i];
      if (!fixture) return;
      fixture.home = p.home;
      fixture.away = p.away;
      if (p.home === user) opponents.push(state.clubs[p.away]!.name);
      if (p.away === user) opponents.push(state.clubs[p.home]!.name);
    });
  }
  // Liste lig aşamasıyla başlar: kupadaki her kulübün listesi kurulur (kullanıcı ilk maça kadar değiştirebilir).
  for (const id of clubs) refreshEuroList(state, state.clubs[id]!);
  payEntryMoney(state, cup, clubs, false);
  if (clubs.includes(user)) {
    addInboxItem(
      state, 'inbox.cupPhaseDraw',
      { cup: cup.kind, nation: '', count: clubs.length, matches: cup.groupRounds, opps: opponents.join(', '), list: contListRule(cup).max, age: C.listYouthAge },
      { t: 'cup', id: cup.id },
    );
  }
}

/** Kurası çekilmemiş lig aşamaları: kendi ön elemesi ve üst kupanın ön elemesi bittiyse kura çekilir. */
function drawLeaguePhases(state: GameState): void {
  for (const cup of state.cups) {
    if (!isContinental(cup) || cup.direct === 0 || cup.groups.length > 0) continue;
    const upper = state.cups.find((c) => isContinental(c) && c.kind === cup.kind - 1);
    // Üst kupaların ön turlarından düşenleri bekleyen kupa, onlar gelmeden çekilmez.
    if (qualDone(cup) && qualDone(upper) && arrivalsDone(state, cup, DROP.league)) drawLeaguePhase(state, cup);
  }
}

/** Ön eleme bitti: kaybedenler bir alt kupanın lig aşamasına düşer, lig aşaması kuraları çekilir. */
function afterQualifying(state: GameState, cup: Cup): void {
  const lower = state.cups.find((c) => isContinental(c) && c.kind === cup.kind + 1);
  const user = state.user.clubId;
  for (const tie of cup.qual!.ties) {
    const loser = tieLoser(tie);
    if (lower && lower.groups.length === 0 && !lower.clubs.includes(loser)) lower.clubs.push(loser);
    if (tie.home !== user && tie.away !== user) continue;
    const opp = state.clubs[tie.winner === user ? loser : tie.winner]!.name;
    if (tie.winner === user) addInboxItem(state, 'inbox.cupQualWon', { cup: cup.kind, nation: '', opp }, { t: 'cup', id: cup.id });
    else if (lower) addInboxItem(state, 'inbox.cupQualDrop', { cup: cup.kind, nation: '', opp, lower: lower.kind }, { t: 'cup', id: lower.id });
    else addInboxItem(state, 'inbox.cupOut', { cup: cup.kind, nation: '', left: STAGE_QUAL, opp }, { t: 'cup', id: cup.id });
  }
  if (lower) lower.clubs.sort((a, b) => a - b);
  drawLeaguePhases(state);
}

/** Maç verisi olmadan (yalnızca testlerde ve eski çağrılarda): oynayabilecek en güçlü 11 ve varsa kalecisi. */
function squadPenSide(state: GameState, club: Club, disc: number): PenSide {
  const fit = squadOf(state, club).filter((p) => canPlay(state, club, p, disc)).sort((a, b) => b.ca - a.ca || a.id - b.id);
  const keeper = fit.find((p) => p.pos[P.GK]! >= 15);
  const eleven = keeper ? [keeper] : [];
  for (const p of fit) {
    if (eleven.length >= 11) break;
    if (p !== keeper && (p.pos[P.GK]! < 15 || !keeper)) eleven.push(p);
  }
  return penSideOfPlayers(eleven, club.tactic.pens);
}

/**
 * Penaltı atışları. `sides` maçı bitiren oyunculardan kurulur ([ev, deplasman]); verilmezse kadronun en
 * güçlü 11'i atar. Sonuç maçın normal skorundan ayrıdır.
 */
export function shootout(state: GameState, fixture: Fixture, sides?: readonly [PenSide, PenSide]): Shootout {
  const rng = deriveRng(state.meta.seed, 'pens', state.season, fixture.id);
  const disc = fixtureDisc(state, fixture);
  return runShootout(rng, sides ?? [squadPenSide(state, state.clubs[fixture.home]!, disc), squadPenSide(state, state.clubs[fixture.away]!, disc)]);
}

function finishCup(state: GameState, cup: Cup, tie: CupTie): void {
  cup.winner = tie.winner;
  const user = state.user.clubId;
  const nation = cup.nation >= 0 ? state.nations[cup.nation]!.name : '';
  // Final penaltılarla bittiyse haber ve gelen kutusu bunu ayrıca söyler (kazananın ve kaybedenin atış skoru).
  const onPens = tie.pens.length === 2;
  const won = onPens ? Math.max(tie.pens[0]!, tie.pens[1]!) : 0;
  const lost = onPens ? Math.min(tie.pens[0]!, tie.pens[1]!) : 0;
  const loser = tie.home === tie.winner ? tie.away : tie.home;
  const league = playoffCompOf(state, cup);
  // --- ligler başlangıç ---
  if (league && hasRelPlayoff(state, league)) {
    // Düşme play-off'u: kazanan ertesi sezon üst ligde oynar (üst lig kulübü kalır ya da alt lig kulübü çıkar).
    const stays = league.clubs.includes(tie.winner);
    const params = { club: state.clubs[tie.winner]!.name, opp: state.clubs[loser]!.name, comp: league.name };
    addNews(state, stays ? 'news.relPlayoffStays' : 'news.relPlayoffUp', params, { t: 'cup', id: cup.id });
    if (tie.winner === user || loser === user) {
      const won = tie.winner === user;
      addInboxItem(
        state, won ? (stays ? 'inbox.relPlayoffStayed' : 'inbox.relPlayoffUp') : (stays ? 'inbox.relPlayoffMissed' : 'inbox.relPlayoffDown'),
        { comp: league.name, opp: state.clubs[won ? loser : tie.winner]!.name }, { t: 'cup', id: cup.id },
      );
    }
    return;
  }
  // --- ligler son ---
  if (league && titleRounds(league.rules) > 0) {
    addNews(state, 'news.champion', { club: state.clubs[tie.winner]!.name, comp: league.name }, { t: 'club', id: tie.winner });
    if (tie.winner === user) addInboxItem(state, 'inbox.titleWon', { comp: league.name, opp: state.clubs[loser]!.name }, { t: 'cup', id: cup.id });
    else if (loser === user) addInboxItem(state, 'inbox.titleLost', { comp: league.name, opp: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
    return;
  }
  if (league) {
    // Play-off kupa değildir: kazanan üst lige çıkar, haber ve gelen kutusu bunu söyler.
    const upper = state.comps.find((c) => c.nation === league.nation && c.tier === league.tier - 1);
    const params = { club: state.clubs[tie.winner]!.name, opp: state.clubs[loser]!.name, comp: upper?.name ?? league.name };
    addNews(state, 'news.playoffWinner', params, { t: 'cup', id: cup.id });
    if (tie.winner === user) addInboxItem(state, 'inbox.playoffWon', params, { t: 'cup', id: cup.id });
    else if (loser === user) addInboxItem(state, 'inbox.playoffLost', { ...params, club: state.clubs[loser]!.name, opp: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
    return;
  }
  if (onPens) {
    addNews(
      state, 'news.cupWinnerPens',
      { cup: cup.kind, nation, club: state.clubs[tie.winner]!.name, opp: state.clubs[loser]!.name, won, lost },
      { t: 'cup', id: cup.id },
    );
  } else addNews(state, 'news.cupWinner', { cup: cup.kind, nation, club: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
  if (tie.winner === user) {
    if (onPens) addInboxItem(state, 'inbox.cupWonPens', { cup: cup.kind, nation, opp: state.clubs[loser]!.name, won, lost }, { t: 'cup', id: cup.id });
    else addInboxItem(state, 'inbox.cupWon', { cup: cup.kind, nation }, { t: 'cup', id: cup.id });
  } else if (tie.home === user || tie.away === user) {
    if (onPens) addInboxItem(state, 'inbox.cupFinalLostPens', { cup: cup.kind, nation, opp: state.clubs[tie.winner]!.name, won, lost }, { t: 'cup', id: cup.id });
    else addInboxItem(state, 'inbox.cupFinalLost', { cup: cup.kind, nation, opp: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
  }
}

/** Kıta kupası maç primleri: lig aşamasında galibiyet ve beraberlik (hasılat her maçta olduğu gibi ayrıca yazılır). */
function payMatchMoney(state: GameState, cup: Cup, fixture: Fixture): void {
  if (!isContinental(cup)) return;
  const k = contIndex(cup.kind);
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  if (fixture.round < 1 || fixture.round > cup.groupRounds || (cup.direct === 0 && !regionOf(cup))) return;
  if (fixture.hg === fixture.ag) {
    earnEuro(home, C.moneyDraw[k]!);
    earnEuro(away, C.moneyDraw[k]!);
  } else earnEuro(fixture.hg > fixture.ag ? home : away, C.moneyWin[k]!);
}

/** Kıta kupasında tur atlayanın primi (tur ilerledikçe büyür); finali kazanan şampiyonluk primini alır. */
function payRoundMoney(state: GameState, cup: Cup, index: number, winner: ClubId): void {
  if (!isContinental(cup)) return;
  const k = contIndex(cup.kind);
  const last = index === cup.rounds.length - 1;
  if (regionOf(cup) && !last) {
    payReach(state, cup, index + 1, [winner]);
    return;
  }
  earnEuro(state.clubs[winner]!, last ? C.moneyWinner[k]! : C.moneyRound[k]! * (index + 1));
}

/** Avrupa dışı kıta kupasında eleme turuna (`index`: 0 ilk eleme turu) çıkmanın primi; Avrupa kupalarında iş yapmaz (`payRoundMoney`). */
function payReach(state: GameState, cup: Cup, index: number, clubs: readonly ClubId[]): void {
  const money = regionOf(cup) ? C.moneyReach[contIndex(cup.kind) - 3]![index]! : 0;
  if (money > 0) for (const id of clubs) earnEuro(state.clubs[id]!, money);
}

/** Kıta kupasına katılım primi: ön elemeye girene küçük, lig aşamasına girene büyük pay. */
function payEntryMoney(state: GameState, cup: Cup, clubs: readonly ClubId[], qualifying: boolean): void {
  const k = contIndex(cup.kind);
  for (const id of clubs) earnEuro(state.clubs[id]!, qualifying ? C.moneyQual[k]! : C.moneyEntry[k]!);
}

/**
 * Sezon sonu: kıta kupasındaki sonuçlar kulübün itibarını yükseltir (galibiyet 2, beraberlik 1, eleme maçı +1
 * puan; puanın itibar karşılığı kupaya göre değişir, şampiyonluk ayrıca sayılır).
 */
export function applyEuropeReputation(state: GameState): void {
  const gain = new Map<ClubId, number>();
  const add = (club: ClubId, value: number) => gain.set(club, (gain.get(club) ?? 0) + value);
  for (const f of state.fixtures) {
    if (f.cup < 0 || !f.played) continue;
    const cup = state.cups[f.cup]!;
    if (!isContinental(cup)) continue;
    const per = C.repPerPoint[contIndex(cup.kind)]!;
    const ko = f.round > cup.groupRounds ? 1 : 0;
    add(f.home, per * ((f.hg > f.ag ? 2 : f.hg === f.ag ? 1 : 0) + ko));
    add(f.away, per * ((f.ag > f.hg ? 2 : f.hg === f.ag ? 1 : 0) + ko));
  }
  for (const cup of state.cups) if (isContinental(cup) && cup.winner >= 0) add(cup.winner, C.repPerPoint[contIndex(cup.kind)]! * 6);
  // V4.1 / P1c: kıta başarısının itibar kazancı ülkenin en üst lig basamağının (`repTop`) `repHead` üstünde doyar. Lig sırası
  // itibarı her sezon basamağına `reputation.drift` payıyla çekerken kazanç sınırsız eklenince denge itibarı basamak +
  // kazanç / drift oluyordu: sürekli kıtada oynayan en büyük kulüpler 10 sezonda itibar tavanına (10000) dayanıyor, gelir
  // %30–60 artıyordu (havuz, `v4-ayar-1`: en zengin gelir 1,05 → 1,36 Mr; enflasyonsuz modelde zirve durağan olmalı).
  for (const [id, value] of gain) {
    const club = state.clubs[id]!;
    const ceiling = (repLeague(packNation(state, club.nation), 1)?.repTop ?? 10000) + C.repHead;
    club.rep = Math.max(1, Math.min(10000, club.rep + Math.min(value, Math.max(0, ceiling - club.rep))));
  }
}

/** Transfer çekiciliği: bu sezon kıta kupasında oynayan kulüp, oyuncunun gözünde itibarından daha caziptir. */
export function europeAppeal(state: GameState, club: ClubId): number {
  const cup = continentalCupOf(state, club);
  return cup ? C.appeal[contIndex(cup.kind)]! : 0;
}

/**
 * Eşleşmenin sonucu: tek maçta maçın, çift maçta iki maçın toplam skoru; eşitlikte penaltılar. İlk maçtan sonra
 * tur atlayan belli olmaz (null döner, `tie.winner` -1 kalır).
 */
function settleTie(
  state: GameState, round: CupRound, fixture: Fixture, sides?: readonly [PenSide, PenSide], extra?: readonly number[],
): Shootout | null {
  const tie = round.ties.find((t) => t.fixture === fixture.id || t.second === fixture.id)!;
  if (round.legs === 2 && tie.fixture === fixture.id) return null;
  // Uzatma oynandıysa golleri ayrıca saklanır (fikstürün skoru uzatmayı içerir).
  tie.extra = extra && extra.length === 2 ? [extra[0]!, extra[1]!] : [];
  let home = fixture.hg;
  let away = fixture.ag;
  if (round.legs === 2) {
    const first = state.fixtures[tie.fixture]!;
    home += first.ag;
    away += first.hg;
  }
  // Normal skor fikstürde, atış skoru `tie.pens` içinde, tur atlayan `tie.winner` içinde ayrı ayrı durur.
  let pens: Shootout | null = null;
  if (home === away) {
    pens = shootout(state, fixture, sides);
    tie.pens = [pens.score[0], pens.score[1]];
    tie.winner = tie.pens[0]! > tie.pens[1]! ? fixture.home : fixture.away;
  } else tie.winner = home > away ? fixture.home : fixture.away;
  return pens;
}

/**
 * Maçın kartları oyunculara işlendikten sonra çağrılır: bu maç ön elemeyi ya da kupanın kuralındaki eleme turunu
 * (kıta kupalarında çeyrek final) bitirdiyse tek sarılar silinir. Turun son maçında görülen sarılar da silinenler
 * arasındadır: birikim sonraki aşamaya taşınmaz; kesinleşmiş men cezası kalır.
 */
export function wipeYellowsAfter(state: GameState, fixture: Fixture): void {
  if (fixture.cup < 0) return;
  const cup = state.cups[fixture.cup]!;
  if (fixture.round === 0) {
    const qual = cup.qual;
    if (qual && cup.cards.wipeAfterQual && qual.ties.every((t) => t.winner >= 0)) {
      wipeCupYellows(state, cup, qual.ties.flatMap((t) => [t.home, t.away]));
    }
    return;
  }
  if (fixture.round <= cup.groupRounds) return;
  const round = cup.rounds[fixture.round - cup.groupRounds - 1];
  if (round && wipesAfterRound(cup, round.ties.length) && round.ties.every((t) => t.winner >= 0)) {
    wipeCupYellows(state, cup, round.ties.map((t) => t.winner));
  }
}

/**
 * Oynanan kupa maçını kupaya işler: ön eleme, grup / lig aşaması tablosu ya da eleme sonucu (gerekirse
 * penaltılar). Tur bittiyse sonraki turun kurası çekilir. Lig maçında hiçbir şey yapmaz.
 */
export function applyCupResult(
  state: GameState, fixture: Fixture, sides?: readonly [PenSide, PenSide], extra?: readonly number[],
): Shootout | null {
  if (fixture.cup < 0) return null;
  const cup = state.cups[fixture.cup]!;
  const user = state.user.clubId;
  payMatchMoney(state, cup, fixture);
  if (fixture.round < 0) {
    // Ön tur (V4.1 / D9.2): tur bitince elenenler alt kupaya geçer, sırası gelen kuralar çekilir.
    const index = -fixture.round - 1;
    const round = cup.pre?.[index];
    if (!round) return null;
    const pens = settleTie(state, round, fixture, sides, extra);
    if (round.ties.some((t) => t.winner < 0)) return pens;
    dropFromPre(state, cup, index);
    drawEurope(state);
    return pens;
  }
  if (fixture.round === 0) {
    if (!cup.qual) return null;
    const pens = settleTie(state, cup.qual, fixture, sides, extra);
    if (cup.qual.ties.every((t) => t.winner >= 0)) afterQualifying(state, cup);
    return pens;
  }
  if (fixture.round <= cup.groupRounds) {
    const group = cup.groups.find((g) => g.clubs.includes(fixture.home))!;
    applyResult(group.table, GROUP_RULES, fixture.home, fixture.away, fixture.hg, fixture.ag);
    // Grup / lig aşaması bittiyse eleme kurası.
    for (const f of state.fixtures) if (f.cup === cup.id && f.round >= 1 && f.round <= cup.groupRounds && f.home >= 0 && !f.played) return null;
    if (cup.direct > 0) {
      drawAfterPhase(state, cup);
      return null;
    }
    drawAfterGroups(state, cup);
    if (cup.clubs.includes(user) && !cup.rounds[0]!.ties.some((t) => t.home === user || t.away === user)) {
      addInboxItem(state, 'inbox.cupGroupOut', { cup: cup.kind, nation: '' }, { t: 'cup', id: cup.id });
    }
    return null;
  }
  const index = fixture.round - cup.groupRounds - 1;
  const round = cup.rounds[index]!;
  const pens = settleTie(state, round, fixture, sides, extra);
  const tie = round.ties.find((t) => t.fixture === fixture.id || t.second === fixture.id)!;
  if (tie.winner < 0) return pens;
  payRoundMoney(state, cup, index, tie.winner);
  const last = index === cup.rounds.length - 1;
  if (!last && tie.winner !== user && (tie.home === user || tie.away === user)) {
    addInboxItem(
      state, 'inbox.cupOut',
      { cup: shownKind(state, cup), nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: roundSize(cup, index), opp: state.clubs[tie.winner]!.name },
      { t: 'cup', id: cup.id },
    );
  }
  if (round.ties.some((t) => t.winner < 0)) return pens;
  if (last) finishCup(state, cup, tie);
  else drawRound(state, cup, index + 1);
  return pens;
}

/**
 * Oynanmış maçta tarafın sonucu: 2 kazandı, 1 berabere, 0 kaybetti. Kupa elemesinde turu belirleyen maç
 * berabere bittiyse tur atlayan kazanmış sayılır; çift maçlı turun berabere biten ilk maçı beraberliktir.
 */
export function fixtureOutcome(state: GameState, fixture: Fixture, club: ClubId): number {
  const mine = fixture.home === club ? fixture.hg : fixture.ag;
  const theirs = fixture.home === club ? fixture.ag : fixture.hg;
  if (mine !== theirs) return mine > theirs ? 2 : 0;
  if (fixture.cup < 0) return 1;
  const tie = tieOf(state, fixture);
  if (!tie || tie.winner < 0 || (tie.second >= 0 && tie.fixture === fixture.id)) return 1;
  return tie.winner === club ? 2 : 0;
}

/** Sezon sonu: kupa sonuçlarının özeti (arşiv için). */
export function cupSummaries(state: GameState): SeasonCupSummary[] {
  const out: SeasonCupSummary[] = [];
  for (const cup of state.cups) {
    const final = cup.rounds[cup.rounds.length - 1]?.ties[0];
    if (cup.winner < 0 || !final) continue;
    out.push({ kind: cup.kind, nation: cup.nation, winner: cup.winner, runnerUp: final.home === cup.winner ? final.away : final.home });
  }
  return out;
}

/**
 * Sezon sonu: kıta kupalarındaki sonuçlardan ülke katsayıları. Galibiyet 2, beraberlik 1 puan (penaltıya giden
 * eleme maçı beraberlik sayılır), oynanan her eleme turu +1; ülkenin puanı katılan kulüp sayısına bölünür. Avrupa dışı kupalar sayılmaz.
 */
export function updateCoefficients(state: GameState): void {
  const points = new Map<number, number>();
  const entered = new Map<number, number>();
  let any = false;
  for (const cup of state.cups) {
    if (!isEuropean(cup)) continue;
    any = true;
    for (const id of cup.clubs) {
      const nation = state.clubs[id]!.nation;
      entered.set(nation, (entered.get(nation) ?? 0) + 1);
    }
  }
  if (!any) return;
  // Kıta havuzlu dünyada (2026/27 katsayı düzenine yakın): ön eleme maçları yarım sayılır, üst kupanın lig
  // aşamasına katılan kulüp ek puan alır. Havuzsuz dünyada hesap değişmez.
  const pool = hasEuroPool(state);
  const add = (club: ClubId, value: number) => {
    const nation = state.clubs[club]!.nation;
    points.set(nation, (points.get(nation) ?? 0) + value);
  };
  for (const f of state.fixtures) {
    if (f.cup < 0 || !f.played) continue;
    const cup = state.cups[f.cup]!;
    if (!isEuropean(cup)) continue;
    const share = pool && f.round <= 0 ? C.coefQualShare : 1;
    if (f.hg > f.ag) add(f.home, 2 * share);
    else if (f.hg < f.ag) add(f.away, 2 * share);
    else {
      add(f.home, share);
      add(f.away, share);
    }
    if (f.round > cup.groupRounds) {
      add(f.home, 1);
      add(f.away, 1);
    }
  }
  if (pool) {
    const top = state.cups.find((c) => c.kind === CUP.contA);
    for (const id of top?.groups[0]?.clubs ?? []) add(id, C.coefTopBonus);
  }
  for (const nation of state.nations) {
    const clubs = entered.get(nation.id) ?? 0;
    if (clubs === 0) continue;
    nation.coef.push(Math.round(((points.get(nation.id) ?? 0) * 100) / clubs));
    if (nation.coef.length > 5) nation.coef.shift();
  }
}
