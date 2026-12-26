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

import { BALANCE as BALANCE_i } from '../balance';
import { sigmoid as sigmoid_i } from '../core/detMath';
import { deriveRng as deriveRng_i, Rng, type RngState } from '../core/rng';
import { A as A_i, H as H_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { ClubId, Player, Tactic } from '../model/state';
import { pickInjuryKind as pickInjuryKind_i, relapseFactor as relapseFactor_i } from '../player/injury';
import { bigMatchForm as bigMatchForm_i } from '../player/personality';
import { cachedRating as cachedRating_i, familiarity as familiarity_i, ratingAt as ratingAt_i, ratingRow as ratingRow_i } from '../player/rating';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i, variantCount as variantCount_i } from '../tactics/formations';
import { applyPlan as applyPlan_i, buildPlan as buildPlan_i, DIAL_KEYS as DIAL_KEYS_i, PLAN as PLAN_i, PLAN_COUNT as PLAN_COUNT_i } from '../tactics/plans';
import { cloneTactic as cloneTactic_i, createTactic as createTactic_i, tacticProblems as tacticProblems_i, WATCH as WATCH_i } from '../tactics/tactic';
import { clockMinute as clockMinute_i, isExtra as isExtra_i, nextPeriod as nextPeriod_i, periodBase as periodBase_i } from './clock';
import { HB as HB_i } from '../model/habits';
import { habitLoad as habitLoad_i, has as has_i } from './habits';
import * as KP from './keeper';
import { AX as AX_i, AX_COUNT as AX_COUNT_i, GK_STREAMS as GK_STREAMS_i, GKC as GKC_i, GKC_COUNT as GKC_COUNT_i, GKS as GKS_i, type KeeperIn } from './keeper';
import { aggLead as aggLead_i } from './lead';
import { cacheOf as cacheOf_i, invalidateCache as invalidateCache_i, SK as SK_i, SLOTS as SLOTS_i, WORKLOAD as WORKLOAD_i, type TeamCache } from './prepare';
import { emptyPosSec as emptyPosSec_i, syncStints as syncStints_i } from './stints';
import {
  EMPTY_TRIAL as EMPTY_TRIAL_i, judgeGuard as judgeGuard_i, judgeMove as judgeMove_i, OB as OB_i, OB_COUNT as OB_COUNT_i, OBS as OBS_i, OBS_COUNT as OBS_COUNT_i,
  pickReaction as pickReaction_i, REACT as REACT_i, REACT_COUNT as REACT_COUNT_i, REACT_DIR as REACT_DIR_i, readPassing as readPassing_i, settled as settled_i,
  TALLY as TALLY_i, UNDECIDED as UNDECIDED_i, type AiView, type ReactPick,
} from './reading';
import { centreTarget as centreTarget_i, defendTarget as defendTarget_i, twoStrikerTarget as twoStrikerTarget_i } from '../tactics/shapeProfile';
import { roleAllowed as roleAllowed_i } from '../tactics/roles';
import { knownShape as knownShape_i, remapSecond as remapSecond_i, setSecond as setSecond_i } from '../tactics/secondShape';
import { slotShape as slotShape_i } from '../tactics/shape';
import { shadowsOf as shadowsOf_i } from './watch';
import { VAR as VAR_i, varOffside as varOffside_i, varPenalty as varPenalty_i, varSeed as varSeed_i } from './var';
import { noteXg as noteXg_i, traceClaim as traceClaim_i, traceCover as traceCover_i, traceDuel as traceDuel_i, traceEmit as traceEmit_i, traceEntry as traceEntry_i, traceLoss as traceLoss_i, traceObservation as traceObservation_i, traceOffside as traceOffside_i, traceTactic as traceTactic_i } from './trace';
import { COACH as COACH_i, CT as CT_i, CT_COUNT as CT_COUNT_i, ENTRY as ENTRY_i, EV as EV_i, MT as MT_i, MT_COUNT as MT_COUNT_i, SHOT as SHOT_i, type MatchEvent, type MatchPlayer, type MatchState, type MatchTeam, type TeamStats } from './types';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const sigmoid = sigmoid_i;
const deriveRng = deriveRng_i;
const A = A_i;
const H = H_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const pickInjuryKind = pickInjuryKind_i;
const relapseFactor = relapseFactor_i;
const bigMatchForm = bigMatchForm_i;
const cachedRating = cachedRating_i;
const familiarity = familiarity_i;
const ratingAt = ratingAt_i;
const ratingRow = ratingRow_i;
const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const variantCount = variantCount_i;
const applyPlan = applyPlan_i;
const buildPlan = buildPlan_i;
const DIAL_KEYS = DIAL_KEYS_i;
const PLAN = PLAN_i;
const PLAN_COUNT = PLAN_COUNT_i;
const cloneTactic = cloneTactic_i;
const knownShape = knownShape_i;
const remapSecond = remapSecond_i;
const setSecond = setSecond_i;
const slotShape = slotShape_i;
const shadowsOf = shadowsOf_i;
const WATCH = WATCH_i;
const VAR = VAR_i;
const varOffside = varOffside_i;
const varPenalty = varPenalty_i;
const varSeed = varSeed_i;
const createTactic = createTactic_i;
const tacticProblems = tacticProblems_i;
const clockMinute = clockMinute_i;
const isExtra = isExtra_i;
const nextPeriod = nextPeriod_i;
const periodBase = periodBase_i;
const HB = HB_i;
const habitLoad = habitLoad_i;
const has = has_i;
const aggLead = aggLead_i;
const cacheOf = cacheOf_i;
const invalidateCache = invalidateCache_i;
const SK = SK_i;
const SLOTS = SLOTS_i;
const WORKLOAD = WORKLOAD_i;
const emptyPosSec = emptyPosSec_i;
const syncStints = syncStints_i;
const EMPTY_TRIAL = EMPTY_TRIAL_i;
const judgeGuard = judgeGuard_i;
const readPassing = readPassing_i;
const settled = settled_i;
const judgeMove = judgeMove_i;
const OB = OB_i;
const OB_COUNT = OB_COUNT_i;
const OBS = OBS_i;
const OBS_COUNT = OBS_COUNT_i;
const pickReaction = pickReaction_i;
const REACT = REACT_i;
const REACT_COUNT = REACT_COUNT_i;
const REACT_DIR = REACT_DIR_i;
const TALLY = TALLY_i;
const UNDECIDED = UNDECIDED_i;
const centreTarget = centreTarget_i;
const defendTarget = defendTarget_i;
const twoStrikerTarget = twoStrikerTarget_i;
const roleAllowed = roleAllowed_i;
const noteXg = noteXg_i;
const traceClaim = traceClaim_i;
const traceCover = traceCover_i;
const traceDuel = traceDuel_i;
const traceEmit = traceEmit_i;
const traceEntry = traceEntry_i;
const traceLoss = traceLoss_i;
const traceObservation = traceObservation_i;
const traceOffside = traceOffside_i;
const traceTactic = traceTactic_i;
const COACH = COACH_i;
const CT = CT_i;
const CT_COUNT = CT_COUNT_i;
const ENTRY = ENTRY_i;
const EV = EV_i;
const MT = MT_i;
const MT_COUNT = MT_COUNT_i;
const SHOT = SHOT_i;
const AX = AX_i;
const AX_COUNT = AX_COUNT_i;
const GK_STREAMS = GK_STREAMS_i;
const GKC = GKC_i;
const GKC_COUNT = GKC_COUNT_i;
const GKS = GKS_i;

const M = BALANCE.match;
const MH = M.habit;
const MG = M.gk;
const TA = M.tact;
const CL = M.closing;
const W = M.weather;
/** Merkez orta saha mevkileri (ön libero, merkez, 10 numara): baskı (`harass`) bunlara attılan pasa işler. */
const MIDS = (() => {
  const out = new Uint8Array(14);
  for (const pos of [P.DM, P.MC, P.AMC]) out[pos] = 1;
  return out;
})();
const HALF = 2700;
const TICK = 300;
/** 90 dakikadaki kondisyon adımı sayısı (uzatmalar hariç). */
export const MATCH_TICKS = Math.floor((HALF * 2) / TICK);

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
  /** Takımları yöneten menajerlerin karakteri [risk, sabır, uyum]; verilmezse (kullanıcı, menajersiz) yansız. */
  coaches?: [number[] | null, number[] | null];
  /** Tarafsız saha: ev sahibi avantajı uygulanmaz. */
  neutral?: boolean;
  /** Büyük maç (final, kıta kupası, zirve maçı): oyuncunun formuna büyük maç karakteri eklenir (V3). */
  big?: boolean;
  /**
   * Turu belirleyen kupa maçı: eşleşmenin bu maçtan önceki skoru [ev, deplasman] (tek maçta [0, 0]). Verilirse
   * 90 dakika sonunda toplam skor eşitken uzatma oynanır.
   */
  tieAgg?: readonly number[];
  /** Maç günü: sakatlıktan yeni dönenlerin tekrar sakatlanma riski buna göre hesaplanır (verilmezse risk yok). */
  today?: number;
  /**
   * Maç planının rakip okuması [tahmin, kanı, hat kayması, pres kayması] ve gözleme dayanan plan kararları
   * [COACH türü, n, of, …] (bkz. MatchTeam `read`, `log`); verilmezse okuma yok.
   */
  reads?: [readonly number[] | null, readonly number[] | null];
  logs?: [readonly number[] | null, readonly number[] | null];
  /** Hocanın maç içi eğilimleri [oyuncu değiştirme eğilimi] (bkz. MatchTeam `style`); verilmezse nötr. */
  styles?: [readonly number[] | null, readonly number[] | null];
  /** Taktiğine YZ'nin dokunamayacağı taraf (kullanıcının takımı); verilmezse yok. */
  hands?: number;
  /**
   * V4.1 / M1b: hocanın bu rakibe karşı geçen sefer işe yaramayıp geri aldığı tepki türleri (bit maskesi, `REACT`):
   * bu maçta denenmez. Verilmezse yok.
   */
  avoid?: [number, number];
  /** Hava (`WEATHER`); verilmezse açık. */
  weather?: number;
  /** Video hakemli maç (birinci lig, kıta kupası). */
  video?: boolean;
}

/** Rakip hakkında maç önü okuması olmayan takım. */
export const NO_READ: readonly number[] = [0, 0, 0, 0];

/** Menajersiz ya da kullanıcının takımı: ortalama risk ve sabır, talimatlara dokunmayan (uyum 0) yardımcı. */
export const NEUTRAL_COACH: readonly number[] = [3, 3, 0];
/** Menajersiz ya da kullanıcının takımı: nötr maç içi eğilimler (C6). */
export const NEUTRAL_STYLE: readonly number[] = [3];
const CS = BALANCE.coachStyle;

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
        id: p.id, side, attrs: [...p.attrs], fam: [...p.pos], form: (1 + swing) * (setup.big ? bigMatchForm(p) : 1), morale: p.morale,
        injuryProne: p.hidden[H.injuryProne]!,
        relapse: setup.today === undefined ? 1 : relapseFactor(p.back, p.sharp, setup.today), temperament: p.hidden[H.temperament]!,
        sport: p.hidden[H.sportsmanship]!, habits: [...p.habits], cond: p.cond, slot,
        onAt: slot >= 0 ? 0 : -1, offAt: -1, playedPos: -1, posSec: emptyPosSec(),
        stintPos: slot >= 0 ? tactic.slots[slot]!.pos : -1, stintAt: 0, yellow: 0, red: false, injury: -1,
        c: new Array<number>(CT_COUNT).fill(0),
        x: new Array<number>(AX_COUNT).fill(0),
      });
      return players.length - 1;
    };
    const xi = tactic.slots.map((s, slot) => {
      if (s.player === null) throw new Error('ilk 11 eksik');
      return add(s.player, slot);
    });
    for (const id of tactic.bench) add(id, -1);
    teams.push({
      club: setup.clubs[side]!, tactic, xi, subsLeft: setup.subsAllowed, vacant: -1, baseMentality: tactic.mentality,
      baseFlank: tactic.flank, drill: setup.drills?.[side] ?? 0, coach: [...(setup.coaches?.[side] ?? NEUTRAL_COACH)],
      danger: [0, 0, 0], seen: [0, 0, 0], hole: -1, longs: 0,
      read: [...(setup.reads?.[side] ?? NO_READ)], log: [...(setup.logs?.[side] ?? [])], stats: emptyStats(),
      metric: new Array<number>(MT_COUNT).fill(0), changes: [], cover: 0, broken: 0, win: -1, winAt: 0,
      base: [tactic.plan, ...DIAL_KEYS.map((key) => tactic[key]), tactic.formation, tactic.variant], hold: [0, 0, 0, 0],
      style: [...(setup.styles?.[side] ?? NEUTRAL_STYLE)], trial: [...EMPTY_TRIAL],
      obs: new Array<number>(OBS_COUNT).fill(0), mark: new Array<number>(OB_COUNT + 1).fill(0), react: emptyReact(setup.avoid?.[side] ?? 0),
      reacts: new Array<number>(REACT_COUNT * 4).fill(0), answers: [],
      gk: new Array<number>(GKC_COUNT).fill(0),
    });
  }
  return {
    fixture: setup.fixture,
    clubs: [setup.clubs[0], setup.clubs[1]],
    rng: [...rng.getState()],
    period: 0, sec: 0, elapsed: 0, periodEnd: 0, stop: 0, added: [0, 0], nextTick: TICK,
    tieAgg: setup.tieAgg ? [setup.tieAgg[0] ?? 0, setup.tieAgg[1] ?? 0] : [], reg: [],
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
    hands: setup.hands ?? -1,
    // Kaleci kararlarının kendi adlandırılmış akışları (V4.1 / M2): kaleci kararına zar eklemek ana akışı kaydırmaz.
    gkRng: GK_STREAMS.flatMap((name) => [...deriveRng(setup.seed, name, setup.season, setup.fixture).getState()]),
    // Bu üç alan her maçta yazılır: nesnenin şekli maçtan maça değişirse JS motoru maç döngüsünü hızlandıramaz.
    neutral: setup.neutral === true,
    weather: setup.weather ?? 0,
    varRng: setup.video ? varSeed(setup.seed, setup.season, setup.fixture) : [],
  };
}

// ---------------------------------------------------------------------------------------------
// Yardımcılar

const KEY_EVENTS = new Set<number>([
  EV.goal, EV.ownGoal, EV.yellow, EV.red, EV.secondYellow, EV.injury, EV.sub, EV.penaltyMissed,
]);

function emit(ms: MatchState, t: number, side: number, p: number, q: number, x = 0, laneOverride = -1): void {
  if (!ms.verbose && !KEY_EVENTS.has(t)) return;
  const [m, a] = clockMinute(ms.period, ms.sec, ms.reg.length > 0);
  const band = ms.side === 0 ? ms.band : 5 - ms.band;
  const own = laneOverride >= 0 ? laneOverride : ms.lane;
  const lane = ms.side === 0 ? own : 2 - own;
  ms.events.push({ m, a, t, s: side, p, q, z: band * 3 + lane, x });
  if (ms.verbose) traceEmit(ms);
}

/**
 * Tehlikeli giriş: top hücum edenin `lane` kanalından ceza sahasına ulaştı. Savunan takımın o kanattaki
 * sayacı artar (YZ menajer buna bakar); izlenen maçta aynı an olay olarak da yazılır (anlatım, devre arası
 * teşhisi ve 2B canlandırma bu kaydı okur). Top sahibi hücum eden taraftır.
 */
function entry(
  ms: MatchState, runner: number, passer: number, kind: number, lane: number, fromBand: number, fromLane: number, marker: number,
): void {
  const side = ms.side;
  ms.teams[1 - side]!.danger[2 - lane]!++;
  const metric = ms.teams[side]!.metric;
  metric[MT.boxEntry]!++;
  if (lane === 1) metric[MT.centralEntry]!++;
  // Sayaç (V4): pasla ceza sahasında top alan oyuncu; sonucu değiştirmez.
  if (passer >= 0) count(ms, side, runner, CT.boxRecv);
  // Sayaç (V4.1 / M2): kalecinin hızlı oyuna sokmasından sonraki ceza sahası girişi.
  const g = ms.teams[side]!.gk;
  if (g && g[GKC.quickAt]! > 0 && ms.elapsed - (g[GKC.quickAt]! - 1) <= MG.dist.window) g[GKC.quickBox]!++;
  progress(ms, side, 5);
  if (ms.verbose) {
    emit(ms, EV.entry, side, idAt(ms, side, runner), idAt(ms, side, passer), kind, lane);
    // Aynı kayda motorun hesapladığı çıkış ve varış bölgesi, karşılayan savunmacı ve koşanın mevkisi eklenir.
    traceEntry(ms, fromBand, fromLane, marker, runner, lane);
  }
}

/**
 * Kanat kapatma: savunan takım kaydığı kanatta işi zorlaştırır, bıraktığı kanatta kolaylaştırır. Hücum edenin
 * `lane` kanalındaki (ileri yarıda) hamlenin başarı kayması; merkezde ve ayar kapalıyken 0.
 */
function guardShift(defending: Tactic, lane: number, band: number): number {
  if (defending.guard === 0 || lane === 1 || band < 3) return 0;
  // Hücum edenin sol kanalı savunanın sağ koridorudur.
  return defending.guard === (lane === 2 ? 1 : 2) ? -M.guardFlank[0]! : M.guardFlank[1]!;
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

/** Eylem sayacı (V4.1 / M2; `AX`): sonucu değiştirmez, zar atmaz; eski kayıttaki süren maçta dizi yoksa sayılmaz. */
function xc(ms: MatchState, side: number, slot: number, k: number, v = 1): void {
  const p = slot < 0 ? undefined : playerAt(ms, side, slot);
  if (p && p.x && k < p.x.length) p.x[k]! += v;
}

/** Kaleci / yenen gol sayacı (V4.1 / M2; `GKC`), takım açısından. */
function gkc(ms: MatchState, side: number, k: number): void {
  const g = ms.teams[side]!.gk;
  if (g && k < g.length) g[k]!++;
}

/**
 * Kaleci kararının zarı: kararın kendi adlandırılmış akışından (`GK_STREAMS`). Akış durumu maç durumunda saklanır
 * (yarıda kaydedilen maç aynı zarlarla sürer); eski kayıttaki süren maçta yoksa maçın kimliğinden türetilir.
 */
function gkDraw(ms: MatchState, stream: number): number {
  let st = ms.gkRng;
  if (!st || st.length < GK_STREAMS.length * 4) {
    // Eksik akışlar (alanı olmayan ya da daha az akışla başlamış süren maç) kulüp ve fikstürden türetilir; var olanlar korunur.
    const have = st ?? [];
    st = [...have.slice(0, Math.floor(have.length / 4) * 4)];
    for (let i = st.length / 4; i < GK_STREAMS.length; i++) st.push(...deriveRng('mac-kaleci', GK_STREAMS[i]!, ms.clubs[0], ms.clubs[1], ms.fixture).getState());
    ms.gkRng = st;
  }
  const at = stream * 4;
  const r = Rng.fromState([st[at]!, st[at + 1]!, st[at + 2]!, st[at + 3]!]);
  const v = r.float();
  const next = r.getState();
  for (let i = 0; i < 4; i++) st[at + i] = next[i]!;
  return v;
}

/** Kalecinin karar girdileri (V4.1 / M2; bkz. match/keeper.ts); kalede kimse yoksa null. */
function keeperIn(ms: MatchState, side: number, c: TeamCache): KeeperIn | null {
  const team = ms.teams[side]!;
  const index = team.xi[0]!;
  if (index < 0) return null;
  const p = ms.players[index]!;
  return {
    out: sk(c, SK.gkOut, 0), one: sk(c, SK.gkOne, 0), shot: sk(c, SK.gkShot, 0), air: sk(c, SK.gkAir, 0), pass: sk(c, SK.pass, 0),
    attrs: p.attrs, sweeper: has(p.habits, HB.sweeperKeeper), quick: has(p.habits, HB.quickDistribution),
    puncher: has(p.habits, HB.punchesBall), builder: has(p.habits, HB.buildsFromBack), liberoRole: team.tactic.slots[0]!.role === 1,
  };
}

/** Bölgede en büyük varlığı olan saha oyuncusu (zarsız seçim; yoksa −1). */
function strongest(team: MatchTeam, w: Float64Array, zone: number): number {
  let best = -1;
  let bestW = 0;
  for (let s = 1; s < SLOTS; s++) {
    const v = w[zone * SLOTS + s]!;
    if (team.xi[s]! >= 0 && v > bestW) {
      bestW = v;
      best = s;
    }
  }
  return best;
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

/** Oyuncunun karşısındaki savunmacı: yakından izleniyorsa takipçisi, yoksa bölgeden seçilen (`picked`). */
function watcher(c: TeamCache, slot: number, picked: number): number {
  return c.tight === null || slot < 0 || c.tight[slot]! < 0 ? picked : c.tight[slot]!;
}

/** Yakından izlenen oyuncuya giden topun zorluğu (izlenmiyorsa 0). */
function closeness(c: TeamCache, slot: number): number {
  return c.tight === null || slot < 0 || c.tight[slot]! < 0 ? 0 : M.watch.tight;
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

/**
 * P1b: M1b kolunun (hat, blok, geri dönüş) savunmaya etkisi `x` (artı: savunmayı korur, eksi: açık bırakır), savunanın
 * kapama becerisi (`def.hold`) ile hücum edenin koşu / ara pası becerisi (`att.bite`) farkına göre ölçeklenir: düzeni
 * iyi uygulayan savunmayı daha çok korur, zayıf savunmayı daha az; açık bırakan ayar zayıf savunmaya daha pahalıdır.
 */
function lever(def: TeamCache, att: TeamCache, x: number): number {
  if (x === 0) return 0;
  const raw = 1 + (TA.skill * (def.hold - att.bite)) / 100;
  const f = raw < TA.skillMin ? TA.skillMin : raw > 2 - TA.skillMin ? 2 - TA.skillMin : raw;
  return x > 0 ? x * f : x * (2 - f);
}

/** Takımın kapanma derinliği (0 = dengeli): geri çekilmiş hat ve düşük zihniyet sahayı ve topu rakibe bırakır. */
function depthOf(t: Tactic): number {
  return (t.defLine < 2 ? 2 - t.defLine : 0) + CL.mentDepth * (t.mentality < 3 ? 3 - t.mentality : 0);
}

/** Başlama vuruşundaki derinlik (`team.base`: [plan, zihniyet, tempo, genişlik, pres, hat, …]). */
function baseDepthOf(team: MatchTeam): number {
  const mentality = team.base[1]!;
  const line = team.base[5]!;
  return (line < 2 ? 2 - line : 0) + CL.mentDepth * (mentality < 3 ? 3 - mentality : 0);
}

/** Dizilişin dengeli plandaki zihniyet, tempo ve hat değerleri (dizilişin kendi taban duruşu); bedeller yalnız bunun ötesine uygulanır. */
const formationRef = new Map<number, number[]>();
function referenceOf(t: Tactic): number[] {
  const key = t.formation * 16 + t.variant;
  let ref = formationRef.get(key);
  if (!ref) {
    const dials = buildPlan(t.formation, t.variant, PLAN.balanced, 0).dials;
    ref = [dials.mentality, dials.tempo, dials.defLine];
    formationRef.set(key, ref);
  }
  return ref;
}

/**
 * Kapanma bedeline giren derinlik (DENGE-2): maça başlanan duruşa göre SONRADAN eklenen derinlik `shift` ile çarpılır (öne geçip
 * geri çekilen hoca, maç içi plan ya da tepki değişimi). Duruşunu değiştirmeyen takım için 0'dır.
 */
function closeDepth(team: MatchTeam): number {
  const extra = depthOf(team.tactic) - baseDepthOf(team);
  return extra > 0 ? CL.shift * extra : 0;
}

/**
 * Baştan kapanmanın bedeli (DENGE-3): maça başlanan duruşun dizilişin KENDİ dengeli duruşunu aşan derinliği (savunma / kontra gibi
 * kapanma planıyla çıkan takım), `abs` ile ve göreli güçle ölçeklenir. Dengeli planda başlayan takımda 0'dır; maç içi değişimler
 * `closeDepth`te sayılır, burada sayılmaz (başlangıç duruşu sabittir).
 */
function startDepth(team: MatchTeam, own: TeamCache, rival: TeamCache): number {
  const ref = referenceOf(team.tactic);
  const plan = baseDepthOf(team) - ((ref[2]! < 2 ? 2 - ref[2]! : 0) + CL.mentDepth * (ref[0]! < 3 ? 3 - ref[0]! : 0));
  // Yavaş tempo (rölanti planı): topu tutarak oynamak da rakibe saha bırakır; dengeli tempodan geri kalan her basamak `tempoDepth` sayılır.
  const slow = Math.max(0, ref[1]! - team.base[2]!) * CL.tempoDepth;
  if (plan + slow <= 0) return 0;
  // Göreli güç: hücum potansiyelinden vazgeçen takım rakipten ne kadar güçlüyse o kadar çok şey bırakır (eşitte tam, üstünde biraz
  // artan, zayıfta azalan bedel); zayıf takımın baştan kapanması az bedel öder.
  const rel = Math.max(CL.relMin, Math.min(CL.relMax, 1 + (own.power - rival.power) / CL.relScale));
  return CL.abs * rel * (Math.max(0, plan) + slow);
}

/**
 * Baştan açılmanın bedeli (plan laboratuvarı marjı): maça başlanan duruşun dizilişin KENDİ dengeli duruşunu aşan YUKARI yönlü zihniyet
 * derinliği (atak planı gibi). Takımı öne yığan plan, ileri paslarında seçenek bırakmaz: ileri pasların isabeti `planOverreach` ile
 * düşer. Dengeli ve kapanan planlarda 0'dır.
 */
function openDepth(team: MatchTeam): number {
  return Math.max(0, team.base[1]! - referenceOf(team.tactic)[0]!) * CL.mentDepth;
}

/**
 * Baskı altında performans (V3): son dakikalarda skor farkı en çok 1 iken ve penaltıda şut becerisine çarpan
 * (ortalama oyuncuda 1).
 */
function clutch(ms: MatchState, side: number, slot: number, penalty: boolean): number {
  const AT = M.attr;
  // Rövanşta baskı anını toplam skor belirler: maç 0–1 iken toplamda 3–1 öndeki takım rahattır.
  if (!penalty && (ms.sec < AT.clutchFrom * 60 || Math.abs(aggLead(ms, 0)) > 1)) return 1;
  const p = playerAt(ms, side, slot);
  return p ? 1 + (AT.clutch * (p.attrs[A.pressure]! - 100)) / 100 : 1;
}

/** Öndeki takım zaman geçiriyorsa eylem süresi çarpanı (1 = etkisiz). */
function wasting(ms: MatchState, side: number): number {
  const level = ms.teams[side]!.tactic.timeWasting;
  // Rövanşta "önde" toplam skordur: maçı kaybederken turu geçen takım da zamana oynar.
  return level > 1 && aggLead(ms, side) > 0 ? level - 1 : 0;
}

function spend(ms: MatchState, seconds: number, stoppage = 0): void {
  ms.sec += seconds;
  ms.elapsed += seconds;
  ms.teams[ms.side]!.stats.poss += seconds - seconds * stoppage;
  ms.stop += seconds * stoppage;
}

/**
 * Top kazanıldıktan sonraki ilerleme (ölçüm): ilk `trans.breakSecs` saniyede topun ulaştığı en ileri dilim
 * sayılır. Süre dolunca ya da top kaybedilince ölçüm kapanır.
 */
function progress(ms: MatchState, side: number, band: number): void {
  const team = ms.teams[side]!;
  if (team.win < 0) return;
  if (ms.elapsed - team.winAt > M.trans.breakSecs) {
    team.win = -1;
    return;
  }
  if (band > team.win) {
    team.metric[MT.breakGain]! += band - team.win;
    team.win = band;
    if (band === 5) team.metric[MT.breakBox]!++;
  }
}

function setBall(ms: MatchState, side: number, band: number, lane: number, carrier: number): void {
  if (side !== ms.side) {
    ms.since = 0;
    // Top el değiştirdi: kaybedenin kontra ölçümü kapanır, kazananın "pres kırıldı" durumu anlamını yitirir.
    ms.teams[ms.side]!.win = -1;
    ms.teams[side]!.broken = 0;
    // İkinci top penceresi kapanır (V4.1 gözlemi; sonucu etkilemez).
    const obs = ms.teams[ms.side]!.obs;
    if (obs) obs[OBS.lobAt] = 0;
    // Hızlı oyuna sokmanın ölçüm penceresi top kaybıyla kapanır (V4.1 / M2 sayacı).
    const g = ms.teams[ms.side]!.gk;
    if (g) g[GKC.quickAt] = 0;
  }
  ms.side = side;
  ms.band = band;
  ms.lane = lane;
  ms.carrier = carrier;
  ms.assist = -1;
  ms.via = 0;
}

/** Top rakibe geçer: verilen bölge hücum edenin bakışındadır, rakibin bakışına çevrilir. */
function turnover(ms: MatchState, slot: number, band: number, lane: number, won = true): void {
  const side = ms.side;
  const opp = 1 - side;
  // Topu kaybeden takımın topla geçirdiği eylem sayısı (setBall sıfırlamadan önce).
  const held = ms.since;
  if (ms.verbose) traceLoss(ms, slot);
  // V4.1 gözlemi: uzun topta ilk topu kazanan takım topu hemen kaybettiyse ikinci topu rakip almıştır.
  const lob = ms.teams[side]!.obs;
  if (lob && lob[OBS.lobAt]! > 0) {
    const winner = ms.teams[opp]!.obs;
    if (winner && ms.steps - (lob[OBS.lobAt]! - 1) <= AI.secondWindow) winner[OBS.seconds]!++;
    lob[OBS.lobAt] = 0;
  }
  const carrier = slot >= 0 && ms.teams[opp]!.xi[slot]! >= 0 ? slot : anyOutfield(ms.teams[opp]!, -1);
  setBall(ms, opp, 5 - band, 2 - lane, carrier);
  if (!won) return;
  // Sayaç (V4.1 / M2): kendi üçüncü bölgesinde (dilim 0–1) kaybedilen top; ardından yenen gol "kurma hatası" sayılır.
  if (band <= 1) {
    const g = ms.teams[side]!.gk;
    if (g) {
      g[GKC.buildLost]!++;
      g[GKC.errAt] = ms.steps + 1;
    }
  }
  // Ölçüm: topu kaybeden takımın ileride yakalanan oyuncuları; kazananın topu kaptığı yükseklik.
  const lost = ms.teams[side]!;
  const expo = cacheOf(ms)[side]!.expo;
  let caught = 0;
  for (let s = 1; s < SLOTS; s++) {
    if (lost.xi[s]! < 0) continue;
    caught += expo[s]!;
    xc(ms, side, s, AX.caught, expo[s]!);
  }
  lost.metric[MT.caught]! += caught;
  const team = ms.teams[opp]!;
  const at = 5 - band;
  team.metric[MT.wins]!++;
  team.metric[MT.winBand]! += at;
  if (at >= 3) {
    team.metric[MT.highWin]!++;
    xc(ms, opp, carrier, AX.highWin);
  }
  team.metric[MT.breakN]!++;
  // Karşı pres ölçüsü: topu az önce kaybeden takım rakibin ilk eylemlerinde geri kazandı.
  if (held <= M.counterPressWindow) team.metric[MT.regain]!++;
  team.win = at;
  team.winAt = ms.elapsed;
}

/**
 * Savunan takımın bölge varlığı toplamları: top az önce kaybedildiyse ileride yakalananlar eksik sayılır
 * (`transSum`), pres kırıldıysa basanlar eksik sayılır (`brokenSum`), yoksa yerleşik savunma (`defSum`).
 * Hareket ve pres talimatı olmayan takımda üçü de aynıdır.
 */
function shield(ms: MatchState, C: [TeamCache, TeamCache], fresh: boolean): Float64Array {
  const opp = 1 - ms.side;
  const dc = C[opp]!;
  if (fresh && ms.teams[ms.side]!.win >= 0) return dc.transSum;
  return ms.teams[opp]!.broken > 0 ? dc.brokenSum : dc.defSum;
}

/**
 * Eylemden sonra (top aynı takımdaysa): kontra ilerlemesi, merkezden tehlikeli giriş ve presin kırılması.
 * Pres, en az `trans.brokenFrom` oyuncusu basan takımın rakibi, kendi üçüncü bölgesinde (dilim 0-1) başladığı
 * atağı top kaybetmeden orta çizginin ötesine (dilim 3+) taşıdığında kırılır; sonraki `trans.brokenWindow`
 * eylemde basanlar topun arkasında kalır.
 */
function afterAct(ms: MatchState, side: number, band: number, lane: number): void {
  if (ms.side !== side) return;
  progress(ms, side, ms.band);
  if (ms.band === 4 && ms.lane === 1 && (band < 4 || lane !== 1)) ms.teams[side]!.metric[MT.zone14]!++;
  const D = ms.teams[1 - side]!;
  if (D.broken > 0) D.broken--;
  else if (cacheOf(ms)[1 - side]!.pressers >= M.trans.brokenFrom && (band <= 1 || D.broken < 0)) {
    // Pres rakibin kendi üçüncü bölgesinde (dilim 0-1) kurulur (`broken` = -1); top oradan orta çizgiyi geçerse kırılır.
    if (ms.band >= 3) {
      D.broken = M.trans.brokenWindow;
      D.metric[MT.pressBroken]!++;
    } else D.broken = -1;
  }
}

/**
 * Top kalecide: kale vuruşu (`held` false) ya da kurtarış / top tutma sonrası elde (`held` true).
 *
 * V4.1 / M2 karar e: elde tutulan topu kaleci hızlı oyuna sokabilir (`distQuick`: hızlı oyuna sokma alışkanlığı,
 * kontra talimatı, top dağıtımı, karar, oyun görüşü). İsabetli atış topu ikinci dilimdeki en uygun saha oyuncusuna
 * ulaştırır ve rakip yerleşmeden geçiş başlar (açıkta kalanlar savunmaya katılamaz; kontra ölçümü açılır); isabetsiz
 * atış orta sahada rakibe geçer. Aksi halde kaleci topu yavaş başlatır (kendi ceza sahasında, karar d).
 */
function keeperBall(ms: MatchState, held = false): void {
  const opp = 1 - ms.side;
  const team = ms.teams[opp]!;
  const keeper = team.xi[0]! >= 0 ? 0 : anyOutfield(team, -1);
  if (held && keeper === 0) {
    const C = cacheOf(ms);
    const c = C[opp]!;
    const k = keeperIn(ms, opp, c)!;
    if (gkDraw(ms, GKS.dist) < KP.distQuick(k, team.tactic.counter === 1)) {
      let best = -1;
      let bestW = 0;
      let bestLane = 1;
      for (let lane = 0; lane < 3; lane++) {
        const s = strongest(team, c.atkW, 6 + lane);
        const w = s >= 0 ? c.atkW[(6 + lane) * SLOTS + s]! : 0;
        if (w > bestW) {
          bestW = w;
          best = s;
          bestLane = lane;
        }
      }
      if (best >= 0) {
        gkc(ms, opp, GKC.quick);
        count(ms, opp, 0, CT.pass);
        team.stats.passes++;
        setBall(ms, opp, 2, bestLane, best);
        if (gkDraw(ms, GKS.dist) < KP.distOk(k)) {
          gkc(ms, opp, GKC.quickOk);
          count(ms, opp, 0, CT.passOk);
          team.stats.passOk++;
          team.win = 2;
          team.winAt = ms.elapsed;
          if (team.gk) team.gk[GKC.quickAt] = ms.elapsed + 1;
          return;
        }
        count(ms, opp, 0, CT.lost);
        const other = ms.teams[1 - opp]!;
        const marker = strongest(other, C[1 - opp]!.defW, 6 + bestLane);
        turnover(ms, marker >= 0 ? marker : anyOutfield(other, -1), 2, bestLane);
        return;
      }
    }
    gkc(ms, opp, GKC.slow);
  }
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

/**
 * Sahadan çıkan oyuncunun verdiği son pas, yerine girene asist olarak yazılmasın: asist sırası mevki numarasıyla
 * tutulur, o mevkideki oyuncu değişince sıra silinir (çıkan oyuncu da sonradan asist yapamaz).
 */
function dropAssist(ms: MatchState, side: number, slot: number): void {
  if (ms.side === side && ms.assist === slot) ms.assist = -1;
}

function removeFromPitch(ms: MatchState, side: number, slot: number): MatchPlayer | undefined {
  const team = ms.teams[side]!;
  const index = team.xi[slot]!;
  if (index < 0) return undefined;
  const player = ms.players[index]!;
  player.slot = -2;
  player.offAt = ms.elapsed;
  player.playedPos = team.tactic.slots[slot]!.pos;
  dropAssist(ms, side, slot);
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
    dropAssist(ms, side, moved);
    team.xi[moved] = -1;
    team.tactic.slots[moved]!.player = null;
    team.xi[0] = index;
    team.tactic.slots[0]!.player = ms.players[index]!.id;
    ms.players[index]!.slot = 0;
  }
  if (team.vacant === 0) team.vacant = -1;
  invalidateCache(ms);
}

/** Oyuncuyu oyundan atar. Motor kendi içinde çağırır; dışa açık olması senaryo testleri içindir. */
export function sendOff(ms: MatchState, side: number, slot: number, second: boolean): void {
  const player = removeFromPitch(ms, side, slot);
  if (!player) return;
  player.red = true;
  ms.teams[side]!.stats.reds++;
  emit(ms, second ? EV.secondYellow : EV.red, side, player.id, -1);
  if (slot === 0) coverGoal(ms, side);
  // Kırmızı kartla açılan boşluk (kaleci atıldıysa kaleye geçen ya da çıkan saha oyuncusunun yeri).
  const team = ms.teams[side]!;
  let hole = slot;
  if (team.xi[hole]! >= 0) {
    hole = -1;
    for (let s = 1; s < SLOTS; s++) if (team.xi[s]! < 0 && s !== team.vacant) hole = s;
  }
  team.hole = hole;
  // V4.1: eksik kalan takımın süren tepki denemesi yarıda kalır (yargısı on kişiyle anlamını yitirir).
  cutReact(ms, side);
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
  if (slot === 0) coverHurtKeeper(ms, side);
  if (ms.auto[side]) aiFillVacancy(ms, side);
}

/**
 * Kaleci sakatlandı (iki takımda da aynı kural): hak ve yedek kaleci varsa doğrudan onun yerine girer (kimse feda edilmez). Yoksa
 * bir saha oyuncusu kaleye geçer; onun boşalan yeri sakatlıktan kalan boşluktur, değişiklikle doldurulabilir.
 */
function coverHurtKeeper(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const keeper = bestBench(ms, side, P.GK);
  if (keeper >= 0 && substitute(ms, side, 0, keeper)) return;
  const before = [...team.xi];
  coverGoal(ms, side);
  team.vacant = team.xi.findIndex((index, s) => index < 0 && before[s]! >= 0);
}

/** Sakatlıktan boş kalan yer: mevki sırası ve oradan çıkan sakat oyuncu (`players` indeksi, bilinmiyorsa -1). */
export interface InjuryGap {
  slot: number;
  out: number;
}

/**
 * Takımın sakatlık yüzünden boş duran yerleri: boş yer sayısından kırmızı kart sayısı düşülür. `team.vacant` yalnızca son
 * sakatlığı tutar; kullanıcı ilk boşluğu doldurmadan ikinci oyuncu da sakatlanırsa ikisi de burada görünür.
 */
export function injuryGaps(ms: MatchState, side: number): InjuryGap[] {
  const team = ms.teams[side];
  if (!team || ms.period === 4) return [];
  const holes: number[] = [];
  for (let s = 0; s < SLOTS; s++) if (team.xi[s]! < 0) holes.push(s);
  if (holes.length === 0) return [];
  let open = holes.length;
  const hurt: number[] = [];
  ms.players.forEach((p, index) => {
    if (p.side !== side) return;
    if (p.red) open--;
    else if (p.injury > 0 && p.slot === -2) hurt.push(index);
  });
  if (open <= 0) return [];
  // En son çıkan önce: aynı mevkide daha önce sakatlanıp yeri doldurulmuş oyuncuyla karışmasın.
  hurt.sort((a, b) => ms.players[b]!.offAt - ms.players[a]!.offAt || b - a);
  const posOf = (s: number): number => team.tactic.slots[s]!.pos;
  const rank = (s: number): number =>
    s === team.vacant ? 0 : s === team.hole ? 3 : hurt.some((i) => ms.players[i]!.playedPos === posOf(s)) ? 1 : 2;
  return holes
    .sort((a, b) => rank(a) - rank(b) || a - b)
    .slice(0, open)
    .map((slot) => {
      const at = Math.max(0, hurt.findIndex((i) => ms.players[i]!.playedPos === posOf(slot)));
      return { slot, out: hurt.splice(at, 1)[0] ?? -1 };
    });
}

/**
 * Oyuncu değişikliği. Boş yere yalnızca sakatlıktan kaldıysa oyuncu girer (kırmızı kartta giremez). Geçersizse false
 * döner ve hiçbir şey değişmez.
 */
export function substitute(ms: MatchState, side: number, outSlot: number, inIndex: number): boolean {
  const team = ms.teams[side];
  const incoming = ms.players[inIndex];
  if (!team || !incoming || ms.period === 4) return false;
  if (team.subsLeft <= 0 || incoming.side !== side || incoming.slot !== -1) return false;
  if (!Number.isInteger(outSlot) || outSlot < 0 || outSlot >= SLOTS) return false;
  const outIndex = team.xi[outSlot]!;
  if (outIndex < 0 && team.vacant !== outSlot && !(ms.hands === side && injuryGaps(ms, side).some((g) => g.slot === outSlot))) return false;
  let outId = -1;
  if (outIndex >= 0) {
    const out = ms.players[outIndex]!;
    out.slot = -2;
    out.offAt = ms.elapsed;
    out.playedPos = team.tactic.slots[outSlot]!.pos;
    outId = out.id;
  }
  dropAssist(ms, side, outSlot);
  incoming.slot = outSlot;
  incoming.onAt = ms.elapsed;
  team.xi[outSlot] = inIndex;
  team.tactic.slots[outSlot]!.player = incoming.id;
  team.subsLeft--;
  if (team.vacant === outSlot) team.vacant = -1;
  ms.stop += M.time.sub;
  emit(ms, EV.sub, side, incoming.id, outId);
  invalidateCache(ms);
  // Mevki süreleri değişiklik anında kapanır / açılır (kullanıcı duraklamada değiştirirse de saniyesi doğru kalır).
  syncStints(ms);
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
  const before = team.tactic;
  const tactic = cloneTactic(next);
  tactic.bench = team.tactic.bench;
  team.tactic = tactic;
  team.xi = xi;
  team.baseMentality = tactic.mentality;
  team.baseFlank = tactic.flank;
  xi.forEach((index, slot) => {
    if (index >= 0) ms.players[index]!.slot = slot;
  });
  if (team.vacant >= 0 && xi[team.vacant]! >= 0) team.vacant = xi.indexOf(-1);
  // Oyuncular yer değiştirmiş olabilir: asist sırası mevki numarasıyla tutulduğu için silinir.
  if (ms.side === side) ms.assist = -1;
  // Plan, diziliş ya da varyant değiştiyse dakikasıyla kayda geçer (olayda x = plan + 1; yalnızca ayar değiştiyse 0).
  const shifted = before.plan !== tactic.plan || before.formation !== tactic.formation || before.variant !== tactic.variant;
  if (shifted) noteChange(ms, side);
  emit(ms, EV.tactic, side, -1, -1, shifted ? tactic.plan + 1 : 0);
  // Neyin değiştiği olay kaydına yazılır (D11 maç sonu analizi; sonucu etkilemez).
  if (ms.verbose) traceTactic(ms, before, tactic);
  invalidateCache(ms);
  syncStints(ms);
  return true;
}

/** Plan / yerleşim değişikliğini dakikasıyla takımın kaydına yazar (maç raporuna geçer). */
function noteChange(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const [minute] = clockMinute(ms.period, ms.sec, ms.reg.length > 0);
  team.changes.push(minute, team.tactic.plan, team.tactic.formation, team.tactic.variant);
}

/**
 * Maç içinde tek dokunuşla oyun planı: oyuncular yerinde kalır, kilitli görevler korunur, yalnızca görevler,
 * hareketler ve takım ayarları değişir. `mirror` ve `outlet` verilmezse taktikteki değer korunur.
 */
export function applyMatchPlan(ms: MatchState, side: number, plan: number, mirror = -1, outlet = -1): boolean {
  const team = ms.teams[side];
  if (!team || ms.period === 4 || !Number.isInteger(plan) || plan < 0 || plan >= PLAN_COUNT) return false;
  const next = cloneTactic(team.tactic);
  applyPlan(next, plan, { ...(mirror === 0 || mirror === 1 ? { mirror } : {}), ...(outlet === 1 || outlet === 2 ? { outlet } : {}) });
  return applyMatchTactic(ms, side, next);
}

/** Kırmızı karttan kalan boş mevkiler (sakatlık yüzünden değişiklik bekleyen yer hariç). */
function emptySlots(team: MatchTeam): number[] {
  const out: number[] = [];
  for (let s = 1; s < SLOTS; s++) if (team.xi[s]! < 0 && s !== team.vacant) out.push(s);
  return out;
}

/** Eksik kalan takımda yeni yerleşimin hangi mevkisi boş bırakılacak (kullanıcının "boşluğu kapatma" seçimine göre). */
function slotToDrop(layout: readonly { pos: number; x: number }[], taken: Set<number>, mode: number, lostLine: number): number {
  let pick = -1;
  let best = -Infinity;
  let strikers = 0;
  for (let s = 1; s < SLOTS; s++) if (!taken.has(s) && layout[s]!.pos === P.ST) strikers++;
  for (let s = 1; s < SLOTS; s++) {
    if (taken.has(s)) continue;
    const pos = layout[s]!.pos;
    const line = POS_LINE[pos]!;
    const central = 1 - Math.abs(layout[s]!.x - 0.5);
    let score: number;
    if (mode === 2) score = line === 2 ? 10 + central : line === 3 ? 5 : 0;
    else if (mode === 3) score = line === lostLine ? 10 + central : line === 3 ? 5 : line === 2 ? 3 : 0;
    // Hücumdan çek: çift forvetten biri, yoksa forvet arkası ya da kanat; tek forvet en son.
    else score = line * 10 + (pos === P.ST ? (strikers >= 2 ? 5 : -5) : pos === P.AMC ? 3 : 1);
    if (score > best) {
      best = score;
      pick = s;
    }
  }
  return pick;
}

/**
 * Maç içinde diziliş / varyant değişikliği: sahadaki oyuncular yeni mevkilere uyumlarına göre dağıtılır.
 * Oyundan atılan ya da çıkan oyuncu geri dönmez; eksik kalan takımda hangi mevkinin boş kalacağını
 * `team.cover` (hücumdan çek / orta sahadan çek / boşalan hattı boş bırak) belirler. Kaleci yerinde kalır.
 * `plan` verilmezse taktiğin planı yeni yerleşime yeniden uygulanır (plansız taktikte varsayılan roller).
 */
export function applyMatchShape(ms: MatchState, side: number, formation: number, variant: number, plan = -2): boolean {
  const team = ms.teams[side];
  if (!team || ms.period === 4 || !FORMATIONS[formation]) return false;
  if (!Number.isInteger(variant) || variant < 0 || variant >= variantCount(formation)) return false;
  const cur = team.tactic;
  const next = cloneTactic(cur);
  next.formation = formation;
  next.variant = variant;
  next.slots = createTactic(formation, variant).slots;
  remapSecond(next);
  const layout = layoutOf(next);
  const taken = new Set<number>();
  // Sakatlık yüzünden değişiklik bekleyen yer: aynı mevki (yoksa aynı hat) boş tutulur.
  let vacant = -1;
  if (team.vacant >= 0) {
    const pos = cur.slots[team.vacant]!.pos;
    for (let s = 1; s < SLOTS && vacant < 0; s++) if (layout[s]!.pos === pos) vacant = s;
    for (let s = 1; s < SLOTS && vacant < 0; s++) if (POS_LINE[layout[s]!.pos]! === POS_LINE[pos]!) vacant = s;
    if (vacant < 0) vacant = SLOTS - 1;
    taken.add(vacant);
  }
  for (const hole of emptySlots(team)) {
    const drop = slotToDrop(layout, taken, team.cover, POS_LINE[cur.slots[hole]!.pos]!);
    if (drop >= 0) taken.add(drop);
  }
  // Uyuma göre dağıtım: en yüksek uyumlu çift önce; ardından toplamı artıran yer değişimleri.
  const players: number[] = [];
  for (let s = 1; s < SLOTS; s++) if (team.xi[s]! >= 0) players.push(team.xi[s]!);
  const free: number[] = [];
  for (let s = 1; s < SLOTS; s++) if (!taken.has(s)) free.push(s);
  if (players.length !== free.length) return false;
  const fit = (index: number, slot: number): number => {
    const p = ms.players[index]!;
    return ratingAt(p.attrs, p.fam, layout[slot]!.pos);
  };
  const at = new Array<number>(free.length).fill(-1);
  const used = new Set<number>();
  for (let n = 0; n < free.length; n++) {
    let bi = -1;
    let bj = -1;
    let best = -Infinity;
    for (let i = 0; i < players.length; i++) {
      if (used.has(i)) continue;
      for (let j = 0; j < free.length; j++) {
        if (at[j]! >= 0) continue;
        const v = fit(players[i]!, free[j]!);
        if (v > best) {
          best = v;
          bi = i;
          bj = j;
        }
      }
    }
    at[bj] = players[bi]!;
    used.add(bi);
  }
  for (let pass = 0, moved = true; moved && pass < 8; pass++) {
    moved = false;
    for (let a = 0; a < free.length; a++) {
      for (let b = a + 1; b < free.length; b++) {
        const now = fit(at[a]!, free[a]!) + fit(at[b]!, free[b]!);
        const swapped = fit(at[b]!, free[a]!) + fit(at[a]!, free[b]!);
        if (swapped > now + 1e-9) {
          const t = at[a]!;
          at[a] = at[b]!;
          at[b] = t;
          moved = true;
        }
      }
    }
  }
  if (team.xi[0]! >= 0) next.slots[0]!.player = ms.players[team.xi[0]!]!.id;
  free.forEach((slot, j) => (next.slots[slot]!.player = ms.players[at[j]!]!.id));
  const want = plan === -2 ? cur.plan : plan;
  if (want >= 0 && want < PLAN_COUNT) applyPlan(next, want, { force: true });
  else next.plan = -1;
  if (!applyMatchTactic(ms, side, next)) return false;
  team.vacant = vacant;
  team.hole = -1;
  return true;
}

/**
 * Maç içinde ikinci diziliş (top rakipteyken): yerler otomatik eşlenir; `formation` < 0 tek dizilişe döner. Sahadaki
 * oyuncuların hücum yerleri, görevleri ve talimatları değişmez.
 */
export function applyMatchSecond(ms: MatchState, side: number, formation: number, variant: number): boolean {
  const team = ms.teams[side];
  if (!team || ms.period === 4 || (formation >= 0 && !knownShape(formation, variant))) return false;
  const next = cloneTactic(team.tactic);
  setSecond(next, formation >= 0 ? { formation, variant } : null);
  return applyMatchTactic(ms, side, next);
}

/** Boş mevkiye çekilecek oyuncu: o mevkiye en yatkın, kendi yerinde en az aranacak olan (`line` hattından). */
function donorFor(ms: MatchState, side: number, hole: number, line: number): number {
  const team = ms.teams[side]!;
  const pos = team.tactic.slots[hole]!.pos;
  let donor = -1;
  let best = -Infinity;
  for (let s = 1; s < SLOTS; s++) {
    const p = playerAt(ms, side, s);
    const own = team.tactic.slots[s]!.pos;
    if (!p || POS_LINE[own]! !== line) continue;
    const score = ratingAt(p.attrs, p.fam, pos) - 0.5 * ratingAt(p.attrs, p.fam, own);
    if (score > best) {
      best = score;
      donor = s;
    }
  }
  return donor;
}

/**
 * Eksik kalınca boşalan bölgenin nasıl kapatılacağı (kullanıcının seçimi): 1 hücumdan çek, 2 orta sahadan çek,
 * 3 boş bırak, 0 kararı yardımcıya bırak. Seçim maç boyunca geçerlidir (ikinci kırmızı kartta ve yerleşim
 * değişikliğinde de uygulanır); 1 ve 2 şimdiki boşlukları hemen kapatır.
 */
export function setMatchCover(ms: MatchState, side: number, mode: number): boolean {
  const team = ms.teams[side];
  if (!team || ms.period === 4 || !Number.isInteger(mode) || mode < 0 || mode > 3) return false;
  team.cover = mode;
  if (mode === 0) {
    // Yardımcıya bırakıldı: kullanıcının canlı oynattığı tarafta bekleyen boşluğu yardımcı hemen kapatır (yardımcının
    // tamamladığı maçta bunu her dilimde aiTick yapar).
    if (team.hole >= 0 && !ms.auto[side]) {
      aiCover(ms, side);
      syncStints(ms);
    }
    return true;
  }
  if (mode !== 3) coverHoles(ms, side, mode);
  team.hole = -1;
  syncStints(ms);
  return true;
}

function coverHoles(ms: MatchState, side: number, mode: number): void {
  const team = ms.teams[side]!;
  for (const hole of emptySlots(team)) {
    const line = POS_LINE[team.tactic.slots[hole]!.pos]!;
    // Hücumdan çek: en ilerideki hat; orta sahadan çek: orta saha (boşluk savunmadaysa).
    let from = mode === 2 ? 2 : 0;
    if (mode !== 2) for (let s = 1; s < SLOTS; s++) if (team.xi[s]! >= 0) from = Math.max(from, POS_LINE[team.tactic.slots[s]!.pos]!);
    if (from <= line) continue;
    const donor = donorFor(ms, side, hole, from);
    if (donor < 0) continue;
    moveSlot(ms, side, donor, hole);
    emit(ms, EV.coach, side, idAt(ms, side, hole), -1, COACH.cover);
  }
}

// ---------------------------------------------------------------------------------------------
// YZ menajer (maç içi)

function benchScore(p: MatchPlayer, pos: number): number {
  // Maç oyuncusunun özellikleri maç boyunca değişmez: mevki puanı önbellekten (sonuç `ratingAt` ile aynı).
  return cachedRating(ratingRow(p.attrs), p.attrs, pos) * familiarity(p.fam[pos]!) * (0.7 + 0.3 * (p.cond / 100));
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

const K = M.coach;
const AI = BALANCE.coachAi;

/** Sahadaki oyuncuyu boş bir mevkiye kaydırır (eski yeri boş kalır). */
function moveSlot(ms: MatchState, side: number, from: number, to: number): void {
  const team = ms.teams[side]!;
  const index = team.xi[from]!;
  dropAssist(ms, side, from);
  team.xi[to] = index;
  team.xi[from] = -1;
  team.tactic.slots[to]!.player = ms.players[index]!.id;
  team.tactic.slots[from]!.player = null;
  ms.players[index]!.slot = to;
  invalidateCache(ms);
}

/**
 * Kırmızı karttan sonra boşalan yer. Forvet eksildiyse düzen bozulmaz. Savunma ya da orta saha eksildiyse
 * menajer en ilerideki hattan birini oraya çeker; temkinli menajer kulübede o mevkinin adamı varsa onu oyuna
 * alır (forvet çıkar). Gözü kara menajer geride değilken orta sahadaki boşluk için forvet feda etmez.
 */
function aiCover(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const hole = team.hole;
  team.hole = -1;
  if (hole < 1 || team.xi[hole]! >= 0) return;
  const risk = team.coach[0]!;
  const pos = team.tactic.slots[hole]!.pos;
  const line = POS_LINE[pos]!;
  if (line >= 3) return;
  const diff = aggLead(ms, side);
  if (line === 2 && risk >= 4 && diff <= 0) return;
  let donorLine = 0;
  for (let s = 1; s < SLOTS; s++) if (team.xi[s]! >= 0) donorLine = Math.max(donorLine, POS_LINE[team.tactic.slots[s]!.pos]!);
  if (donorLine <= line) return;
  // Feda edilecek oyuncu: boşalan mevkiye en yatkın, kendi yerinde en az aranacak olan.
  const donor = donorFor(ms, side, hole, donorLine);
  if (donor < 0) return;
  moveSlot(ms, side, donor, hole);
  let cover = playerAt(ms, side, hole)!;
  if (risk <= 3 && team.subsLeft > 0) {
    const index = bestBench(ms, side, pos);
    if (index >= 0 && benchScore(ms.players[index]!, pos) > benchScore(cover, pos) * K.coverSub && substitute(ms, side, hole, index)) {
      cover = ms.players[index]!;
    }
  }
  emit(ms, EV.coach, side, cover.id, -1, COACH.cover);
}

/** Kendi bakışıyla bir kanattaki (0 sol, 2 sağ) savunmacının mevki sırası; yoksa -1. */
function wideDefender(team: MatchTeam, lane: number): number {
  const a = lane === 0 ? P.DL : P.DR;
  const b = lane === 0 ? P.WBL : P.WBR;
  for (let s = 1; s < SLOTS; s++) {
    const pos = team.tactic.slots[s]!.pos;
    if (team.xi[s]! >= 0 && (pos === a || pos === b)) return s;
  }
  return -1;
}

/**
 * Rakibin sarı kartlı bekinin üstüne oynar: o kanat yüklenilen kanat olur. Sarı kartlı bek yoksa (ya da
 * oyundan çıktıysa) maç planındaki kanada dönülür.
 */
function aiTargetBooked(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const opp = ms.teams[1 - side]!;
  let flank = team.baseFlank;
  let target = -1;
  let weakest = Infinity;
  // Rakibin sol beki bizim sağ kanadımızdadır (yüklenilen kanat 2), sağ beki sol kanadımızda (1).
  for (const lane of [0, 2]) {
    const slot = wideDefender(opp, lane);
    const p = slot < 0 ? undefined : playerAt(ms, 1 - side, slot);
    if (!p || p.yellow === 0) continue;
    const score = benchScore(p, opp.tactic.slots[slot]!.pos);
    if (score < weakest) {
      weakest = score;
      target = p.id;
      flank = lane === 0 ? 2 : 1;
    }
  }
  if (flank === team.tactic.flank) return;
  team.tactic.flank = flank;
  if (target >= 0) emit(ms, EV.coach, side, target, -1, COACH.targetBooked);
}

/**
 * Aynı kanattan üst üste tehlike geliyorsa orayı kapatır: takım o kanada kayar (`guard`), o kanattaki bek
 * savunma görevine, önündeki kanat oyuncusu bir basamak geriye çekilir; hepsi zaten yapılmışsa savunma genişler,
 * o da olmuyorsa (sabırsız menajer) yorulan beki değiştirir. Eşik menajerin uyumuna bağlıdır.
 */
function aiGuardFlank(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const adapt = team.coach[2]!;
  const patience = team.coach[1]!;
  const need = K.guardAt[adapt - 1]!;
  // C6: önceki kanat kapatma denemesi sürüyorsa önce o yargılanır (bkz. reading.ts `judgeGuard`); tepkiden sonra
  // hoca sabrı kadar bekler, bir pozisyonda sürekli taktik değiştirmez.
  const trial = team.trial ?? (team.trial = [...EMPTY_TRIAL]);
  if (trial[1] === 1) {
    const lane = trial[2]!;
    const verdict = judgeGuard(trial[0]!, ms.sec, team.danger[lane]! - trial[3]!, team.danger[2 - lane]! - (trial[12] ?? 0), patience);
    if (verdict < 0) {
      revertGuard(ms, side, trial);
      tally(ms, team, REACT.guard, TALLY.undone);
      return;
    }
    if (verdict === 0) return;
    trial[1] = 0;
    tally(ms, team, REACT.guard, TALLY.kept);
  }
  if (!settled(trial[0]!, ms.sec, patience)) return;
  // V4.1: başka bir tepki denemesi sürerken kanat kapatılmaz; gözü kara hoca kanadı kapatmaz, oraya yüklenir (`pickReaction`).
  if ((team.react && team.react[REC.kind]! >= 0) || team.coach[0]! >= AI.pinRisk) return;
  // M1b: bu rakibe karşı geçen sefer işe yaramayan kanat kapatma bu maçta denenmez (hafıza, `MatchSetup.avoid`).
  if (team.react && (team.react[REC.blocked]! & (1 << REACT.guard)) !== 0) return;
  for (const lane of [0, 2]) {
    const fresh = team.danger[lane]! - team.seen[lane]!;
    const other = team.danger[2 - lane]! - team.seen[2 - lane]!;
    if (fresh < need || fresh < other + K.guardMargin) continue;
    const freshAll = fresh + other + team.danger[1]! - team.seen[1]!;
    team.seen = [...team.danger];
    const back = wideDefender(team, lane);
    const wide: readonly number[] = lane === 0 ? [P.ML, P.AML] : [P.MR, P.AMR];
    // Geri dönülebilsin diye değişiklikten önceki hâl saklanır: kanat kapatma, genişlik, bekin ve kanat oyuncularının görevi.
    const saved = [
      ms.sec, 1, lane, team.danger[lane]!, team.tactic.guard, team.tactic.width, back, back >= 0 ? team.tactic.slots[back]!.duty : 0, -1, 0, -1, 0,
      team.danger[2 - lane]!,
    ];
    for (let s = 1, k = 8; s < SLOTS && k < 12; s++) {
      if (team.xi[s]! >= 0 && wide.includes(team.tactic.slots[s]!.pos)) {
        saved[k] = s;
        saved[k + 1] = team.tactic.slots[s]!.duty;
        k += 2;
      }
    }
    let changed = false;
    const guard = lane === 0 ? 1 : 2;
    if (team.tactic.guard !== guard) {
      team.tactic.guard = guard;
      changed = true;
    }
    if (back >= 0 && team.tactic.slots[back]!.duty > 0) {
      team.tactic.slots[back]!.duty = 0;
      changed = true;
    }
    for (let s = 1; s < SLOTS; s++) {
      const slot = team.tactic.slots[s]!;
      if (team.xi[s]! >= 0 && wide.includes(slot.pos) && slot.duty > 0) {
        slot.duty = (slot.duty - 1) as 0 | 1;
        changed = true;
      }
    }
    if (!changed && team.tactic.width < 3) {
      team.tactic.width++;
      changed = true;
    }
    if (!changed && back >= 0 && team.subsLeft > 0 && team.coach[1]! <= 3) {
      const pos = team.tactic.slots[back]!.pos;
      const index = bestBench(ms, side, pos);
      if (index >= 0 && benchScore(ms.players[index]!, pos) > benchScore(playerAt(ms, side, back)!, pos)) {
        changed = substitute(ms, side, back, index);
      }
    }
    if (changed) {
      for (let i = 0; i < saved.length; i++) trial[i] = saved[i]!;
      tally(ms, team, REACT.guard, TALLY.fired);
      invalidateCache(ms);
      emit(ms, EV.coach, side, back >= 0 ? idAt(ms, side, back) : -1, -1, COACH.guardFlank, lane);
      if (ms.verbose) traceObservation(ms, fresh, freshAll);
    }
    return;
  }
}

/**
 * İşe yaramayan kanat kapatmayı geri alır (C6): kanat kapatma, genişlik ve görevler denemeden önceki hâline döner
 * (yapılmış oyuncu değişikliği geri alınamaz). Karar kaydına açık bırakılan kanattan değişiklikten sonra yenen giriş
 * ve geçen dakika yazılır; aynı girişlere yeniden tepki verilmez ve hoca yine sabrı kadar bekler.
 */
function revertGuard(ms: MatchState, side: number, trial: number[]): void {
  const team = ms.teams[side]!;
  const t = team.tactic;
  const since = team.danger[2 - trial[2]!]! - (trial[12] ?? 0);
  const minutes = Math.round((ms.sec - trial[0]!) / 60);
  t.guard = trial[4]!;
  t.width = trial[5]!;
  for (let k = 6; k < 12; k += 2) {
    const slot = trial[k]!;
    if (slot >= 1 && slot < SLOTS) t.slots[slot]!.duty = trial[k + 1]! as 0 | 1 | 2;
  }
  team.seen = [...team.danger];
  trial[0] = ms.sec;
  trial[1] = 0;
  invalidateCache(ms);
  emit(ms, EV.coach, side, -1, -1, COACH.revert);
  if (ms.verbose) traceObservation(ms, since, minutes);
}

// ---------------------------------------------------------------------------------------------
// V4.1 / M1: rakip hocanın maç içi tepkileri (gözlem → hamle → yargı → kalır ya da geri alınır)

/** Tepki denemesi kaydının düzeni (`MatchTeam.react`); `changes` sonrası [kod, eski, yeni] üçlüleridir. */
const REC = { kind: 0, flavour: 1, lane: 2, at: 3, beforeSecs: 4, beforeN: 5, costBeforeN: 6, done: 7, blocked: 8, changes: 9 } as const;
/** Tepkinin dokunabildiği takım ayarları (kod = sıra). Zihniyet ve zaman geçirme `aiTick`in işidir. */
const REACT_FIELDS: readonly string[] = [
  'tempo', 'width', 'pressing', 'defLine', 'passing', 'focus', 'flank', 'counter', 'counterPress', 'offsideTrap', 'risk', 'outlet', 'guard',
];
/** Diziliş değişikliğinin kodu (değer = diziliş × 100 + varyant); mevki kodları 1000 + sıra × 10 + parça. */
const SHAPE_CODE = 50;
/** Tepki türü → hocanın karar kaydı (anlatım) türü. */
const REACT_COACH: readonly number[] = [
  COACH.guardFlank, COACH.centre, COACH.pressPlaymaker, COACH.protectBehind, COACH.breakPress, COACH.twoStrikers, COACH.protectScore, COACH.switchFlank,
];

/** Boş tepki kaydı; `avoid`: maç başından kapalı tepki türleri (hafızadan, bit maskesi). */
function emptyReact(avoid = 0): number[] {
  return [-1, 0, -1, 0, 0, 0, 0, 0, avoid];
}

function codeGet(t: Tactic, code: number): number {
  if (code === SHAPE_CODE) return t.formation * 100 + t.variant;
  if (code >= 1000) {
    const slot = t.slots[Math.floor((code - 1000) / 10)]!;
    const part = (code - 1000) % 10;
    return part === 0 ? slot.duty : part === 1 ? slot.role : slot.mv[part - 2]!;
  }
  return (t as unknown as Record<string, number>)[REACT_FIELDS[code]!]!;
}

function codeSet(t: Tactic, code: number, value: number): void {
  if (code >= 1000) {
    const slot = t.slots[Math.floor((code - 1000) / 10)]!;
    const part = (code - 1000) % 10;
    if (part === 0) slot.duty = value as 0 | 1 | 2;
    else if (part === 1) slot.role = value;
    else slot.mv[part - 2] = value;
    return;
  }
  (t as unknown as Record<string, number>)[REACT_FIELDS[code]!] = value;
}

/** Hamlenin bir parçası: değer değişiyorsa yazılır ve geri dönülebilsin diye kayda geçer. */
function reactSet(team: MatchTeam, code: number, value: number): boolean {
  const old = codeGet(team.tactic, code);
  if (old === value) return false;
  codeSet(team.tactic, code, value);
  team.react!.push(code, old, value);
  return true;
}

/**
 * YZ hocasının diziliş / varyant değişikliği kullanıcının kullandığı yoldan (`applyMatchShape`): oyuncular uyuma
 * göre yeni mevkilere dağılır, görevler planından gelir; hocanın takım ayarları ve skorun ittiği zihniyet korunur.
 */
function aiShape(ms: MatchState, side: number, formation: number, variant: number): boolean {
  const team = ms.teams[side]!;
  const keep = REACT_FIELDS.map((_, code) => codeGet(team.tactic, code));
  const mentality = team.tactic.mentality;
  const waste = team.tactic.timeWasting;
  const baseMentality = team.baseMentality;
  const baseFlank = team.baseFlank;
  if (!applyMatchShape(ms, side, formation, variant)) return false;
  // Maç içinde tepki olarak seçilen yerleşim iki fazda da odur: maç önünde kurulan ikinci diziliş bırakılır.
  team.tactic.defShape = null;
  keep.forEach((value, code) => codeSet(team.tactic, code, value));
  team.tactic.mentality = mentality;
  team.tactic.timeWasting = waste;
  team.baseMentality = baseMentality;
  team.baseFlank = baseFlank;
  invalidateCache(ms);
  return true;
}

/**
 * Hocanın gözlem vektörü (`OB`): yalnızca sahada sayılanlar; rakibin taktik nesnesine bakılmaz. Ölçüm testleri de
 * aynı fonksiyonu okur (yargı ile ölçüm aynı sayaçlardır).
 */
export function aiObs(ms: MatchState, side: number): number[] {
  const team = ms.teams[side]!;
  const other = ms.teams[1 - side]!;
  const obs = team.obs!;
  // Rakibin kendi bakışıyla sol kanadı bizim sağımızdır.
  return [
    team.danger[0]!, team.danger[1]!, team.danger[2]!, other.danger[2]!, other.danger[1]!, other.danger[0]!,
    other.metric[MT.zone14]!, obs[OBS.behind]!, other.metric[MT.highWin]!, team.metric[MT.pressBroken]!, obs[OBS.lobs]!, obs[OBS.seconds]!,
    team.metric[MT.boxEntry]!, obs[OBS.midPass] ?? 0,
    obs[OBS.crossL] ?? 0, obs[OBS.crossR] ?? 0, obs[OBS.chance] ?? 0, obs[OBS.centreOwn] ?? 0, obs[OBS.centreOpp] ?? 0, team.metric[MT.highWin]!,
  ];
}

/** Tepkinin hedef (ya da bedel) sayacı gözlem vektöründen (yargı ve ölçüm testleri aynı tanımı kullanır). */
export function gauge(v: readonly number[], kind: number, flavour: number, lane: number, cost: boolean): number {
  const conceded = v[OB.dangerL]! + v[OB.dangerC]! + v[OB.dangerR]!;
  const middle = v[OB.dangerC]! * 2 + v[OB.zone14]!;
  switch (kind) {
    case REACT.centre:
      // Biçim 2: kaybedilen ikinci toplar; biçim 3 (M3b): merkez top üstünlüğünde rakibin farkı.
      return cost ? v[OB.dangerL]! + v[OB.dangerR]! : flavour === 2 ? v[OB.lobs]! - v[OB.seconds]! : flavour === 3 ? v[OB.centreOpp]! - v[OB.centreOwn]! : middle;
    case REACT.playmaker:
      return cost ? v[OB.broken]! : v[OB.midPass]!;
    case REACT.behind:
      // Biçim 2 / 3 (M3b): rakibin yarattığı büyük pozisyonlar.
      return cost ? v[OB.zone14]! : flavour >= 2 ? v[OB.chance]! : v[OB.behind]!;
    case REACT.press:
      // Biçim 2 (M3b): presin başarısızlığı (kırılma − rakip yarı sahada kazanılan top).
      return cost ? conceded : flavour === 2 ? v[OB.broken]! - v[OB.highWin]! : v[OB.pressed]!;
    case REACT.strikers:
      return cost ? conceded : v[OB.boxEntry]!;
    case REACT.protect:
      return cost ? 0 : conceded;
    case REACT.flank:
      return cost ? v[lane === 1 ? OB.dangerL : OB.dangerR]! : v[lane === 1 ? OB.createdL : OB.createdR]!;
    case REACT.guard:
      // Kanat kapatma (lane 0 sol, 2 sağ): o kanattan yenen tehlike (biçim 1, M3b: denenen orta); bedel öbür kanat.
      return cost ? v[lane === 2 ? OB.dangerL : OB.dangerR]! : flavour === 1 ? v[lane === 2 ? OB.crossR : OB.crossL]! : v[lane === 2 ? OB.dangerR : OB.dangerL]!;
    default:
      return 0;
  }
}

/** Rakibin en çok pas yapan merkez oyuncusu (sahada görülen pas sayısı): sıra, pas sayısı; yoksa [-1, 0]. */
function playmakerOf(ms: MatchState, side: number): [number, number] {
  const other = ms.teams[1 - side]!;
  let best = -1;
  let passes = 0;
  for (let s = 1; s < SLOTS; s++) {
    const pos = other.tactic.slots[s]!.pos;
    if (pos !== P.DM && pos !== P.MC && pos !== P.AMC) continue;
    const p = playerAt(ms, 1 - side, s);
    if (p && p.c[CT.pass]! > passes) {
      passes = p.c[CT.pass]!;
      best = s;
    }
  }
  return [best, passes];
}

/** Sahadaki merkez orta saha sayısı (ön libero, merkez, 10 numara): ilan edilen yerleşimden görülür (M3b). */
function centreMids(team: MatchTeam): number {
  let n = 0;
  for (let s = 1; s < SLOTS; s++) {
    const pos = team.tactic.slots[s]!.pos;
    if (team.xi[s]! >= 0 && (pos === P.DM || pos === P.MC || pos === P.AMC)) n++;
  }
  return n;
}

/** Tepki seçimi için hocanın bakışı (gözlem, skor, kendi yerleşimi, hocanın anlayışı). */
function aiView(ms: MatchState, side: number, now: readonly number[]): AiView {
  const team = ms.teams[side]!;
  const other = ms.teams[1 - side]!;
  const t = team.tactic;
  let strikers = 0;
  for (let s = 1; s < SLOTS; s++) if (team.xi[s]! >= 0 && t.slots[s]!.pos === P.ST) strikers++;
  const [, pmPasses] = playmakerOf(ms, side);
  const total = other.stats.passes;
  const rec = team.react!;
  return {
    now,
    mark: team.mark!,
    window: ms.elapsed - team.mark![OB_COUNT]!,
    minute: ms.sec / 60,
    lead: aggLead(ms, side),
    men: onPitch(team),
    coach: team.coach,
    style: team.style ?? NEUTRAL_STYLE,
    flank: t.flank,
    strikers,
    canTwo: twoStrikerTarget(t.formation, t.variant) !== null,
    canDefend: defendTarget(t.formation, t.variant) !== null,
    canCentre: centreTarget(t.formation, t.variant) !== null,
    pmShare: total > 0 ? Math.floor((pmPasses * 1000) / total) : 0,
    pmPasses,
    pressing: t.pressing,
    midOwn: centreMids(team),
    midOpp: centreMids(other),
    guard: t.guard,
    undone: rec[REC.blocked]!,
    done: rec[REC.done]!,
  };
}

/** Sahadaki ilk oyuncu (mevki sırası) verilen mevkilerden; yoksa -1. */
function slotWith(team: MatchTeam, positions: readonly number[]): number {
  for (let s = 1; s < SLOTS; s++) if (team.xi[s]! >= 0 && positions.includes(team.tactic.slots[s]!.pos)) return s;
  return -1;
}

const slotCode = (slot: number, part: number): number => 1000 + slot * 10 + part;
const fieldCode = (key: string): number => REACT_FIELDS.indexOf(key);

/**
 * Seçilen tepkiyi uygular (kullanıcının kanallarıyla: diziliş / varyant, mevki görevi, hareket, rol, takım ayarı).
 * Hiçbir şey değişmediyse false: o tür bu maçta yeniden seçilmez.
 */
function applyReaction(ms: MatchState, side: number, pick: ReactPick): boolean {
  const team = ms.teams[side]!;
  const t = (): Tactic => team.tactic;
  const shape = (target: [number, number] | null): boolean => {
    if (!target) return false;
    const old = t().formation * 100 + t().variant;
    if (!aiShape(ms, side, target[0], target[1])) return false;
    team.react!.push(SHAPE_CODE, old, target[0] * 100 + target[1]);
    return true;
  };
  let changed = false;
  switch (pick.kind) {
    case REACT.centre: {
      // Merkezi kalabalıklaştır: varsa aynı savunma sayılı daha merkezî yerleşim; yoksa daralma ve kanat orta
      // sahacılarının içeri kayması. İkinci toplar için ön liberonun geride kalması da eklenir.
      // M1b: yalnızca yerleşim değişikliği merkezi ölçülebilir biçimde kalabalıklaştırmıyordu; üçü birlikte yapılır.
      if (pick.flavour === 2) {
        // M1c: ikinci top merkez kalabalığı değil düşme bölgesindeki adam sorunudur (motor `tact.drop`): yerleşim ve
        // genişlik değişmez; ön libero ve bir merkez orta saha geride kalır, kanat orta sahacıları içeri kayar.
        let held = 0;
        for (let s = 1; s < SLOTS && held < 2; s++) {
          const pos = t().slots[s]!.pos;
          if (team.xi[s]! >= 0 && (pos === P.DM || pos === P.MC)) {
            changed = reactSet(team, slotCode(s, 4), 2) || changed;
            changed = reactSet(team, slotCode(s, 2), 0) || changed;
            held++;
          }
        }
        for (let s = 1; s < SLOTS; s++) {
          const pos = t().slots[s]!.pos;
          if (team.xi[s]! >= 0 && (pos === P.ML || pos === P.MR)) changed = reactSet(team, slotCode(s, 3), 0) || changed;
        }
        break;
      }
      changed = shape(centreTarget(t().formation, t().variant));
      changed = reactSet(team, fieldCode('width'), Math.max(1, t().width - 1)) || changed;
      for (let s = 1; s < SLOTS; s++) {
        const pos = t().slots[s]!.pos;
        if (team.xi[s]! >= 0 && (pos === P.ML || pos === P.MR || pos === P.AML || pos === P.AMR)) changed = reactSet(team, slotCode(s, 3), 0) || changed;
      }
      break;
    }
    case REACT.playmaker: {
      // Oyun kurucuya bas: en yakın merkez oyuncumuz ona basar (rolü top kazanan olur, basma hareketi en yüksek), takım presi bir basamak artar.
      const mid = slotWith(team, [P.AMC, P.MC, P.DM]);
      if (mid >= 0) {
        changed = reactSet(team, slotCode(mid, 5), 2) || changed;
        if (roleAllowed(8, t().slots[mid]!.pos)) changed = reactSet(team, slotCode(mid, 1), 8) || changed;
      }
      changed = reactSet(team, fieldCode('pressing'), Math.min(3, t().pressing + 1)) || changed;
      break;
    }
    case REACT.behind: {
      // Biçim 2 / 3 (M3b, büyük pozisyon): 2 hattı geri çeker (biçim 0 gibi), 3 hattı korur ve koşucuları takip eder (biçim 1 gibi).
      if (pick.flavour === 1 || pick.flavour === 3) {
        // Hattı koru ama koşucuları takip et (M1b): bekler savunma görevine, orta saha ve kanat oyuncuları geri dönüşe
        // (koşucu takip edilir, ara pası azalır — motor `tact.guardThru`). Bedeli hücuma çıkan adam azalır.
        for (let s = 1; s < SLOTS; s++) {
          const pos = t().slots[s]!.pos;
          if (team.xi[s]! < 0) continue;
          if (pos === P.DL || pos === P.DR || pos === P.WBL || pos === P.WBR) changed = reactSet(team, slotCode(s, 0), 0) || changed;
          else if (POS_LINE[pos] === 2 || pos === P.AML || pos === P.AMR) changed = reactSet(team, slotCode(s, 4), 2) || changed;
        }
      }
      if (!changed) {
        changed = reactSet(team, fieldCode('defLine'), Math.max(1, t().defLine - 1)) || changed;
        if (t().defLine === 1) changed = reactSet(team, fieldCode('offsideTrap'), 0) || changed;
      }
      // Hat zaten en geride ise (büyük pozisyon, biçim 2): orta saha geri dönüşe geçer.
      if (!changed && pick.flavour === 2) {
        for (let s = 1; s < SLOTS; s++) {
          const pos = t().slots[s]!.pos;
          if (team.xi[s]! >= 0 && POS_LINE[pos] === 2) changed = reactSet(team, slotCode(s, 4), 2) || changed;
        }
      }
      break;
    }
    case REACT.press: {
      if (pick.flavour === 2) {
        // Presi gevşet (M3b): baskı bir basamak iner ve blok kısalır; rakip yarı sahada boşa koşmak yerine orta blokta beklenir.
        changed = reactSet(team, fieldCode('pressing'), Math.max(1, t().pressing - 1)) || changed;
        if (t().defLine > 1) changed = reactSet(team, fieldCode('defLine'), t().defLine - 1) || changed;
        if (t().counterPress !== 0) changed = reactSet(team, fieldCode('counterPress'), 0) || changed;
      } else if (pick.flavour === 0) {
        // Presi uzun topla aş: pas uzar, top kazanınca ilk hedef ayak (forvet hedef adam olur).
        changed = reactSet(team, fieldCode('passing'), Math.min(3, t().passing + 1)) || changed;
        changed = reactSet(team, fieldCode('outlet'), 2) || changed;
        const st = slotWith(team, [P.ST]);
        if (st >= 0 && roleAllowed(18, P.ST)) changed = reactSet(team, slotCode(st, 1), 18) || changed;
      } else {
        // Sakinleş: tempo düşer, pas güvenliye döner.
        changed = reactSet(team, fieldCode('tempo'), Math.max(1, t().tempo - 1)) || changed;
        changed = reactSet(team, fieldCode('risk'), 1) || changed;
      }
      break;
    }
    case REACT.strikers:
      // Çift forvet (M1b): yerleşim değişir, top ceza sahasındaki iki adama daha çabuk gider (pas bir basamak uzar,
      // kanatlar açılır: orta). Bedeli orta sahadan eksilen adam ve arkada kalan boşluktur.
      changed = shape(twoStrikerTarget(t().formation, t().variant));
      if (changed) {
        reactSet(team, fieldCode('passing'), Math.min(3, t().passing + 1));
        reactSet(team, fieldCode('width'), 3);
        // Gerçek ikinci forvet: forvet mevkisine kayan oyuncu forvet değilse ve hak varsa kulübedeki daha iyi forvet girer
        // (oyuncu değişikliği geri alınamaz; geri dönüşte yalnızca yerleşim ve ayarlar döner).
        if (team.subsLeft > 0) {
          let worst = -1;
          let worstScore = Infinity;
          for (let s = 1; s < SLOTS; s++) {
            const p = playerAt(ms, side, s);
            if (!p || t().slots[s]!.pos !== P.ST) continue;
            const v = benchScore(p, P.ST);
            if (v < worstScore) {
              worstScore = v;
              worst = s;
            }
          }
          const index = worst >= 0 ? bestBench(ms, side, P.ST) : -1;
          if (index >= 0 && benchScore(ms.players[index]!, P.ST) > worstScore * AI.strikerSub) substitute(ms, side, worst, index);
        }
      }
      break;
    case REACT.protect:
      // Skoru koru (M1b): savunma ağırlığı artan yerleşim ve blok bir basamak geriye (ofsayt tuzağı kapanır).
      changed = shape(defendTarget(t().formation, t().variant));
      if (t().defLine > 1) changed = reactSet(team, fieldCode('defLine'), t().defLine - 1) || changed;
      if (t().offsideTrap !== 0) changed = reactSet(team, fieldCode('offsideTrap'), 0) || changed;
      break;
    case REACT.flank:
      changed = reactSet(team, fieldCode('flank'), pick.lane);
      changed = reactSet(team, fieldCode('focus'), 1) || changed;
      break;
    case REACT.guard: {
      // Yalnızca ölçüm düzeneği için (`forceReaction`): `aiGuardFlank`ın hamlesi (kanada kay, bek savunmada, kanat geri).
      const lane = pick.lane === 2 ? 2 : 0;
      changed = reactSet(team, fieldCode('guard'), lane === 0 ? 1 : 2);
      const back = wideDefender(team, lane);
      if (back >= 0) changed = reactSet(team, slotCode(back, 0), 0) || changed;
      const wide: readonly number[] = lane === 0 ? [P.ML, P.AML] : [P.MR, P.AMR];
      for (let s = 1; s < SLOTS; s++) {
        const slot = t().slots[s]!;
        if (team.xi[s]! >= 0 && wide.includes(slot.pos) && slot.duty > 0) changed = reactSet(team, slotCode(s, 0), slot.duty - 1) || changed;
      }
      break;
    }
    default:
      break;
  }
  if (changed) invalidateCache(ms);
  return changed;
}

/**
 * Ölçüm düzeneği (testler; V4.1 / M1b): verilen tepkiyi yargısız ve kalıcı uygular — hamle, YZ'nin kullandığı
 * `applyReaction` ile aynıdır. Kanat kapatma (`REACT.guard`) için `lane` 0 sol / 2 sağ; kanat değiştirmede 1 / 2.
 */
export function forceReaction(ms: MatchState, side: number, kind: number, flavour: number, lane: number): boolean {
  const team = ms.teams[side]!;
  const saved = team.react;
  team.react = emptyReact();
  const ok = applyReaction(ms, side, { kind, flavour, lane, n: 0, of: 0 });
  team.react = saved;
  return ok;
}

/** Tepki sayacını artırır (tür başına [yapıldı, kaldı, geri alındı, yarıda kaldı]). */
function tally(ms: MatchState, team: MatchTeam, kind: number, what: number, flavour = 0, logAs = what): void {
  if (team.reacts && kind >= 0 && kind < REACT_COUNT) team.reacts[kind * 4 + what]!++;
  logAnswer(ms, team, kind, flavour, logAs);
}

/** Tepki günlüğü (M1b, `MatchTeam.answers`): yapılan tepki eklenir, kapanınca sonucu yazılır. */
function logAnswer(ms: MatchState, team: MatchTeam, kind: number, flavour: number, what: number): void {
  const log = team.answers;
  if (!log) return;
  if (what === TALLY.fired) {
    log.push(kind, flavour, -1, Math.floor(ms.sec / 60));
    return;
  }
  for (let i = log.length - 4; i >= 0; i -= 4) {
    if (log[i] === kind && log[i + 2] === -1) {
      log[i + 2] = what;
      return;
    }
  }
}

/** Gözlem işaretini şimdiye taşır (yeni pencere). */
function remark(ms: MatchState, team: MatchTeam, now: readonly number[]): void {
  const mark = team.mark!;
  for (let k = 0; k < OB_COUNT; k++) mark[k] = now[k]!;
  mark[OB_COUNT] = ms.elapsed;
}

/** Süren tepkiyi kapatır: `revert` ise yalnızca hâlâ hocanın koyduğu değerde duran parçalar eski hâline döner. */
function closeReact(ms: MatchState, side: number, what: number, revert: boolean, now: readonly number[], logAs = what): void {
  const team = ms.teams[side]!;
  const rec = team.react!;
  const kind = rec[REC.kind]!;
  if (kind < 0) return;
  if (revert) {
    for (let i = rec.length - 3; i >= REC.changes; i -= 3) {
      const code = rec[i]!;
      if (code === SHAPE_CODE) {
        const old = rec[i + 1]!;
        if (codeGet(team.tactic, code) === rec[i + 2]!) aiShape(ms, side, Math.floor(old / 100), old % 100);
      } else if (codeGet(team.tactic, code) === rec[i + 2]!) codeSet(team.tactic, code, rec[i + 1]!);
    }
    invalidateCache(ms);
    rec[REC.blocked] = rec[REC.blocked]! | (1 << kind);
  }
  tally(ms, team, kind, what, 0, logAs);
  if (what === TALLY.undone) {
    emit(ms, EV.coach, side, -1, -1, COACH.undo);
    if (ms.verbose) traceObservation(ms, gauge(now, kind, rec[REC.flavour]!, rec[REC.lane]!, false) - gauge(team.mark!, kind, rec[REC.flavour]!, rec[REC.lane]!, false), Math.round((ms.elapsed - rec[REC.at]!) / 60));
  }
  rec.length = REC.changes;
  rec[REC.kind] = -1;
  remark(ms, team, now);
}

/** Süren tepkiyi yargısız kapatır (kırmızı kart, plan değişikliği): değişiklikler kalır, "yarıda kaldı" sayılır. */
function cutReact(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  if (!team.react || team.react[REC.kind]! < 0 || !team.obs) return;
  closeReact(ms, side, TALLY.cut, false, aiObs(ms, side));
}

/** Süren tepkinin yargısı (0 sürüyor, 1 kalır, −1 geri alınır). `relaxed`: devre arası (hoca sabrını beklemeden bakar). */
function judgeReact(ms: MatchState, side: number, now: readonly number[], relaxed: boolean, atGoal = false): number {
  const team = ms.teams[side]!;
  const rec = team.react!;
  const kind = rec[REC.kind]!;
  const flavour = rec[REC.flavour]!;
  const lane = rec[REC.lane]!;
  const lead = aggLead(ms, side);
  if (kind === REACT.protect && lead <= 0) return -1;
  if (kind === REACT.strikers && lead >= 0) return 1;
  const secs = ms.elapsed - rec[REC.at]!;
  if (relaxed && secs < AI.minWindow) return 0;
  const mark = team.mark!;
  return judgeMove(
    {
      secs,
      beforeSecs: rec[REC.beforeSecs]!,
      beforeN: rec[REC.beforeN]!,
      afterN: gauge(now, kind, flavour, lane, false) - gauge(mark, kind, flavour, lane, false),
      costBeforeN: rec[REC.costBeforeN]!,
      costAfterN: gauge(now, kind, flavour, lane, true) - gauge(mark, kind, flavour, lane, true),
    },
    REACT_DIR[kind]!,
    relaxed ? 1 : team.coach[1]!,
    relaxed || atGoal,
  );
}

/** Yargıyı uygular: 1 kalır, −1 geri alınır, 2 karar verilemedi (kalır; sayaçta yarıda kaldı, günlükte `UNDECIDED`). */
function settleReact(ms: MatchState, side: number, verdict: number, now: readonly number[]): void {
  if (verdict === 2) closeReact(ms, side, TALLY.cut, false, now, UNDECIDED);
  else closeReact(ms, side, verdict > 0 ? TALLY.kept : TALLY.undone, verdict < 0, now);
}

/**
 * Gol (M1c): süren tepkinin gözlem penceresi skordan sonra başka bir maçı ölçer (geride kalan yüklenir, öndeki
 * çekilir). Skor tepkileri (koru, çift forvet) kendi kuralıyla sürer; öbürlerinde eldeki kanıt kesinse hoca sabrı
 * dolmuşsa hemen yargılar (dolmamışsa deneme sürer), kesin değilse sonraki pencere golden itibaren yeniden başlar (gol
 * öncesi zayıf sayım yargıya girmez; önceki pencere aynı kalır).
 */
function goalReact(ms: MatchState): void {
  for (let side = 0; side < 2; side++) {
    const team = ms.teams[side]!;
    const rec = team.react;
    if (!rec || !team.obs || !team.mark || rec[REC.kind]! < 0) continue;
    const kind = rec[REC.kind]!;
    if (kind === REACT.protect || kind === REACT.strikers) continue;
    const now = aiObs(ms, side);
    const verdict = judgeReact(ms, side, now, false, true);
    if (verdict === 0) {
      rec[REC.at] = ms.elapsed;
      remark(ms, team, now);
    } else if (settled(0, ms.elapsed - rec[REC.at]!, team.coach[1]!)) settleReact(ms, side, verdict, now);
  }
}

/**
 * Hocanın maç içi tepki döngüsü (V4.1): süren tepki varsa yargılanır (kalır ya da geri alınır), yoksa gözleme göre
 * yeni tepki seçilir (bkz. reading.ts `pickReaction`). Aynı anda tek deneme: kanat kapatma denemesi sürerken yeni
 * tepki başlamaz. Eski kayıttaki süren maçta sayaçlar yoksa hiçbir şey yapılmaz.
 */
function aiReact(ms: MatchState, side: number, relaxed = false): void {
  const team = ms.teams[side]!;
  if (!team.obs || !team.mark || !team.react || !team.reacts) return;
  const now = aiObs(ms, side);
  const rec = team.react;
  if (rec[REC.kind]! >= 0) {
    const verdict = judgeReact(ms, side, now, relaxed);
    if (verdict === 0) return;
    settleReact(ms, side, verdict, now);
    return;
  }
  if (team.trial?.[1] === 1) return;
  const pick = pickReaction(aiView(ms, side, now));
  if (!pick) return;
  const mark = team.mark;
  const beforeSecs = ms.elapsed - mark[OB_COUNT]!;
  const beforeN = gauge(now, pick.kind, pick.flavour, pick.lane, false) - gauge(mark, pick.kind, pick.flavour, pick.lane, false);
  const costBeforeN = gauge(now, pick.kind, pick.flavour, pick.lane, true) - gauge(mark, pick.kind, pick.flavour, pick.lane, true);
  rec.length = REC.changes;
  rec[REC.kind] = pick.kind;
  rec[REC.flavour] = pick.flavour;
  rec[REC.lane] = pick.lane;
  rec[REC.at] = ms.elapsed;
  rec[REC.beforeSecs] = beforeSecs;
  rec[REC.beforeN] = beforeN;
  rec[REC.costBeforeN] = costBeforeN;
  if (pick.kind === REACT.protect || pick.kind === REACT.strikers) rec[REC.done] = rec[REC.done]! | (1 << pick.kind);
  if (!applyReaction(ms, side, pick)) {
    // Değişecek bir şey yok (zaten öyle oynuyor): bu tür bu maçta yeniden seçilmez.
    rec[REC.kind] = -1;
    rec.length = REC.changes;
    rec[REC.blocked] = rec[REC.blocked]! | (1 << pick.kind);
    remark(ms, team, now);
    return;
  }
  remark(ms, team, now);
  tally(ms, team, pick.kind, TALLY.fired, pick.flavour);
  let who = -1;
  if (pick.kind === REACT.playmaker) {
    const [slot] = playmakerOf(ms, side);
    if (slot >= 0) who = idAt(ms, 1 - side, slot);
  } else if (pick.kind === REACT.guard) {
    const slot = wideDefender(team, pick.lane === 2 ? 2 : 0);
    if (slot >= 0) who = idAt(ms, side, slot);
  }
  emit(ms, EV.coach, side, who, -1, REACT_COACH[pick.kind]!, pick.lane >= 1 ? (pick.lane === 1 ? 0 : 2) : -1);
  if (ms.verbose) traceObservation(ms, pick.n, pick.of);
}

/**
 * Devre arası ve uzatma başlangıcı (V4.1): hoca soyunma odasında süren tepkiye sabrını beklemeden bakar (yeterince
 * gözlem varsa kalır ya da geri alınır) ve tepki yoksa gördüğüne göre yenisini seçer.
 */
function aiBreak(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  if (!ms.auto[side] || ms.hands === side || team.coach[2]! < K.reactAdapt) return;
  aiReact(ms, side, true);
  if (team.react && team.react[REC.kind]! < 0) aiReact(ms, side, true);
}

/**
 * Skora göre oyuncu değişikliği. Menajerin değişiklik planı skordan bağımsız değildir: gerideki menajer daha
 * erken başlar, taze adamı orta sahaya ve hücuma sürer (savunmacıyı ancak tükendiyse değiştirir) ve iki farkla
 * gerideyse aynı dilimde iki değişiklik yapabilir; öndeki menajer acele etmez, savunmada ve orta sahada
 * yorulanı değiştirir, forveti ancak tükendiyse çıkarır. Skor eşitken en yorgun oyuncu değişir.
 */
function aiSubstitute(ms: MatchState, side: number, diff: number, minute: number, patience: number): void {
  const team = ms.teams[side]!;
  if (team.subsLeft <= 0) return;
  const chase = diff < 0;
  const hold = diff > 0 && minute >= K.planFrom;
  // Hocanın değişiklik eğilimi (C6): ne zaman başlayacağını sabrı belirler; çok değiştiren hoca yedekten daha az şey
  // bekler; az değiştiren yedekten daha çok şey bekler ve oyuncusunun daha çok yorulmasını bekler.
  const tend = (team.style?.[0] ?? 3) - 3;
  const from = K.subFrom[patience - 1]! - (chase ? K.chaseSubEarly * Math.min(2, -diff) : 0);
  if (minute < from) return;
  const changes = chase && diff <= -2 && minute >= K.planFrom ? 2 : 1;
  for (let n = 0; n < changes && team.subsLeft > 0; n++) {
    // Dilim başına en yorgun oyuncu, yerine yakın değerde bir yedek varsa çıkar.
    let worst = -1;
    let worstCond = 101;
    for (let s = 1; s < SLOTS; s++) {
      const p = playerAt(ms, side, s);
      if (!p) continue;
      const line = POS_LINE[team.tactic.slots[s]!.pos]!;
      const limit = (chase ? (line >= 2 ? K.chaseCond : K.chaseKeepDef) : hold ? (line <= 2 ? K.subCond : K.holdKeepAtt) : K.subCond) + Math.min(0, tend) * CS.subShift;
      if (p.cond < limit && p.cond < worstCond) {
        worstCond = p.cond;
        worst = s;
      }
    }
    if (worst < 0) return;
    const pos = team.tactic.slots[worst]!.pos;
    const index = bestBench(ms, side, pos);
    const current = playerAt(ms, side, worst)!;
    if (index < 0 || benchScore(ms.players[index]!, pos) < benchScore(current, pos) * ((chase ? K.chaseBench : K.subBench) - tend * CS.subBench)) return;
    substitute(ms, side, worst, index);
  }
}

/**
 * Rakibin pas oyununu sahada okuma: hoca rakibin talimatını bilmez, oynanan uzun topları ve pasları sayar
 * (bkz. reading.ts). Kanısı "uzun oynuyorlar"a dönerse hattı bir basamak geri çeker ve kısa pas beklediği için
 * artırdığı presi geri alır; uzun top bekleyip hattı geri çekmişken rakip kısa oynuyorsa hattı yeniden öne
 * alır. Karar kaydına hangi gözlemin (kaç pasın kaçı uzun) etkili olduğu yazılır.
 */
function aiReadPassing(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const other = ms.teams[1 - side]!;
  const longs = other.longs;
  const passes = other.stats.passes;
  const belief = readPassing(longs, passes, team.coach[2]!, team.read[1]!);
  if (belief === team.read[1]) return;
  team.read[1] = belief;
  const t = team.tactic;
  const note = (kind: number): void => {
    invalidateCache(ms);
    emit(ms, EV.coach, side, -1, -1, kind);
    if (ms.verbose) traceObservation(ms, longs, passes);
  };
  if (belief === 3) {
    if (team.read[2] === 0 && t.defLine > 1) {
      t.defLine--;
      if (t.defLine === 1) t.offsideTrap = 0;
      team.read[2] = -1;
      note(COACH.dropLine);
    }
    if (team.read[3]! > 0 && t.pressing > 1) {
      t.pressing--;
      team.read[3] = 0;
      note(COACH.easePress);
    }
  } else if (team.read[2]! < 0 && t.defLine < 3) {
    t.defLine++;
    team.read[2] = 0;
    note(COACH.pushLine);
  }
}

/** Sahadaki oyuncuların ortalama kondisyonu (kaleci hariç). */
function freshness(ms: MatchState, side: number): number {
  let sum = 0;
  let n = 0;
  for (let s = 1; s < SLOTS; s++) {
    const p = playerAt(ms, side, s);
    if (!p) continue;
    sum += p.cond;
    n++;
  }
  return n > 0 ? sum / n : 100;
}

/**
 * Rakibin top saklamasını sahada okuma: hoca rakibin planını bilmez, pas trafiğini sayar (yana ve geriye
 * oynanan kısa pasların payı). Pay eşiği aşarsa kanısı "top saklıyorlar" olur ve bir kez tepki verir: gözü kara
 * hoca önde basar, temkinli hoca yerinde bekler (presi bir basamak düşürür, kovalamaz). Karar kaydına hangi
 * gözlemin (kaç pasın kaçı güvenli) etkili olduğu yazılır; `team.hold` izlenmeyen maçta da tutulur.
 */
function aiReadHold(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  if (team.hold[3] !== 0) return;
  const other = ms.teams[1 - side]!;
  const R = M.holdRead;
  const passes = other.metric[MT.passTry]!;
  const safe = other.metric[MT.safePass]!;
  if (passes < R.passes) return;
  team.hold[0] = passes;
  team.hold[1] = safe;
  // Kanıta dayalı eşik: payın örnekleme belirsizliği düşüldükten sonra alt sınır rölanti düzeyindeyse okunur.
  const share = safe / passes;
  team.hold[2] = share - R.z * Math.sqrt((share * (1 - share)) / passes) >= R.floor ? 1 : 0;
  if (team.hold[2] === 0) return;
  const press = team.coach[0]! >= R.pressRisk && freshness(ms, side) >= R.pressCond;
  team.hold[3] = press ? 1 : 2;
  if (!press && team.tactic.pressing > 1) {
    team.tactic.pressing--;
    invalidateCache(ms);
  }
  emit(ms, EV.coach, side, -1, -1, press ? COACH.holdPress : COACH.holdWait);
  if (ms.verbose) traceObservation(ms, safe, passes);
}

/** Plan değişince oynayan takım ayarları ve sınırları (zihniyet ayrı yürür: skor ve karakter iter). */
const PLAN_DIALS: readonly (readonly [key: string, lo: number, hi: number])[] = [
  ['tempo', 1, 3], ['width', 1, 3], ['pressing', 1, 3], ['defLine', 1, 3], ['passing', 1, 3], ['counter', 0, 1], ['counterPress', 0, 1],
  ['offsideTrap', 0, 1],
];

/**
 * YZ hocası maç içinde plan değiştirir (kullanıcının kullandığı aynı planlar, aynı kurucu). Oyuncu görevleri ve
 * hareketleri yeni plandan yazılır. Takım ayarları hocanın maça çıktığı ayarlardan yola çıkar: başlangıç planının
 * dengeli plana göre farkı geri alınır, yeni planınki eklenir (hocanın kendi anlayışı korunur; her hocanın
 * "atak"ı aynı değildir). Zihniyete dokunulmaz: onu skor ve hocanın risk iştahı iter (bkz. `aiTick`).
 */
function aiSwitchPlan(ms: MatchState, side: number, plan: number): void {
  const team = ms.teams[side]!;
  const t = team.tactic;
  const dials = t as unknown as Record<string, number>;
  // Plan görevleri, hareketleri ve ayarları yeniden yazar: ayar ya da mevki değiştiren süren tepki yarıda kalır
  // (değişiklikleri planın içinde kaybolur); yalnızca diziliş değiştiren tepki (skoru koruma, çift forvet) sürer.
  const rec = team.react;
  let touched = false;
  for (let i = REC.changes; rec && i < rec.length; i += 3) if (rec[i] !== SHAPE_CODE) touched = true;
  if (touched) cutReact(ms, side);
  applyPlan(t, plan, { dials: false, force: true });
  const even = buildPlan(t.formation, t.variant, PLAN.balanced, t.mirror).dials as unknown as Record<string, number>;
  const from = buildPlan(t.formation, t.variant, Math.max(0, team.base[0]!), t.mirror).dials as unknown as Record<string, number>;
  const to = buildPlan(t.formation, t.variant, plan, t.mirror).dials as unknown as Record<string, number>;
  for (const [key, lo, hi] of PLAN_DIALS) {
    const start = team.base[1 + DIAL_KEYS.indexOf(key as (typeof DIAL_KEYS)[number])]!;
    dials[key] = plan === team.base[0] ? start : Math.max(lo, Math.min(hi, start - (from[key]! - even[key]!) + (to[key]! - even[key]!)));
  }
  if (plan === team.base[0]) {
    t.risk = team.base[1 + DIAL_KEYS.indexOf('risk')]!;
    t.outlet = team.base[1 + DIAL_KEYS.indexOf('outlet')]!;
  }
  // Rakibin top sakladığını görüp beklemeye geçen hoca plan değişse de kovalamaz.
  if (team.hold[3] === 2 && t.pressing > 1) t.pressing--;
  if (t.defLine === 1) t.offsideTrap = 0;
  team.read[2] = 0;
  team.read[3] = 0;
  noteChange(ms, side);
  emit(ms, EV.coach, side, -1, -1, COACH.planSwitch);
  invalidateCache(ms);
}

/** Rahat fark: `comfortLead` farkla öndeyken `comfortFrom` dakikasından sonra. */
function comfortable(lead: number, minute: number): boolean {
  return lead >= K.comfortLead && minute >= K.comfortFrom;
}

/**
 * YZ hocasının maç içi plan kararı. Karakter [risk, sabır], skor (çift maçlı eşleşmede toplam skor), dakika,
 * sahadaki adam sayısı ve yorgunluk belirler:
 * - eksik kalınca kapanır (gözü kara hoca önde değilse kontraya geçer),
 * - gerideyken atağa geçer, son bölümde dinçse önde basar,
 * - öndeyken sabırlı hoca top saklar (rölanti), temkinli hoca kapanır (defans), diğeri kontraya çekilir,
 * - rakibin top sakladığını okuyup basmaya karar verdiyse önde basar,
 * - yorgun takım önde baskıyı sürdürmez.
 */
function aiPlan(ms: MatchState, side: number, minute: number, lead: number): void {
  const team = ms.teams[side]!;
  const [risk, patience] = team.coach as [number, number, number];
  const Q = M.coachPlan;
  const fresh = freshness(ms, side);
  let want = team.base[0]!;
  if (onPitch(team) < 10) want = risk >= 4 && lead <= 0 ? PLAN.counter : PLAN.defend;
  else if (lead < 0 && minute >= K.chaseFrom[risk - 1]!) {
    // V4.1 / M3a: `giveUpLead` ve daha çok geride kalan hoca herkesi öne yığmaz (futbolda üç fark kapanmaz; arkada boşluk bırakıp dördüncü, beşinci golü
    // yemek yerine tek basamak açık oynar): son dakikaların hepsini-ya-hiç hamlesi (sıkı baskı, iki basamak yükselen zihniyet) uygulanmaz.
    want = minute >= K.allInFrom[risk - 1]! && risk >= Q.pressRisk && fresh >= Q.pressCond && lead > -K.giveUpLead ? PLAN.press : PLAN.attack;
  } else if (lead > 0 && (comfortable(lead, minute) || (Q.leadClose > 0 && minute >= Math.max(K.holdFrom[risk - 1]!, Q.leadClose)))) {
    // V4.1 / DENGE: bir ya da iki farkla öndeki hoca oyun planını değiştirmez (zihniyeti düşürür, zaman geçirir; `aiTick`): kapanma planı
    // (savunma / rölanti / kontra) rakibin beklenen golünü en az yarıya indirirken kendi hücumundan az veriyordu, yani öndeki için bedelsiz
    // üstün stratejiydi ve geç eşitlikleri neredeyse siliyordu (bkz. balance `coachPlan.leadClose`). Rahat farkta (aşağıda) plan yine değişir.
    // V4.1 / M3a: rahat fark (`comfortLead`) karakterden bağımsız oyunu yönetmeye döner: üç farkla öndeki hoca atağı ve baskıyı
    // bırakır (karakterine göre top saklar, kapanır ya da kontraya çekilir); mentalite düşüşü ve zaman geçirme `aiTick`'te.
    want = patience >= Q.holdPatience ? PLAN.hold : risk <= Q.defendRisk ? PLAN.defend : PLAN.counter;
  } else if (team.hold[3] === 1) want = PLAN.press;
  if (want === PLAN.press && fresh < Q.pressCond) want = lead < 0 ? PLAN.attack : team.base[0] === PLAN.press ? PLAN.balanced : team.base[0]!;
  if (want !== team.tactic.plan) aiSwitchPlan(ms, side, want);
}

/**
 * YZ menajerin 5 dakikalık dilimlerdeki kararları. Karakter [risk, sabır, uyum] belirler: değişikliğe ne
 * zaman başlayacağını (sabır), gerideyken ne zaman açılıp öndeyken ne zaman kapanacağını (risk), rakibin
 * sarı kartlı bekine ve kendi kanadından gelen tehlikeye tepki verip vermeyeceğini (uyum).
 */
function aiTick(ms: MatchState, side: number): void {
  const team = ms.teams[side]!;
  const [risk, patience, adapt] = team.coach as [number, number, number];
  const minute = ms.sec / 60;
  // Çift maçlı eşleşmede hoca toplam skora bakar (ilk maçın skoru `tieAgg`).
  const diff = aggLead(ms, side);
  // Kullanıcı iki sakatın yerini de boş bırakıp maçı yardımcıya devrettiyse sıradaki boşluk da doldurulur.
  if (ms.hands === side && team.vacant < 0 && team.subsLeft > 0) team.vacant = injuryGaps(ms, side)[0]?.slot ?? -1;
  aiFillVacancy(ms, side);
  if (ms.hands === side) {
    // Kullanıcının takımı (maçı yardımcı tamamlıyor): yardımcı oyun planına, görevlere ve takım ayarlarına
    // dokunmaz. Yalnızca oyuncu değiştirir ve eksik kalınca boşluğu kullanıcının seçtiği yolla kapatır
    // (seçim yoksa kendi bildiğiyle, yine plana dokunmadan).
    if (team.hole >= 0) {
      if (team.cover === 0) aiCover(ms, side);
      else {
        if (team.cover !== 3) coverHoles(ms, side, team.cover);
        team.hole = -1;
      }
    }
    aiSubstitute(ms, side, diff, minute, patience);
    return;
  }
  if (team.hole >= 0) aiCover(ms, side);
  if (adapt >= K.reactAdapt) {
    aiTargetBooked(ms, side);
    aiGuardFlank(ms, side);
    aiReadPassing(ms, side);
    aiReadHold(ms, side);
    aiReact(ms, side);
  }
  aiSubstitute(ms, side, diff, minute, patience);
  let adjust = 0;
  if (diff < 0 && minute >= K.chaseFrom[risk - 1]!) adjust = minute >= K.allInFrom[risk - 1]! && diff > -K.giveUpLead ? 2 : 1;
  else if (diff > 0 && minute >= K.holdFrom[risk - 1]!) adjust = -1;
  // Beraberliğe razı (V3): skor eşitken son bölümde temkinli ya da dengeli deplasman hocası bir puanı korur.
  // Beraberliğin sonuç sayılmadığı (turu belirleyen) kupa maçında uygulanmaz.
  else if (diff === 0 && side === 1 && ms.tieAgg.length === 0 && risk <= K.settleRisk && minute >= K.settleFrom) adjust = -1;
  // Rahat fark (V3): `comfortLead` farkla öndeki menajer, karakteri ne olursa olsun `comfortFrom` dakikasından sonra
  // geri çekilir ve oyunu soğutur (ayrıca zaman geçirir; aşağıda). Fark açıldıkça yüklenmeye devam eden takım
  // 5+ farklı maçları gerçekte olduğundan sık üretiyordu.
  const comfort = comfortable(diff, minute);
  if (comfort) adjust = Math.min(adjust, -1);
  // Eksik kalınca temkinli ve dengeli menajer geri çekilir; gözü kara menajer önde değilse çekilmez.
  if (onPitch(team) < 10 && !(risk >= 4 && diff <= 0)) adjust -= 1;
  // Zihniyeti skor ve karakter iter; oyuncu görevleri ve öbür ayarlar aynı duruma uyan plandan gelir.
  if (team.base[0]! >= 0) aiPlan(ms, side, minute, diff);
  const mentality = Math.max(1, Math.min(5, team.baseMentality + adjust));
  if (mentality !== team.tactic.mentality) {
    team.tactic.mentality = mentality;
    invalidateCache(ms);
  }
  // Öndeyse son bölümde zaman geçirir.
  team.tactic.timeWasting = diff > 0 && minute >= M.aiWasteFrom[1] ? 3 : (diff > 0 && minute >= M.aiWasteFrom[0]) || comfort ? 2 : 1;
}

// ---------------------------------------------------------------------------------------------
// Yorgunluk

/** İkinci dizilişte mevkinin iş yükü: hücum ve savunma mevkisinin ortası × ek koşunun payı. */
function secondWork(t: Tactic, slot: number): number {
  const shape = slotShape(t, slot);
  return ((WORKLOAD[t.slots[slot]!.pos]! + WORKLOAD[shape.dpos]!) / 2) * (1 + M.second.tire * shape.travel);
}

function fatigueTick(ms: MatchState, rng: Rng): void {
  const F = M.move.fatigue;
  const hot = W.tire[ms.weather ?? 0]!;
  for (let side = 0; side < 2; side++) {
    const team = ms.teams[side]!;
    const t = team.tactic;
    const load = 1 + M.fatigueTempo * (t.tempo - 2) + M.fatiguePress * (t.pressing - 2) + M.fatigueCounterPress * t.counterPress;
    // Rakibe özel talimat: takipçi hedefinin peşinde daha çok koşar.
    const shadows = t.watch.length > 0 ? shadowsOf(ms, side) : null;
    for (let s = 0; s < SLOTS; s++) {
      const p = playerAt(ms, side, s);
      if (!p) continue;
      // Maç içi yorulma: dayanıklılık ve doğal kondisyon (V3).
      const stamina = p.attrs[A.stamina]! * M.attr.fitness[0]! + p.attrs[A.naturalFitness]! * M.attr.fitness[1]!;
      // Hareket talimatları: çok koşan, geri dönen ve basan oyuncu daha çok yorulur (talimatsız oyuncuda 1).
      const mv = t.slots[s]!.mv;
      const move = 1 + F[0]! * (mv[0]! - 1) + F[1]! * (mv[2]! - 1) + F[2]! * (mv[3]! - 1);
      // İkinci diziliş: iş yükü iki mevkinin ortası, üstüne aradaki ek koşu (tek dizilişte mevkinin kendisi).
      const work = (t.defShape ? secondWork(t, s) : WORKLOAD[t.slots[s]!.pos]!) * (shadows !== null && shadows.some((w) => w.slot === s) ? 1 + M.watch.tire : 1);
      const drain = M.fatigue * hot * work * load * move * habitLoad(p.habits) * (1.45 - (stamina / 200) * 0.9);
      p.cond = Math.max(1, p.cond - drain);
      const tired = p.cond < 70 ? 1 + (70 - p.cond) / 40 : 1;
      if (rng.float() < M.injuryTick * (0.5 + p.injuryProne / 20) * tired * p.relapse) injure(ms, rng, side, s);
    }
  }
  invalidateCache(ms);
  for (let side = 0; side < 2; side++) if (ms.auto[side]) aiTick(ms, side);
}

// ---------------------------------------------------------------------------------------------
// Şut, duran toplar, fauller

/** Yenen golün türü sayacı (V4.1 / M2; şut türüne göre). */
const GOAL_KIND = [GKC.goalClose, GKC.goalLong, GKC.goalHeader, GKC.goalOne, GKC.goalFree, GKC.goalPen];

function goal(ms: MatchState, shooter: number, kind: number, beaten = false): void {
  const side = ms.side;
  const opp = 1 - side;
  ms.score[side]!++;
  goalReact(ms);
  // Sayaç (V4.1 / M2): yenen golün türü ve kaynağı (kendi üçüncü bölgede top kaybı, açıkta kalan kaleci).
  const g = ms.teams[opp]!.gk;
  if (g) {
    g[GOAL_KIND[kind]!]!++;
    if (g[GKC.errAt]! > 0 && ms.steps - (g[GKC.errAt]! - 1) <= MG.errWindow) g[GKC.goalBuildErr]!++;
    if (beaten) g[GKC.goalStranded]!++;
  }
  // Skor, geride kalan takımın liderlik ve kararlılık etkisini değiştirir: harita yeniden kurulur.
  invalidateCache(ms);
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

/**
 * Şut. `beaten`: kaleci yerinde değil (çıkıp aşıldı, çalımlandı ya da yüksek topta ıskaladı; V4.1 / M2). Boş kalenin
 * avantajı fırsat kalitesinde (`stranded`, `roundQ`, `missQ`) durur; böyle bir şutun kaydedilen beklenen golü tablodan
 * değil, modeldeki gerçek gol olasılığından gelir (M2b), böylece gol ile beklenen gol aynı fırsatı ölçer.
 */
function shot(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], kind: number, shooter: number, quality: number, beaten = false): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const D = ms.teams[opp]!;
  // V4.1 / M2 karar c: karşı karşıya pozisyonda kaleci çizgide büyük kalır ya da açıyı kapatmak için çıkar. Çıkan kaleci
  // dar açıyla oynatır ama çalımlanabilir (boş kale) ya da forveti düşürebilir (penaltı); çizgide kalan kaleci refleks ve
  // yerleşimle karşılar, forvet daha rahat vurur.
  let gkSkill = -1;
  if (kind === SHOT.oneOnOne && !beaten && D.xi[0]! >= 0) {
    const k = keeperIn(ms, opp, dc)!;
    gkc(ms, opp, GKC.oneFaced);
    const close = gkDraw(ms, GKS.one) < KP.oneClose(k, D.tactic.defLine);
    if (close) gkc(ms, opp, GKC.oneClose);
    if (close && gkDraw(ms, GKS.one) < KP.oneRound(k, sk(tc, SK.drib, shooter))) {
      gkc(ms, opp, GKC.oneRounded);
      if (gkDraw(ms, GKS.one) < MG.one.roundFoul) {
        gkc(ms, opp, GKC.rushFoul);
        foul(ms, rng, C, 0, shooter, true, 2);
        return;
      }
      beaten = true;
      quality *= MG.one.roundQ;
    } else {
      // M2b: aşırtma alışkanlığı olan forvet, kalecinin konumuna göre aşırtmayı dener (kendi akışı `gk.chip`).
      const sp = playerAt(ms, side, shooter);
      if (sp && has(sp.habits, HB.chipsKeeper) && gkDraw(ms, GKS.chip) < KP.chipTry(close)) {
        chipShot(ms, shooter, k, close);
        return;
      }
      const [skill, q] = KP.oneShot(k, close);
      gkSkill = skill;
      quality *= q;
    }
  }
  T.stats.shots++;
  // Sayaçlar (V4.1 / M2): uzak şut, ceza sahası içi şut, karşı karşıya şut; hızlı oyuna sokmadan sonraki şut.
  if (kind === SHOT.long) xc(ms, side, shooter, AX.longShot);
  else if (kind === SHOT.oneOnOne) xc(ms, side, shooter, AX.oneShot);
  if (ms.band === 5 && kind !== SHOT.penalty && kind !== SHOT.freeKick) xc(ms, side, shooter, AX.boxShot);
  const qg = T.gk;
  if (qg && qg[GKC.quickAt]! > 0 && ms.elapsed - (qg[GKC.quickAt]! - 1) <= MG.dist.window) qg[GKC.quickShot]!++;
  count(ms, side, shooter, CT.shot);
  if (ms.assist >= 0 && ms.assist !== shooter) count(ms, side, ms.assist, CT.key);
  spend(ms, M.time.shot);

  // Rakibe özel talimat: yakından izlenen ya da üstüne basılan oyuncu rahat vuramaz (duran toptan ve boş kaleye şut hariç).
  if (!beaten && kind !== SHOT.penalty && kind !== SHOT.freeKick) {
    if (closeness(tc, shooter) > 0) quality *= M.watch.shotTight;
    else if (tc.hunt !== null && tc.hunt[shooter]! >= 0) quality *= M.watch.shotPress;
  }
  // Geri dönen oyuncular ceza sahası çevresini kalabalıklaştırır: şutun kalitesi düşer (penaltı hariç).
  const xg = Math.min(0.92, M.shotXg[kind]! * quality * (kind === SHOT.penalty ? 1 : 1 - dc.guard));
  const blockBase = M.shotBlock[kind]!;
  const onBase = M.shotOnTarget[kind]!;
  const zone = ms.band * 3 + ms.lane;
  const dsum = shield(ms, C, ms.since <= M.trans.window);
  const pressure = dsum[zone]! / (dsum[zone]! + tc.atkSum[zone]! + 1e-9);
  const pBlock = kind === SHOT.penalty ? 0 : blockBase * (0.55 + 0.9 * pressure);
  const skill =
    (kind === SHOT.long ? sk(tc, SK.long, shooter)
    : kind === SHOT.header ? sk(tc, SK.headA, shooter)
    : kind === SHOT.penalty ? sk(tc, SK.pen, shooter)
    : kind === SHOT.freeKick ? sk(tc, SK.setp, shooter)
    : sk(tc, SK.shot, shooter)) * clutch(ms, side, shooter, kind === SHOT.penalty);
  const pid = idAt(ms, side, shooter);
  // Vuruş alışkanlığı (V3): plase vuruş isabeti artırır ama kaleciyi daha az zorlar, sert vuruş tersi.
  const shooterHabits = playerAt(ms, side, shooter)?.habits ?? [];
  const style = kind === SHOT.penalty || kind === SHOT.header ? null : has(shooterHabits, HB.placesShots) ? MH.place : has(shooterHabits, HB.powerShots) ? MH.power : null;
  const pOn = clampP(onBase + (M.shotAimSpread * (skill - 100)) / 100 + (style ? style[0]! : 0));
  const keeper = D.xi[0]! >= 0 ? 0 : -1;
  const keeperSkill =
    gkSkill >= 0 ? gkSkill
    : kind === SHOT.oneOnOne ? sk(dc, SK.gkOne, keeper)
    : kind === SHOT.penalty ? sk(dc, SK.gkPen, keeper)
    : kind === SHOT.header ? sk(dc, SK.gkShot, keeper) * 0.7 + sk(dc, SK.gkAir, keeper) * 0.3
    : sk(dc, SK.gkShot, keeper);
  const pGoalOn = xg / ((1 - blockBase) * onBase);
  const pGoal =
    kind === SHOT.penalty
      ? clampP(pGoalOn * (1 + M.penSaveSpread * (duel(skill, keeperSkill) - 0.5) * 2))
      : clampP(pGoalOn * (1 + M.shotGoalSpread * (duel(skill + M.shotSkillOffset, keeperSkill) - 0.5) * 2) * (style ? style[1]! : 1));
  // Kaydedilen beklenen gol, bloğun gerçek olasılığını yansıtır. Kalecisi aşılmış şutta (M2b) beklenen gol, fırsatın
  // modeldeki gerçek olasılığıdır (blok, isabet ve gol olasılıklarının çarpımı): boş kale xG tablosunun dışındadır.
  const recorded = beaten ? (1 - pBlock) * pOn * pGoal : (xg * (1 - pBlock)) / (1 - blockBase);
  T.stats.xg += recorded;
  // Gözlem (M3b): büyük pozisyon (şut kalitesi eşiği aşar), savunan takımın sayacına; sonucu değiştirmez.
  if (recorded >= AI.bigXg && kind !== SHOT.penalty && D.obs) D.obs[OBS.chance] = (D.obs[OBS.chance] ?? 0) + 1;
  if (D.broken > 0) {
    D.metric[MT.brokenShots]!++;
    D.metric[MT.brokenXg]! += recorded;
  }
  if (ms.verbose) noteXg(recorded);
  // Kaleci puanı için: bu fırsat o an kalede duran oyuncunun hesabına yazılır.
  const facing = D.xi[0]!;
  if (facing >= 0) ms.players[facing]!.c[CT.xgFaced]! += recorded;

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
  if (rng.float() >= pOn) {
    if (kind === SHOT.penalty) emit(ms, EV.penaltyMissed, side, pid, -1, 0);
    else emit(ms, rng.float() < M.post ? EV.post : EV.shotOff, side, pid, -1, kind);
    spend(ms, M.time.goalKick, 0.5);
    keeperBall(ms);
    return;
  }
  T.stats.onTarget++;
  count(ms, side, shooter, CT.onTarget);
  if (rng.float() < pGoal) {
    if (kind === SHOT.oneOnOne) gkc(ms, opp, GKC.oneGoal);
    goal(ms, shooter, kind, beaten);
    return;
  }
  D.stats.saves++;
  count(ms, opp, 0, CT.save);
  if (kind === SHOT.penalty) emit(ms, EV.penaltyMissed, side, pid, idAt(ms, opp, 0), 1);
  else emit(ms, EV.shotSaved, side, pid, idAt(ms, opp, 0), kind);
  const r3 = rng.float();
  if (r3 < M.saveCorner) corner(ms, rng, C);
  else if (r3 < M.saveCorner + M.saveRebound * W.rebound[ms.weather ?? 0]!) {
    const follower = pickBox(rng, tc, shooter);
    if (follower >= 0) {
      ms.band = 5;
      ms.lane = 1;
      ms.assist = -1;
      shot(ms, rng, C, SHOT.close, follower, M.quality.rebound);
    } else keeperBall(ms, true);
  } else keeperBall(ms, true);
}

/**
 * Karşı karşıyada aşırtma (V4.1 / M2b): gol olasılığı forvetin tekniği ile kalecinin yerleşimine ve kalecinin kaleden
 * uzaklığına (açıyı kapatmaya çıktı mı) bağlıdır; zarlar `gk.chip` akışından. Kaçan aşırtmayı kaleci ya tutar (isabetli
 * şut, kurtarış) ya da top auta gider. Beklenen gol, aşırtmanın gol olasılığı olarak yazılır.
 */
function chipShot(ms: MatchState, shooter: number, k: KeeperIn, close: boolean): void {
  const side = ms.side;
  const opp = 1 - side;
  const T = ms.teams[side]!;
  const D = ms.teams[opp]!;
  const pid = idAt(ms, side, shooter);
  const pGoal = KP.chipGoal(playerAt(ms, side, shooter)!.attrs, k, close);
  T.stats.shots++;
  T.stats.xg += pGoal;
  if (ms.verbose) noteXg(pGoal);
  const facing = D.xi[0]!;
  if (facing >= 0) ms.players[facing]!.c[CT.xgFaced]! += pGoal;
  gkc(ms, opp, GKC.chip);
  xc(ms, side, shooter, AX.chip);
  xc(ms, side, shooter, AX.oneShot);
  xc(ms, side, shooter, AX.boxShot);
  count(ms, side, shooter, CT.shot);
  if (ms.assist >= 0 && ms.assist !== shooter) count(ms, side, ms.assist, CT.key);
  spend(ms, M.time.shot);
  if (gkDraw(ms, GKS.chip) < pGoal) {
    T.stats.onTarget++;
    count(ms, side, shooter, CT.onTarget);
    gkc(ms, opp, GKC.oneGoal);
    gkc(ms, opp, GKC.chipGoal);
    xc(ms, side, shooter, AX.chipGoal);
    goal(ms, shooter, SHOT.oneOnOne, false);
    return;
  }
  if (gkDraw(ms, GKS.chip) < MG.chip.catch) {
    T.stats.onTarget++;
    count(ms, side, shooter, CT.onTarget);
    D.stats.saves++;
    count(ms, opp, 0, CT.save);
    emit(ms, EV.shotSaved, side, pid, idAt(ms, opp, 0), SHOT.oneOnOne);
    keeperBall(ms, true);
    return;
  }
  emit(ms, EV.shotOff, side, pid, -1, SHOT.oneOnOne);
  spend(ms, M.time.goalKick, 0.5);
  keeperBall(ms);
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

/**
 * Ceza sahasına gelen yüksek top (orta, korner, serbest vuruş ortası; korner `bonus` 0,5): kaleci kararı, hava topu
 * mücadelesi, kafa şutu.
 *
 * V4.1 / M2 karar b: kaleci topa çıkar (tutma ya da yumruk) ya da çizgide kalır (`airCome`, `airPunch`, `airSuccess`).
 * Tutulan top kalecinin elindedir (dağıtım kararı e), yumruklanan top ikinci topa düşer; ıska kaleyi boş bırakır ve
 * ceza sahasındaki hücumcu boş kaleye kafa vurur. Çizgide kalan kalecinin önünde olağan hava topu mücadelesi oynanır.
 * `piece`: korner düzeni (`cornerPlan`; açık oyunda ve serbest vuruşta yok).
 */
function aerialInBox(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], deliverer: number, bonus: number, piece?: CornerPlan): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const D = ms.teams[opp]!;
  const k = D.xi[0]! >= 0 ? keeperIn(ms, opp, dc) : null;
  if (k) {
    const fromCorner = bonus >= 0.5;
    const delivery = sk(tc, fromCorner ? SK.corn : SK.cross, deliverer);
    if (gkDraw(ms, GKS.air) < KP.airCome(k, fromCorner, delivery, D.tactic.defLine)) {
      const punch = gkDraw(ms, GKS.air) < KP.airPunch(k, fromCorner);
      gkc(ms, opp, punch ? GKC.airPunch : GKC.airClaim);
      if (gkDraw(ms, GKS.air) < KP.airSuccess(k, punch, fromCorner)) {
        gkc(ms, opp, punch ? GKC.airPunchOk : GKC.airClaimOk);
        if (ms.verbose) {
          emit(ms, EV.claim, opp, idAt(ms, opp, 0), idAt(ms, side, deliverer));
          traceClaim(ms);
        }
        if (punch) {
          // Uzaklaştırılan top: ikinci topu hücum eden takım ceza sahası önünde kapar ya da savunma orta sahaya taşır.
          if (rng.float() < M.secondBall) {
            const lane = rng.int(0, 2);
            setBall(ms, side, 4, lane, Math.max(0, pick(rng, tc.atkW, 12 + lane, tc.atkSum[12 + lane]!, 0)));
          } else turnover(ms, Math.max(0, pick(rng, dc.defW, 13, dc.defSum[13]!, 0)), 3, 1);
          return;
        }
        keeperBall(ms, true);
        return;
      }
      // Iska: top kaleciyi aşar; ceza sahasındaki hücumcu boş kaleye kafa vurur.
      gkc(ms, opp, GKC.airMiss);
      const free = pickBox(rng, tc, deliverer, tc.target);
      if (free >= 0) {
        count(ms, side, free, CT.aerial);
        count(ms, side, free, CT.aerialWon);
        count(ms, side, deliverer, CT.passOk);
        ms.teams[side]!.stats.passOk++;
        ms.band = 5;
        ms.lane = 1;
        ms.assist = deliverer;
        shot(ms, rng, C, SHOT.header, free, MG.air.missQ, true);
        return;
      }
    } else gkc(ms, opp, GKC.airStay);
  }
  const target = pickBox(rng, tc, deliverer, tc.target);
  const picked = pick(rng, dc.defW, 16, dc.defSum[16]!, 0);
  // Adam adama kornerde en iyi kafacıyı en iyi savunmacı tutar; açık oyunda yakından izlenenin karşısında takipçisi vardır.
  const marker = watcher(tc, target, piece && piece.def === 1 ? matched(ms, C, target, picked) : picked);
  if (ms.verbose) traceDuel(ms, target, marker);
  count(ms, side, target, CT.aerial);
  count(ms, opp, marker, CT.aerial);
  const guard = piece && piece.def === 2 ? zoneAir(ms, opp, dc) : sk(dc, SK.headD, marker);
  const pWin = clampP(M.aerialBase + bonus + M.aerialSpread * (duel(sk(tc, SK.headA, target), guard) - 0.5) * 2);
  if (target >= 0 && rng.float() < pWin) {
    count(ms, side, target, CT.aerialWon);
    count(ms, side, deliverer, CT.passOk);
    ms.teams[side]!.stats.passOk++;
    ms.band = 5;
    ms.lane = 1;
    ms.assist = deliverer;
    shot(ms, rng, C, SHOT.header, target, piece ? 1 + piece.edge : 1);
    return;
  }
  count(ms, opp, marker, CT.aerialWon);
  const r = rng.float();
  if (r < M.clearCorner) corner(ms, rng, C);
  else if (r < M.clearCorner + M.secondBall + (piece && piece.men === 1 ? M.pieces.rebound : 0)) {
    const lane = rng.int(0, 2);
    const z = 12 + lane;
    setBall(ms, side, 4, lane, Math.max(0, pick(rng, tc.atkW, z, tc.atkSum[z]!, 0)));
  } else turnover(ms, marker, piece ? cleared(rng, piece) : 4, rng.int(0, 2));
}

/** Korner düzeni: iki tarafın seçiminden kafa şutunun kalitesine eklenen pay (`edge`), savunma biçimi ve öne giden adam (0 karışık düzende etkisiz). */
interface CornerPlan {
  edge: number;
  def: number;
  men: number;
}

export function cornerPlan(ms: MatchState, side: number): CornerPlan {
  const own = ms.teams[side]!.tactic.pieces;
  const def = ms.teams[1 - side]!.tactic.pieces.def;
  const S = M.pieces;
  return { edge: S.edge[own.att === 3 ? 0 : own.att]![def]! + (own.men === 1 ? S.few : own.men === 2 ? S.many : 0), def, men: own.men };
}

/** Uzaklaştırılan kornerden sonra topun çıktığı dilim: çok adam gittiyse rakip bazen orta alanı geçerek kontraya çıkar. */
function cleared(rng: Rng, piece: CornerPlan): number {
  return piece.men === 2 && rng.float() < M.pieces.breakOut ? 2 : 4;
}

/** Adam adama kornerde hedefin karşısındaki savunmacı: hücumun n'inci kafacısını savunmanın n'incisi tutar. */
function matched(ms: MatchState, C: [TeamCache, TeamCache], target: number, picked: number): number {
  if (target < 0) return picked;
  const tc = C[ms.side]!;
  const dc = C[1 - ms.side]!;
  const T = ms.teams[ms.side]!;
  const D = ms.teams[1 - ms.side]!;
  let rank = 0;
  for (let s = 1; s < SLOTS; s++) if (s !== target && T.xi[s]! >= 0 && sk(tc, SK.headA, s) > sk(tc, SK.headA, target)) rank++;
  const order: number[] = [];
  for (let s = 1; s < SLOTS; s++) if (D.xi[s]! >= 0) order.push(s);
  order.sort((a, b) => sk(dc, SK.headD, b) - sk(dc, SK.headD, a) || a - b);
  return order[Math.min(rank, order.length - 1)] ?? picked;
}

/** Alan savunmasında topu karşılayan bir kişi değil dizilişin tamamıdır: en iyi altı kafacının ortalaması. */
function zoneAir(ms: MatchState, opp: number, dc: TeamCache): number {
  const D = ms.teams[opp]!;
  const list: number[] = [];
  for (let s = 1; s < SLOTS; s++) if (D.xi[s]! >= 0) list.push(sk(dc, SK.headD, s));
  list.sort((a, b) => b - a);
  const top = list.slice(0, 6);
  return top.length > 0 ? top.reduce((a, b) => a + b, 0) / top.length : 40;
}

function corner(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], depth = 0): void {
  const side = ms.side;
  const tc = C[side]!;
  const T = ms.teams[side]!;
  T.stats.corners++;
  const taker = bestSlot(ms, side, tc, SK.corn, T.tactic.corners);
  ms.band = 5;
  ms.lane = rng.float() < 0.5 ? 0 : 2;
  emit(ms, EV.corner, side, idAt(ms, side, taker), -1);
  spend(ms, M.time.corner, 0.6);
  count(ms, side, taker, CT.pass);
  T.stats.passes++;
  if (T.tactic.pieces.att === 3) {
    shortCorner(ms, rng, C, taker);
    return;
  }
  const piece = cornerPlan(ms, side);
  const r = rng.float();
  const chance = M.cornerChance * (1 + (sk(tc, SK.corn, taker) - 100) / 300) * (T.drill === 6 ? M.drillSetPiece : 1);
  if (r < chance) {
    const before = ms.score[side]!;
    aerialInBox(ms, rng, C, taker, 0.5, piece);
    if (ms.score[side]! > before) markCorner(ms);
  } else if (r < chance + M.cornerAgain && depth < 2) corner(ms, rng, C, depth + 1);
  else {
    const dc = C[1 - side]!;
    const lane = rng.int(0, 2);
    turnover(ms, pick(rng, dc.defW, 16, dc.defSum[16]!, 0), cleared(rng, piece), lane);
  }
}

/** Son gol olayını "kornerden" diye işaretler (rakip analizi ve maç özeti okur; sonucu etkilemez). */
function markCorner(ms: MatchState): void {
  for (let i = ms.events.length - 1; i >= 0; i--) {
    if (ms.events[i]!.t !== EV.goal) continue;
    ms.events[i]!.ck = 1;
    return;
  }
}

/** Kısa korner: ortalamak yerine kanatta paslaşılır; takım topla kalır ama ceza sahasına doğrudan top gitmez. */
function shortCorner(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], taker: number): void {
  const side = ms.side;
  const tc = C[side]!;
  const dc = C[1 - side]!;
  const lane = ms.lane;
  const z = 12 + lane;
  if (rng.float() < M.pieces.shortOk * (1 + (sk(tc, SK.pass, taker) - 100) / 300)) {
    const recv = pick(rng, tc.atkW, z, tc.atkSum[z]!, taker);
    count(ms, side, taker, CT.passOk);
    ms.teams[side]!.stats.passOk++;
    setBall(ms, side, 4, lane, recv > 0 ? recv : anyOutfield(ms.teams[side]!, taker));
    ms.assist = taker;
    return;
  }
  turnover(ms, pick(rng, dc.defW, z, dc.defSum[z]!, 0), 4, lane);
}

function penalty(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache]): void {
  const side = ms.side;
  const T = ms.teams[side]!;
  T.stats.pens++;
  const taker = bestSlot(ms, side, C[side]!, SK.pen, T.tactic.pens);
  ms.band = 5;
  ms.lane = 1;
  ms.assist = -1;
  emit(ms, EV.penalty, side, idAt(ms, side, taker), -1);
  spend(ms, M.time.penalty, 1);
  shot(ms, rng, C, SHOT.penalty, taker, 1);
}

/** Savunmacı top sahibine faul yapar. Top hücum eden tarafta kalır; kart, sakatlık ve duran top çözülür. */
/**
 * `keeperFoul` (V4.1 / M2): kalecinin faulü — 1 ceza sahası dışında (arkaya atılan topa çıkışta; kırmızı kart riski
 * yüksek), 2 ceza sahası içinde (penaltı). 0 olağan faul.
 */
function foul(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], fouler: number, victim: number, lastMan: boolean, keeperFoul = 0): void {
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
  // Mizaç ve sportmenlik (V3): düşük sportmenlik kart riskini artırır, yüksek olan azaltır (ortası 11).
  const temper = offender ? (11 - offender.temperament) / 100 + M.attr.sport * (11 - offender.sport) : 0;
  const pRed = keeperFoul > 0 ? MG.rush.foulRed[keeperFoul - 1]! : lastMan ? M.redLastMan : M.red;
  // Hakemle tartışan oyuncu (V3 alışkanlığı): sportmenliği düştükçe karta daha yakın.
  const argue = offender && has(offender.habits, HB.arguesWithReferee) ? MH.argue * (1 + (11 - offender.sport) / 10) : 0;
  // M2b: daldıran (divesIn) oyuncunun faulü daha sert girişten gelir: sarı kart eki.
  const reckless = offender && has(offender.habits, HB.divesIn) ? MH.reckless : 0;
  const pYellow = M.yellow + (danger ? M.yellowDanger : 0) + temper + argue + reckless + (lastMan ? 0.3 : 0);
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
  if (hurt && rng.float() < M.injuryOnFoul * (0.5 + hurt.injuryProne / 20) * hurt.relapse) injure(ms, rng, side, victim);

  // Kadrolar değişmiş olabilir.
  const C2 = cacheOf(ms);
  const tc = C2[side]!;
  const T = ms.teams[side]!;
  if (T.xi[ms.carrier]! < 0) ms.carrier = anyOutfield(T, 0);
  if (ms.band === 5) {
    let given = keeperFoul === 2 || rng.float() < M.penaltyInBox;
    // Video hakem hakemin kararını düzeltebilir (kalecinin penaltısında tartışma yok).
    const check = keeperFoul === 2 ? -1 : varPenalty(ms, given);
    if (check >= 0) {
      given = check === VAR.penaltyOn;
      emit(ms, EV.var, side, victimId, foulerId, check);
      spend(ms, M.time.varCheck, 1);
    }
    if (given) {
      penalty(ms, rng, C2);
      return;
    }
    ms.band = 4;
  }
  if (ms.band === 4) {
    const r2 = rng.float();
    const plan = M.pieces.fk[T.tactic.pieces.fk]!;
    const direct = M.freeKickShot * (ms.lane === 1 ? 1 : 0.2) * plan[0]!;
    if (r2 < direct) {
      const taker = bestSlot(ms, side, tc, SK.setp, T.tactic.freeKicks);
      ms.assist = -1;
      emit(ms, EV.freeKick, side, idAt(ms, side, taker), -1);
      shot(ms, rng, C2, SHOT.freeKick, taker, 1);
    } else if (r2 < direct + M.freeKickCross * plan[1]!) {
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

/** Kalecinin arkaya atılan topa çıkışının sonucu (V4.1 / M2; `keeperRush`). */
const RUSH = { none: 0, won: 1, foulOut: 2, foulIn: 3, beaten: 4 } as const;

/**
 * V4.1 / M2 karar a: ara pası savunmayı aştı, top arkada. Kaleci çıkarsa (`rushChance`: hat yüksekliği, süpürücü
 * alışkanlığı, libero rolü, çıkış becerisi) forvetle yarışır (`rushWin`: kalecinin çıkış becerisi ↔ koşanın hızı ve
 * topsuz oyunu). Kazanırsa ceza sahası içinde topu tutar (dağıtım kararı e), dışında uzaklaştırır; kaybederse forveti
 * düşürür (dışarıda kırmızı kart riski, içeride penaltı) ya da açıkta kalır. Zarlar kararın kendi akışından; topa
 * kalecinin ulaştığı durumda pozisyon burada biter. Kaleci çıkmadıysa `RUSH.none`: forvet topu alır.
 */
function keeperRush(ms: MatchState, C: [TeamCache, TeamCache], carrier: number, recv: number, line: number, lane: number): number {
  const side = ms.side;
  const opp = 1 - side;
  const D = ms.teams[opp]!;
  if (D.xi[0]! < 0) {
    gkc(ms, opp, GKC.behindLost);
    return RUSH.none;
  }
  const k = keeperIn(ms, opp, C[opp]!)!;
  if (gkDraw(ms, GKS.rush) >= KP.rushChance(k, line)) {
    gkc(ms, opp, GKC.behindLost);
    return RUSH.none;
  }
  gkc(ms, opp, GKC.rush);
  const outside = gkDraw(ms, GKS.rush) < KP.rushOutside(line);
  if (gkDraw(ms, GKS.rush) < KP.rushWin(k, line, sk(C[side]!, SK.run, recv))) {
    gkc(ms, opp, GKC.rushWon);
    count(ms, opp, 0, CT.sweep);
    count(ms, side, carrier, CT.lost);
    if (!outside) {
      keeperBall(ms, true);
      return RUSH.won;
    }
    // Ceza sahası dışında: kaleci ayakla ya da kafayla uzaklaştırır; top çoğu kez kendi takımında kalır.
    gkc(ms, opp, GKC.rushOutside);
    if (gkDraw(ms, GKS.rush) < MG.rush.clearOwn) {
      const s = strongest(D, C[opp]!.atkW, 7);
      turnover(ms, s >= 0 ? s : anyOutfield(D, 0), 3, 1);
    } else {
      // Uzaklaştırılan top rakipte kalır: orta sahada yeniden kurarlar (kaleci yerine döner).
      const s = strongest(ms.teams[side]!, C[side]!.atkW, 9 + lane);
      setBall(ms, side, 3, lane, s >= 0 ? s : anyOutfield(ms.teams[side]!, 0));
    }
    return RUSH.won;
  }
  gkc(ms, opp, GKC.behindLost);
  if (gkDraw(ms, GKS.rush) < KP.rushFoul(k)) {
    gkc(ms, opp, GKC.rushFoul);
    return outside ? RUSH.foulOut : RUSH.foulIn;
  }
  gkc(ms, opp, GKC.rushBeaten);
  return RUSH.beaten;
}

function act(ms: MatchState, rng: Rng): void {
  const C = cacheOf(ms);
  const side = ms.side;
  const opp = 1 - side;
  const T = ms.teams[side]!;
  const tc = C[side]!;
  const dc = C[opp]!;
  const tt = T.tactic;
  const sky = ms.weather ?? 0;
  ms.steps++;
  const band = ms.band;
  const lane = ms.lane;
  const zone = band * 3 + lane;
  if (ms.carrier < 0 || T.xi[ms.carrier]! < 0) {
    const replacement = pick(rng, tc.atkW, zone, tc.atkSum[zone]!, -1);
    ms.carrier = replacement >= 0 ? replacement : anyOutfield(T, -1);
  }
  const carrier = ms.carrier;
  // Gözlem sayacı (M3b, sonucu değiştirmez): orta bölgede (dilim 2-3) orta koridordaki eylem; hoca merkez üstünlüğünü buradan okur.
  if (lane === 1 && (band === 2 || band === 3) && T.obs) {
    T.obs[OBS.centreOwn] = (T.obs[OBS.centreOwn] ?? 0) + 1;
    const rival = ms.teams[opp]!.obs;
    if (rival) rival[OBS.centreOpp] = (rival[OBS.centreOpp] ?? 0) + 1;
  }
  // Eylem sayaçları (V4.1 / M2): top sahibinin bulunduğu yer (sonucu değiştirmez).
  const cx = playerAt(ms, side, carrier)?.x;
  if (cx) {
    cx[AX.touch]!++;
    if (band >= 4) cx[AX.final]!++;
    if (band >= 3) cx[lane === 1 ? AX.central : AX.wide]!++;
    else cx[AX.deep]!++;
  }
  const dt = ms.teams[opp]!.tactic;
  const oppTeam = ms.teams[opp]!;
  // Derin duran blok (savunma hattı 1 = geri çekilmiş): karşı tarafa saha ve orta / uzak şut verir, kendi çıkışını güçleştirir.
  const deepD = closeDepth(oppTeam);
  const deepT = closeDepth(T);
  const startD = startDepth(oppTeam, dc, tc);
  const startT = startDepth(T, tc, dc);
  const openT = CL.planOverreach > 0 ? openDepth(T) : 0;
  const waste = wasting(ms, side);
  const tempo = M.tempoTime[tt.tempo - 1]! * (1 + M.wasteTime * waste);
  const since = ms.since++;
  // Kontra: topu kazandıktan sonraki ilk hamlelerde, rakip yarı sahaya yerleşmeden dikine oyun.
  const breaking = tt.counter === 1 && since < M.counterWindow && band <= 3;
  // Karşı baskı: topu kaybeden takım ilk hamlelerde top sahibinin üstüne gider.
  const hounded = dt.counterPress === 1 && since < M.counterPressWindow && band <= 2;
  // Savunan takımın varlığı: az önce top kaybettiyse ileride yakalananlar, presi kırıldıysa basanlar eksiktir.
  const dsum = shield(ms, C, since < M.trans.window);
  // M3b-2: yalnız top kaybından hemen sonra (rakip yarı sahada kaybedildiyse) ve birkaç eylem boyunca; yerleşik savunmaya dokunmaz.
  const hole =
    since < M.trans.hole.window && ms.teams[side]!.win >= 0 && ms.teams[side]!.win <= 2
      ? C[opp]!.hole * (1 - since / M.trans.hole.window)
      : 0;
  // M1c: iki santrfor iki stoperi de bağlar; stoperler ceza sahası önüne (dilim 4) çıkıp baskı yapamaz.
  const pinned = band === 4 && tc.strikers >= 2 ? Math.min(dsum[zone]! * 0.5, TA.pin * dc.cbW[zone]!) : 0;
  // M1c: ceza sahasında da iki santrfor iki stoperi adama bağlar: boşta kalan (topa giden) stoper payı düşer.
  const boxD = tc.strikers >= 2 ? dsum[16]! - Math.min(dsum[16]! * 0.5, TA.pinBox * dc.cbW[16]!) : dsum[16]!;
  const pressure = (dsum[zone]! - pinned) / (dsum[zone]! - pinned + tc.atkSum[zone]! + 1e-9);
  // Pas riski ayarı (2 = etkisiz): güvenli oyunda ileri pas, ara pası ve uzak şut azalır, isabet artar.
  const R = M.riskDial;
  const rk: number = tt.risk === 1 ? 0 : tt.risk === 3 ? 1 : -1;
  const aggression = (slot: number): number => {
    const p = playerAt(ms, opp, slot);
    if (!p) return 0;
    return (1 + (M.foulAggression * (sk(dc, SK.aggr, slot) - 100)) / 100) * (p.yellow > 0 ? M.cautionedFoul : 1);
  };

  // Rakibe özel talimat: top sahibinin üstüne basan ve pas alanı yakından izleyen rakip (yoksa -1; bkz. match/watch.ts).
  const hunter = tc.hunt === null ? -1 : tc.hunt[carrier]!;
  const heat = hunter >= 0 ? M.watch.press : 0;

  // ---- Ceza sahası
  if (band === 5) {
    inTheBox(ms, rng, C, pressure, heat, tempo, aggression);
    return;
  }

  // ---- Eylem seçimi
  const base = M.actions[band]!;
  const wPass = base[0]!;
  // Güvenli oynayan takım yoğun baskı altında uzun pasla çıkar; kontrada "ayağa" hedefi uzun topu, "arkaya"
  // hedefi ara pasını öne çıkarır.
  const escape = rk === 0 && (hounded || pressure > R.escapeAt) ? R.escape : 1;
  const toFeet = breaking && tt.outlet === 2;
  const wLong =
    base[1]! * tc.long[carrier]! * LONG_STYLE[tt.passing - 1]! * (breaking ? M.counterLong : 1) * (hounded ? M.counterPressLong : 1) * escape *
    (toFeet ? R.outletTarget : 1);
  const wDrib = base[2]! * tc.dribble[carrier]!;
  // Son üçte birde koşanlar: ileri koşu talimatlı oyuncu çoksa topu öne isteyen çoktur (talimatsız takımda 1).
  const pull = band >= 3 ? tc.runPull : 1;
  // V4.1 / M1b: ceza sahasında bekleyen hücumcu çoksa (iki forvet, koşan orta saha) orta ve ara pası daha sık denenir.
  const targets = band >= 3 ? Math.max(0.5, 1 + TA.boxTargets * (tc.atkSum[16]! / (tc.atkSum[16]! + boxD + 1e-9) - M.move.boxPresenceMid)) : 1;
  // V4.1 / M1b: savunanın hattı yüksekse arkada boşluk vardır (daha çok ara pası); geri dönenler koşucuyu takip eder.
  const wThru =
    base[3]! * tc.through[carrier]! * (1 + 0.15 * (tt.mentality - 3)) * (breaking ? M.counterThrough : 1) * (rk < 0 ? 1 : R.through[rk]!) *
    (breaking && tt.outlet === 1 ? R.outletRun : 1) * pull * targets * Math.max(0.2, 1 - lever(dc, tc, TA.lineThru * (2 - dt.defLine)) - lever(dc, tc, TA.guardThru * dc.guard));
  // M2b: erken orta yapan (crossesEarly) oyuncu çizgiye inmeden, son dilimden önce (dilim ≤ 3) kanattan ortalar.
  const early = lane !== 1 && band <= 3 && has(playerAt(ms, side, carrier)?.habits ?? [], HB.crossesEarly) ? MH.earlyDeep : 1;
  const wCross = base[4]! * (lane !== 1 ? tc.cross[carrier]! * Math.max(0.3, 1 + TA.edgeCross * (tc.edge[carrier]! - TA.edgeMid)) : 0.12) * (1 + M.widthCross * (tt.width - 2)) * pull * targets * early * (1 + CL.crossLure * deepD);
  const wShot = base[5]! * tc.shoot[carrier]! * tc.far[carrier]! * (lane === 1 ? 1 : 0.35) * (rk < 0 ? 1 : R.longShot[rk]!) * (1 + CL.shotLure * deepD);
  // V4.1 / M2 karar d: topu ayağında tutan kaleci kısa pasla kurar ya da uzun vurur (kendi akışından; seçilen yol
  // aşağıdaki olağan kısa pas / uzun top koduyla oynanır).
  let keep = -1;
  if (band === 0 && carrier === 0 && T.xi[0]! >= 0 && tt.slots[0]!.pos === P.GK) {
    const k = keeperIn(ms, side, tc)!;
    keep = wLong <= 0 || gkDraw(ms, GKS.build) < KP.buildShort(k, tt.passing, dt.pressing, pressure) ? 0 : 1;
    gkc(ms, side, keep === 0 ? GKC.buildShort : GKC.kickLong);
  }
  let r = keep === 0 ? wPass * 0.5 : keep === 1 ? wPass + wLong * 0.5 : rng.float() * (wPass + wLong + wDrib + wThru + wCross + wShot);

  // ---- Kısa pas
  if ((r -= wPass) < 0) {
    shortPass(ms, rng, C, dsum, hole, heat, deepD, deepT, startD, startT, openT, waste, tempo, since, breaking, hounded, pull, keep, aggression);
    return;
  }

  // ---- Uzun top
  if ((r -= wLong) < 0) {
    longBall(ms, rng, C, heat, tempo, toFeet);
    return;
  }

  // ---- Dripling
  if ((r -= wDrib) < 0) {
    dribble(ms, rng, C, pressure, aggression);
    return;
  }

  // ---- Ara pası
  if ((r -= wThru) < 0) {
    throughBall(ms, rng, C, hole, heat, tempo, breaking, aggression);
    return;
  }

  // ---- Orta
  if (r < wCross) {
    crossBall(ms, rng, C, boxD, hunter, heat, tempo);
    return;
  }

  // ---- Uzak şut
  shot(ms, rng, C, SHOT.long, carrier, W.longShot[sky]!);
}

/*
 * Eylemler ayrı işlevlerdedir: JS motoru uzun bir işlevi ancak çok çalıştıktan sonra hızlandırır (bkz. `match/prepare.ts`).
 * Rastgele sayıların sırası ve hesap aynıdır.
 */

/** Ceza sahasında: şut, içeri çevirme ya da dripling. */
function inTheBox(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], pressure: number, heat: number, tempo: number, aggression: (slot: number) => number): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const carrier = ms.carrier;
  const metric = T.metric;
  const lane = ms.lane;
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
    const marker = watcher(tc, recv, pick(rng, dc.defW, 16, dc.defSum[16]!, 0));
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    metric[MT.passTry]!++;
    metric[MT.riskyPass]!++;
    spend(ms, M.time.pass * tempo);
    const p = clampP(0.5 + M.passSpread * 1.5 * (duel(sk(tc, SK.pass, carrier), sk(dc, SK.intc, marker)) - 0.5) * 2 - heat - closeness(tc, recv));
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
}

/** Kısa pas: yönü, alıcısı ve sonucu. */
function shortPass(
  ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], dsum: Float64Array, hole: number, heat: number,
  deepD: number, deepT: number, startD: number, startT: number, openT: number, waste: number, tempo: number, since: number,
  breaking: boolean, hounded: boolean, pull: number, keep: number, aggression: (slot: number) => number,
): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const tt = T.tactic;
  const dt = ms.teams[opp]!.tactic;
  const carrier = ms.carrier;
  const metric = T.metric;
  const sky = ms.weather ?? 0;
  const band = ms.band;
  const lane = ms.lane;
  const R = M.riskDial;
  const rk: number = tt.risk === 1 ? 0 : tt.risk === 3 ? 1 : -1;
  const dir = M.passDir[band]!;
  const forward =
    dir[0]! * (1 + M.mentalityForward * (tt.mentality - 3)) * (breaking ? M.counterForward : 1) * (1 - M.wasteForward * waste) *
    (rk < 0 ? 1 : R.forward[rk]!) * pull;
  const rd = rng.float() * (forward + dir[1]! + dir[2]!);
  let tb = band;
  let tl = lane;
  let basePass: number;
  let spread = M.passSpread;
  // Yüklenilen kanat: kanada açılan top o yana gider.
  const flankLeft = tt.flank === 1 ? M.flankBias : tt.flank === 2 ? 1 - M.flankBias : 0.5;
  // Kanada açılan top, genişliği veren oyuncunun olduğu yana daha sık gider (iki yanda varlık eşitse etkisiz).
  const toLeft = (to: number): number => {
    const l = tc.atkSum[to * 3]!;
    const r = tc.atkSum[to * 3 + 2]!;
    const lean = l + r > 0 ? 1 + M.move.laneLean * ((l - r) / (l + r)) : 1;
    return Math.max(0.05, Math.min(0.95, flankLeft * lean));
  };
  if (rd < forward) {
    tb = band + 1;
    // Hücum yönü: kanat oyununda merkezden kanada, merkez oyununda kanattan içeri geçiş artar.
    const toWide = lane === 1;
    const sw0 = tt.focus === 0 ? M.laneSwitch : (tt.focus === 1) === toWide ? 2 * M.laneSwitch - M.laneFocus : M.laneFocus;
    // V4.1 / M1b: hedef dilimde merkez kalabalıksa merkezdeki top kanada açılır, kanattaki top içeri daha az girer.
    const crowd = TA.crowdLane * (dsum[tb * 3 + 1]! / (dsum[tb * 3]! + dsum[tb * 3 + 1]! + dsum[tb * 3 + 2]! + 1e-9) - TA.crowdMid);
    // V4.1 / M3a: aynı dilimde kendi adamların kanat koridorlarındaki payı yüksekse top kanada daha sık açılır (kanatta duran
    // oyuncu kanada top çeker); merkezde yığılan takım içeride kalır. Savunmanın kalabalığıyla toplanır.
    const aw = tc.atkSum[tb * 3]! + tc.atkSum[tb * 3 + 2]!;
    const lanes = TA.presLane * (aw / (aw + tc.atkSum[tb * 3 + 1]! + 1e-9) - TA.presMid);
    const sw = Math.max(0.02, Math.min(0.95, sw0 + (toWide ? crowd + lanes : -(crowd + lanes))));
    if (rng.float() < sw) tl = toWide ? (rng.float() < toLeft(tb) ? 0 : 2) : 1;
    basePass = M.passBase[tb - 1]!;
  } else if (rd < forward + dir[1]!) {
    tl = lane === 1 ? (rng.float() < toLeft(tb) ? 0 : 2) : 1;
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
  const marker = watcher(tc, recv, pick(rng, dc.defW, tz, dc.defSum[tz]!, 0));
  const targetPressure = dsum[tz]! / (dsum[tz]! + tc.atkSum[tz]! + 1e-9);
  const a = sk(tc, SK.pass, carrier) * 0.6 + sk(tc, SK.recv, recv) * 0.4;
  notePass(ms, opp, tt.slots[carrier]!.pos);
  const p = clampP(
    basePass + W.pass[sky]! + spread * (duel(a, sk(dc, SK.intc, marker)) - 0.5) * 2 - M.pressEffect * (1 + M.pressTempo * (referenceOf(tt)[1]! - T.base[2]!)) * (targetPressure - 0.5) -
      M.tempoRisk * (tt.tempo - 2) +
      // Kontrada ileri pas: rakip ne kadar öndeyse arkasında o kadar boşluk var.
      (breaking && tb > band ? M.counterPass + M.counterLine * (dt.defLine - 2) + M.counterLine * (dt.mentality - 3) * 0.5 : 0) +
      // M3b-2: rakip yarı sahada top kaybettiyse hücuma katılanlar topun önünde kalır; ilk ileri paslar kolaylaşır, etki söner.
      (tb > band ? hole * M.trans.hole.pass : 0) -
      (hounded ? M.counterPressPass : 0) +
      // Geniş savunma merkezi açar, dar savunma kanadı bırakır.
      M.widthDefence * (dt.width - 2) * (tl === 1 ? 1 : -1) +
      guardShift(dt, tl, tb) -
      (tb > band ? (CL.stretch + (breaking ? CL.stretchBreak : 0)) * deepT + (CL.planStretch + (breaking ? CL.planBreak : 0)) * startT + CL.planOverreach * openT : 0) +
      (tb > band && tb <= 4 ? CL.cede * deepD + CL.planCede * startD : 0) -
      // Rakibe özel talimat: üstüne basılanın pası ve yakından izlenene giden pas zorlaşır.
      heat -
      closeness(tc, recv) -
      // İkinci diziliş: geri çekilenler top kazanılınca hücum yerine henüz varmamıştır.
      (tb > band && since < M.second.lagWindow && T.win >= 0 ? M.second.lag * tc.lag : 0) +
      (rk < 0 ? 0 : R.pass[rk]!) -
      // Geri dönenler ceza sahasını ve önünü (orta koridor) kapatır.
      (tb === 5 || (tb === 4 && tl === 1) ? M.move.guardPass * dc.guard : 0) +
      // V4.1 / M1b: geride kurulan hat ceza sahası önünü açar; derin blok ceza sahasını kapatır; merkez orta sahacıya
      // basılır; ilk topu kazanan takımın hemen ardındaki pası geri dönenlere karşı zordur (ikinci top).
      (tb === 4 && tl === 1 ? -lever(dc, tc, -TA.lineGap * (2 - dt.defLine)) : 0) -
      (tb === 5 ? lever(dc, tc, TA.block * (dc.block - TA.blockMid)) : 0) -
      (tb <= 3 && MIDS[tt.slots[recv]!.pos] === 1 ? TA.harass * Math.min(TA.harassMax, dc.harass) : 0) -
      (T.obs && T.obs[OBS.lobAt]! > 0 && ms.steps - (T.obs[OBS.lobAt]! - 1) <= AI.secondWindow + 1 ? TA.second * dc.guard : 0),
  );
  count(ms, side, carrier, CT.pass);
  T.stats.passes++;
  metric[MT.passTry]!++;
  // Riskli pas: son iki dilime ileri pas (uzun top, ara pası ve orta ayrıca sayılır). Güvenli pas: yana ve geriye.
  if (tb > band) {
    if (tb >= 4) {
      metric[MT.riskyPass]!++;
      xc(ms, side, carrier, AX.risky);
    }
  } else metric[MT.safePass]!++;
  // Sayaçlar (V4.1 / M2): rakip yarı sahadaki baskı, kendi üçüncü bölgede kurma pası, kalecinin pası.
  if (tb <= 2) xc(ms, opp, marker, AX.press);
  const own = band <= 1;
  if (own) gkc(ms, side, GKC.ownThirdPass);
  if (carrier === 0) gkc(ms, side, GKC.keeperPass);
  spend(ms, M.time.pass * tempo);
  if (rng.float() < p) {
    count(ms, side, carrier, CT.passOk);
    T.stats.passOk++;
    xc(ms, side, recv, AX.recv);
    if (own) gkc(ms, side, GKC.ownThirdPassOk);
    if (keep === 0) gkc(ms, side, GKC.buildShortOk);
    if (recv === 0 && carrier !== 0) gkc(ms, side, GKC.backRecv);
    ms.band = tb;
    ms.lane = tl;
    ms.assist = carrier;
    ms.carrier = recv;
    ms.via = tb === 5 ? 1 : 0;
    if (tb === 5 && band === 4) entry(ms, recv, carrier, ENTRY.pass, tl, band, lane, marker);
    if (ms.verbose && tb === 4 && band === 3 && ms.steps % 3 === 0) emit(ms, EV.attack, side, idAt(ms, side, recv), -1);
    if (marker >= 0 && rng.float() < M.foulOnPass * aggression(marker) * (tb >= 2 ? 1 : 0.5) * (closeness(tc, recv) > 0 ? 1 + M.watch.foul : 1)) {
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
}

/** Uzun top: hava topu mücadelesi. */
function longBall(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], heat: number, tempo: number, toFeet: boolean): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const tt = T.tactic;
  const carrier = ms.carrier;
  const metric = T.metric;
  const sky = ms.weather ?? 0;
  const band = ms.band;
  const tb = band <= 1 ? (rng.float() < 0.5 ? 3 : 4) : 4;
  const rl = rng.float();
  const wideLeft = tt.flank === 1 ? M.flankLong : tt.flank === 2 ? 0.5 - M.flankLong : 0.25;
  const tl = rl < wideLeft ? 0 : rl < wideLeft + 0.5 ? 1 : 2;
  const tz = tb * 3 + tl;
  let recv = pick(rng, tc.atkW, tz, tc.atkSum[tz]!, carrier, tc.target);
  if (recv < 0) recv = anyOutfield(T, carrier);
  const marker = watcher(tc, recv, pick(rng, dc.defW, tz, dc.defSum[tz]!, 0));
  const a = sk(tc, SK.lpass, carrier) * 0.4 + sk(tc, SK.headA, recv) * 0.6;
  notePass(ms, opp, tt.slots[carrier]!.pos);
  const p = clampP(M.longBase + W.long[sky]! + M.longSpread * (duel(a, sk(dc, SK.headD, marker)) - 0.5) * 2 - heat - closeness(tc, recv));
  count(ms, side, carrier, CT.pass);
  count(ms, side, recv, CT.aerial);
  count(ms, opp, marker, CT.aerial);
  T.stats.passes++;
  T.longs++;
  metric[MT.passTry]!++;
  metric[MT.riskyPass]!++;
  // Sayaçlar (V4.1 / M2): uzun top, hedefi, kendi üçüncü bölgeden çıkış, kalecinin uzun vuruşu.
  xc(ms, side, carrier, AX.long);
  xc(ms, side, carrier, AX.risky);
  xc(ms, side, recv, AX.longRecv);
  const ownLong = band <= 1;
  if (ownLong) gkc(ms, side, GKC.ownThirdPass);
  if (carrier === 0) gkc(ms, side, GKC.keeperPass);
  spend(ms, M.time.long * tempo);
  if (rng.float() < p) {
    count(ms, side, carrier, CT.passOk);
    count(ms, side, recv, CT.aerialWon);
    T.stats.passOk++;
    if (ownLong) gkc(ms, side, GKC.ownThirdPassOk);
    ms.band = tb;
    ms.lane = tl;
    ms.assist = carrier;
    ms.carrier = recv;
    ms.via = 0;
    // Sırtı dönük forvet topu tuttu: koşanlar yetişir, kontra penceresi uzar.
    if (toFeet) ms.since = Math.max(0, ms.since - M.riskDial.outletHold);
    // V4.1 gözlemi: ilk topu hücum eden kazandı (savunanın sayacı); ikinci topun sahibi `turnover` içinde bulunur.
    const own = T.obs;
    const against = ms.teams[opp]!.obs;
    if (own && against) {
      against[OBS.lobs]!++;
      own[OBS.lobAt] = ms.steps + 1;
    }
  } else {
    count(ms, opp, marker, CT.aerialWon);
    turnover(ms, marker, tb, tl);
  }
}

/** Ara pası: ofsayt, kalecinin çıkışı ve karşı karşıya kalan oyuncu. */
function throughBall(
  ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], hole: number, heat: number, tempo: number, breaking: boolean, aggression: (slot: number) => number,
): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const dt = ms.teams[opp]!.tactic;
  const carrier = ms.carrier;
  const metric = T.metric;
  const band = ms.band;
  const lane = ms.lane;
  let recv = pickBox(rng, tc, carrier);
  if (recv < 0) recv = anyOutfield(T, carrier);
  const marker = watcher(tc, recv, pick(rng, dc.defW, 16, dc.defSum[16]!, 0));
  count(ms, side, carrier, CT.pass);
  T.stats.passes++;
  metric[MT.passTry]!++;
  metric[MT.riskyPass]!++;
  metric[MT.boxRun]!++;
  count(ms, side, recv, CT.run);
  xc(ms, side, carrier, AX.thru);
  xc(ms, side, carrier, AX.risky);
  // V4.1 gözlemi: savunmamızın arkasına koşan oyuncuya atılan ara pası (ofsayt ve kesilen dahil; savunan takımın sayacı).
  const behind = ms.teams[1 - side]!.obs;
  if (behind) behind[OBS.behind]!++;
  spend(ms, M.time.through * tempo);
  const edge = (sk(tc, SK.run, recv) - sk(dc, SK.cover, marker)) / 1000;
  if (rng.float() < M.offsideBase + M.offsideLine * (dt.defLine - 2) + M.trapOffside * dt.offsideTrap - edge) {
    T.stats.offsides++;
    xc(ms, side, recv, AX.offside);
    ms.band = 5;
    ms.lane = 1;
    emit(ms, EV.offside, side, idAt(ms, side, recv), -1);
    if (ms.verbose) traceOffside(ms, recv);
    spend(ms, M.time.offside, 0.5);
    // Top ağlara gitmiş, ofsayt video hakemle anlaşılmıştır: gol hiç yazılmaz, oyun yine savunmanın topuyla başlar.
    if (varOffside(ms)) {
      emit(ms, EV.var, side, idAt(ms, side, recv), -1, VAR.goalOff);
      spend(ms, M.time.varCheck, 1);
    }
    turnover(ms, marker, 5, 1, false);
    return;
  }
  const a = sk(tc, SK.thru, carrier) * 0.5 + sk(tc, SK.run, recv) * 0.5;
  // Tuzağı aşan koşu savunmayı arkada yakalar; kontrada da savunma dengesizdir.
  const p = clampP(
    M.throughBase + M.throughSpread * (duel(a, sk(dc, SK.cover, marker)) - 0.5) * 2 + M.trapBeaten * dt.offsideTrap +
      -lever(dc, tc, TA.lineThruP * (2 - dt.defLine)) - lever(dc, tc, TA.block * (dc.block - TA.blockMid)) +
      // M3b-2: geçiş anında hücuma katılanların açtığı boşluk (savunma arkası).
      hole * M.trans.hole.thru +
      (breaking ? M.counterPass : 0) + guardShift(dt, lane, band) - heat - closeness(tc, recv),
  );
  const roll = rng.float();
  if (roll < p) {
    // Top savunmanın arkasında. V4.1 / M2 karar a: kaleci çıkar mı, topa önce ulaşır mı (bkz. `keeperRush`).
    const rush = keeperRush(ms, C, carrier, recv, dt.defLine, lane);
    if (rush === RUSH.won) return;
    count(ms, side, carrier, CT.passOk);
    count(ms, side, recv, CT.runOk);
    T.stats.passOk++;
    ms.band = 5;
    ms.lane = 1;
    ms.assist = carrier;
    ms.carrier = recv;
    entry(ms, recv, carrier, ENTRY.through, lane, band, lane, marker);
    if (rush === RUSH.foulOut) {
      // Kaleci ceza sahası dışında forveti düşürdü: serbest vuruş, yüksek kırmızı kart riski.
      ms.band = 4;
      foul(ms, rng, C, 0, recv, true, 1);
    } else if (rush === RUSH.foulIn) foul(ms, rng, C, 0, recv, true, 2);
    else if (rush === RUSH.beaten) shot(ms, rng, C, SHOT.oneOnOne, recv, MG.rush.stranded, true);
    // Son adam faulü: kırmızı kart ve penaltı riski.
    else if (marker >= 0 && rng.float() < 0.05 * aggression(marker)) foul(ms, rng, C, marker, recv, true);
    else shot(ms, rng, C, SHOT.oneOnOne, recv, KP.behindQuality(dt.defLine));
  } else {
    count(ms, opp, marker, CT.intercept);
    count(ms, side, carrier, CT.lost);
    // Kademe: koşuyu kapatan savunmacı pası kesti (izlenen maçta kayda geçer).
    if (ms.verbose) {
      emit(ms, EV.cover, opp, idAt(ms, opp, marker), idAt(ms, side, recv));
      traceCover(ms, marker, recv, lane);
    }
    turnover(ms, marker, 5, 1);
  }
}

/** Orta: açılırsa ceza sahasında hava topu, kesilirse korner ya da top kaybı. */
function crossBall(ms: MatchState, rng: Rng, C: [TeamCache, TeamCache], boxD: number, hunter: number, heat: number, tempo: number): void {
  const side = ms.side;
  const opp = 1 - side;
  const tc = C[side]!;
  const dc = C[opp]!;
  const T = ms.teams[side]!;
  const dt = ms.teams[opp]!.tactic;
  const carrier = ms.carrier;
  const metric = T.metric;
  const sky = ms.weather ?? 0;
  const band = ms.band;
  const lane = ms.lane;
  const zone = band * 3 + lane;
  const near = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
  const closer = hunter >= 0 ? hunter : near;
  count(ms, side, carrier, CT.pass);
  T.stats.passes++;
  metric[MT.passTry]!++;
  metric[MT.riskyPass]!++;
  metric[MT.boxRun]!++;
  // Sayaçlar (V4.1 / M2): orta ve çizgiye inip (son dilim, kanat) açılan orta.
  xc(ms, side, carrier, AX.cross);
  if (band === 4 && lane !== 1) xc(ms, side, carrier, AX.byline);
  // Gözlem (M3b): kanattan denenen orta, savunan takımın sayacına (rakibin sol kanadı bizim sağımızdır); sonucu değiştirmez.
  if (lane !== 1) {
    const seen = ms.teams[opp]!.obs;
    if (seen) seen[lane === 0 ? OBS.crossR : OBS.crossL] = (seen[lane === 0 ? OBS.crossR : OBS.crossL] ?? 0) + 1;
  }
  spend(ms, M.time.cross * tempo);
  // Ceza sahasındaki sayı üstünlüğü: içeride bekleyen hücumcular ortayı karşılar, kalabalık savunma uzaklaştırır.
  const inBox = tc.atkSum[16]! / (tc.atkSum[16]! + boxD + 1e-9);
  const p = clampP(
    M.crossBase + W.cross[sky]! + M.crossSpread * (duel(sk(tc, SK.cross, carrier), sk(dc, SK.intc, closer)) - 0.5) * 2 + guardShift(dt, lane, band) +
      M.move.boxPresence * (inBox - M.move.boxPresenceMid) - lever(dc, tc, TA.block * (dc.block - TA.blockMid)) - heat,
  );
  if (rng.float() < p) {
    xc(ms, side, carrier, AX.crossOk);
    entry(ms, carrier, -1, ENTRY.cross, lane, band, lane, closer);
    aerialInBox(ms, rng, C, carrier, 0);
  }
  else if (rng.float() < M.crossBlockedCorner) corner(ms, rng, C);
  else turnover(ms, closer, band, lane);
}

/** V4.1 / M1b gözlemi (sonucu değiştirmez): merkez orta sahacının pası savunan takımın sayacına yazılır. */
function notePass(ms: MatchState, observer: number, pos: number): void {
  const obs = ms.teams[observer]!.obs;
  if (obs && MIDS[pos] === 1) obs[OBS.midPass] = (obs[OBS.midPass] ?? 0) + 1;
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
  const hunter = tc.hunt === null ? -1 : tc.hunt[carrier]!;
  const seen = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
  const marker = hunter >= 0 ? hunter : watcher(tc, carrier, seen);
  count(ms, side, carrier, CT.drib);
  // Sayaçlar (V4.1 / M2): driplinge müdahale denemesi ve rakip yarı sahadaki baskı.
  xc(ms, opp, marker, AX.duel);
  if (band <= 2) xc(ms, opp, marker, AX.press);
  spend(ms, M.time.dribble * M.tempoTime[T.tactic.tempo - 1]!);
  const r = rng.float();
  const pFoul = marker >= 0 ? M.foulOnDribble * aggression(marker) * (hunter >= 0 || closeness(tc, carrier) > 0 ? 1 + M.watch.foul : 1) : 0;
  if (r < pFoul) {
    foul(ms, rng, C, marker, carrier, false);
    return;
  }
  // Sarı kartlı savunmacı ikinci sarıdan çekinir, müdahaleye tam giremez.
  const booked = (playerAt(ms, opp, marker)?.yellow ?? 0) > 0;
  // M2b: yön değiştiren (changesDirection) oyuncu çeviklik farkıyla savunmacıyı ters ayağa düşürür.
  const dp = playerAt(ms, side, carrier);
  const dm = marker >= 0 ? playerAt(ms, opp, marker) : undefined;
  const turn = dp && dm && has(dp.habits, HB.changesDirection) ? MH.turn * (1 + (dp.attrs[A.agility]! - dm.attrs[A.agility]!) / 100) : 0;
  const p = clampP(
    M.dribbleBase + W.dribble[ms.weather ?? 0]! + M.dribbleSpread * (duel(sk(tc, SK.drib, carrier), sk(dc, SK.tack, marker) * (booked ? M.cautionedTackle : 1)) - 0.5) * 2 -
      M.pressEffect * (pressure - 0.5) + guardShift(ms.teams[opp]!.tactic, lane, band) + turn - (hunter >= 0 ? M.watch.press : 0),
  );
  if (rng.float() < p) {
    count(ms, side, carrier, CT.dribOk);
    if (band === 5) {
      ms.lane = 1;
      shot(ms, rng, C, SHOT.close, carrier, M.quality.dribble);
    } else {
      ms.band = band + 1;
      ms.via = band + 1 === 5 ? 2 : 0;
      if (band + 1 === 5) entry(ms, carrier, -1, ENTRY.dribble, lane, band, lane, marker);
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
  const resume = nextPeriod(ms.period);
  if (ms.period === 0) {
    ms.period = 1;
    ms.sec = 0;
    kickoff(ms, rng, 0);
    emit(ms, EV.kickoff, 0, -1, -1);
    // Maç planında rakibin bir kanadına yüklenen YZ menajer (anlatım için).
    for (let side = 0; side < 2; side++) {
      const flank = ms.teams[side]!.tactic.flank;
      if (!ms.auto[side] || flank === 0 || ms.teams[side]!.coach[2]! < K.reactAdapt) continue;
      const slot = wideDefender(ms.teams[1 - side]!, flank === 1 ? 2 : 0);
      if (slot >= 0) emit(ms, EV.coach, side, idAt(ms, 1 - side, slot), -1, COACH.targetWeak);
    }
    // Rakip hocanın bir oyuncuya verdiği adam (şema v23): herkes ilk dakikada görür.
    for (let side = 0; side < 2; side++) {
      if (!ms.auto[side]) continue;
      for (const order of shadowsOf(ms, side)) {
        emit(ms, EV.coach, side, idAt(ms, 1 - side, order.target), idAt(ms, side, order.slot), order.mode === WATCH.press ? COACH.watchPress : COACH.watchMark);
      }
    }
    // Maç önü planının gözleme dayanan kararları (karar kaydı: hangi gözlem, kaç maçta görüldü).
    if (ms.verbose) {
      for (let side = 0; side < 2; side++) {
        const log = ms.teams[side]!.log;
        for (let i = 0; ms.auto[side] && i + 2 < log.length; i += 3) {
          emit(ms, EV.coach, side, -1, -1, log[i]!);
          traceObservation(ms, log[i + 1]!, log[i + 2]!);
        }
      }
    }
  } else if (resume) {
    // Aradan dönüş: ikinci yarı, uzatmanın ilk ya da ikinci devresi.
    const extra = isExtra(resume.period);
    if (resume.period === 6) {
      // Uzatmada her takıma ek değişiklik hakkı tanınır.
      for (const team of ms.teams) team.subsLeft += BALANCE.cup.extraSubs;
      ms.subsAllowed += BALANCE.cup.extraSubs;
    }
    ms.period = resume.period;
    ms.sec = resume.start;
    ms.periodEnd = 0;
    ms.stop = 0;
    ms.nextTick = resume.start + TICK;
    ms.restart = -1;
    kickoff(ms, rng, resume.period === 6 ? 0 : 1);
    emit(ms, !extra ? EV.secondHalf : resume.period === 6 ? EV.extraStart : EV.extraSecond, resume.period === 6 ? 0 : 1, -1, -1);
    // V4.1: soyunma odasında hoca süren tepkiye bakar ve gerekirse yenisini seçer.
    for (let side = 0; side < 2; side++) aiBreak(ms, side);
  }
  while (ms.sec < untilSec) {
    const period = ms.period;
    const second = period === 3;
    const base = periodBase(period, false);
    if (ms.periodEnd === 0 && ms.sec >= base) {
      // Uzatma devrelerinde ilk yarının sınırları geçerlidir (kısa devre, az duraklama).
      const added = addedMinutes(ms, second);
      if (!isExtra(period)) ms.added[second ? 1 : 0] = added;
      ms.periodEnd = base + added * 60;
    }
    if (ms.periodEnd > 0 && ms.sec >= ms.periodEnd && (ms.band < 4 || ms.sec >= ms.periodEnd + 40)) {
      if (period === 1) {
        emit(ms, EV.halfTime, 0, -1, -1);
        ms.period = 2;
      } else if (second && ms.tieAgg.length === 2 && aggLead(ms, 0) === 0) {
        // Turu belirleyen maçta toplam skor eşit: uzatma oynanır. Normal sürenin skoru ayrıca saklanır.
        emit(ms, EV.normalEnd, 0, -1, -1);
        ms.reg = [ms.score[0]!, ms.score[1]!];
        ms.period = 5;
      } else if (period === 6) {
        emit(ms, EV.extraHalf, 0, -1, -1);
        ms.period = 7;
      } else {
        emit(ms, EV.fullTime, 0, -1, -1);
        ms.period = 4;
      }
      syncStints(ms);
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
    const side = ms.side;
    const band = ms.band;
    const lane = ms.lane;
    act(ms, rng);
    afterAct(ms, side, band, lane);
    syncStints(ms);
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
