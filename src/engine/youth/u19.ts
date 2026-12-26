/**
 * Altyapı (U19). Gençler kulübün `u19` kadrosunda büyür; `players` dizisinde değildirler, bu yüzden maaş,
 * transfer ve A takım sistemleri onları görmez. Her yaz yeni gençler gelir, yaşı dolanlar ya A takıma çıkar
 * ya da ayrılır. U19 ligi hızlı sonuçla oynanır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { applyResult as applyResult_i, createTable as createTable_i } from '../comp/table';
import { exp as exp_i } from '../core/detMath';
import { poisson as poisson_i } from '../core/dist';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { P as P_i } from '../model/attrs';
import { EngineError as EngineError_i } from '../model/errors';
import type { Club, Competition, GameState, Player } from '../model/state';
import { PROGRAM, programOf, weekFocus } from '../player/weekPlan';
import { developPlayer as developPlayer_i } from '../player/develop';
import { coachRate as coachRate_i, SKILL as SKILL_i } from '../staff/staff';
import { createPlayer as createPlayer_i, emptyStats as emptyStats_i } from '../player/generate';
import { pushDeal as pushDeal_i } from '../player/deals';
import { valueOf as valueOf_i } from '../player/value';
import { makeContract as makeContract_i } from '../transfer/contract';
import { promoteCount as promoteCount_i, youthPositions as youthPositions_i } from '../transfer/identity';
import { aiPotential as aiPotential_i } from '../transfer/insight';
import { hasSquadPlace as hasSquadPlace_i } from '../transfer/market';
import { wageAtClub as wageAtClub_i } from '../transfer/wages';
import { addPlayer as addPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { groupOf as groupOf_i } from '../player/groups';
import { promotionNeeds as promotionNeeds_i } from './aiDevelop';
import { pickName as pickName_i } from '../world/names';
import { packNation as packNation_i } from '../world/pack';

const groupOf = groupOf_i;
const promotionNeeds = promotionNeeds_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const applyResult = applyResult_i;
const createTable = createTable_i;
const exp = exp_i;
const poisson = poisson_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const P = P_i;
const EngineError = EngineError_i;
const developPlayer = developPlayer_i;
const coachRate = coachRate_i;
const SKILL = SKILL_i;
const createPlayer = createPlayer_i;
const emptyStats = emptyStats_i;
const pushDeal = pushDeal_i;
const valueOf = valueOf_i;
const hasSquadPlace = hasSquadPlace_i;
const wageAtClub = wageAtClub_i;
const makeContract = makeContract_i;
const promoteCount = promoteCount_i;
const youthPositions = youthPositions_i;
const aiPotential = aiPotential_i;
const addPlayer = addPlayer_i;
const squadOf = squadOf_i;
const pickName = pickName_i;
const packNation = packNation_i;

const Y = BALANCE.youth;
const W = BALANCE.world;
const T = BALANCE.transfer;

export const YOUTH_POSITIONS: readonly number[] = [
  P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.MC, P.MC, P.ML, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.ST,
];

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

/** Kulübün yetenek düzeyi (ilk 16 oyuncunun ortalaması; kadro boşsa itibardan). */
export function clubLevel(state: GameState, club: Club): number {
  const squad = squadOf(state, club).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 16);
  if (squad.length < 11) return W.caBase + club.rep * W.caPerRep;
  return squad.reduce((s, p) => s + p.ca, 0) / squad.length;
}

/** U19 kadrosuna yeni bir genç üretir. */
export function createU19Player(state: GameState, rng: Rng, club: Club, pos: number, age: number): Player {
  const nation = packNation(state, club.nation);
  const level = clubLevel(state, club);
  const ca = level * Y.caRatio + rng.normal(0, Y.caSpread) + (age - 16) * Y.u19AgeStep + Y.u19Offset;
  const gain = rng.range(Y.paGain[0]!, Y.paGain[1]!) * rng.range(0.5, 1) + club.youth * Y.facilityBonus;
  const player = createPlayer(rng, {
    id: state.nextPlayerId++, ...pickName(rng, nation), nation: club.nation, pos, age, ca, pa: ca + gain, today: state.today,
  });
  player.clubId = club.id;
  player.sharp = 50;
  player.known = club.id === state.user.clubId ? 100 : 0;
  club.u19.push(player);
  return player;
}

function intake(state: GameState, rng: Rng, club: Club, count: number, ages: readonly [number, number]): void {
  const start = rng.int(0, YOUTH_POSITIONS.length - 1);
  // Altyapının profili (C8) mevki listesini belirler; liste boyu aynıdır, rastgele dizi kaymaz.
  const positions = youthPositions(club);
  for (let i = 0; i < count; i++) {
    // Mevkiler listeden kaydırılarak seçilir: her kuşakta farklı hatlardan oyuncu çıkar.
    const pos = positions[(start + i * 4) % positions.length]!;
    createU19Player(state, rng, club, pos, rng.int(ages[0], ages[1]));
  }
}

/** Yeni oyunda her kulübe U19 kadrosu ve lige U19 puan durumu kurar. */
export function seedU19(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'u19', 'seed');
  // Hafif kıta kulübü U19 kadrosu tutmaz (hafif model): gençleri sezon başında doğrudan A takıma katılır.
  // Paketteki adlı gençler (kadro planına sığmayanlar, `worldRoster`) U19'da zaten başlar: o kadar az genç üretilir.
  for (const club of state.clubs) {
    if (isLight(state, club.nation)) continue;
    for (const p of club.u19) p.known = club.id === state.user.clubId ? 100 : 0;
    intake(state, rng, club, Math.max(0, Y.u19Start - club.u19.length), [15, 18]);
  }
  for (const comp of state.comps) comp.u19 = { table: createTable(comp.clubs), round: 0 };
}

/** Hafif kıta ülkesi mi (kıta havuzu; U19 kadrosu ve U19 ligi yoktur). */
function isLight(state: GameState, nation: number): boolean {
  return state.world.light.includes(nation);
}

/*
 * Hafif kıta kulübünün yetişkin takviyesi V4.1'de (T1) bedellidir ve buradan değil transfer döneminden gelir: kulüp önce
 * dünya içinden bonservisle alır (`transfer/ai.ts`), yaz döneminin son günlerinde hâlâ eksikse dünya dışı pazardan
 * bedelini ödeyerek tamamlar (`transfer/economy.ts lightImport`). Eskiden burada her sezon kulüp başına 2–3 oyuncu
 * bedelsiz üretiliyordu (dünyada sezonda ~220–230 bedelsiz oyuncu).
 */

/** Genci A takıma çıkarır: yeni kimlikle `players` dizisine geçer, genç sözleşmesi imzalar. */
export function promote(state: GameState, club: Club, youth: Player): Player {
  club.u19 = club.u19.filter((p) => p !== youth);
  // Kimlikler `players` içinde artan sırada durur; çıkan genç yeni kimlik alır.
  youth.id = state.nextPlayerId++;
  youth.joined = state.today;
  youth.stats = emptyStats();
  youth.lines = [];
  youth.form = [];
  youth.known = club.id === state.user.clubId ? 100 : BALANCE.scouting.knownNew;
  youth.contract = makeContract(state, {
    wage: wageAtClub(state, club, youth), years: 3, role: 4, signing: 0, appFee: 0, goalBonus: 0, clause: 0,
  });
  youth.value = valueOf(state, youth);
  addPlayer(state, youth);
  club.squad.push(youth.id);
  state.transfers.history.push({
    day: state.today, player: youth.id, name: `${youth.first} ${youth.last}`, from: null, to: club.id, fee: 0, kind: 'youth',
  });
  pushDeal(state, youth, null, club.id, 0, 'youth');
  return youth;
}

function userYouth(state: GameState, playerId: number): { club: Club; youth: Player } {
  const club = state.clubs[state.user.clubId]!;
  const youth = club.u19.find((p) => p.id === playerId);
  if (!youth) bad('noPlayer');
  return { club, youth };
}

/** Kullanıcı bir genci A takıma çıkarır; oyuncunun yeni kimliğini döndürür. */
export function promoteUserYouth(state: GameState, playerId: number): number {
  const { club, youth } = userYouth(state, playerId);
  if (ageOn(youth.birth, state.today) < Y.promoteAge) bad('tooYoung');
  if (club.squad.length >= T.squadMax) bad('squadFull');
  if (!hasSquadPlace(state, club, youth)) bad('foreignFull');
  return promote(state, club, youth).id;
}

/** Kullanıcı bir genci altyapıdan gönderir. */
export function releaseUserYouth(state: GameState, playerId: number): void {
  const { club, youth } = userYouth(state, playerId);
  club.u19 = club.u19.filter((p) => p !== youth);
}

/** Sıralama: önce kulübün gözündeki yetenek (bugünkü güç + tahmini potansiyelin yarısı + plandaki mevki eksiği), eşitlikte kimlik. */
function byTalent(state: GameState, club: Club, list: Player[], needs?: readonly number[]): Player[] {
  const talent = new Map(list.map((p) => [p.id, p.ca + aiPotential(state, club, p) / 2 + (needs ? needs[groupOf(p)]! : 0)]));
  return [...list].sort((a, b) => talent.get(b.id)! - talent.get(a.id)! || a.id - b.id);
}

export interface YouthSeasonNotes {
  /** Kullanıcının U19'una gelen genç sayısı ve yaşı dolduğu için ayrılanlar. */
  joined: number;
  left: number;
}

/**
 * Sezon başı: YZ kulüpleri en iyi gençlerini A takıma çıkarır, yaşı dolanlar ayrılır, yeni kuşak gelir,
 * U19 ligi sıfırlanır.
 */
export function u19NewSeason(state: GameState, rng: Rng): YouthSeasonNotes {
  const notes: YouthSeasonNotes = { joined: 0, left: 0 };
  for (const club of state.clubs) {
    const user = club.id === state.user.clubId;
    if (isLight(state, club.nation)) {
      // Hafif kıta kulübü: sezonun gençleri U19 kadrosunda beklemeden A takıma çıkar.
      intake(state, rng, club, rng.int(Y.intake[0]!, Y.intake[1]!), [17, 18]);
      for (const youth of [...club.u19]) if (hasSquadPlace(state, club, youth)) promote(state, club, youth);
      club.u19 = [];
      continue;
    }
    if (!user) {
      // Altyapıya güven (C8) A takıma çıkan genç sayısını kaydırır (rastgele çekiliş aynı kalır).
      const count = promoteCount(club, rng.int(Y.intake[0]!, Y.intake[1]!));
      // V4.1 / T2 (C8.3): kadro planında eksik olan mevkideki genç öne alınır (kulübün tahminiyle; rastgele çekiliş aynı).
      const ready = byTalent(state, club, club.u19.filter((p) => ageOn(p.birth, state.today) >= Y.aiPromoteAge), promotionNeeds(state, club));
      // Yabancı sınırı dolu kulüpte yabancı genç sırasını yerliye bırakır; yaşı dolana kadar altyapıda bekler.
      let up = 0;
      for (const youth of ready) {
        if (up >= count) break;
        if (!hasSquadPlace(state, club, youth)) continue;
        promote(state, club, youth);
        up++;
      }
    }
    // Boş altyapı (eski kayıttan taşınan ya da tamamen boşaltılan) baştan kurulur.
    if (club.u19.length === 0) intake(state, rng, club, Y.u19Start - Y.u19Intake[0]!, [16, 18]);
    const before = club.u19.length;
    club.u19 = club.u19.filter((p) => ageOn(p.birth, state.today) < Y.u19MaxAge);
    if (user) notes.left = before - club.u19.length;
    const room = Math.max(0, Y.u19Max - club.u19.length);
    const count = Math.min(room, rng.int(Y.u19Intake[0]!, Y.u19Intake[1]!));
    intake(state, rng, club, count, [15, 16]);
    if (user) notes.joined = count;
    for (const p of club.u19) {
      p.stats = emptyStats();
      p.lines = [];
      p.cond = 100;
    }
  }
  for (const comp of state.comps) comp.u19 = { table: createTable(comp.clubs), round: 0 };
  return notes;
}

/** Bu sezonun sonunda yaşı dolacak (çıkarılmazsa ayrılacak) gençlerin sayısı. */
export function agingOut(club: Club, seasonStart: number): number {
  return club.u19.filter((p) => ageOn(p.birth, seasonStart) >= Y.u19MaxAge).length;
}

/** Haftalık: U19 oyuncuları altyapı tesisinin seviyesiyle gelişir. */
export function developU19(state: GameState, rng: Rng): void {
  const plan = { rate: 1, team: 0, own: 0 };
  for (const club of state.clubs) {
    // Takımın teknik ekibi (antrenör becerisi), takım odağı ve gencin kendi odağı altyapıya da işler; yoğunluk (A takımın
    // sakatlık/hazırlık bedeliyle birlikte gelen hız çarpanı) işlemez.
    plan.rate = coachRate(club, SKILL.coach.youth);
    const week = programOf(state, club) === PROGRAM.basic ? null : club.regime.done;
    plan.team = club.regime.focus;
    for (const p of club.u19) {
      if (week) plan.team = weekFocus(week, p.id, Math.floor(state.today / 7));
      plan.own = p.focus;
      developPlayer(rng, p, state.today, club.youth, plan);
    }
  }
}

/** U19 takımının gücü: en iyi 11 oyuncunun CA ortalaması (eksik oyuncu zayıf sayılır). */
export function u19Strength(club: Club): number {
  const best = club.u19.map((p) => p.ca).sort((a, b) => b - a).slice(0, 11);
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += best[i] ?? 20;
  return sum / 11;
}

/** Tek devreli fikstürün (daire yöntemi) `round` turundaki eşleşmeler; ikinci devrede ev sahipliği döner. */
export function u19Pairings(clubs: readonly number[], round: number): [number, number][] {
  const n = clubs.length;
  if (n < 2) return [];
  const list = n % 2 === 0 ? [...clubs] : [...clubs, -1];
  const size = list.length;
  const single = size - 1;
  const r = round % single;
  const order = [list[0]!];
  for (let i = 0; i < single; i++) order.push(list[1 + ((i + r) % single)]!);
  const flip = Math.floor(round / single) % 2 === 1;
  const out: [number, number][] = [];
  for (let i = 0; i < size / 2; i++) {
    const a = order[i]!;
    const b = order[size - 1 - i]!;
    if (a < 0 || b < 0) continue;
    const home = (i + r) % 2 === 0;
    out.push(home !== flip ? [a, b] : [b, a]);
  }
  return out;
}

function scorers(rng: Rng, club: Club, goals: number): void {
  const eleven = [...club.u19].sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 11);
  for (const p of eleven) p.stats.apps++;
  const outfield = eleven.filter((p) => p.pos[P.GK]! < 15);
  if (outfield.length === 0) return;
  const weights = outfield.map((p) => 1 + (p.pos[P.ST]! >= 15 ? 5 : 0) + (p.pos[P.AMC]! >= 15 || p.pos[P.AML]! >= 15 || p.pos[P.AMR]! >= 15 ? 2 : 0));
  for (let g = 0; g < goals; g++) outfield[rng.weightedIndex(weights)]!.stats.goals++;
}

function playRound(state: GameState, comp: Competition): void {
  const total = 2 * (comp.clubs.length % 2 === 0 ? comp.clubs.length - 1 : comp.clubs.length);
  if (comp.u19.round >= total) return;
  const rng = deriveRng(state.meta.seed, 'u19', state.season, comp.id, comp.u19.round);
  for (const [home, away] of u19Pairings(comp.clubs, comp.u19.round)) {
    const h = state.clubs[home]!;
    const a = state.clubs[away]!;
    const diff = (u19Strength(h) - u19Strength(a)) * Y.u19Strength;
    const hg = poisson(rng, Y.u19Goals * exp(diff + Y.u19Home));
    const ag = poisson(rng, Y.u19Goals * exp(-diff));
    applyResult(comp.u19.table, comp.rules, home, away, hg, ag);
    scorers(rng, h, hg);
    scorers(rng, a, ag);
  }
  comp.u19.round++;
}

/** Haftalık: her U19 liginde bir tur oynanır (sezon içinde, turlar bitene kadar). */
export function playU19Round(state: GameState): void {
  for (const comp of state.comps) if (!isLight(state, comp.nation)) playRound(state, comp);
}
