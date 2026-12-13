/**
 * Altyapı (U19). Gençler kulübün `u19` kadrosunda büyür; `players` dizisinde değildirler, bu yüzden maaş,
 * transfer ve A takım sistemleri onları görmez. Her yaz yeni gençler gelir, yaşı dolanlar ya A takıma çıkar
 * ya da ayrılır. U19 ligi hızlı sonuçla oynanır.
 */

import { BALANCE } from '../balance';
import { applyResult, createTable } from '../comp/table';
import { exp } from '../core/detMath';
import { poisson } from '../core/dist';
import { ageOn } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { P } from '../model/attrs';
import { EngineError } from '../model/errors';
import type { Club, Competition, GameState, Player } from '../model/state';
import { developPlayer } from '../player/develop';
import { createPlayer, emptyStats } from '../player/generate';
import { pushDeal } from '../player/deals';
import { roundMoney, valueOf, wageDemand } from '../player/value';
import { makeContract, standardTerms } from '../transfer/contract';
import { estimatePa } from '../transfer/insight';
import { addPlayer, squadOf } from '../world/lookup';
import { pickName } from '../world/names';
import { packNation } from '../world/pack';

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
  for (let i = 0; i < count; i++) {
    // Mevkiler listeden kaydırılarak seçilir: her kuşakta farklı hatlardan oyuncu çıkar.
    const pos = YOUTH_POSITIONS[(start + i * 4) % YOUTH_POSITIONS.length]!;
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

/**
 * Hafif kıta kulübünün yurt içi takviyesi. Ligi oynanmadığı için oyuncu aldığı yurt içi pazar da yoktur; YZ transferleri
 * onu neredeyse hiç kapsamaz (havuzlu dünyada on sezonda ligden 6 bonservis). Yalnız gençler ve serbestlerle yenilenen
 * kadro her sezon zayıflıyor, kıta kupası düzeyi eriyordu (on sezonda 10–20 CA). Sezon başında birkaç yetişkin oyuncu,
 * kulübün itibar düzeyinden (kadro düzeyi daha yüksekse ondan) gelir; kalabalaşan kadroyu kadro ayıklaması toplar.
 * Kendi RNG akışı vardır (gençlik akışını kaydırmaz).
 */
function lightSignings(state: GameState, club: Club): void {
  const rng = deriveRng(state.meta.seed, 'hafif-takviye', `${state.season}-${club.id}`);
  const nation = packNation(state, club.nation);
  const level = Math.max(clubLevel(state, club), W.caBase + club.rep * W.caPerRep);
  const count = rng.int(Y.lightSigns[0]!, Y.lightSigns[1]!);
  const start = rng.int(0, YOUTH_POSITIONS.length - 1);
  for (let i = 0; i < count; i++) {
    const age = rng.int(Y.lightSignAge[0]!, Y.lightSignAge[1]!);
    const ca = level + rng.normal(Y.lightSignShift, Y.lightSignSpread);
    const pos = YOUTH_POSITIONS[(start + i * 5) % YOUTH_POSITIONS.length]!;
    const player = createPlayer(rng, {
      id: state.nextPlayerId++, ...pickName(rng, nation), nation: club.nation, pos, age, ca, pa: ca + (age <= 23 ? rng.range(0, 10) : 0), today: state.today,
    });
    player.clubId = club.id;
    player.sharp = 60;
    player.joined = state.today;
    player.known = club.id === state.user.clubId ? 100 : BALANCE.scouting.knownNew;
    player.contract = makeContract(state, standardTerms(state, player, club, rng.int(2, 3), 2));
    player.value = valueOf(state, player);
    addPlayer(state, player);
    club.squad.push(player.id);
    state.transfers.history.push({
      day: state.today, player: player.id, name: `${player.first} ${player.last}`, from: null, to: club.id, fee: 0, kind: 'free',
    });
    pushDeal(state, player, null, club.id, 0, 'free');
  }
}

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
    wage: roundMoney(wageDemand(youth, state.today)), years: 3, role: 4, signing: 0, appFee: 0, goalBonus: 0, clause: 0,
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
  return promote(state, club, youth).id;
}

/** Kullanıcı bir genci altyapıdan gönderir. */
export function releaseUserYouth(state: GameState, playerId: number): void {
  const { club, youth } = userYouth(state, playerId);
  club.u19 = club.u19.filter((p) => p !== youth);
}

/** Sıralama: önce kulübün gözündeki yetenek (bugünkü güç + tahmini potansiyelin yarısı), eşitlikte kimlik. */
function byTalent(state: GameState, club: Club, list: Player[]): Player[] {
  const talent = new Map(list.map((p) => [p.id, p.ca + estimatePa(state, club, p) / 2]));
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
      for (const youth of [...club.u19]) promote(state, club, youth);
      lightSignings(state, club);
      continue;
    }
    if (!user) {
      const count = rng.int(Y.intake[0]!, Y.intake[1]!);
      const ready = byTalent(state, club, club.u19.filter((p) => ageOn(p.birth, state.today) >= Y.aiPromoteAge));
      for (const youth of ready.slice(0, count)) promote(state, club, youth);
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
  for (const club of state.clubs) {
    for (const p of club.u19) developPlayer(rng, p, state.today, club.youth);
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
