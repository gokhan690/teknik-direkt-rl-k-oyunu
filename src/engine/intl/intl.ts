/**
 * Milli takımlar: iki sezonluk döngü. Ülkeler eleme grubunu iki sezona yayılmış maç günlerinde oynar (sezon içindeki
 * milli aralarda birer maç günü; sığmayanlar turnuvasız yazın haziranında), puan tablosu döngü boyunca birikir.
 * Döngünün ikinci yazında ilk dört turnuvaya çıkar: yarı final ve final. Maçlar hızlı sonuç modeliyle oynanır;
 * çağrılan oyuncular yorulur, seyrek olarak sakatlanır, milli maç ve gol sayıları işlenir. Yaz maçlarından sonra
 * kadro izne çıkar: eleme yazında sezon başlamadan döner, turnuva yazında kampın ilk haftalarını kaçırır.
 *
 * Dört sezonluk dönem (ligler): eleme döngüleri sırayla kıta turnuvasına ve dünya turnuvasına çıkar (`intlKind`).
 * Yazlar dört türdür: dinlenme yazı (yalnız eleme maç günleri, kısa izin), kıta turnuvası (ilk dört: yarı final ve
 * final), dinlenme yazı, dünya turnuvası (ilk dört + kıta dışından dört konuk: çeyrek final, yarı final, final;
 * daha erken başlar, izni daha uzundur).
 */

import { intlNationCount as intlNationCount_i, packOf as packOf_i } from '../world/pack';
import { missingLevel as missingLevel_i } from './filler';
import { BALANCE as BALANCE_i } from '../balance';
import { exp as exp_i } from '../core/detMath';
import { poisson as poisson_i } from '../core/dist';
import { fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { GameState, IntlFixture, IntlRow, Player } from '../model/state';
import { injuryDays as injuryDays_i, pickInjuryKind as pickInjuryKind_i } from '../player/injury';
import { bestPosition as bestPosition_i } from '../player/rating';
import { updateIntlRecords as updateIntlRecords_i } from '../career/records';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { fixturesOn as fixturesOn_i } from '../sim/matchday';
import { addNews as addNews_i } from '../sim/news';
import { recordInjury } from '../player/value';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const intlNationCount = intlNationCount_i;
const packOf = packOf_i;
/** Kadroda eksik kalan yerin düzeyi (`filler.ts`). */
export const missingLevel = missingLevel_i;
const BALANCE = BALANCE_i;
const exp = exp_i;
const poisson = poisson_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const deriveRng = deriveRng_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const injuryDays = injuryDays_i;
const pickInjuryKind = pickInjuryKind_i;
const bestPosition = bestPosition_i;
const updateIntlRecords = updateIntlRecords_i;
const addInboxItem = addInboxItem_i;
const fixturesOn = fixturesOn_i;
const addNews = addNews_i;

const I = BALANCE.intl;
const Q = BALANCE.quick;

/** Aşamalar. */
export const STAGE = { group: 0, semi: 1, final: 2, quarter: 3 } as const;

// --- ligler başlangıç ---
/** Eleme döngüsünün çıktığı turnuva. */
export const INTL_KIND = { continental: 0, world: 1 } as const;
/** Yazın türü: dinlenme yazı (yalnız eleme maçları), kıta turnuvası, dünya turnuvası. */
export const SUMMER = { rest: 0, continental: 1, world: 2 } as const;

/**
 * `cycle` sezonunda başlayan eleme döngüsünün turnuvası: kariyerin ilk döngüsü kıta turnuvasına, sonraki dünya
 * turnuvasına çıkar ve böyle sırayla sürer (2026 başlangıcında 2028 kıta, 2030 dünya, 2032 kıta ...).
 */
export function intlKind(state: GameState, cycle: number = state.intl.cycle): number {
  const start = toYmd(state.meta.startDay).year;
  return Math.abs(Math.floor((cycle - start) / I.cycle)) % 2 === 1 ? INTL_KIND.world : INTL_KIND.continental;
}

/** Bu sezonun yazı: dinlenme yazı mı, kıta turnuvası mı, dünya turnuvası mı. */
export function summerKind(state: GameState): number {
  if (!isFinalsSeason(state)) return SUMMER.rest;
  return intlKind(state) === INTL_KIND.world ? SUMMER.world : SUMMER.continental;
}

/**
 * Dünya turnuvasının konuk adayları: eleme grubunda olmayan ve kıta sıralaması (`coefRank`) bulunmayan ülkeler,
 * yani başka kıtaların takımları. Paket indeksi sırasıyla döner.
 */
function guestPool(state: GameState): number[] {
  const nations = packOf(state).nations;
  const out: number[] = [];
  for (let n = intlNationCount(state); n < Math.min(nations.length, state.nations.length); n++) {
    if (nations[n]!.coefRank === undefined && (nations[n]!.leagues.length === 0 || nations[n]!.outside)) out.push(n);
  }
  return out;
}

/**
 * Dünya turnuvasının konukları: adaylar arasında dünyadaki oyuncularıyla en güçlü kadroyu kuranlar (ilk on bir
 * oyuncunun yetenek toplamı; eşitlikte paket sırası). Kadroda eksik kalan yerler `missingLevel` ile sayılır.
 */
export function worldGuests(state: GameState): number[] {
  const pool = guestPool(state);
  if (pool.length < I.worldGuests) return [];
  const best = new Map<number, number[]>();
  for (const n of pool) best.set(n, []);
  for (const p of state.players) {
    const list = p.clubId === null ? undefined : best.get(p.nation);
    if (list) list.push(p.ca);
  }
  const score = (n: number) => best.get(n)!.sort((a, b) => b - a).slice(0, 11).reduce((sum, ca) => sum + ca, 0);
  const scores = new Map(pool.map((n) => [n, score(n)]));
  return [...pool].sort((a, b) => scores.get(b)! - scores.get(a)! || a - b).slice(0, I.worldGuests);
}
// --- ligler son ---

export function emptyIntl(): GameState['intl'] {
  return {
    season: 0, cycle: 0, table: [], fixtures: [], squads: [], history: [], called: false,
    job: null, offer: null, quiet: 0, past: [], report: null,
  };
}

/** Döngünün kaçıncı sezonu (0'dan); son sezonun yazında turnuva oynanır. */
export function intlPhase(state: GameState): number {
  return Math.max(0, Math.min(I.cycle - 1, state.intl.season - state.intl.cycle));
}

/** Bu sezonun yazı turnuva yazı mı. */
export function isFinalsSeason(state: GameState): boolean {
  return state.intl.fixtures.some((f) => f.stage !== STAGE.group);
}

export function compareRows(a: IntlRow, b: IntlRow): number {
  return b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.nation - b.nation;
}

/** Tek devreli lig eşleşmeleri (çember yöntemi); tek sayıda takımda her turda biri boş geçer. */
export function roundRobin(n: number): [number, number][][] {
  const teams: number[] = [];
  for (let i = 0; i < n; i++) teams.push(i);
  if (n % 2 === 1) teams.push(-1);
  const size = teams.length;
  const rounds: [number, number][][] = [];
  for (let r = 0; r < size - 1; r++) {
    const round: [number, number][] = [];
    for (let i = 0; i < size / 2; i++) {
      const a = teams[i]!;
      const b = teams[size - 1 - i]!;
      if (a < 0 || b < 0) continue;
      round.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(round);
    teams.splice(1, 0, teams.pop()!);
  }
  return rounds;
}

/**
 * `from` gününden sonraki iki hafta içinde milli maça en uygun gün: kulüp maçı yoktur ve sonrasında oyuncuların
 * dinlenebileceği en çok boş gün vardır (eşitlikte önceki günü de boş olan, sonra en erken gün).
 */
function freeDay(state: GameState, from: number, taken: ReadonlySet<number>): number {
  const busy = (day: number) => {
    const [lo, hi] = fixturesOn(state, day);
    return hi !== lo;
  };
  let best = from;
  let bestScore = -1;
  // Aynı aranın iki maç günü arasında en az üç gün kalır (eylül – ekim uzun arası).
  const near = (day: number) => {
    for (const other of taken) if (Math.abs(other - day) < 3) return true;
    return false;
  };
  for (let day = from; day < from + 14; day++) {
    if (busy(day) || near(day)) continue;
    let after = 0;
    while (after < I.restAfter && !busy(day + 1 + after)) after++;
    const score = after * 2 + (busy(day - 1) ? 0 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = day;
    }
  }
  return best;
}

/** Eleme turları: az ülkede çift devreli (rövanşta ev sahibi değişir), kalabalık grupta tek devreli. */
export function qualifierRounds(n: number): [number, number][][] {
  const first = roundRobin(n);
  if (n > I.doubleMax) return first;
  return [...first, ...first.map((round) => round.map(([a, b]): [number, number] => [b, a]))];
}

/**
 * Eleme turlarının döngü sezonlarına dağılımı: her sezonun milli aralarına birer maç günü; aralara sığmayan turlar
 * turnuvasız sezonların yazına kalır. Dönen dizi sezon başına [sezon içi tur sayısı, yaz turu sayısı].
 */
export function qualifierPlan(rounds: number): [number, number][] {
  const plan: [number, number][] = [];
  let left = rounds;
  for (let phase = 0; phase < I.cycle; phase++) {
    const inSeason = Math.min(I.breaks.length, Math.ceil(left / (I.cycle - phase)));
    plan.push([inSeason, 0]);
    left -= inSeason;
  }
  for (let phase = 0; phase < I.cycle - 1 && left > 0; phase++) {
    const summer = Math.ceil(left / (I.cycle - 1 - phase));
    plan[phase]![1] = summer;
    left -= summer;
  }
  plan[I.cycle - 1]![1] += left;
  return plan;
}

/**
 * Sezon başı (kulüp fikstürü çıktıktan sonra): döngü bittiyse yenisi başlar (tablo sıfırlanır); sezonun eleme maç
 * günleri ve, döngünün son sezonundaysa, turnuva maçlarının yer tutucuları yazılır.
 */
export function intlNewSeason(state: GameState): void {
  const n = intlNationCount(state);
  const intl = state.intl;
  const since = state.season - intl.cycle;
  if (intl.table.length !== n || since < 0 || since >= I.cycle) {
    intl.cycle = state.season;
    intl.table = [];
    if (n >= 2) for (let i = 0; i < n; i++) intl.table.push({ nation: i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
  }
  intl.season = state.season;
  intl.fixtures = [];
  intl.squads = state.nations.map(() => []);
  intl.called = false;
  if (n < 2) return;
  const phase = state.season - intl.cycle;
  const rounds = qualifierRounds(n);
  const plan = qualifierPlan(rounds.length);
  let first = 0;
  for (let k = 0; k < phase; k++) first += plan[k]![0]! + plan[k]![1]!;
  const [inSeason, summer] = plan[phase]!;
  const year = state.season;
  let lastClub = 0;
  for (const f of state.fixtures) if (f.day > lastClub) lastClub = f.day;
  const taken = new Set<number>();
  const days: number[] = [];
  for (let r = 0; r < inSeason; r++) {
    const [month, dayOfMonth] = I.breaks[r]!;
    const day = freeDay(state, fromYmd(month! >= 7 ? year : year + 1, month!, dayOfMonth!), taken);
    taken.add(day);
    days.push(day);
  }
  const finals = phase === I.cycle - 1 ? (n >= 4 ? 2 : 1) : 0;
  // Dünya turnuvası: ilk dört + dört konuk, çeyrek finalle başlar ve kıta turnuvasından erken açılır.
  const world = finals === 2 && intlKind(state) === INTL_KIND.world && guestPool(state).length >= I.worldGuests;
  const opening = world ? I.worldFinals : I.finals;
  const limit = fromYmd(year + 1, 6, 28);
  const base = Math.max(lastClub + 3, fromYmd(year + 1, I.summer[0]!, I.summer[1]!));
  const finalsBase = Math.max(lastClub + 3, fromYmd(year + 1, opening[0]!, opening[1]!));
  // Yaz elemeleri baştan, turnuva sondan yerleşir; aradaki süre daralırsa maç arası kısalır.
  const qualLimit = finals > 0 ? finalsBase - 3 : limit;
  const qualGap = Math.max(1, Math.min(I.summerGap, Math.floor((qualLimit - base) / Math.max(1, summer - 1))));
  for (let r = 0; r < summer; r++) days.push(base + r * qualGap);
  let id = 0;
  for (let r = 0; r < inSeason + summer; r++) {
    for (const [home, away] of rounds[first + r]!) {
      intl.fixtures.push({ id: id++, day: days[r]!, stage: STAGE.group, home, away, hg: 0, ag: 0, pens: -1, played: false });
    }
  }
  if (finals === 0) return;
  const lastQual = summer > 0 ? days[days.length - 1]! : 0;
  let semiDay = Math.max(finalsBase, lastQual + 3);
  if (world) {
    // Çeyrek final, yarı final ve final sezon devrinden önce biter; süre daralırsa maç arası kısalır.
    const gap = Math.max(2, Math.min(I.summerGap, Math.floor((limit - semiDay) / 2)));
    for (let k = 0; k < 4; k++) intl.fixtures.push({ id: id++, day: semiDay, stage: STAGE.quarter, home: -1, away: -1, hg: 0, ag: 0, pens: -1, played: false });
    semiDay += gap;
  }
  const finalDay = finals === 2 ? Math.min(limit, semiDay + I.summerGap) : semiDay;
  if (finals === 2) {
    for (let k = 0; k < 2; k++) intl.fixtures.push({ id: id++, day: semiDay, stage: STAGE.semi, home: -1, away: -1, hg: 0, ag: 0, pens: -1, played: false });
  }
  intl.fixtures.push({ id, day: finalDay, stage: STAGE.final, home: -1, away: -1, hg: 0, ag: 0, pens: -1, played: false });
}

/** Aday kadro: ülkenin kulüplü, sağlam oyuncuları; üç kaleci ve en iyi saha oyuncuları. */
export function callUp(state: GameState, nation: number): Player[] {
  const keepers: Player[] = [];
  const outfield: Player[] = [];
  for (const p of state.players) {
    if (p.nation !== nation || p.clubId === null || p.injury !== null) continue;
    (p.pos[P.GK]! >= 15 ? keepers : outfield).push(p);
  }
  const byCa = (a: Player, b: Player) => b.ca - a.ca || a.id - b.id;
  keepers.sort(byCa);
  outfield.sort(byCa);
  return [...keepers.slice(0, I.keepers), ...outfield.slice(0, I.squad - I.keepers)];
}

/** Hızlı modelin ilk 11'i: bir kaleci ve o günkü en iyi on saha oyuncusu. */
export function eleven(squad: readonly Player[]): Player[] {
  const score = (p: Player) => p.ca * (1 - Q.condWeight + (Q.condWeight * p.cond) / 100);
  const keeper = squad.filter((p) => p.pos[P.GK]! >= 15).sort((a, b) => score(b) - score(a) || a.id - b.id)[0];
  const rest = squad.filter((p) => p.pos[P.GK]! < 15).sort((a, b) => score(b) - score(a) || a.id - b.id);
  return keeper ? [keeper, ...rest.slice(0, 10)] : rest.slice(0, 11);
}

/** On birin ortalama yeteneği; eksik yer `missing` düzeyinden sayılır. */
export function strength(xi: readonly Player[], missing: number): number {
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += xi[i]?.ca ?? missing;
  return sum / 11;
}

function scorerWeight(p: Player): number {
  const line = POS_LINE[bestPosition(p.attrs, p.pos)]!;
  return line === 3 ? 10 : line === 2 ? 4 : line === 1 ? 1 : 0.02;
}

/** Maçın oyunculara etkisi: milli maç ve gol sayısı, yorgunluk, seyrek sakatlık. */
function playSide(state: GameState, rng: Rng, xi: readonly Player[], goals: number): void {
  if (xi.length === 0) return;
  const weights = xi.map(scorerWeight);
  for (let g = 0; g < goals; g++) xi[rng.weightedIndex(weights)]!.intGoals++;
  for (const p of xi) {
    p.caps++;
    p.cond = Math.max(1, p.cond - rng.int(Q.cond[0]!, Q.cond[1]!));
    p.played = state.today;
    if (rng.float() < I.injury) {
      const kind = pickInjuryKind(rng);
      const days = injuryDays(rng, kind);
      const until = state.today + days;
      if (!p.injury || p.injury.until < until) {
        recordInjury(state, p, kind, until);
        p.injury = { kind, until };
      }
      if (p.clubId === state.user.clubId) {
        addInboxItem(state, 'inbox.intlInjury', { player: `${p.first} ${p.last}`, kind, days }, { t: 'player', id: p.id });
      }
    }
  }
}

/** Hızlı modelin iki takım için gol beklentisi ve güç farkı. Final ve yarı finaller tarafsız sahada oynanır. */
export function intlRates(state: GameState, f: IntlFixture, xi: readonly (readonly Player[])[]): { home: number; away: number; diff: number } {
  const diff = ((strength(xi[0]!, missingLevel(state, f.home)) - strength(xi[1]!, missingLevel(state, f.away))) * Q.strength) / 2;
  const edge = f.stage === STAGE.group ? Q.home / 2 : 0;
  return { home: Q.goals * exp(diff + edge), away: Q.goals * exp(-diff - edge), diff };
}

function playFixture(state: GameState, f: IntlFixture): void {
  const intl = state.intl;
  const rng = deriveRng(state.meta.seed, 'intl', state.season, f.id);
  const squads = [callUp(state, f.home), callUp(state, f.away)];
  intl.squads[f.home] = squads[0]!.map((p) => p.id);
  intl.squads[f.away] = squads[1]!.map((p) => p.id);
  const xi = [eleven(squads[0]!), eleven(squads[1]!)];
  const rates = intlRates(state, f, xi);
  f.hg = poisson(rng, rates.home);
  f.ag = poisson(rng, rates.away);
  f.played = true;
  if (f.stage !== STAGE.group && f.hg === f.ag) f.pens = rng.float() < 0.5 + rates.diff / 4 ? 0 : 1;
  playSide(state, rng, xi[0]!, f.hg);
  playSide(state, rng, xi[1]!, f.ag);
  summerLeave(state, f, squads);
  bookTable(state, f);
}

/** Yaz maçı (kulüp sezonu bitti): kadro maçtan sonra izne çıkar; turnuva oynayan daha geç döner. */
export function summerLeave(state: GameState, f: IntlFixture, squads: readonly (readonly Player[])[]): void {
  const month = toYmd(f.day).month;
  if (month !== 5 && month !== 6) return;
  const worldCup = state.intl.fixtures.some((x) => x.stage === STAGE.quarter);
  const back = f.day + (f.stage === STAGE.group ? I.restQual : worldCup ? I.restWorld : I.restFinals);
  let count = 0;
  for (const squad of squads) {
    for (const p of squad) {
      if (p.away >= back) continue;
      if (p.away <= state.today && p.clubId === state.user.clubId) count++;
      p.away = back;
    }
  }
  if (count > 0) addInboxItem(state, 'inbox.intlLeave', { count, days: back - state.today }, { t: 'intl', id: 0 });
}

/** Eleme maçının sonucunu tabloya işler (turnuva maçının tablosu yoktur). */
export function bookTable(state: GameState, f: IntlFixture): void {
  if (f.stage !== STAGE.group) return;
  const h = state.intl.table.find((r) => r.nation === f.home)!;
  const a = state.intl.table.find((r) => r.nation === f.away)!;
  h.p++;
  a.p++;
  h.gf += f.hg;
  h.ga += f.ag;
  a.gf += f.ag;
  a.ga += f.hg;
  if (f.hg > f.ag) {
    h.w++;
    a.l++;
    h.pts += 3;
  } else if (f.hg < f.ag) {
    a.w++;
    h.l++;
    a.pts += 3;
  } else {
    h.d++;
    a.d++;
    h.pts++;
    a.pts++;
  }
}

export function intlWinner(f: IntlFixture): number {
  if (!f.played) return -1;
  if (f.hg !== f.ag) return f.hg > f.ag ? f.home : f.away;
  return f.pens === 1 ? f.away : f.home;
}

/** Biten aşamadan sonra sıradaki maçların takımlarını belirler; final bittiyse şampiyonu yazar. */
export function intlProgress(state: GameState): void {
  const intl = state.intl;
  const group = intl.fixtures.filter((f) => f.stage === STAGE.group);
  if (group.some((f) => !f.played)) return;
  const order = [...intl.table].sort(compareRows).map((r) => r.nation);
  const semis = intl.fixtures.filter((f) => f.stage === STAGE.semi);
  const final = intl.fixtures.find((f) => f.stage === STAGE.final);
  // Turnuvasız yaz: elemeler sürer, tablo sonraki sezona taşınır.
  if (!final) return;
  const quarters = intl.fixtures.filter((f) => f.stage === STAGE.quarter);
  if (quarters.length === 4 && semis.length === 2) {
    // Dünya turnuvası: elemenin ilk dördü seri başıdır, konuklarla ters sırayla eşleşir.
    if (quarters[0]!.home < 0) {
      const guests = worldGuests(state);
      if (guests.length < 4) return;
      quarters.forEach((f, k) => {
        f.home = order[k]!;
        f.away = guests[3 - k]!;
      });
      return;
    }
    if (quarters.some((f) => !f.played)) return;
    if (semis[0]!.home < 0) {
      semis[0]!.home = intlWinner(quarters[0]!);
      semis[0]!.away = intlWinner(quarters[3]!);
      semis[1]!.home = intlWinner(quarters[1]!);
      semis[1]!.away = intlWinner(quarters[2]!);
      return;
    }
  }
  if (semis.length === 2) {
    if (semis[0]!.home < 0) {
      semis[0]!.home = order[0]!;
      semis[0]!.away = order[3]!;
      semis[1]!.home = order[1]!;
      semis[1]!.away = order[2]!;
      return;
    }
    if (semis.some((f) => !f.played)) return;
    if (final.home < 0) {
      final.home = intlWinner(semis[0]!);
      final.away = intlWinner(semis[1]!);
      return;
    }
  } else if (final.home < 0) {
    final.home = order[0]!;
    final.away = order[1]!;
    return;
  }
  if (!final.played || intl.history.some((h) => h.season === intl.season)) return;
  const winner = intlWinner(final);
  intl.history.push({ season: intl.season, winner, runnerUp: winner === final.home ? final.away : final.home });
  if (intl.history.length > I.historyKept) intl.history.shift();
  updateIntlRecords(state);
  addNews(state, quarters.length > 0 ? 'news.intlWorldChampion' : 'news.intlChampion', { nation: state.nations[winner]!.name }, null);
}

/**
 * Günün milli maçlarını oynatır. Sezonun ilk milli arasında kullanıcıya çağrılan oyuncuları bildirilir. Kullanıcının yönettiği
 * milli takımın maçı burada oynanmaz: oyun durur ve maç kulüp maçı gibi oynanır (`intl/match.ts`).
 */
export function intlDay(state: GameState): void {
  const intl = state.intl;
  const own = intl.job ? intl.job.nation : -1;
  let played = false;
  for (const f of intl.fixtures) {
    if (f.played || f.day !== state.today || f.home < 0) continue;
    if (!intl.called) {
      intl.called = true;
      const user = state.user.clubId;
      let count = 0;
      for (let n = 0; n < intlNationCount(state); n++) if (n !== own) for (const p of callUp(state, n)) if (p.clubId === user) count++;
      if (count > 0) addInboxItem(state, 'inbox.callUps', { count }, { t: 'intl', id: 0 });
    }
    if (own >= 0 && (f.home === own || f.away === own)) continue;
    playFixture(state, f);
    played = true;
  }
  if (played) intlProgress(state);
}
