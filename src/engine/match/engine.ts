/**
 * Maç motoru: bölge tabanlı top sahipliği zinciri.
 *
 * Yeniden başlatılabilir durum makinesidir: `createMatch` durumu kurar, `stepMatch` verilen saniyeye
 * kadar oynatır, komutlar (`substitute`, `applyMatchTactic`) arada uygulanır. Kullanıcının izlediği maç
 * ve arka plandaki maçlar aynı kodu koşar; `verbose` yalnızca anlatım olaylarının kaydını açar, RNG
 * tüketimini ve sonucu değiştirmez.
 *
 * Her eylemde top sahibi bir seçim yapar (pas, uzun top, dripling, ara pası, orta, şut), karşısına
 * bölgedeki varlığına göre bir savunmacı çıkar ve sonuç ikisinin ilgili becerilerinden hesaplanır.
 * Katsayıların hepsi `balance.ts` içindedir.
 */

import { BALANCE } from '../balance';
import { sigmoid } from '../core/detMath';
import { deriveRng, Rng, type RngState } from '../core/rng';
import { H, P } from '../model/attrs';
import type { ClubId, Player, Tactic } from '../model/state';
import { pickInjuryKind } from '../player/injury';
import { ratingAt } from '../player/rating';
import { cloneTactic, tacticProblems } from '../tactics/tactic';
import { cacheOf, invalidateCache, SK, SLOTS, WORKLOAD, type TeamCache } from './prepare';
import { CT, CT_COUNT, EV, SHOT, type MatchEvent, type MatchPlayer, type MatchState, type MatchTeam, type TeamStats } from './types';

const M = BALANCE.match;
const HALF = 2700;
const TICK = 300;

export interface MatchSetup {
  fixture: number;
  seed: string;
  season: number;
  clubs: [ClubId, ClubId];
  /** İlk 11'i dolu, geçerli taktikler. */
  tactics: [Tactic, Tactic];
  /** Her iki takımın kadrosu (en azından ilk 11 ve yedekler). */
  squads: [readonly Player[], readonly Player[]];
  subsAllowed: number;
  verbose: boolean;
  auto: [boolean, boolean];
  /** Takımların antrenman odağı (verilmezse dengeli). */
  drills?: [number, number];
}

function emptyStats(): TeamStats {
  return {
    poss: 0, shots: 0, onTarget: 0, xg: 0, corners: 0, fouls: 0, yellows: 0, reds: 0, offsides: 0, passes: 0,
    passOk: 0, tackles: 0, saves: 0, pens: 0,
  };
}

export function createMatch(setup: MatchSetup): MatchState {
  const rng = deriveRng(setup.seed, 'match', setup.season, setup.fixture);
  const players: MatchPlayer[] = [];
  const teams: MatchTeam[] = [];
  for (let side = 0; side < 2; side++) {
    const tactic = cloneTactic(setup.tactics[side]!);
    const byId = new Map<number, Player>();
    for (const p of setup.squads[side]!) byId.set(p.id, p);
    const add = (id: number, slot: number): number => {
      const p = byId.get(id);
      if (!p) throw new Error(`maç kadrosunda oyuncu yok: ${id}`);
      const consistency = p.hidden[H.consistency]!;
      const swing = (rng.float() + rng.float() - 1) * M.formSpread * ((21 - consistency) / 20);
      players.push({
        id: p.id, side, attrs: [...p.attrs], fam: [...p.pos], form: 1 + swing, morale: p.morale,
        injuryProne: p.hidden[H.injuryProne]!, temperament: p.hidden[H.temperament]!, cond: p.cond, slot,
        onAt: slot >= 0 ? 0 : -1, offAt: -1, yellow: 0, red: false, injury: -1,
        c: new Array<number>(CT_COUNT).fill(0),
      });
      return players.length - 1;
    };
    const xi = tactic.slots.map((s, slot) => {
      if (s.player === null) throw new Error('ilk 11 eksik');
      return add(s.player, slot);
    });
    for (const id of tactic.bench) add(id, -1);
    teams.push({ club: setup.clubs[side]!, tactic, xi, subsLeft: setup.subsAllowed, vacant: -1, baseMentality: tactic.mentality, drill: setup.drills?.[side] ?? 0, stats: emptyStats() });
  }
  return {
    fixture: setup.fixture,
    clubs: [setup.clubs[0], setup.clubs[1]],
    rng: [...rng.getState()],
    period: 0, sec: 0, elapsed: 0, periodEnd: 0, stop: 0, added: [0, 0], nextTick: TICK,
    score: [0, 0],
    side: 0, band: 2, lane: 1, carrier: 9, assist: -1, via: 0, restart: -1,
    teams: [teams[0]!, teams[1]!],
    players,
    events: [],
    verbose: setup.verbose,
    auto: [setup.auto[0], setup.auto[1]],
    steps: 0,
    since: 0,
    subsAllowed: setup.subsAllowed,
  };
}

// ---------------------------------------------------------------------------------------------
// Yardımcılar

const KEY_EVENTS = new Set<number>([
  EV.goal, EV.ownGoal, EV.yellow, EV.red, EV.secondYellow, EV.injury, EV.sub, EV.penaltyMissed,
]);

function emit(ms: MatchState, t: number, side: number, p: number, q: number, x = 0): void {
  if (!ms.verbose && !KEY_EVENTS.has(t)) return;
  const second = ms.period >= 3;
  const base = second ? HALF * 2 : HALF;
  const over = ms.sec >= base;
  const m = over ? (second ? 90 : 45) : Math.floor(ms.sec / 60) + 1;
  const a = over ? Math.floor((ms.sec - base) / 60) + 1 : 0;
  const band = ms.side === 0 ? ms.band : 5 - ms.band;
  const lane = ms.side === 0 ? ms.lane : 2 - ms.lane;
  ms.events.push({ m, a, t, s: side, p, q, z: band * 3 + lane, x });
}

function idAt(ms: MatchState, side: number, slot: number): number {
  const index = slot < 0 ? -1 : ms.teams[side]!.xi[slot]!;
  return index < 0 ? -1 : ms.players[index]!.id;
}

function playerAt(ms: MatchState, side: number, slot: number): MatchPlayer | undefined {
  const index = ms.teams[side]!.xi[slot];
  return index === undefined || index < 0 ? undefined : ms.players[index];
}

function count(ms: MatchState, side: number, slot: number, counter: number): void {
  const p = playerAt(ms, side, slot);
  if (p) p.c[counter]!++;
}

/** Bölgedeki varlığa göre mevki seçer; `exclude` hariç. Kimse yoksa sahadaki ilk oyuncuyu döndürür. */
function pick(rng: Rng, w: Float64Array, zone: number, sum: number, exclude: number, mult?: Float64Array): number {
  const base = zone * SLOTS;
  let total = sum;
  if (mult) {
    total = 0;
    for (let s = 0; s < SLOTS; s++) if (s !== exclude) total += w[base + s]! * mult[s]!;
  } else if (exclude >= 0) {
    total -= w[base + exclude]!;
  }
  let r = rng.float() * total;
  let last = -1;
  for (let s = 0; s < SLOTS; s++) {
    if (s === exclude) continue;
    const v = mult ? w[base + s]! * mult[s]! : w[base + s]!;
    if (v <= 0) continue;
    last = s;
    r -= v;
    if (r < 0) return s;
  }
  return last;
}

/** Ceza sahasında topu bekleyen oyuncuyu seçer (`mult` verilirse ağırlıklar onunla çarpılır). */
function pickBox(rng: Rng, c: TeamCache, exclude: number, mult?: Float64Array): number {
  let total = 0;
  for (let s = 1; s < SLOTS; s++) if (s !== exclude) total += mult ? c.box[s]! * mult[s]! : c.box[s]!;
  let r = rng.float() * total;
  let last = -1;
  for (let s = 1; s < SLOTS; s++) {
    if (s === exclude) continue;
    const v = mult ? c.box[s]! * mult[s]! : c.box[s]!;
    if (v <= 0) continue;
    last = s;
    r -= v;
    if (r < 0) return s;
  }
  return last;
}

/** Sahada olan herhangi bir saha oyuncusu (kaleci hariç tercih edilir). */
function anyOutfield(team: MatchTeam, exclude: number): number {
  for (let s = SLOTS - 1; s >= 0; s--) if (s !== exclude && team.xi[s]! >= 0) return s;
  return exclude;
}

const duel = (a: number, d: number): number => sigmoid((a - d) / M.skillScale);
const clampP = (p: number): number => (p < 0.02 ? 0.02 : p > 0.98 ? 0.98 : p);

function sk(c: TeamCache, skill: number, slot: number): number {
  return slot < 0 ? 40 : c.sk[skill * SLOTS + slot]!;
}

/** Öndeki takım zaman geçiriyorsa eylem süresi çarpanı (1 = etkisiz). */
function wasting(ms: MatchState, side: number): number {
  const level = ms.teams[side]!.tactic.timeWasting;
  return level > 1 && ms.score[side]! > ms.score[1 - side]! ? level - 1 : 0;
}

function spend(ms: MatchState, seconds: number, stoppage = 0): void {
  ms.sec += seconds;
  ms.elapsed += seconds;
  ms.teams[ms.side]!.stats.poss += seconds - seconds * stoppage;
  ms.stop += seconds * stoppage;
}

function setBall(ms: MatchState, side: number, band: number, lane: number, carrier: number): void {
  if (side !== ms.side) ms.since = 0;
  ms.side = side;
  ms.band = band;
  ms.lane = lane;
  ms.carrier = carrier;
  ms.assist = -1;
  ms.via = 0;
}

/** Top rakibe geçer: verilen bölge hücum edenin bakışındadır, rakibin bakışına çevrilir. */
function turnover(ms: MatchState, slot: number, band: number, lane: number): void {
  const opp = 1 - ms.side;
  const carrier = slot >= 0 && ms.teams[opp]!.xi[slot]! >= 0 ? slot : anyOutfield(ms.teams[opp]!, -1);
  setBall(ms, opp, 5 - band, 2 - lane, carrier);
}

function keeperBall(ms: MatchState): void {
  const opp = 1 - ms.side;
  const keeper = ms.teams[opp]!.xi[0]! >= 0 ? 0 : anyOutfield(ms.teams[opp]!, -1);
  setBall(ms, opp, 0, 1, keeper);
}

function kickoff(ms: MatchState, rng: Rng, side: number): void {
  const c = cacheOf(ms)[side]!;
  setBall(ms, side, 2, 1, 0);
  ms.carrier = pick(rng, c.atkW, 7, c.atkSum[7]!, 0);
  if (ms.carrier < 0) ms.carrier = anyOutfield(ms.teams[side]!, 0);
}

function onPitch(team: MatchTeam): number {
  let n = 0;
  for (let s = 0; s < SLOTS; s++) if (team.xi[s]! >= 0) n++;
  return n;
}

// ---------------------------------------------------------------------------------------------
// Oyundan çıkma: kırmızı kart, sakatlık, değişiklik

function removeFromPitch(ms: MatchState, side: number, slot: number): MatchPlayer | undefined {
  const team = ms.teams[side]!;
  const index = team.xi[slot]!;
  if (index < 0) return undefined;
  const player = ms.players[index]!;
  player.slot = -2;
  player.offAt = ms.elapsed;
  team.xi[slot] = -1;
  team.tactic.slots[slot]!.player = null;
  invalidateCache(ms);
  return player;
}

/** Kaleci oyundan çıktıysa kaleye birini geçirir: yedek kaleci (hak varsa) ya da bir saha oyuncusu. */
function coverGoal(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  if (team.xi[0]! >= 0) return;
  const moved = anyOutfield(team, 0);
  if (moved === 0) return;
  let benchKeeper = -1;
  for (let i = 0; i < ms.players.length; i++) {
    const p = ms.players[i]!;
    if (p.side === side && p.slot === -1 && p.fam[P.GK]! >= 15) {
      benchKeeper = i;
      break;
    }
  }
  if (benchKeeper >= 0 && team.subsLeft > 0) {
    // Bir saha oyuncusu çıkar, yedek kaleci kaleye girer.
    const out = removeFromPitch(ms, side, moved)!;
    const keeper = ms.players[benchKeeper]!;
    keeper.slot = 0;
    keeper.onAt = ms.elapsed;
    team.xi[0] = benchKeeper;
    team.tactic.slots[0]!.player = keeper.id;
    team.subsLeft--;
    emit(ms, EV.sub, side, keeper.id, out.id);
  } else {
    const index = team.xi[moved]!;
    team.xi[moved] = -1;
    team.tactic.slots[moved]!.player = null;
    team.xi[0] = index;
    team.tactic.slots[0]!.player = ms.players[index]!.id;
    ms.players[index]!.slot = 0;
  }
  if (team.vacant === 0) team.vacant = -1;
  invalidateCache(ms);
}

function sendOff(ms: MatchState, side: number, slot: number, second: boolean): void {
  const player = removeFromPitch(ms, side, slot);
  if (!player) return;
  player.red = true;
  ms.teams[side]!.stats.reds++;
  emit(ms, second ? EV.secondYellow : EV.red, side, player.id, -1);
  if (slot === 0) coverGoal(ms, side);
}

function injure(ms: MatchState, rng: Rng, side: number, slot: number): void {
  const player = playerAt(ms, side, slot);
  if (!player || player.injury >= 0) return;
  const kind = pickInjuryKind(rng);
  player.injury = kind;
  emit(ms, EV.injury, side, player.id, -1, kind);
  if (kind === 0) return; // darbe: oyuna devam eder
  spend(ms, M.time.injury, 1);
  const team = ms.teams[side]!;
  removeFromPitch(ms, side, slot);
  team.vacant = slot;
  if (slot === 0) coverGoal(ms, side);
  if (ms.auto[side]) aiFillVacancy(ms, side);
}

/** Oyuncu değişikliği. Geçersizse false döner ve hiçbir şey değişmez. */
export function substitute(ms: MatchState, side: number, outSlot: number, inIndex: number): boolean {
  const team = ms.teams[side];
  const incoming = ms.players[inIndex];
  if (!team || !incoming || ms.period === 4) return false;
  if (team.subsLeft <= 0 || incoming.side !== side || incoming.slot !== -1) return false;
  if (!Number.isInteger(outSlot) || outSlot < 0 || outSlot >= SLOTS) return false;
  const outIndex = team.xi[outSlot]!;
  if (outIndex < 0 && team.vacant !== outSlot) return false;
  let outId = -1;
  if (outIndex >= 0) {
    const out = ms.players[outIndex]!;
    out.slot = -2;
    out.offAt = ms.elapsed;
    outId = out.id;
  }
  incoming.slot = outSlot;
  incoming.onAt = ms.elapsed;
  team.xi[outSlot] = inIndex;
  team.tactic.slots[outSlot]!.player = incoming.id;
  team.subsLeft--;
  if (team.vacant === outSlot) team.vacant = -1;
  ms.stop += M.time.sub;
  emit(ms, EV.sub, side, incoming.id, outId);
  invalidateCache(ms);
  return true;
}

/**
 * Maç içinde taktik değişikliği: talimatlar, roller, diziliş ve oyuncuların mevkileri. Sahadaki
 * oyuncu kümesi değişemez (onun için `substitute`). Geçersizse false döner.
 */
export function applyMatchTactic(ms: MatchState, side: number, next: Tactic): boolean {
  const team = ms.teams[side];
  if (!team || ms.period === 4) return false;
  // Yedek listesi maç içinde anlam taşımaz (giren oyuncu listede kalır); yalnızca saha denetlenir.
  const problems = tacticProblems({ ...next, bench: [] }).filter((p) => p !== 'empty');
  if (problems.length > 0) return false;
  const current = new Map<number, number>();
  for (let s = 0; s < SLOTS; s++) {
    const index = team.xi[s]!;
    if (index >= 0) current.set(ms.players[index]!.id, index);
  }
  const xi: number[] = [];
  for (const slot of next.slots) {
    if (slot.player === null) {
      xi.push(-1);
      continue;
    }
    const index = current.get(slot.player);
    if (index === undefined) return false;
    current.delete(slot.player);
    xi.push(index);
  }
  if (current.size > 0) return false;
  const tactic = cloneTactic(next);
  tactic.bench = team.tactic.bench;
  team.tactic = tactic;
  team.xi = xi;
  team.baseMentality = tactic.mentality;
  xi.forEach((index, slot) => {
    if (index >= 0) ms.players[index]!.slot = slot;
  });
  if (team.vacant >= 0 && xi[team.vacant]! >= 0) team.vacant = xi.indexOf(-1);
  emit(ms, EV.tactic, side, -1, -1);
  invalidateCache(ms);
  return true;
}

// ---------------------------------------------------------------------------------------------
// YZ menajer (maç içi)

function benchScore(p: MatchPlayer, pos: number): number {
  return ratingAt(p.attrs, p.fam, pos) * (0.7 + 0.3 * (p.cond / 100));
}

function bestBench(ms: MatchState, side: number, pos: number): number {
  let best = -1;
  let bestScore = 0;
  for (let i = 0; i < ms.players.length; i++) {
    const p = ms.players[i]!;
    if (p.side !== side || p.slot !== -1) continue;
    if ((pos === P.GK) !== p.fam[P.GK]! >= 15) continue;
    const score = benchScore(p, pos);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function aiFillVacancy(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  if (team.vacant < 0 || team.subsLeft <= 0) return;
  const pos = team.tactic.slots[team.vacant]!.pos;
  const index = bestBench(ms, side, pos);
  if (index >= 0) substitute(ms, side, team.vacant, index);
}

/** YZ'nin 5 dakikalık dilimlerdeki kararları: yorgun oyuncu değişikliği ve skora göre mentalite. */
function aiTick(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const minute = ms.sec / 60;
  aiFillVacancy(ms, side);
  if (minute >= 58 && team.subsLeft > 0) {
    // Dilim başına en çok bir değişiklik: en yorgun oyuncu, yerine yakın değerde bir yedek varsa çıkar.
    const threshold = 97;
    let worst = -1;
    let worstCond = threshold;
    for (let s = 1; s < SLOTS; s++) {
      const p = playerAt(ms, side, s);
      if (p && p.cond < worstCond) {
        worstCond = p.cond;
        worst = s;
      }
    }
    if (worst >= 0) {
      const pos = team.tactic.slots[worst]!.pos;
      const index = bestBench(ms, side, pos);
      const current = playerAt(ms, side, worst)!;
      if (index >= 0 && benchScore(ms.players[index]!, pos) >= benchScore(current, pos) * 0.84) {
        substitute(ms, side, worst, index);
      }
    }
  }
  const diff = ms.score[side]! - ms.score[1 - side]!;
  let adjust = 0;
  if (diff < 0 && minute >= 60) adjust = minute >= 78 ? 2 : 1;
  else if (diff > 0 && minute >= 72) adjust = -1;
  if (onPitch(team) < 10) adjust -= 1;
  const mentality = Math.max(1, Math.min(5, team.baseMentality + adjust));
  if (mentality !== team.tactic.mentality) {
    team.tactic.mentality = mentality;
    invalidateCache(ms);
  }
  // Öndeyse son bölümde zaman geçirir.
  team.tactic.timeWasting = diff > 0 && minute >= M.aiWasteFrom[1] ? 3 : diff > 0 && minute >= M.aiWasteFrom[0] ? 2 : 1;
}

// ---------------------------------------------------------------------------------------------
// Yorgunluk

function fatigueTick(ms: MatchState, rng: Rng): void {
  for (let side = 0; side < 2; side++) {
    const team = ms.teams[side]!;
    const t = team.tactic;
    const load = 1 + M.fatigueTempo * (t.tempo - 2) + M.fatiguePress * (t.pressing - 2) + M.fatigueCounterPress * t.counterPress;
    for (let s = 0; s < SLOTS; s++) {
      const p = playerAt(ms, side, s);
      if (!p) continue;
      const stamina = p.attrs[20]!;
      const drain = M.fatigue * WORKLOAD[t.slots[s]!.pos]! * load * (1.45 - (stamina / 200) * 0.9);
      p.cond = Math.max(1, p.cond - drain);
      const tired = p.cond < 70 ? 1 + (70 - p.cond) / 40 : 1;
      if (rng.float() < M.injuryTick * (0.5 + p.injuryProne / 20) * tired) injure(ms, rng, side, s);
    }
  }
  invalidateCache(ms);
  for (let side = 0; side < 2; side++) if (ms.auto[side]) aiTick(ms, side);
}

// ---------------------------------------------------------------------------------------------
// Şut, duran toplar, fauller

function goal(ms: MatchState, shooter: number, kind: number): void {
  const side = ms.side;
  const opp = 1 - side;
  ms.score[side]!++;
  count(ms, side, shooter, CT.goal);
  const assist = ms.assist >= 0 && ms.assist !== shooter ? ms.assist : -1;
  if (assist >= 0) count(ms, side, assist, CT.assist);
  for (let s = 0; s < SLOTS; s++) {
    count(ms, opp, s, CT.conceded);
    count(ms, side, s, CT.scoredOn);
  }
  emit(ms, EV.goal, side, idAt(ms, side, shooter), idAt(ms, side, assist), kind);
  spend(ms, M.time.goal, 1);
  ms.restart = opp;
}

function shot(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], kind: number, shooter: number, quality: number): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const D = ms.teams[opp]!;
  T.stats.shots++;
  count(ms, side, shooter, CT.shot);
  if (ms.assist >= 0 && ms.assist !== shooter) count(ms, side, ms.assist, CT.key);
  spend(ms, M.time.shot);

  const xg = Math.min(0.92, M.shotXg[kind]! * quality);
  const blockBase = M.shotBlock[kind]!;
  const onBase = M.shotOnTarget[kind]!;
  const zone = ms.band * 3 + ms.lane;
  const pressure = dc.defSum[zone]! / (dc.defSum[zone]! + tc.atkSum[zone]! + 1e-9);
  const pBlock = kind === SHOT.penalty ? 0 : blockBase * (0.55 + 0.9 * pressure);
  // Kaydedilen beklenen gol, bloğun gerçek olasılığını yansıtır.
  T.stats.xg += (xg * (1 - pBlock)) / (1 - blockBase);
  const skill =
    kind === SHOT.long ? sk(tc, SK.long, shooter)
    : kind === SHOT.header ? sk(tc, SK.headA, shooter)
    : kind === SHOT.freeKick || kind === SHOT.penalty ? sk(tc, SK.setp, shooter)
    : sk(tc, SK.shot, shooter);
  const pid = idAt(ms, side, shooter);

  const r = rng.float();
  if (r < pBlock) {
    const blocker = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
    emit(ms, EV.shotBlocked, side, pid, idAt(ms, opp, blocker), kind);
    const r2 = rng.float();
    if (r2 < M.blockedCorner) corner(ms, rng, C);
    else if (r2 < M.blockedCorner + M.blockedRetain) {
      const lane = rng.int(0, 2);
      const z = 12 + lane;
      setBall(ms, side, 4, lane, Math.max(0, pick(rng, tc.atkW, z, tc.atkSum[z]!, 0)));
    } else turnover(ms, blocker, 5, 1);
    return;
  }
  const pOn = clampP(onBase + (M.shotAimSpread * (skill - 100)) / 100);
  if (rng.float() >= pOn) {
    if (kind === SHOT.penalty) emit(ms, EV.penaltyMissed, side, pid, -1, 0);
    else emit(ms, rng.float() < M.post ? EV.post : EV.shotOff, side, pid, -1, kind);
    spend(ms, M.time.goalKick, 0.5);
    keeperBall(ms);
    return;
  }
  T.stats.onTarget++;
  count(ms, side, shooter, CT.onTarget);
  const keeper = D.xi[0]! >= 0 ? 0 : -1;
  const keeperSkill =
    kind === SHOT.oneOnOne ? sk(dc, SK.gkOne, keeper)
    : kind === SHOT.header ? sk(dc, SK.gkShot, keeper) * 0.7 + sk(dc, SK.gkAir, keeper) * 0.3
    : sk(dc, SK.gkShot, keeper);
  const pGoalOn = xg / ((1 - blockBase) * onBase);
  const pGoal = clampP(pGoalOn * (1 + M.shotGoalSpread * (duel(skill + M.shotSkillOffset, keeperSkill) - 0.5) * 2));
  if (rng.float() < pGoal) {
    goal(ms, shooter, kind);
    return;
  }
  D.stats.saves++;
  count(ms, opp, 0, CT.save);
  if (kind === SHOT.penalty) emit(ms, EV.penaltyMissed, side, pid, idAt(ms, opp, 0), 1);
  else emit(ms, EV.shotSaved, side, pid, idAt(ms, opp, 0), kind);
  const r3 = rng.float();
  if (r3 < M.saveCorner) corner(ms, rng, C);
  else if (r3 < M.saveCorner + M.saveRebound) {
    const follower = pickBox(rng, tc, shooter);
    if (follower >= 0) {
      ms.band = 5;
      ms.lane = 1;
      ms.assist = -1;
      shot(ms, rng, C, SHOT.close, follower, M.quality.rebound);
    } else keeperBall(ms);
  } else keeperBall(ms);
}

function bestSlot(ms: MatchState, side: number, c: TeamCache, skill: number, preferred: number | null): number {
  const team = ms.teams[side]!;
  if (preferred !== null) {
    for (let s = 0; s < SLOTS; s++) {
      const index = team.xi[s]!;
      if (index >= 0 && ms.players[index]!.id === preferred) return s;
    }
  }
  let best = -1;
  let bestValue = -1;
  for (let s = 1; s < SLOTS; s++) {
    if (team.xi[s]! < 0) continue;
    const v = c.sk[skill * SLOTS + s]!;
    if (v > bestValue) {
      bestValue = v;
      best = s;
    }
  }
  return best < 0 ? anyOutfield(team, -1) : best;
}

/** Ceza sahasına gelen yüksek top: kaleci çıkışı, hava topu mücadelesi, kafa şutu. */
function aerialInBox(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], deliverer: number, bonus: number): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const D = ms.teams[opp]!;
  const keeperAir = D.xi[0]! >= 0 ? sk(dc, SK.gkAir, 0) : 40;
  if (rng.float() < M.keeperClaim * (1 + (keeperAir - 100) / 150)) {
    keeperBall(ms);
    return;
  }
  const target = pickBox(rng, tc, deliverer, tc.target);
  const marker = pick(rng, dc.defW, 16, dc.defSum[16]!, 0);
  count(ms, side, target, CT.aerial);
  count(ms, opp, marker, CT.aerial);
  const pWin = clampP(M.aerialBase + bonus + M.aerialSpread * (duel(sk(tc, SK.headA, target), sk(dc, SK.headD, marker)) - 0.5) * 2);
  if (target >= 0 && rng.float() < pWin) {
    count(ms, side, target, CT.aerialWon);
    count(ms, side, deliverer, CT.passOk);
    ms.teams[side]!.stats.passOk++;
    ms.band = 5;
    ms.lane = 1;
    ms.assist = deliverer;
    shot(ms, rng, C, SHOT.header, target, 1);
    return;
  }
  count(ms, opp, marker, CT.aerialWon);
  const r = rng.float();
  if (r < M.clearCorner) corner(ms, rng, C);
  else if (r < M.clearCorner + M.secondBall) {
    const lane = rng.int(0, 2);
    const z = 12 + lane;
    setBall(ms, side, 4, lane, Math.max(0, pick(rng, tc.atkW, z, tc.atkSum[z]!, 0)));
  } else turnover(ms, marker, 4, rng.int(0, 2));
}

function corner(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], depth = 0): void {
  const side = ms.side;
  const tc = C[side]!;
  const T = ms.teams[side]!;
  T.stats.corners++;
  const taker = bestSlot(ms, side, tc, SK.cross, T.tactic.corners);
  ms.band = 5;
  ms.lane = rng.float() < 0.5 ? 0 : 2;
  emit(ms, EV.corner, side, idAt(ms, side, taker), -1);
  spend(ms, M.time.corner, 0.6);
  count(ms, side, taker, CT.pass);
  T.stats.passes++;
  const r = rng.float();
  const chance = M.cornerChance * (1 + (sk(tc, SK.cross, taker) - 100) / 300) * (T.drill === 6 ? M.drillSetPiece : 1);
  if (r < chance) aerialInBox(ms, rng, C, taker, 0.5);
  else if (r < chance + M.cornerAgain && depth < 2) corner(ms, rng, C, depth + 1);
  else {
    const dc = C[1 - side]!;
    const lane = rng.int(0, 2);
    turnover(ms, pick(rng, dc.defW, 16, dc.defSum[16]!, 0), 4, lane);
  }
}

function penalty(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache]): void {
  const side = ms.side;
  const T = ms.teams[side]!;
  T.stats.pens++;
  const taker = bestSlot(ms, side, C[side]!, SK.setp, T.tactic.pens);
  ms.band = 5;
  ms.lane = 1;
  ms.assist = -1;
  emit(ms, EV.penalty, side, idAt(ms, side, taker), -1);
  spend(ms, M.time.penalty, 1);
  shot(ms, rng, C, SHOT.penalty, taker, 1);
}

/** Savunmacı top sahibine faul yapar. Top hücum eden tarafta kalır; kart, sakatlık ve duran top çözülür. */
function foul(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], fouler: number, victim: number, lastMan: boolean): void {
  const side = ms.side;
  const opp = 1 - side;
  const D = ms.teams[opp]!;
  D.stats.fouls++;
  count(ms, opp, fouler, CT.foul);
  count(ms, side, victim, CT.fouled);
  const foulerId = idAt(ms, opp, fouler);
  const victimId = idAt(ms, side, victim);
  emit(ms, EV.foul, opp, foulerId, victimId);
  spend(ms, M.time.foul, 0.7);

  const offender = playerAt(ms, opp, fouler);
  const danger = ms.band >= 4;
  const temper = offender ? (11 - offender.temperament) / 100 : 0;
  const pRed = lastMan ? M.redLastMan : M.red;
  const pYellow = M.yellow + (danger ? M.yellowDanger : 0) + temper + (lastMan ? 0.3 : 0);
  const r = rng.float();
  if (offender) {
    if (r < pRed) sendOff(ms, opp, fouler, false);
    else if (r < pRed + pYellow) {
      offender.yellow++;
      D.stats.yellows++;
      if (offender.yellow >= 2) sendOff(ms, opp, fouler, true);
      else emit(ms, EV.yellow, opp, foulerId, -1);
    }
  }
  const hurt = playerAt(ms, side, victim);
  if (hurt && rng.float() < M.injuryOnFoul * (0.5 + hurt.injuryProne / 20)) injure(ms, rng, side, victim);

  // Kadrolar değişmiş olabilir.
  const C2 = cacheOf(ms);
  const tc = C2[side]!;
  const T = ms.teams[side]!;
  if (T.xi[ms.carrier]! < 0) ms.carrier = anyOutfield(T, 0);
  if (ms.band === 5) {
    if (rng.float() < M.penaltyInBox) {
      penalty(ms, rng, C2);
      return;
    }
    ms.band = 4;
  }
  if (ms.band === 4) {
    const r2 = rng.float();
    const direct = M.freeKickShot * (ms.lane === 1 ? 1 : 0.2);
    if (r2 < direct) {
      const taker = bestSlot(ms, side, tc, SK.setp, T.tactic.freeKicks);
      ms.assist = -1;
      emit(ms, EV.freeKick, side, idAt(ms, side, taker), -1);
      shot(ms, rng, C2, SHOT.freeKick, taker, 1);
    } else if (r2 < direct + M.freeKickCross) {
      const taker = bestSlot(ms, side, tc, SK.cross, T.tactic.freeKicks);
      emit(ms, EV.freeKick, side, idAt(ms, side, taker), -1);
      count(ms, side, taker, CT.pass);
      T.stats.passes++;
      aerialInBox(ms, rng, C2, taker, 0);
    }
  }
  void C;
}

// ---------------------------------------------------------------------------------------------
// Açık oyun

const LONG_STYLE = [0.45, 1, 1.9];

function act(ms: MatchState, rng: Rng): void {
  const C = cacheOf(ms);
  const side = ms.side;
  const opp = 1 - side;
  const T = ms.teams[side]!;
  const tc = C[side]!;
  const dc = C[opp]!;
  const tt = T.tactic;
  ms.steps++;
  const band = ms.band;
  const lane = ms.lane;
  const zone = band * 3 + lane;
  if (ms.carrier < 0 || T.xi[ms.carrier]! < 0) {
    const replacement = pick(rng, tc.atkW, zone, tc.atkSum[zone]!, -1);
    ms.carrier = replacement >= 0 ? replacement : anyOutfield(T, -1);
  }
  const carrier = ms.carrier;
  const dt = ms.teams[opp]!.tactic;
  const waste = wasting(ms, side);
  const tempo = M.tempoTime[tt.tempo - 1]! * (1 + M.wasteTime * waste);
  const since = ms.since++;
  // Kontra: topu kazandıktan sonraki ilk hamlelerde, rakip yarı sahaya yerleşmeden dikine oyun.
  const breaking = tt.counter === 1 && since < M.counterWindow && band <= 3;
  // Karşı baskı: topu kaybeden takım ilk hamlelerde top sahibinin üstüne gider.
  const hounded = dt.counterPress === 1 && since < M.counterPressWindow && band <= 2;
  const pressure = dc.defSum[zone]! / (dc.defSum[zone]! + tc.atkSum[zone]! + 1e-9);
  const aggression = (slot: number): number => {
    const p = playerAt(ms, opp, slot);
    if (!p) return 0;
    return (1 + (M.foulAggression * (sk(dc, SK.aggr, slot) - 100)) / 100) * (p.yellow > 0 ? M.cautionedFoul : 1);
  };

  // ---- Ceza sahası
  if (band === 5) {
    const wide = lane !== 1;
    const wShoot = M.boxActions[0] * tc.shoot[carrier]! * (wide ? 0.4 : 1);
    const wCut = M.boxActions[1] * (wide ? 2.2 : 1);
    const wDrib = M.boxActions[2] * tc.dribble[carrier]!;
    const r = rng.float() * (wShoot + wCut + wDrib);
    const quality =
      (ms.via === 2 ? M.quality.dribble : ms.via === 3 ? M.quality.cutback : M.quality.pass) * (wide ? M.quality.angle : 1);
    if (r < wShoot) {
      shot(ms, rng, C, SHOT.close, carrier, quality);
      return;
    }
    if (r < wShoot + wCut) {
      const recv = pickBox(rng, tc, carrier);
      const marker = pick(rng, dc.defW, 16, dc.defSum[16]!, 0);
      count(ms, side, carrier, CT.pass);
      T.stats.passes++;
      spend(ms, M.time.pass * tempo);
      const p = clampP(0.5 + M.passSpread * 1.5 * (duel(sk(tc, SK.pass, carrier), sk(dc, SK.intc, marker)) - 0.5) * 2);
      if (recv >= 0 && rng.float() < p) {
        count(ms, side, carrier, CT.passOk);
        T.stats.passOk++;
        ms.lane = 1;
        ms.assist = carrier;
        ms.carrier = recv;
        shot(ms, rng, C, SHOT.close, recv, M.quality.cutback);
      } else {
        count(ms, opp, marker, CT.intercept);
        count(ms, side, carrier, CT.lost);
        turnover(ms, marker, 5, 1);
      }
      return;
    }
    // dripling: aşağıdaki ortak dripling koduna düşer
    dribble(ms, rng, C, pressure, aggression);
    return;
  }

  // ---- Eylem seçimi
  const base = M.actions[band]!;
  const wPass = base[0]!;
  const wLong = base[1]! * tc.long[carrier]! * LONG_STYLE[tt.passing - 1]! * (breaking ? M.counterLong : 1) * (hounded ? M.counterPressLong : 1);
  const wDrib = base[2]! * tc.dribble[carrier]!;
  const wThru = base[3]! * tc.through[carrier]! * (1 + 0.15 * (tt.mentality - 3)) * (breaking ? M.counterThrough : 1);
  const wCross = base[4]! * (lane !== 1 ? tc.cross[carrier]! : 0.12) * (1 + M.widthCross * (tt.width - 2));
  const wShot = base[5]! * tc.shoot[carrier]! * (lane === 1 ? 1 : 0.35);
  let r = rng.float() * (wPass + wLong + wDrib + wThru + wCross + wShot);

  // ---- Kısa pas
  if ((r -= wPass) < 0) {
    const dir = M.passDir[band]!;
    const forward = dir[0]! * (1 + M.mentalityForward * (tt.mentality - 3)) * (breaking ? M.counterForward : 1) * (1 - M.wasteForward * waste);
    const rd = rng.float() * (forward + dir[1]! + dir[2]!);
    let tb = band;
    let tl = lane;
    let basePass: number;
    let spread = M.passSpread;
    if (rd < forward) {
      tb = band + 1;
      // Hücum yönü: kanat oyununda merkezden kanada, merkez oyununda kanattan içeri geçiş artar.
      const toWide = lane === 1;
      const sw = tt.focus === 0 ? M.laneSwitch : (tt.focus === 1) === toWide ? 2 * M.laneSwitch - M.laneFocus : M.laneFocus;
      if (rng.float() < sw) tl = toWide ? (rng.float() < 0.5 ? 0 : 2) : 1;
      basePass = M.passBase[tb - 1]!;
    } else if (rd < forward + dir[1]!) {
      tl = lane === 1 ? (rng.float() < 0.5 ? 0 : 2) : 1;
      basePass = M.passSide;
      spread *= 0.4;
    } else {
      tb = Math.max(0, band - 1);
      basePass = M.passBack;
      spread *= 0.3;
    }
    const tz = tb * 3 + tl;
    let recv = pick(rng, tc.atkW, tz, tc.atkSum[tz]!, carrier);
    if (recv < 0) recv = anyOutfield(T, carrier);
    const marker = pick(rng, dc.defW, tz, dc.defSum[tz]!, 0);
    const targetPressure = dc.defSum[tz]! / (dc.defSum[tz]! + tc.atkSum[tz]! + 1e-9);
    const a = sk(tc, SK.pass, carrier) * 0.6 + sk(tc, SK.recv, recv) * 0.4;
    const p = clampP(
      basePass + spread * (duel(a, sk(dc, SK.intc, marker)) - 0.5) * 2 - M.pressEffect * (targetPressure - 0.5) -
        M.tempoRisk * (tt.tempo - 2) +
        // Kontrada ileri pas: rakip ne kadar öndeyse arkasında o kadar boşluk var.
        (breaking && tb > band ? M.counterPass + M.counterLine * (dt.defLine - 2) + M.counterLine * (dt.mentality - 3) * 0.5 : 0) -
        (hounded ? M.counterPressPass : 0) +
        // Geniş savunma merkezi açar, dar savunma kanadı bırakır.
        M.widthDefence * (dt.width - 2) * (tl === 1 ? 1 : -1),
    );
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    spend(ms, M.time.pass * tempo);
    if (rng.float() < p) {
      count(ms, side, carrier, CT.passOk);
      T.stats.passOk++;
      ms.band = tb;
      ms.lane = tl;
      ms.assist = carrier;
      ms.carrier = recv;
      ms.via = tb === 5 ? 1 : 0;
      if (ms.verbose && tb === 4 && band === 3 && ms.steps % 3 === 0) emit(ms, EV.attack, side, idAt(ms, side, recv), -1);
      if (marker >= 0 && rng.float() < M.foulOnPass * aggression(marker) * (tb >= 2 ? 1 : 0.5)) {
        foul(ms, rng, C, marker, recv, false);
      }
    } else {
      count(ms, opp, marker, CT.intercept);
      count(ms, side, carrier, CT.lost);
      if (ms.verbose && tb >= 3 && ms.steps % 4 === 0) {
        ms.band = tb;
        ms.lane = tl;
        emit(ms, EV.tackle, opp, idAt(ms, opp, marker), idAt(ms, side, carrier));
      }
      turnover(ms, marker, tb, tl);
    }
    return;
  }

  // ---- Uzun top
  if ((r -= wLong) < 0) {
    const tb = band <= 1 ? (rng.float() < 0.5 ? 3 : 4) : 4;
    const rl = rng.float();
    const tl = rl < 0.25 ? 0 : rl < 0.75 ? 1 : 2;
    const tz = tb * 3 + tl;
    let recv = pick(rng, tc.atkW, tz, tc.atkSum[tz]!, carrier, tc.target);
    if (recv < 0) recv = anyOutfield(T, carrier);
    const marker = pick(rng, dc.defW, tz, dc.defSum[tz]!, 0);
    const a = sk(tc, SK.pass, carrier) * 0.4 + sk(tc, SK.headA, recv) * 0.6;
    const p = clampP(M.longBase + M.longSpread * (duel(a, sk(dc, SK.headD, marker)) - 0.5) * 2);
    count(ms, side, carrier, CT.pass);
    count(ms, side, recv, CT.aerial);
    count(ms, opp, marker, CT.aerial);
    T.stats.passes++;
    spend(ms, M.time.long * tempo);
    if (rng.float() < p) {
      count(ms, side, carrier, CT.passOk);
      count(ms, side, recv, CT.aerialWon);
      T.stats.passOk++;
      ms.band = tb;
      ms.lane = tl;
      ms.assist = carrier;
      ms.carrier = recv;
      ms.via = 0;
    } else {
      count(ms, opp, marker, CT.aerialWon);
      turnover(ms, marker, tb, tl);
    }
    return;
  }

  // ---- Dripling
  if ((r -= wDrib) < 0) {
    dribble(ms, rng, C, pressure, aggression);
    return;
  }

  // ---- Ara pası
  if ((r -= wThru) < 0) {
    let recv = pickBox(rng, tc, carrier);
    if (recv < 0) recv = anyOutfield(T, carrier);
    const marker = pick(rng, dc.defW, 16, dc.defSum[16]!, 0);
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    spend(ms, M.time.through * tempo);
    const edge = (sk(tc, SK.run, recv) - sk(dc, SK.cover, marker)) / 1000;
    if (rng.float() < M.offsideBase + M.offsideLine * (dt.defLine - 2) + M.trapOffside * dt.offsideTrap - edge) {
      T.stats.offsides++;
      ms.band = 5;
      ms.lane = 1;
      emit(ms, EV.offside, side, idAt(ms, side, recv), -1);
      spend(ms, M.time.offside, 0.5);
      turnover(ms, marker, 5, 1);
      return;
    }
    const a = sk(tc, SK.thru, carrier) * 0.5 + sk(tc, SK.run, recv) * 0.5;
    // Tuzağı aşan koşu savunmayı arkada yakalar; kontrada da savunma dengesizdir.
    const p = clampP(
      M.throughBase + M.throughSpread * (duel(a, sk(dc, SK.cover, marker)) - 0.5) * 2 + M.trapBeaten * dt.offsideTrap +
        (breaking ? M.counterPass : 0),
    );
    if (rng.float() < p) {
      count(ms, side, carrier, CT.passOk);
      T.stats.passOk++;
      ms.band = 5;
      ms.lane = 1;
      ms.assist = carrier;
      ms.carrier = recv;
      // Son adam faulü: kırmızı kart ve penaltı riski.
      if (marker >= 0 && rng.float() < 0.05 * aggression(marker)) foul(ms, rng, C, marker, recv, true);
      else shot(ms, rng, C, SHOT.oneOnOne, recv, 1);
    } else {
      count(ms, opp, marker, CT.intercept);
      count(ms, side, carrier, CT.lost);
      turnover(ms, marker, 5, 1);
    }
    return;
  }

  // ---- Orta
  if (r < wCross) {
    const closer = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    spend(ms, M.time.cross * tempo);
    const p = clampP(M.crossBase + M.crossSpread * (duel(sk(tc, SK.cross, carrier), sk(dc, SK.intc, closer)) - 0.5) * 2);
    if (rng.float() < p) aerialInBox(ms, rng, C, carrier, 0);
    else if (rng.float() < M.crossBlockedCorner) corner(ms, rng, C);
    else turnover(ms, closer, band, lane);
    return;
  }

  // ---- Uzak şut
  shot(ms, rng, C, SHOT.long, carrier, 1);
}

function dribble(
  ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], pressure: number, aggression: (slot: number) => number,
): void {
  const side = ms.side;
  const opp = 1 - side;
  const T = ms.teams[side]!;
  const tc = C[side]!;
  const dc = C[opp]!;
  const band = ms.band;
  const lane = ms.lane;
  const zone = band * 3 + lane;
  const carrier = ms.carrier;
  const marker = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
  count(ms, side, carrier, CT.drib);
  spend(ms, M.time.dribble * M.tempoTime[T.tactic.tempo - 1]!);
  const r = rng.float();
  const pFoul = marker >= 0 ? M.foulOnDribble * aggression(marker) : 0;
  if (r < pFoul) {
    foul(ms, rng, C, marker, carrier, false);
    return;
  }
  const p = clampP(
    M.dribbleBase + M.dribbleSpread * (duel(sk(tc, SK.drib, carrier), sk(dc, SK.tack, marker)) - 0.5) * 2 -
      M.pressEffect * (pressure - 0.5),
  );
  if (rng.float() < p) {
    count(ms, side, carrier, CT.dribOk);
    if (band === 5) {
      ms.lane = 1;
      shot(ms, rng, C, SHOT.close, carrier, M.quality.dribble);
    } else {
      ms.band = band + 1;
      ms.via = band + 1 === 5 ? 2 : 0;
      if (ms.verbose && band + 1 === 4 && ms.steps % 3 === 0) emit(ms, EV.attack, side, idAt(ms, side, carrier), -1);
    }
  } else {
    count(ms, opp, marker, CT.tackle);
    count(ms, side, carrier, CT.lost);
    ms.teams[opp]!.stats.tackles++;
    if (ms.verbose && ms.steps % 3 === 0) emit(ms, EV.tackle, opp, idAt(ms, opp, marker), idAt(ms, side, carrier));
    turnover(ms, marker, band, lane);
  }
}

// ---------------------------------------------------------------------------------------------
// Durum makinesi

function addedMinutes(ms: MatchState, second: boolean): number {
  const [min1, max1, min2, max2] = M.addedTime;
  const minutes = Math.round((ms.stop * M.addedShare) / 60);
  return second ? Math.max(min2, Math.min(max2, minutes)) : Math.max(min1, Math.min(max1, minutes));
}

/**
 * Maçı `untilSec` saniyesine kadar oynatır (maç saatiyle). Devre arasında ve maç sonunda durur:
 * dönüşte `period` 2 ise devre arasıdır, bir sonraki çağrı ikinci yarıyı başlatır; 4 ise maç bitmiştir.
 */
export function stepMatch(ms: MatchState, untilSec: number): void {
  if (ms.period === 4) return;
  const rng = Rng.fromState(ms.rng as unknown as RngState);
  if (ms.period === 0) {
    ms.period = 1;
    ms.sec = 0;
    kickoff(ms, rng, 0);
    emit(ms, EV.kickoff, 0, -1, -1);
  } else if (ms.period === 2) {
    ms.period = 3;
    ms.sec = HALF;
    ms.periodEnd = 0;
    ms.stop = 0;
    ms.nextTick = HALF + TICK;
    ms.restart = -1;
    kickoff(ms, rng, 1);
    emit(ms, EV.secondHalf, 1, -1, -1);
  }
  while (ms.sec < untilSec) {
    const second = ms.period === 3;
    const base = second ? HALF * 2 : HALF;
    if (ms.periodEnd === 0 && ms.sec >= base) {
      const added = addedMinutes(ms, second);
      ms.added[second ? 1 : 0] = added;
      ms.periodEnd = base + added * 60;
    }
    if (ms.periodEnd > 0 && ms.sec >= ms.periodEnd && (ms.band < 4 || ms.sec >= ms.periodEnd + 40)) {
      emit(ms, second ? EV.fullTime : EV.halfTime, 0, -1, -1);
      ms.period = second ? 4 : 2;
      break;
    }
    if (ms.sec >= ms.nextTick) {
      ms.nextTick += TICK;
      fatigueTick(ms, rng);
    }
    if (ms.restart >= 0) {
      const side = ms.restart;
      ms.restart = -1;
      kickoff(ms, rng, side);
    }
    act(ms, rng);
  }
  ms.rng = [...rng.getState()];
}

/** Maçı sonuna kadar oynatır (devre arasında durmadan). */
export function playToEnd(ms: MatchState): void {
  while (ms.period !== 4) stepMatch(ms, Infinity);
}

export function isFinished(ms: MatchState): boolean {
  return ms.period === 4;
}

export type { MatchEvent };
