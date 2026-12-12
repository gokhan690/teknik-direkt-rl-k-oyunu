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

import { ageOn, fromYmd, nextWeekday, type Day, type Weekday } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { BALANCE } from '../balance';
import { penSideOfPlayers, runShootout, type PenSide } from '../match/shootout';
import type { Shootout } from '../match/types';
import { EngineError } from '../model/errors';
import { earnEuro } from '../finance/owner';
import { P } from '../model/attrs';
import { fixtureDisc } from '../player/stats';
import type {
  Club, ClubId, Competition, Cup, CupRound, CupTie, Fixture, GameState, LeagueRules, SeasonArchive, SeasonCupSummary,
} from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { wipeCupYellows, wipesAfterRound } from '../player/discipline';
import { canPlay, squadOf } from '../world/lookup';
import { doubleRoundRobin, leaguePhaseBy, roundDays } from './schedule';
import { applyHeadToHead, applyResult, createTable, positionOf } from './table';


export const CUP = { national: 0, super: 1, contA: 2, contB: 3, contC: 4, playoff: 5 } as const;
const C = BALANCE.cup;

/** Grup aşamasında puanlama (küme değişimi alanları kullanılmaz). */
const GROUP_RULES: LeagueRules = { pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 0, subs: 5, bench: 9, yellowLimit: 0, h2h: false, playoff: 0 };

/** Kupa haftaları: 1 Ağustos'tan sonraki ilk pazartesiden sayılan hafta numaraları (lig hafta sonu oynanır). */
const NATIONAL_WEEKS = [3, 7, 12, 17, 23, 29, 35, 40];
const NATIONAL_WEEKDAY = 2;
const SUPER_WEEK = 0;
/** Kıta kupaları: ön eleme (ilk maç, rövanş), lig aşaması ve eleme turları (son tur final, tek maç). */
const CONT_QUAL_WEEKS = [1, 2];
const CONT_PHASE_WEEKS = [6, 8, 11, 13, 16, 18, 24, 25];
/** Lig aşamasında takım başına maç sayısı, kupaya göre [üst, orta, alt] (2026/27 düzeni: 8, 8, 6). */
const CONT_PHASE_MATCHES = [8, 8, 6];
const CONT_KO_WEEKS: readonly (readonly number[])[] = [[27, 28], [31, 32], [37, 38], [42]];
const CONT_WEEKDAY = [1, 3, 3];
const CONT_KINDS = [CUP.contA, CUP.contB, CUP.contC] as const;
const CONT_MIN_NATIONS = 4;
const CONT_MIN_CLUBS = 8;
/** Yükselme play-off'u: ligin son haftasından sonra yarı finalin (hafta içi) ve finalin (ligin maç günü) gün farkı. */
const PLAYOFF_DAYS = [3, 7];

/** Tur adı kodları (`roundSize` ve görünümler): ön eleme (ulusal), play-off turu, kıta ön elemesi, lig aşaması. */
export const STAGE_PRELIM = -1;
export const STAGE_PLAYOFF = -2;
export const STAGE_QUAL = -3;
export const STAGE_PHASE = -4;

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

/**
 * Maçın kuralları (yedek/değişiklik): lig maçında ligin, ulusal kupada ev sahibinin liginin kuralları; kıta
 * kupasının kendi kuralı vardır (daha geniş yedek kulübesi).
 */
export function fixtureRules(state: GameState, fixture: Fixture): LeagueRules {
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

/** Kulübün bu sezon oynadığı kıta kupası; yoksa undefined. */
export function continentalCupOf(state: GameState, club: ClubId): Cup | undefined {
  let found: Cup | undefined;
  // Ön elemede elenip alt kupaya düşen kulüp iki kupanın da listesindedir: geçerli olan sonuncusudur.
  for (const cup of state.cups) if (isContinental(cup) && cup.clubs.includes(club)) found = cup;
  return found;
}

/**
 * Kıta kupası listesini kurar ya da onarır: ayrılan oyuncular düşer, boş yerler en güçlü oyuncularla dolar
 * (gençler yer tutmaz). Kullanıcının seçtikleri korunur.
 */
export function refreshEuroList(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  const ids = new Set(squad.map((p) => p.id));
  const list = club.euro.filter((id) => ids.has(id));
  const rest = squad
    .filter((p) => !list.includes(p.id) && ageOn(p.birth, state.today) > C.listYouthAge)
    .sort((a, b) => b.ca - a.ca || a.id - b.id);
  // En az iki kaleci listede olsun.
  const keepers = (members: readonly number[]) => squad.filter((p) => members.includes(p.id) && p.pos[P.GK]! >= 15).length;
  for (const p of rest) {
    if (list.length >= C.listSize) break;
    if (p.pos[P.GK]! >= 15 && keepers(list) >= 3) continue;
    list.push(p.id);
  }
  club.euro = list.sort((a, b) => a - b);
}

/** Liste değişikliğine açık mı: lig aşamasının ilk maç gününe kadar ve transfer dönemi açıkken. */
export function euroListOpen(state: GameState, club: Club): boolean {
  const cup = continentalCupOf(state, club.id);
  if (!cup) return false;
  if (state.transfers.window !== 0) return true;
  for (const f of state.fixtures) if (f.cup === cup.id && f.round >= 1 && f.played) return false;
  return true;
}

/** Kullanıcı bir oyuncusunu kıta kupası listesine alır ya da listeden çıkarır. */
export function setEuroList(state: GameState, playerId: number, on: boolean): void {
  const bad = (reason: string): never => {
    throw new EngineError('game.badCommand', { reason });
  };
  const club = state.clubs[state.user.clubId]!;
  if (club.euro.length === 0 || !continentalCupOf(state, club.id)) bad('noEuroList');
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
  if (club.euro.length >= C.listSize) bad('euroListFull');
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
  if (summary) return [...summary.order];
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

/** Katsayı sırasına göre ülkeler (toplam katsayı büyükten küçüğe). */
export function nationRanking(state: GameState): number[] {
  const sum = (n: number) => state.nations[n]!.coef.reduce((a, b) => a + b, 0);
  const loaded: number[] = [];
  for (const comp of state.comps) if (!loaded.includes(comp.nation)) loaded.push(comp.nation);
  return loaded.sort((a, b) => sum(b) - sum(a) || a - b);
}

/** Bir kupanın katılımcıları: doğrudan lig aşamasına girenler ve ön eleme oynayanlar. */
export interface ContEntry {
  direct: ClubId[];
  qual: ClubId[];
}

/**
 * Ülkenin kıta kupası yerleri (`BALANCE.cup.access`, ülke sırasına göre): harf kupayı (A üst, B orta, C alt)
 * gösterir; büyük harf doğrudan lig aşaması, küçük harf ön elemedir. K / k orta kupadaki kupa şampiyonu yeridir.
 * Yerler lig sırasıyla dolar; kupa şampiyonu ligden daha üst bir kupaya girdiyse yeri sıradaki kulübe geçer.
 */
function nationSlots(row: string, order: readonly ClubId[], winner: ClubId, out: ContEntry[]): void {
  const taken = new Set<ClubId>();
  const cupIndex = row.search(/[Kk]/);
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]!;
    const cupSlot = ch === 'K' || ch === 'k';
    const cup = cupSlot ? 1 : 'ABC'.indexOf(ch.toUpperCase());
    if (cup < 0 || !out[cup]) continue;
    const qual = ch === ch.toLowerCase();
    // Kupa şampiyonu kendi yerini bekler; ondan önce yalnızca daha üst kupanın yeri ona ligden verilir.
    const waits = winner >= 0 && !taken.has(winner) && cupIndex > i && cup >= 1;
    let club = cupSlot && winner >= 0 && !taken.has(winner) ? winner : -1;
    if (club < 0) club = order.find((c) => !taken.has(c) && !(waits && c === winner)) ?? -1;
    if (club < 0) continue;
    taken.add(club);
    (qual ? out[cup]!.qual : out[cup]!.direct).push(club);
  }
}

/**
 * Kıta kupalarına katılacak kulüpler: [üst, orta, alt] kupa. Yeterli ülke yoksa boş. Ön eleme çift sayıda
 * kulüple oynanır; lig aşaması çift sayıda takımla kurulur (sayı tutmazsa son sıradaki kulüp dışarıda kalır).
 */
export function continentalEntrants(state: GameState, archive: SeasonArchive | undefined): ContEntry[] {
  const ranking = nationRanking(state);
  if (ranking.length < CONT_MIN_NATIONS) return [];
  const out: ContEntry[] = CONT_KINDS.map(() => ({ direct: [], qual: [] }));
  ranking.forEach((nation, rank) => {
    const row = C.access[Math.min(rank, C.access.length - 1)]!;
    const winner = lastWinner(state, archive, CUP.national, nation);
    nationSlots(row, lastOrder(state, nation, archive), winner >= 0 && state.clubs[winner]?.nation === nation ? winner : -1, out);
  });
  const held: ContEntry[] = [];
  for (let k = 0; k < out.length; k++) {
    const entry = out[k]!;
    if (entry.qual.length % 2 === 1) entry.direct.push(entry.qual.shift()!);
    const dropIn = k > 0 && held.length === k ? held[k - 1]!.qual.length / 2 : 0;
    if ((entry.direct.length + entry.qual.length / 2 + dropIn) % 2 === 1 && entry.direct.length > 0) entry.direct.pop();
    if (entry.direct.length + entry.qual.length / 2 + dropIn < CONT_MIN_CLUBS) break;
    held.push(entry);
  }
  return held;
}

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
      direct: 0, qual: null, rounds: [], winner: -1, yellowLimit: C.yellowLimit[kind]!,
    },
    days, returnDays: [], plan, groupDays: [], phaseSize: 0, qualDays: [],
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

function draftContinental(state: GameState, kind: number, entry: ContEntry, dropIn: number): Draft {
  const weekday = CONT_WEEKDAY[kind - CUP.contA]!;
  const size = entry.direct.length + entry.qual.length / 2 + dropIn;
  const bracket = phaseBracket(size);
  // Eleme: play-off turu (ağacın yarısı kadar eşleşme), ardından ağacın turları.
  const plan = [bracket / 2];
  for (let ties = bracket / 2; ties >= 1; ties /= 2) plan.push(ties);
  const slots = CONT_KO_WEEKS.slice(CONT_KO_WEEKS.length - plan.length);
  const qualDays = CONT_QUAL_WEEKS.map((w) => cupDay(state.season, w, weekday));
  let qual: CupRound | null = null;
  if (entry.qual.length > 0) {
    // Ön eleme kurası: itibarı yüksek yarı seri başıdır ve rövanşı kendi sahasında oynar.
    const rng = deriveRng(state.meta.seed, 'cupqual', state.season, kind);
    const ranked = byRep(state, entry.qual);
    const seeded = ranked.slice(0, ranked.length / 2);
    const others = rng.shuffle(ranked.slice(ranked.length / 2));
    separateNations(state, seeded, others);
    qual = { day: qualDays[0]!, legs: 2, fixtures: [], ties: seeded.map((club, i) => emptyTie(others[i]!, club)) };
  }
  return {
    cup: {
      id: 0, kind, nation: -1, clubs: [...entry.direct, ...entry.qual].sort((a, b) => a - b), byes: [], groups: [],
      groupRounds: phaseMatches(kind, size), direct: bracket / 2, qual, rounds: [], winner: -1,
      yellowLimit: C.yellowLimit[kind]!,
    },
    days: slots.map((weeks) => cupDay(state.season, weeks[0]!, weekday)),
    returnDays: slots.map((weeks) => (weeks.length > 1 ? cupDay(state.season, weeks[1]!, weekday) : -1)),
    plan,
    groupDays: CONT_PHASE_WEEKS.map((w) => cupDay(state.season, w, weekday)),
    phaseSize: size,
    qualDays,
  };
}

/**
 * Yükselme play-off'u: katılanlar lig bitince belli olur (`startPlayoff`), o yüzden kupa boş kurulur. Yarı final
 * ve final tek maçtır, ligde üstte bitirenin sahasında oynanır; kart cezaları ligle ortaktır.
 */
function draftPlayoff(state: GameState, comp: Competition): Draft {
  const days = roundDays(state.season, comp.weekday, comp.rounds);
  const end = days[days.length - 1]!;
  return {
    cup: {
      id: 0, kind: CUP.playoff, nation: comp.nation, clubs: [], byes: [], groups: [], groupRounds: 0, direct: 0, qual: null,
      rounds: [], winner: -1, yellowLimit: comp.rules.yellowLimit,
    },
    days: PLAYOFF_DAYS.map((d) => end + d), returnDays: [], plan: [2, 1], groupDays: [], phaseSize: 0, qualDays: [],
  };
}

/** Play-off oynanan ligler (ülke ve kademe sırasıyla): üst kademesi olan ve kuralında play-off bulunanlar. */
function playoffComps(state: GameState, nation: number): Competition[] {
  return state.comps
    .filter((c) => c.nation === nation && c.rules.playoff > 0 && c.rules.promoted > 0 && state.comps.some((u) => u.nation === nation && u.tier === c.tier - 1))
    .sort((a, b) => a.tier - b.tier);
}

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

/**
 * Lig bitti: doğrudan çıkanlardan sonraki dört kulüp play-off'a girer. Yarı finalde üstteki iki kulüp ev sahibidir
 * (ilk sıradaki sonuncuyla, ikinci üçüncüyle eşleşir).
 */
function startPlayoff(state: GameState, comp: Competition): void {
  const cup = playoffCupOf(state, comp);
  if (!cup || cup.clubs.length > 0 || cup.rounds.length === 0) return;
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
  if (comp.rules.playoff > 0 && comp.table.every((r) => r.p >= comp.rounds)) startPlayoff(state, comp);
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
  for (const nation of nations) {
    // Arka plan ülkesi yalnızca kıta kupası rakibidir: ulusal kupası ve süper kupası kurulmaz.
    if (isBackground(state, nation)) continue;
    const clubs: ClubId[] = [];
    for (const comp of state.comps) if (comp.nation === nation) clubs.push(...comp.clubs);
    if (clubs.length >= 2) drafts.push(draftKnockout(state, CUP.national, nation, clubs, NATIONAL_WEEKS, NATIONAL_WEEKDAY));
    // Süper kupa: lig şampiyonu ile kupa şampiyonu (aynı kulüpse lig ikincisi).
    const order = lastOrder(state, nation, archive);
    if (order.length >= 2) {
      const champion = order[0]!;
      let rival = lastWinner(state, archive, CUP.national, nation);
      if (rival < 0 || rival === champion || !state.clubs[rival]) rival = order[1]!;
      drafts.push(draftKnockout(state, CUP.super, nation, [champion, rival], [SUPER_WEEK], NATIONAL_WEEKDAY));
    }
  }
  const entries = continentalEntrants(state, archive);
  entries.forEach((entry, k) => {
    drafts.push(draftContinental(state, CONT_KINDS[k]!, entry, k > 0 ? entries[k - 1]!.qual.length / 2 : 0));
  });
  // Yükselme play-off'ları en sonda kurulur (kupa kimlikleri diğer kupaların kurasını etkilemesin diye).
  for (const nation of nations) for (const comp of playoffComps(state, nation)) drafts.push(draftPlayoff(state, comp));

  const fixtures: Fixture[] = [];
  state.cups = drafts.map((draft, id) => {
    const cup = draft.cup;
    cup.id = id;
    if (cup.qual) {
      for (const day of draft.qualDays) for (let i = 0; i < cup.qual.ties.length; i++) fixtures.push(emptyFixture(id, 0, day, -1, -1));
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
    if (f.round === 0) cup.qual?.fixtures.push(f.id);
    else if (f.round > cup.groupRounds) cup.rounds[f.round - cup.groupRounds - 1]!.fixtures.push(f.id);
  }
  for (const cup of state.cups) {
    if (cup.qual) {
      const pairs = cup.qual.ties.map((t): [ClubId, ClubId] => [t.home, t.away]);
      cup.qual.ties = [];
      fillRound(state, cup, cup.qual, STAGE_QUAL, pairs);
      payEntryMoney(state, cup, pairs.flat(), true);
    } else if (cup.groupRounds === 0 && cup.kind !== CUP.playoff) drawRound(state, cup, 0);
  }
  drawLeaguePhases(state);
}

/**
 * Tur adı kodu: eşleşme sayısı (1 final, 2 yarı final …); ulusal kupanın ön eleme turunda `STAGE_PRELIM`,
 * lig aşamalı kupanın play-off turunda `STAGE_PLAYOFF`. Tur adı arayüzde bundan üretilir.
 */
export function roundSize(cup: Cup, index: number): number {
  const round = cup.rounds[index]!;
  const ties = round.fixtures.length / round.legs;
  if (index === 0 && cup.direct > 0) return STAGE_PLAYOFF;
  const next = cup.rounds[index + 1];
  return index === 0 && next && (next.fixtures.length / next.legs) * 2 !== ties ? STAGE_PRELIM : ties;
}

/** Fikstürün turu: ön eleme, eleme turu ya da (grup / lig aşaması maçında) undefined. */
export function roundOf(cup: Cup, fixture: Fixture): CupRound | undefined {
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
 * sırasıyla (tek maçta [0, 0]). Maç bu bilgiyle oynanır: 90 dakika sonunda toplam skor eşitse uzatmaya gidilir.
 * Tur belirlemeyen maçta (lig, grup, ilk maç) ve uzatma oynanmayan kupada (süper kupa) null.
 */
export function tieContext(state: GameState, fixture: Fixture): number[] | null {
  const tie = tieOf(state, fixture);
  if (!tie || C.extraTime[state.cups[fixture.cup]!.kind] === false) return null;
  if (tie.second < 0) return [0, 0];
  if (tie.second !== fixture.id) return null;
  const first = state.fixtures[tie.fixture];
  return first && first.played ? [first.ag, first.hg] : null;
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
  if (fixture.round === 0) return STAGE_QUAL;
  if (fixture.round <= cup.groupRounds) return cup.direct > 0 ? STAGE_PHASE : 0;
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
    { cup: cup.kind, nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: stage, opp: opp.name, home: tie.home === user ? 1 : 0 },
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
    // Play-off finali: ligde üstte bitiren ev sahibidir.
    const winners = cup.rounds[index - 1]!.ties.map((t) => t.winner).sort((a, b) => positionOf(league.table, a) - positionOf(league.table, b));
    for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i]!, winners[i + 1]!]);
  } else if (cup.direct > 0 && index === 1) {
    const winners = rng.shuffle(cup.rounds[0]!.ties.map((t) => t.winner));
    const seeded = rng.shuffle([...cup.byes]);
    winners.forEach((club, i) => pairs.push([club, seeded[i]!]));
  } else {
    const pool = rng.shuffle(roundEntrants(cup, index));
    for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i]!, pool[i + 1]!]);
  }
  fillRound(state, cup, round, roundSize(cup, index), pairs);
}

/** Gruplardan sonra ilk eleme turu: grup birincileri, başka grupların ikincileriyle eşleşir (birinciler ev sahibi). */
function drawAfterGroups(state: GameState, cup: Cup): void {
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, 0);
  const count = cup.groups.length;
  const shift = count > 1 ? rng.int(1, count - 1) : 0;
  const pairs: [ClubId, ClubId][] = [];
  for (let g = 0; g < count; g++) pairs.push([cup.groups[g]!.table[0]!.club, cup.groups[(g + shift) % count]!.table[1]!.club]);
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

function tieLoser(tie: CupTie): ClubId {
  return tie.winner === tie.home ? tie.away : tie.home;
}

function qualDone(cup: Cup | undefined): boolean {
  return !cup || !cup.qual || cup.qual.ties.every((t) => t.winner >= 0);
}

/** Lig aşamasının kurası: ön elemeyi geçenler, doğrudan girenler ve üst kupanın ön elemesinden düşenler. */
function drawLeaguePhase(state: GameState, cup: Cup): void {
  const losers = new Set(cup.qual ? cup.qual.ties.map(tieLoser) : []);
  const clubs = cup.clubs.filter((id) => !losers.has(id));
  if (clubs.length % 2 === 1) clubs.pop();
  cup.groups = [{ clubs, table: createTable(clubs) }];
  // Kura: aynı ülkenin kulüpleri eşleşmez, bir kulüp aynı ülkeden en çok iki rakiple oynar (olabildiğince).
  const pairings = leaguePhaseBy(clubs, cup.groupRounds, deriveRng(state.meta.seed, 'cupphase', state.season, cup.id), (id) => state.clubs[id]!.nation);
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
      { cup: cup.kind, nation: '', count: clubs.length, matches: cup.groupRounds, opps: opponents.join(', '), list: C.listSize, age: C.listYouthAge },
      { t: 'cup', id: cup.id },
    );
  }
}

/** Kurası çekilmemiş lig aşamaları: kendi ön elemesi ve üst kupanın ön elemesi bittiyse kura çekilir. */
function drawLeaguePhases(state: GameState): void {
  for (const cup of state.cups) {
    if (!isContinental(cup) || cup.direct === 0 || cup.groups.length > 0) continue;
    const upper = state.cups.find((c) => isContinental(c) && c.kind === cup.kind - 1);
    if (qualDone(cup) && qualDone(upper)) drawLeaguePhase(state, cup);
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
  // Ön eleme bitti: ön elemede görülen tek sarılar asıl turnuvaya taşınmaz.
  wipeCupYellows(state, cup.qual!.ties.flatMap((t) => [t.home, t.away]));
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
  const k = cup.kind - CUP.contA;
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  if (fixture.round < 1 || fixture.round > cup.groupRounds || cup.direct === 0) return;
  if (fixture.hg === fixture.ag) {
    earnEuro(home, C.moneyDraw[k]!);
    earnEuro(away, C.moneyDraw[k]!);
  } else earnEuro(fixture.hg > fixture.ag ? home : away, C.moneyWin[k]!);
}

/** Kıta kupasında tur atlayanın primi (tur ilerledikçe büyür); finali kazanan şampiyonluk primini alır. */
function payRoundMoney(state: GameState, cup: Cup, index: number, winner: ClubId): void {
  if (!isContinental(cup)) return;
  const k = cup.kind - CUP.contA;
  const last = index === cup.rounds.length - 1;
  earnEuro(state.clubs[winner]!, last ? C.moneyWinner[k]! : C.moneyRound[k]! * (index + 1));
}

/** Kıta kupasına katılım primi: ön elemeye girene küçük, lig aşamasına girene büyük pay. */
function payEntryMoney(state: GameState, cup: Cup, clubs: readonly ClubId[], qualifying: boolean): void {
  const k = cup.kind - CUP.contA;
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
    const per = C.repPerPoint[cup.kind - CUP.contA]!;
    const ko = f.round > cup.groupRounds ? 1 : 0;
    add(f.home, per * ((f.hg > f.ag ? 2 : f.hg === f.ag ? 1 : 0) + ko));
    add(f.away, per * ((f.ag > f.hg ? 2 : f.hg === f.ag ? 1 : 0) + ko));
  }
  for (const cup of state.cups) if (isContinental(cup) && cup.winner >= 0) add(cup.winner, C.repPerPoint[cup.kind - CUP.contA]! * 6);
  for (const [id, value] of gain) {
    const club = state.clubs[id]!;
    club.rep = Math.max(1, Math.min(10000, club.rep + value));
  }
}

/** Transfer çekiciliği: bu sezon kıta kupasında oynayan kulüp, oyuncunun gözünde itibarından daha caziptir. */
export function europeAppeal(state: GameState, club: ClubId): number {
  const cup = continentalCupOf(state, club);
  return cup ? C.appeal[cup.kind - CUP.contA]! : 0;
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
      { cup: cup.kind, nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: roundSize(cup, index), opp: state.clubs[tie.winner]!.name },
      { t: 'cup', id: cup.id },
    );
  }
  if (round.ties.some((t) => t.winner < 0)) return pens;
  // Kıta kupasında çeyrek finalden sonra tek sarılar silinir (yarı finale kart birikimi taşınmaz).
  if (isContinental(cup) && wipesAfterRound(round.ties.length)) wipeCupYellows(state, round.ties.map((t) => t.winner));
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
 * eleme maçı beraberlik sayılır), oynanan her eleme turu +1; ülkenin puanı katılan kulüp sayısına bölünür.
 */
export function updateCoefficients(state: GameState): void {
  const points = new Map<number, number>();
  const entered = new Map<number, number>();
  let any = false;
  for (const cup of state.cups) {
    if (cup.nation >= 0) continue;
    any = true;
    for (const id of cup.clubs) {
      const nation = state.clubs[id]!.nation;
      entered.set(nation, (entered.get(nation) ?? 0) + 1);
    }
  }
  if (!any) return;
  const add = (club: ClubId, value: number) => {
    const nation = state.clubs[club]!.nation;
    points.set(nation, (points.get(nation) ?? 0) + value);
  };
  for (const f of state.fixtures) {
    if (f.cup < 0 || !f.played) continue;
    const cup = state.cups[f.cup]!;
    if (cup.nation >= 0) continue;
    if (f.hg > f.ag) add(f.home, 2);
    else if (f.hg < f.ag) add(f.away, 2);
    else {
      add(f.home, 1);
      add(f.away, 1);
    }
    if (f.round > cup.groupRounds) {
      add(f.home, 1);
      add(f.away, 1);
    }
  }
  for (const nation of state.nations) {
    const clubs = entered.get(nation.id) ?? 0;
    if (clubs === 0) continue;
    nation.coef.push(Math.round(((points.get(nation.id) ?? 0) * 100) / clubs));
    if (nation.coef.length > 5) nation.coef.shift();
  }
}
