/**
 * Kupalar: ulusal kupa, süper kupa ve iki kıta kupası. Her sezon başında yeniden kurulur.
 *
 * Eleme turlarının fikstürleri sezon başında yer tutucu olarak açılır (iki taraf -1); bir tur bitince sonraki
 * turun kurası çekilir ve yer tutucular doldurulur. Böylece fikstür kimlikleri sezon boyunca değişmez.
 * Eleme maçı 90 dakikada berabere biterse penaltı atışlarıyla sonuçlanır.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { fromYmd, nextWeekday, type Day, type Weekday } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { A, P } from '../model/attrs';
import type {
  Club, ClubId, Cup, CupTie, Fixture, GameState, LeagueRules, SeasonArchive, SeasonCupSummary,
} from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { isAvailable, squadOf } from '../world/lookup';
import { doubleRoundRobin } from './schedule';
import { applyResult, createTable } from './table';

const C = BALANCE.cup;

export const CUP = { national: 0, super: 1, contA: 2, contB: 3 } as const;

/** Grup aşamasında puanlama (küme değişimi alanları kullanılmaz). */
const GROUP_RULES: LeagueRules = { pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 0, subs: 5, bench: 9 };

/** Kupa haftaları: 1 Ağustos'tan sonraki ilk pazartesiden sayılan hafta numaraları (lig hafta sonu oynanır). */
const NATIONAL_WEEKS = [3, 7, 12, 17, 23, 29, 35, 40];
const NATIONAL_WEEKDAY = 2;
const SUPER_WEEK = 0;
const CONT_GROUP_WEEKS = [6, 8, 11, 13, 16, 18];
const CONT_KO_WEEKS = [31, 37, 42];
const CONT_WEEKDAY = [1, 3];
const CONT_SIZE = 16;
const CONT_MIN_NATIONS = 4;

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

/** Maçın kuralları (yedek/değişiklik): lig maçında ligin, kupa maçında ev sahibinin liginin kuralları. */
export function fixtureRules(state: GameState, fixture: Fixture): LeagueRules {
  if (fixture.cup < 0) return state.comps[fixture.comp]!.rules;
  return state.comps[state.clubs[fixture.home]!.comp]!.rules;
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
  /** Eleme turu başına gün. */
  days: Day[];
  plan: number[];
  groupDays: Day[];
}

function emptyFixture(cup: number, round: number, day: Day, home: ClubId, away: ClubId): Fixture {
  return { id: 0, comp: -1, cup, round, day, home, away, played: false, hg: 0, ag: 0, att: 0, goals: [] };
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
  return summary ? [...summary.order] : byRep(state, comp.clubs);
}

function lastWinner(archive: SeasonArchive | undefined, kind: number, nation: number): ClubId {
  return archive?.cups.find((c) => c.kind === kind && c.nation === nation)?.winner ?? -1;
}

/** Katsayı sırasına göre ülkeler (toplam katsayı büyükten küçüğe). */
export function nationRanking(state: GameState): number[] {
  const sum = (n: number) => state.nations[n]!.coef.reduce((a, b) => a + b, 0);
  const loaded: number[] = [];
  for (const comp of state.comps) if (!loaded.includes(comp.nation)) loaded.push(comp.nation);
  return loaded.sort((a, b) => sum(b) - sum(a) || a - b);
}

/** Kıta kupalarına katılacak kulüpler: [üst kupa, alt kupa]. Yeterli ülke yoksa boş. */
export function continentalEntrants(state: GameState, archive: SeasonArchive | undefined): [ClubId[], ClubId[]] {
  const ranking = nationRanking(state);
  if (ranking.length < CONT_MIN_NATIONS) return [[], []];
  const base = Math.floor(CONT_SIZE / ranking.length);
  const extra = CONT_SIZE - base * ranking.length;
  const upper: ClubId[] = [];
  const lower: ClubId[] = [];
  ranking.forEach((nation, rank) => {
    const slots = base + (rank < extra ? 1 : 0);
    const order = lastOrder(state, nation, archive);
    const a = order.slice(0, slots);
    const b = order.slice(slots, slots * 2);
    // Ulusal kupayı kazanan, ligden hak kazanamadıysa alt kupanın son yerini alır.
    const winner = lastWinner(archive, CUP.national, nation);
    if (winner >= 0 && state.clubs[winner] && !a.includes(winner) && !b.includes(winner) && b.length > 0) b[b.length - 1] = winner;
    upper.push(...a);
    lower.push(...b);
  });
  return upper.length === CONT_SIZE && lower.length === CONT_SIZE ? [upper, lower] : [[], []];
}

function draftKnockout(state: GameState, kind: number, nation: number, clubs: ClubId[], weeks: number[], weekday: number): Draft {
  const plan = knockoutPlan(clubs.length);
  const ranked = byRep(state, clubs);
  // Ön eleme varsa en düşük itibarlı kulüpler oynar, kalanlar ikinci turdan başlar.
  const prelim = plan.length > 0 && clubs.length > plan[0]! * 2 ? plan[0]! * 2 : 0;
  const byes = prelim > 0 ? ranked.slice(0, clubs.length - prelim) : [];
  const days = plan.map((_, i) => cupDay(state.season, weeks[weeks.length - plan.length + i]!, weekday));
  return {
    cup: { id: 0, kind, nation, clubs: ranked.sort((a, b) => a - b), byes: byes.sort((a, b) => a - b), groups: [], groupRounds: 0, rounds: [], winner: -1 },
    days, plan, groupDays: [],
  };
}

function draftContinental(state: GameState, kind: number, clubs: ClubId[], rng: Rng): Draft {
  const ranked = byRep(state, clubs);
  const groupCount = ranked.length / 4;
  const groups: ClubId[][] = [];
  for (let g = 0; g < groupCount; g++) groups.push([]);
  // Torbalar itibar sırasıyla; her gruba her torbadan bir kulüp.
  for (let pot = 0; pot < 4; pot++) {
    const members = rng.shuffle(ranked.slice(pot * groupCount, (pot + 1) * groupCount));
    members.forEach((club, g) => groups[g]!.push(club));
  }
  const weekday = CONT_WEEKDAY[kind - CUP.contA]!;
  const plan = knockoutPlan(groupCount * 2);
  return {
    cup: {
      id: 0, kind, nation: -1, clubs: [...clubs].sort((a, b) => a - b), byes: [],
      groups: groups.map((ids) => ({ clubs: ids, table: createTable(ids) })), groupRounds: CONT_GROUP_WEEKS.length, rounds: [], winner: -1,
    },
    days: plan.map((_, i) => cupDay(state.season, CONT_KO_WEEKS[CONT_KO_WEEKS.length - plan.length + i]!, weekday)),
    plan,
    groupDays: CONT_GROUP_WEEKS.map((w) => cupDay(state.season, w, weekday)),
  };
}

/**
 * Sezonun kupalarını kurar; kupa fikstürlerini (grup maçları + eleme yer tutucuları) döndürür. Fikstürlerin
 * kimlikleri çağıran tarafından verilir; ardından `bindCupFixtures` çağrılmalıdır.
 */
export function buildCups(state: GameState, archive: SeasonArchive | undefined): Fixture[] {
  const drafts: Draft[] = [];
  const nations: number[] = [];
  for (const comp of state.comps) if (!nations.includes(comp.nation)) nations.push(comp.nation);
  nations.sort((a, b) => a - b);
  for (const nation of nations) {
    const clubs: ClubId[] = [];
    for (const comp of state.comps) if (comp.nation === nation) clubs.push(...comp.clubs);
    if (clubs.length >= 2) drafts.push(draftKnockout(state, CUP.national, nation, clubs, NATIONAL_WEEKS, NATIONAL_WEEKDAY));
    // Süper kupa: lig şampiyonu ile kupa şampiyonu (aynı kulüpse lig ikincisi).
    const order = lastOrder(state, nation, archive);
    if (order.length >= 2) {
      const champion = order[0]!;
      let rival = lastWinner(archive, CUP.national, nation);
      if (rival < 0 || rival === champion || !state.clubs[rival]) rival = order[1]!;
      drafts.push(draftKnockout(state, CUP.super, nation, [champion, rival], [SUPER_WEEK], NATIONAL_WEEKDAY));
    }
  }
  const [upper, lower] = continentalEntrants(state, archive);
  if (upper.length > 0) {
    drafts.push(draftContinental(state, CUP.contA, upper, deriveRng(state.meta.seed, 'cupgroups', state.season, CUP.contA)));
    drafts.push(draftContinental(state, CUP.contB, lower, deriveRng(state.meta.seed, 'cupgroups', state.season, CUP.contB)));
  }

  const fixtures: Fixture[] = [];
  state.cups = drafts.map((draft, id) => {
    const cup = draft.cup;
    cup.id = id;
    cup.groups.forEach((group, g) => {
      const rng = deriveRng(state.meta.seed, 'cupfixtures', state.season, id, g);
      for (const pairing of doubleRoundRobin(group.clubs, rng)) {
        fixtures.push(emptyFixture(id, pairing.round, draft.groupDays[pairing.round - 1]!, pairing.home, pairing.away));
      }
    });
    draft.plan.forEach((ties, r) => {
      cup.rounds.push({ day: draft.days[r]!, fixtures: [], ties: [] });
      for (let i = 0; i < ties; i++) fixtures.push(emptyFixture(id, cup.groupRounds + r + 1, draft.days[r]!, -1, -1));
    });
    return cup;
  });
  return fixtures;
}

/** Fikstür kimlikleri verildikten sonra: eleme turlarını fikstürlerine bağlar ve ilk turların kurasını çeker. */
export function bindCupFixtures(state: GameState): void {
  for (const f of state.fixtures) {
    if (f.cup < 0) continue;
    const cup = state.cups[f.cup]!;
    if (f.round > cup.groupRounds) cup.rounds[f.round - cup.groupRounds - 1]!.fixtures.push(f.id);
  }
  for (const cup of state.cups) if (cup.groups.length === 0) drawRound(state, cup, 0);
}

/**
 * Turun büyüklüğü: eşleşme sayısı (1 final, 2 yarı final …); ön eleme turu için -1. Tur adı arayüzde bundan üretilir.
 */
export function roundSize(cup: Cup, index: number): number {
  const ties = cup.rounds[index]!.fixtures.length;
  const next = cup.rounds[index + 1];
  return index === 0 && next && next.fixtures.length * 2 !== ties ? -1 : ties;
}

function roundEntrants(cup: Cup, index: number): ClubId[] {
  if (index === 0) {
    if (cup.groups.length > 0) return [];
    return cup.clubs.filter((id) => !cup.byes.includes(id));
  }
  const winners = cup.rounds[index - 1]!.ties.map((t) => t.winner);
  return index === 1 ? [...winners, ...cup.byes] : winners;
}

function announceDraw(state: GameState, cup: Cup, index: number, tie: CupTie): void {
  const user = state.user.clubId;
  if (tie.home !== user && tie.away !== user) return;
  const opp = state.clubs[tie.home === user ? tie.away : tie.home]!;
  addInboxItem(
    state, 'inbox.cupDraw',
    { cup: cup.kind, nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: roundSize(cup, index), opp: opp.name, home: tie.home === user ? 1 : 0 },
    { t: 'cup', id: cup.id },
  );
}

function fillRound(state: GameState, cup: Cup, index: number, pairs: [ClubId, ClubId][]): void {
  const round = cup.rounds[index]!;
  round.ties = pairs.map(([home, away], i) => {
    const fixture = state.fixtures[round.fixtures[i]!]!;
    fixture.home = home;
    fixture.away = away;
    return { fixture: fixture.id, home, away, winner: -1, pens: [] };
  });
  for (const tie of round.ties) announceDraw(state, cup, index, tie);
}

/** Eleme turunun kurası: kalan kulüpler karıştırılır, sırayla eşleşir (ilk çekilen ev sahibi). */
export function drawRound(state: GameState, cup: Cup, index: number): void {
  const round = cup.rounds[index];
  if (!round || round.ties.length > 0) return;
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, index);
  const pool = rng.shuffle(roundEntrants(cup, index));
  const pairs: [ClubId, ClubId][] = [];
  for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i]!, pool[i + 1]!]);
  fillRound(state, cup, index, pairs);
}

/** Gruplardan sonra ilk eleme turu: grup birincileri, başka grupların ikincileriyle eşleşir (birinciler ev sahibi). */
function drawAfterGroups(state: GameState, cup: Cup): void {
  const rng = deriveRng(state.meta.seed, 'cupdraw', state.season, cup.id, 0);
  const count = cup.groups.length;
  const shift = count > 1 ? rng.int(1, count - 1) : 0;
  const pairs: [ClubId, ClubId][] = [];
  for (let g = 0; g < count; g++) pairs.push([cup.groups[g]!.table[0]!.club, cup.groups[(g + shift) % count]!.table[1]!.club]);
  fillRound(state, cup, 0, rng.shuffle(pairs));
}

function penaltySkill(state: GameState, club: Club): { takers: number; keeper: number } {
  const fit = squadOf(state, club).filter((p) => isAvailable(p, state.today));
  const shooters = fit.filter((p) => p.pos[P.GK]! < 15).map((p) => (p.attrs[A.finishing]! + p.attrs[A.composure]!) / 2).sort((a, b) => b - a).slice(0, 5);
  let takers = 0;
  for (const value of shooters) takers += value;
  let keeper = 0;
  for (const p of fit) if (p.pos[P.GK]! >= 15 && p.ca > keeper) keeper = p.ca;
  return { takers: shooters.length > 0 ? takers / shooters.length : C.penAttr, keeper: keeper || C.penKeeper };
}

/** Penaltı atışları: beşer atış, eşitlik sürerse seri sonuna kadar birer atış. Dönen değer [ev, deplasman]. */
export function shootout(state: GameState, fixture: Fixture): [number, number] {
  const rng = deriveRng(state.meta.seed, 'pens', state.season, fixture.id);
  const home = penaltySkill(state, state.clubs[fixture.home]!);
  const away = penaltySkill(state, state.clubs[fixture.away]!);
  const chance = (a: { takers: number }, b: { keeper: number }) =>
    clamp(C.penBase + (a.takers - C.penAttr) * C.penPerAttr - (b.keeper - C.penKeeper) * C.penPerKeeper, 0.5, 0.95);
  const ph = chance(home, away);
  const pa = chance(away, home);
  let h = 0;
  let a = 0;
  for (let kick = 1; kick <= 5; kick++) {
    if (rng.float() < ph) h++;
    if (h - a > 5 - kick + 1) break;
    if (rng.float() < pa) a++;
    if (a - h > 5 - kick || h - a > 5 - kick) break;
  }
  for (let guard = 0; h === a && guard < 50; guard++) {
    if (rng.float() < ph) h++;
    if (rng.float() < pa) a++;
  }
  // Çok seyrek: seri uzadıysa ev sahibi tur atlar (belirlenimci bağ çözme).
  if (h === a) h++;
  return [h, a];
}

function finishCup(state: GameState, cup: Cup, tie: CupTie): void {
  cup.winner = tie.winner;
  const user = state.user.clubId;
  const nation = cup.nation >= 0 ? state.nations[cup.nation]!.name : '';
  addNews(state, 'news.cupWinner', { cup: cup.kind, nation, club: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
  if (tie.winner === user) addInboxItem(state, 'inbox.cupWon', { cup: cup.kind, nation }, { t: 'cup', id: cup.id });
  else if (tie.home === user || tie.away === user) {
    addInboxItem(state, 'inbox.cupFinalLost', { cup: cup.kind, nation, opp: state.clubs[tie.winner]!.name }, { t: 'cup', id: cup.id });
  }
}

/**
 * Oynanan kupa maçını kupaya işler: grup tablosu ya da eleme sonucu (gerekirse penaltılar). Tur bittiyse
 * sonraki turun kurası çekilir. Lig maçında hiçbir şey yapmaz.
 */
export function applyCupResult(state: GameState, fixture: Fixture): void {
  if (fixture.cup < 0) return;
  const cup = state.cups[fixture.cup]!;
  const user = state.user.clubId;
  if (fixture.round <= cup.groupRounds) {
    const group = cup.groups.find((g) => g.clubs.includes(fixture.home))!;
    applyResult(group.table, GROUP_RULES, fixture.home, fixture.away, fixture.hg, fixture.ag);
    // Grup aşaması bittiyse eleme kurası.
    for (const f of state.fixtures) if (f.cup === cup.id && f.round <= cup.groupRounds && !f.played) return;
    drawAfterGroups(state, cup);
    if (cup.clubs.includes(user) && !cup.rounds[0]!.ties.some((t) => t.home === user || t.away === user)) {
      addInboxItem(state, 'inbox.cupGroupOut', { cup: cup.kind, nation: '' }, { t: 'cup', id: cup.id });
    }
    return;
  }
  const index = fixture.round - cup.groupRounds - 1;
  const round = cup.rounds[index]!;
  const tie = round.ties.find((t) => t.fixture === fixture.id)!;
  if (fixture.hg === fixture.ag) {
    tie.pens = shootout(state, fixture);
    tie.winner = tie.pens[0]! > tie.pens[1]! ? fixture.home : fixture.away;
  } else tie.winner = fixture.hg > fixture.ag ? fixture.home : fixture.away;
  const last = index === cup.rounds.length - 1;
  if (!last && tie.winner !== user && (tie.home === user || tie.away === user)) {
    addInboxItem(
      state, 'inbox.cupOut',
      { cup: cup.kind, nation: cup.nation >= 0 ? state.nations[cup.nation]!.name : '', left: roundSize(cup, index), opp: state.clubs[tie.winner]!.name },
      { t: 'cup', id: cup.id },
    );
  }
  if (round.ties.some((t) => t.winner < 0)) return;
  if (last) finishCup(state, cup, tie);
  else drawRound(state, cup, index + 1);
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
