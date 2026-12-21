/**
 * Scouting: kullanıcının başka oyuncular hakkındaki bilgisi (`player.known`, 0..100) ve gözlemci görevleri.
 * Bilgi düşükken görünümler özellikleri aralık olarak verir (bkz. `views/fog.ts`); gerçek değerler durumda
 * değişmez. Görevler haftada bir ilerler, bitince rapor yazılır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { EngineError as EngineError_i } from '../model/errors';
import type { GameState, Player, ScoutMission } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { ROLE as ROLE_i, scoutFactor as scoutFactor_i, staffOf as staffOf_i } from '../staff/staff';
import { estimatePa as estimatePa_i } from '../transfer/insight';
import { findPlayer as findPlayer_i } from '../world/lookup';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const EngineError = EngineError_i;
const addInboxItem = addInboxItem_i;
const ROLE = ROLE_i;
const scoutFactor = scoutFactor_i;
const staffOf = staffOf_i;
const estimatePa = estimatePa_i;
const findPlayer = findPlayer_i;

const S = BALANCE.scouting;

export const SCOUT = { player: 0, comp: 1, young: 2, free: 3 } as const;
export const SCOUT_KINDS = 4;
const FOUND_MAX = 40;
const YOUNG_AGE = 21;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

/** Kullanıcının aynı anda yürütebileceği görev sayısı (gözlemci sayısı). */
export function scoutCount(state: GameState): number {
  return staffOf(state.clubs[state.user.clubId]!, ROLE.scout).length;
}

/** Yeni oyunda (ve eski kayıt taşınırken) başlangıç bilgisi: kendi oyuncusu tam, ligdeki rakipler iyi, ötekiler az bilinir. */
export function initialKnown(clubId: number | null, clubComp: number | null, userClub: number, userComp: number): number {
  if (clubId === null) return S.knownFree;
  if (clubId === userClub) return 100;
  return clubComp === userComp ? S.knownLeague : S.knownNation;
}

export function seedKnowledge(state: GameState): void {
  const user = state.clubs[state.user.clubId]!;
  for (const p of state.players) {
    const club = p.clubId === null ? null : state.clubs[p.clubId]!;
    p.known = initialKnown(club ? club.id : null, club ? club.comp : null, user.id, user.comp);
  }
  for (const club of state.clubs) for (const p of [...club.u19, ...club.reserve]) p.known = club.id === user.id ? 100 : 0;
}

/** Görev başına haftalık bilgi artışı: gözlemcilerin niteliğiyle ölçeklenir. */
function gainOf(state: GameState): number {
  return Math.max(1, Math.round(S.gain * scoutFactor(state.clubs[state.user.clubId]!)));
}

function learn(p: Player, gain: number, cap: number): void {
  if (p.known < cap) p.known = Math.min(cap, p.known + gain);
}

/** Kullanıcının maçında sahaya çıkan rakip oyuncular biraz daha iyi tanınır. */
export function watchMatch(state: GameState, played: ReadonlySet<number>): void {
  const user = state.user.clubId;
  // Kimlik sırasıyla: küme yineleme sırasına güvenilmez.
  for (const id of [...played].sort((a, b) => a - b)) {
    const p = findPlayer(state, id);
    if (p && p.clubId !== user) learn(p, S.matchGain, S.matchCap);
  }
}

function inScope(state: GameState, mission: ScoutMission, p: Player): boolean {
  if (p.clubId === state.user.clubId) return false;
  if (mission.kind === SCOUT.comp) return p.clubId !== null && state.clubs[p.clubId]!.comp === mission.target;
  if (mission.kind === SCOUT.young) return ageOn(p.birth, state.today) <= YOUNG_AGE;
  if (mission.kind === SCOUT.free) return p.clubId === null;
  return p.id === mission.target;
}

/** Öneri puanı: bugünkü güç ağır basar, kulübün potansiyel tahmini de sayılır (gizli gerçek değer değil). */
function score(state: GameState, p: Player): number {
  return p.ca * 2 + estimatePa(state, state.clubs[state.user.clubId]!, p);
}

function progress(state: GameState, mission: ScoutMission): void {
  if (mission.kind === SCOUT.player) {
    const p = findPlayer(state, mission.target);
    if (p) learn(p, gainOf(state), 100);
    return;
  }
  const rng = deriveRng(state.meta.seed, 'scout', mission.id, state.today);
  const pool = state.players.filter((p) => inScope(state, mission, p) && p.known < S.exact && !mission.found.includes(p.id));
  // Gözlemci iyi oyunculara daha çok bakar: ağırlık güçle artar.
  const weights = pool.map((p) => 1 + (p.ca * p.ca) / 400);
  for (let i = 0; i < S.perWeek && pool.length > 0; i++) {
    const index = rng.weightedIndex(weights);
    const p = pool[index]!;
    learn(p, gainOf(state), 100);
    if (mission.found.length < FOUND_MAX) mission.found.push(p.id);
    pool.splice(index, 1);
    weights.splice(index, 1);
  }
}

function finish(state: GameState, mission: ScoutMission): void {
  const sc = state.scouting;
  let players: number[];
  if (mission.kind === SCOUT.player) {
    const p = findPlayer(state, mission.target);
    if (p) p.known = 100;
    players = p ? [p.id] : [];
  } else {
    players = mission.found
      .map((id) => findPlayer(state, id))
      .filter((p): p is Player => p !== undefined && p.clubId !== state.user.clubId)
      .sort((a, b) => score(state, b) - score(state, a) || a.id - b.id)
      .slice(0, S.reportSize)
      .map((p) => p.id);
  }
  const report = { id: sc.nextId++, day: state.today, kind: mission.kind, target: mission.target, players };
  sc.reports.unshift(report);
  if (sc.reports.length > S.reportsKept) sc.reports.length = S.reportsKept;
  addInboxItem(state, 'inbox.scoutReport', { count: players.length }, { t: 'scout', id: report.id });
}

/** Haftalık: kendi oyuncular tam bilinir, görevler ilerler, süresi dolanlar rapora döner. */
export function scoutWeek(state: GameState): void {
  const user = state.user.clubId;
  for (const p of state.players) if (p.clubId === user && p.known !== 100) p.known = 100;
  const sc = state.scouting;
  const open: ScoutMission[] = [];
  for (const mission of sc.missions) {
    progress(state, mission);
    if (state.today >= mission.until) finish(state, mission);
    else open.push(mission);
  }
  sc.missions = open;
}

/** Kullanıcı bir gözlemci görevi başlatır; görevin kimliğini döndürür. */
export function startScouting(state: GameState, kind: number, target: number): number {
  if (!Number.isInteger(kind) || kind < 0 || kind >= SCOUT_KINDS) bad('scoutKind');
  const sc = state.scouting;
  if (sc.missions.length >= scoutCount(state)) bad('scoutsBusy');
  let to = -1;
  if (kind === SCOUT.player) {
    const p = findPlayer(state, target);
    if (!p) bad('noPlayer');
    if (p.clubId === state.user.clubId) bad('ownPlayer');
    to = p.id;
  } else if (kind === SCOUT.comp) {
    if (!state.comps[target]) bad('noComp');
    to = target;
  }
  if (sc.missions.some((m) => m.kind === kind && m.target === to)) bad('scoutDuplicate');
  const id = sc.nextId++;
  sc.missions.push({ id, kind, target: to, start: state.today, until: state.today + S.days[kind]!, found: [] });
  return id;
}

export function cancelScouting(state: GameState, id: number): void {
  const sc = state.scouting;
  if (!sc.missions.some((m) => m.id === id)) bad('noMission');
  sc.missions = sc.missions.filter((m) => m.id !== id);
}
