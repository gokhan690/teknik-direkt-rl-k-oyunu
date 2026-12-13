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
import { A, H, P, POS_LINE } from '../model/attrs';
import type { ClubId, Player, Tactic } from '../model/state';
import { pickInjuryKind, relapseFactor } from '../player/injury';
import { bigMatchForm } from '../player/personality';
import { ratingAt } from '../player/rating';
import { FORMATIONS, layoutOf, variantCount } from '../tactics/formations';
import { applyPlan, buildPlan, DIAL_KEYS, PLAN, PLAN_COUNT } from '../tactics/plans';
import { cloneTactic, createTactic, tacticProblems } from '../tactics/tactic';
import { clockMinute, isExtra, nextPeriod, periodBase } from './clock';
import { HB } from '../model/habits';
import { chipFactor, habitLoad, has } from './habits';
import { cacheOf, invalidateCache, SK, SLOTS, WORKLOAD, type TeamCache } from './prepare';
import { emptyPosSec, syncStints } from './stints';
import { readPassing } from './reading';
import { noteXg, traceClaim, traceCover, traceDuel, traceEmit, traceEntry, traceLoss, traceObservation, traceOffside } from './trace';
import { COACH, CT, CT_COUNT, ENTRY, EV, MT, MT_COUNT, SHOT, type MatchEvent, type MatchPlayer, type MatchState, type MatchTeam, type TeamStats } from './types';

const M = BALANCE.match;
const MH = M.habit;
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
  /** Taktiğine YZ'nin dokunamayacağı taraf (kullanıcının takımı); verilmezse yok. */
  hands?: number;
}

/** Rakip hakkında maç önü okuması olmayan takım. */
export const NO_READ: readonly number[] = [0, 0, 0, 0];

/** Menajersiz ya da kullanıcının takımı: ortalama risk ve sabır, talimatlara dokunmayan (uyum 0) yardımcı. */
export const NEUTRAL_COACH: readonly number[] = [3, 3, 0];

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
    ...(setup.neutral ? { neutral: true } : {}),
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

/**
 * Baskı altında performans (V3): son dakikalarda skor farkı en çok 1 iken ve penaltıda şut becerisine çarpan
 * (ortalama oyuncuda 1).
 */
function clutch(ms: MatchState, side: number, slot: number, penalty: boolean): number {
  const AT = M.attr;
  if (!penalty && (ms.sec < AT.clutchFrom * 60 || Math.abs(ms.score[0] - ms.score[1]) > 1)) return 1;
  const p = playerAt(ms, side, slot);
  return p ? 1 + (AT.clutch * (p.attrs[A.pressure]! - 100)) / 100 : 1;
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
  const carrier = slot >= 0 && ms.teams[opp]!.xi[slot]! >= 0 ? slot : anyOutfield(ms.teams[opp]!, -1);
  setBall(ms, opp, 5 - band, 2 - lane, carrier);
  if (!won) return;
  // Ölçüm: topu kaybeden takımın ileride yakalanan oyuncuları; kazananın topu kaptığı yükseklik.
  const lost = ms.teams[side]!;
  const expo = cacheOf(ms)[side]!.expo;
  let caught = 0;
  for (let s = 1; s < SLOTS; s++) if (lost.xi[s]! >= 0) caught += expo[s]!;
  lost.metric[MT.caught]! += caught;
  const team = ms.teams[opp]!;
  const at = 5 - band;
  team.metric[MT.wins]!++;
  team.metric[MT.winBand]! += at;
  if (at >= 3) team.metric[MT.highWin]!++;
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

function keeperBall(ms: MatchState): void {
  const opp = 1 - ms.side;
  const team = ms.teams[opp]!;
  const keeper = team.xi[0]! >= 0 ? 0 : anyOutfield(team, -1);
  // Topu hızlı oyuna sokan kaleci (V3 alışkanlığı): top doğrudan ikinci dilimdeki en uygun saha oyuncusuna gider,
  // rakip yerleşmeden geçiş başlar.
  if (keeper === 0 && has(ms.players[team.xi[0]!]!.habits, HB.quickDistribution)) {
    const c = cacheOf(ms)[opp]!;
    let best = -1;
    let bestW = 0;
    for (let s = 1; s < SLOTS; s++) {
      const w = c.atkW[4 * SLOTS + s]!;
      if (team.xi[s]! >= 0 && w > bestW) {
        bestW = w;
        best = s;
      }
    }
    if (best >= 0) {
      setBall(ms, opp, 1, 1, best);
      return;
    }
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

const K = M.coach;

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
  const diff = ms.score[side]! - ms.score[1 - side]!;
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
  const need = K.guardAt[adapt - 1]!;
  for (const lane of [0, 2]) {
    const fresh = team.danger[lane]! - team.seen[lane]!;
    const other = team.danger[2 - lane]! - team.seen[2 - lane]!;
    if (fresh < need || fresh < other + K.guardMargin) continue;
    const freshAll = fresh + other + team.danger[1]! - team.seen[1]!;
    team.seen = [...team.danger];
    const back = wideDefender(team, lane);
    const wide: readonly number[] = lane === 0 ? [P.ML, P.AML] : [P.MR, P.AMR];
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
      invalidateCache(ms);
      emit(ms, EV.coach, side, back >= 0 ? idAt(ms, side, back) : -1, -1, COACH.guardFlank, lane);
      if (ms.verbose) traceObservation(ms, fresh, freshAll);
    }
    return;
  }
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
      const limit = chase ? (line >= 2 ? K.chaseCond : K.chaseKeepDef) : hold ? (line <= 2 ? K.subCond : K.holdKeepAtt) : K.subCond;
      if (p.cond < limit && p.cond < worstCond) {
        worstCond = p.cond;
        worst = s;
      }
    }
    if (worst < 0) return;
    const pos = team.tactic.slots[worst]!.pos;
    const index = bestBench(ms, side, pos);
    const current = playerAt(ms, side, worst)!;
    if (index < 0 || benchScore(ms.players[index]!, pos) < benchScore(current, pos) * (chase ? K.chaseBench : K.subBench)) return;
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
  team.hold[2] = safe / passes >= R.short ? 1 : 0;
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
    want = minute >= K.allInFrom[risk - 1]! && risk >= Q.pressRisk && fresh >= Q.pressCond ? PLAN.press : PLAN.attack;
  } else if (lead > 0 && minute >= K.holdFrom[risk - 1]!) {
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
  const diff = ms.score[side]! - ms.score[1 - side]! + (ms.tieAgg.length === 2 ? ms.tieAgg[side]! - ms.tieAgg[1 - side]! : 0);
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
  }
  aiSubstitute(ms, side, diff, minute, patience);
  let adjust = 0;
  if (diff < 0 && minute >= K.chaseFrom[risk - 1]!) adjust = minute >= K.allInFrom[risk - 1]! ? 2 : 1;
  else if (diff > 0 && minute >= K.holdFrom[risk - 1]!) adjust = -1;
  // Beraberliğe razı (V3): skor eşitken son bölümde temkinli ya da dengeli deplasman hocası bir puanı korur.
  // Beraberliğin sonuç sayılmadığı (turu belirleyen) kupa maçında uygulanmaz.
  else if (diff === 0 && side === 1 && ms.tieAgg.length === 0 && risk <= K.settleRisk && minute >= K.settleFrom) adjust = -1;
  // Rahat fark (V3): `comfortLead` farkla öndeki menajer, karakteri ne olursa olsun `comfortFrom` dakikasından sonra
  // geri çekilir ve oyunu soğutur (ayrıca zaman geçirir; aşağıda). Fark açıldıkça yüklenmeye devam eden takım
  // 5+ farklı maçları gerçekte olduğundan sık üretiyordu.
  const comfort = diff >= K.comfortLead && minute >= K.comfortFrom;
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

function fatigueTick(ms: MatchState, rng: Rng): void {
  const F = M.move.fatigue;
  for (let side = 0; side < 2; side++) {
    const team = ms.teams[side]!;
    const t = team.tactic;
    const load = 1 + M.fatigueTempo * (t.tempo - 2) + M.fatiguePress * (t.pressing - 2) + M.fatigueCounterPress * t.counterPress;
    for (let s = 0; s < SLOTS; s++) {
      const p = playerAt(ms, side, s);
      if (!p) continue;
      // Maç içi yorulma: dayanıklılık ve doğal kondisyon (V3).
      const stamina = p.attrs[A.stamina]! * M.attr.fitness[0]! + p.attrs[A.naturalFitness]! * M.attr.fitness[1]!;
      // Hareket talimatları: çok koşan, geri dönen ve basan oyuncu daha çok yorulur (talimatsız oyuncuda 1).
      const mv = t.slots[s]!.mv;
      const move = 1 + F[0]! * (mv[0]! - 1) + F[1]! * (mv[2]! - 1) + F[2]! * (mv[3]! - 1);
      const drain = M.fatigue * WORKLOAD[t.slots[s]!.pos]! * load * move * habitLoad(p.habits) * (1.45 - (stamina / 200) * 0.9);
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

function goal(ms: MatchState, shooter: number, kind: number): void {
  const side = ms.side;
  const opp = 1 - side;
  ms.score[side]!++;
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

  // Geri dönen oyuncular ceza sahası çevresini kalabalıklaştırır: şutun kalitesi düşer (penaltı hariç).
  const xg = Math.min(0.92, M.shotXg[kind]! * quality * (kind === SHOT.penalty ? 1 : 1 - dc.guard));
  const blockBase = M.shotBlock[kind]!;
  const onBase = M.shotOnTarget[kind]!;
  const zone = ms.band * 3 + ms.lane;
  const dsum = shield(ms, C, ms.since <= M.trans.window);
  const pressure = dsum[zone]! / (dsum[zone]! + tc.atkSum[zone]! + 1e-9);
  const pBlock = kind === SHOT.penalty ? 0 : blockBase * (0.55 + 0.9 * pressure);
  // Kaydedilen beklenen gol, bloğun gerçek olasılığını yansıtır.
  const recorded = (xg * (1 - pBlock)) / (1 - blockBase);
  T.stats.xg += recorded;
  if (D.broken > 0) {
    D.metric[MT.brokenShots]!++;
    D.metric[MT.brokenXg]! += recorded;
  }
  if (ms.verbose) noteXg(recorded);
  // Kaleci puanı için: bu fırsat o an kalede duran oyuncunun hesabına yazılır.
  const facing = D.xi[0]!;
  if (facing >= 0) ms.players[facing]!.c[CT.xgFaced]! += recorded;
  const skill =
    (kind === SHOT.long ? sk(tc, SK.long, shooter)
    : kind === SHOT.header ? sk(tc, SK.headA, shooter)
    : kind === SHOT.penalty ? sk(tc, SK.pen, shooter)
    : kind === SHOT.freeKick ? sk(tc, SK.setp, shooter)
    : sk(tc, SK.shot, shooter)) * clutch(ms, side, shooter, kind === SHOT.penalty);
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
  // Vuruş alışkanlığı (V3): plase vuruş isabeti artırır ama kaleciyi daha az zorlar, sert vuruş tersi.
  const shooterHabits = playerAt(ms, side, shooter)?.habits ?? [];
  const style = kind === SHOT.penalty || kind === SHOT.header ? null : has(shooterHabits, HB.placesShots) ? MH.place : has(shooterHabits, HB.powerShots) ? MH.power : null;
  const pOn = clampP(onBase + (M.shotAimSpread * (skill - 100)) / 100 + (style ? style[0]! : 0));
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
    : kind === SHOT.penalty ? sk(dc, SK.gkPen, keeper)
    : kind === SHOT.header ? sk(dc, SK.gkShot, keeper) * 0.7 + sk(dc, SK.gkAir, keeper) * 0.3
    : sk(dc, SK.gkShot, keeper);
  const pGoalOn = xg / ((1 - blockBase) * onBase);
  const chip = kind === SHOT.oneOnOne && has(shooterHabits, HB.chipsKeeper) ? chipFactor(playerAt(ms, side, shooter)!.attrs) : 1;
  const pGoal =
    kind === SHOT.penalty
      ? clampP(pGoalOn * (1 + M.penSaveSpread * (duel(skill, keeperSkill) - 0.5) * 2))
      : clampP(pGoalOn * (1 + M.shotGoalSpread * (duel(skill + M.shotSkillOffset, keeperSkill) - 0.5) * 2) * (style ? style[1]! : 1) * chip);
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
  // Yumruklayan kaleci (V3 alışkanlığı) topa daha sık çıkar ama topu tutmak yerine çoğu kez uzaklaştırır.
  const puncher = D.xi[0]! >= 0 && has(ms.players[D.xi[0]!]!.habits, HB.punchesBall);
  if (rng.float() < M.keeperClaim * (1 + (keeperAir - 100) / 150) * (puncher ? MH.punch[0]! : 1)) {
    if (ms.verbose) {
      emit(ms, EV.claim, opp, idAt(ms, opp, 0), idAt(ms, side, deliverer));
      traceClaim(ms);
    }
    if (puncher && rng.float() < MH.punch[1]!) {
      // Uzaklaştırılan top: ikinci topu hücum eden takım ceza sahası önünde kapar ya da savunma orta sahaya taşır.
      if (rng.float() < M.secondBall) {
        const lane = rng.int(0, 2);
        setBall(ms, side, 4, lane, Math.max(0, pick(rng, tc.atkW, 12 + lane, tc.atkSum[12 + lane]!, 0)));
      } else turnover(ms, Math.max(0, pick(rng, dc.defW, 13, dc.defSum[13]!, 0)), 3, 1);
      return;
    }
    keeperBall(ms);
    return;
  }
  const target = pickBox(rng, tc, deliverer, tc.target);
  const marker = pick(rng, dc.defW, 16, dc.defSum[16]!, 0);
  if (ms.verbose) traceDuel(ms, target, marker);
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
  const taker = bestSlot(ms, side, tc, SK.corn, T.tactic.corners);
  ms.band = 5;
  ms.lane = rng.float() < 0.5 ? 0 : 2;
  emit(ms, EV.corner, side, idAt(ms, side, taker), -1);
  spend(ms, M.time.corner, 0.6);
  count(ms, side, taker, CT.pass);
  T.stats.passes++;
  const r = rng.float();
  const chance = M.cornerChance * (1 + (sk(tc, SK.corn, taker) - 100) / 300) * (T.drill === 6 ? M.drillSetPiece : 1);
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
  const taker = bestSlot(ms, side, C[side]!, SK.pen, T.tactic.pens);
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
  // Mizaç ve sportmenlik (V3): düşük sportmenlik kart riskini artırır, yüksek olan azaltır (ortası 11).
  const temper = offender ? (11 - offender.temperament) / 100 + M.attr.sport * (11 - offender.sport) : 0;
  const pRed = lastMan ? M.redLastMan : M.red;
  // Hakemle tartışan oyuncu (V3 alışkanlığı): sportmenliği düştükçe karta daha yakın.
  const argue = offender && has(offender.habits, HB.arguesWithReferee) ? MH.argue * (1 + (11 - offender.sport) / 10) : 0;
  const pYellow = M.yellow + (danger ? M.yellowDanger : 0) + temper + argue + (lastMan ? 0.3 : 0);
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
  // Savunan takımın varlığı: az önce top kaybettiyse ileride yakalananlar, presi kırıldıysa basanlar eksiktir.
  const dsum = shield(ms, C, since < M.trans.window);
  const pressure = dsum[zone]! / (dsum[zone]! + tc.atkSum[zone]! + 1e-9);
  // Pas riski ayarı (2 = etkisiz): güvenli oyunda ileri pas, ara pası ve uzak şut azalır, isabet artar.
  const R = M.riskDial;
  const rk: number = tt.risk === 1 ? 0 : tt.risk === 3 ? 1 : -1;
  const metric = T.metric;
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
      metric[MT.passTry]!++;
      metric[MT.riskyPass]!++;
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
  const wThru =
    base[3]! * tc.through[carrier]! * (1 + 0.15 * (tt.mentality - 3)) * (breaking ? M.counterThrough : 1) * (rk < 0 ? 1 : R.through[rk]!) *
    (breaking && tt.outlet === 1 ? R.outletRun : 1) * pull;
  const wCross = base[4]! * (lane !== 1 ? tc.cross[carrier]! : 0.12) * (1 + M.widthCross * (tt.width - 2)) * pull;
  const wShot = base[5]! * tc.shoot[carrier]! * tc.far[carrier]! * (lane === 1 ? 1 : 0.35) * (rk < 0 ? 1 : R.longShot[rk]!);
  let r = rng.float() * (wPass + wLong + wDrib + wThru + wCross + wShot);

  // ---- Kısa pas
  if ((r -= wPass) < 0) {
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
      const sw = tt.focus === 0 ? M.laneSwitch : (tt.focus === 1) === toWide ? 2 * M.laneSwitch - M.laneFocus : M.laneFocus;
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
    const marker = pick(rng, dc.defW, tz, dc.defSum[tz]!, 0);
    const targetPressure = dsum[tz]! / (dsum[tz]! + tc.atkSum[tz]! + 1e-9);
    const a = sk(tc, SK.pass, carrier) * 0.6 + sk(tc, SK.recv, recv) * 0.4;
    const p = clampP(
      basePass + spread * (duel(a, sk(dc, SK.intc, marker)) - 0.5) * 2 - M.pressEffect * (targetPressure - 0.5) -
        M.tempoRisk * (tt.tempo - 2) +
        // Kontrada ileri pas: rakip ne kadar öndeyse arkasında o kadar boşluk var.
        (breaking && tb > band ? M.counterPass + M.counterLine * (dt.defLine - 2) + M.counterLine * (dt.mentality - 3) * 0.5 : 0) -
        (hounded ? M.counterPressPass : 0) +
        // Geniş savunma merkezi açar, dar savunma kanadı bırakır.
        M.widthDefence * (dt.width - 2) * (tl === 1 ? 1 : -1) +
        guardShift(dt, tl, tb) +
        (rk < 0 ? 0 : R.pass[rk]!) -
        // Geri dönenler ceza sahasını ve önünü (orta koridor) kapatır.
        (tb === 5 || (tb === 4 && tl === 1) ? M.move.guardPass * dc.guard : 0),
    );
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    metric[MT.passTry]!++;
    // Riskli pas: son iki dilime ileri pas (uzun top, ara pası ve orta ayrıca sayılır). Güvenli pas: yana ve geriye.
    if (tb > band) {
      if (tb >= 4) metric[MT.riskyPass]!++;
    } else metric[MT.safePass]!++;
    spend(ms, M.time.pass * tempo);
    if (rng.float() < p) {
      count(ms, side, carrier, CT.passOk);
      T.stats.passOk++;
      ms.band = tb;
      ms.lane = tl;
      ms.assist = carrier;
      ms.carrier = recv;
      ms.via = tb === 5 ? 1 : 0;
      if (tb === 5 && band === 4) entry(ms, recv, carrier, ENTRY.pass, tl, band, lane, marker);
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
    const wideLeft = tt.flank === 1 ? M.flankLong : tt.flank === 2 ? 0.5 - M.flankLong : 0.25;
    const tl = rl < wideLeft ? 0 : rl < wideLeft + 0.5 ? 1 : 2;
    const tz = tb * 3 + tl;
    let recv = pick(rng, tc.atkW, tz, tc.atkSum[tz]!, carrier, tc.target);
    if (recv < 0) recv = anyOutfield(T, carrier);
    const marker = pick(rng, dc.defW, tz, dc.defSum[tz]!, 0);
    const a = sk(tc, SK.lpass, carrier) * 0.4 + sk(tc, SK.headA, recv) * 0.6;
    const p = clampP(M.longBase + M.longSpread * (duel(a, sk(dc, SK.headD, marker)) - 0.5) * 2);
    count(ms, side, carrier, CT.pass);
    count(ms, side, recv, CT.aerial);
    count(ms, opp, marker, CT.aerial);
    T.stats.passes++;
    T.longs++;
    metric[MT.passTry]!++;
    metric[MT.riskyPass]!++;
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
      // Sırtı dönük forvet topu tuttu: koşanlar yetişir, kontra penceresi uzar.
      if (toFeet) ms.since = Math.max(0, ms.since - R.outletHold);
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
    metric[MT.passTry]!++;
    metric[MT.riskyPass]!++;
    metric[MT.boxRun]!++;
    spend(ms, M.time.through * tempo);
    const edge = (sk(tc, SK.run, recv) - sk(dc, SK.cover, marker)) / 1000;
    if (rng.float() < M.offsideBase + M.offsideLine * (dt.defLine - 2) + M.trapOffside * dt.offsideTrap - edge) {
      T.stats.offsides++;
      ms.band = 5;
      ms.lane = 1;
      emit(ms, EV.offside, side, idAt(ms, side, recv), -1);
      if (ms.verbose) traceOffside(ms, recv);
      spend(ms, M.time.offside, 0.5);
      turnover(ms, marker, 5, 1, false);
      return;
    }
    const a = sk(tc, SK.thru, carrier) * 0.5 + sk(tc, SK.run, recv) * 0.5;
    // Tuzağı aşan koşu savunmayı arkada yakalar; kontrada da savunma dengesizdir.
    const p = clampP(
      M.throughBase + M.throughSpread * (duel(a, sk(dc, SK.cover, marker)) - 0.5) * 2 + M.trapBeaten * dt.offsideTrap +
        (breaking ? M.counterPass : 0) + guardShift(dt, lane, band) -
        // Kaleden çıkış: arkaya atılan topa erken çıkan kaleci (V3; ortalama kalecide etkisiz).
        (ms.teams[opp]!.xi[0]! >= 0 ? (M.attr.sweep * (sk(dc, SK.gkOut, 0) - 100)) / 100 : 0),
    );
    if (rng.float() < p) {
      count(ms, side, carrier, CT.passOk);
      T.stats.passOk++;
      ms.band = 5;
      ms.lane = 1;
      ms.assist = carrier;
      ms.carrier = recv;
      entry(ms, recv, carrier, ENTRY.through, lane, band, lane, marker);
      // Son adam faulü: kırmızı kart ve penaltı riski.
      if (marker >= 0 && rng.float() < 0.05 * aggression(marker)) foul(ms, rng, C, marker, recv, true);
      else shot(ms, rng, C, SHOT.oneOnOne, recv, 1);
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
    return;
  }

  // ---- Orta
  if (r < wCross) {
    const closer = pick(rng, dc.defW, zone, dc.defSum[zone]!, 0);
    count(ms, side, carrier, CT.pass);
    T.stats.passes++;
    metric[MT.passTry]!++;
    metric[MT.riskyPass]!++;
    metric[MT.boxRun]!++;
    spend(ms, M.time.cross * tempo);
    // Ceza sahasındaki sayı üstünlüğü: içeride bekleyen hücumcular ortayı karşılar, kalabalık savunma uzaklaştırır.
    const inBox = tc.atkSum[16]! / (tc.atkSum[16]! + dsum[16]! + 1e-9);
    const p = clampP(
      M.crossBase + M.crossSpread * (duel(sk(tc, SK.cross, carrier), sk(dc, SK.intc, closer)) - 0.5) * 2 + guardShift(dt, lane, band) +
        M.move.boxPresence * (inBox - M.move.boxPresenceMid),
    );
    if (rng.float() < p) {
      entry(ms, carrier, -1, ENTRY.cross, lane, band, lane, closer);
      aerialInBox(ms, rng, C, carrier, 0);
    }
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
  // Sarı kartlı savunmacı ikinci sarıdan çekinir, müdahaleye tam giremez.
  const booked = (playerAt(ms, opp, marker)?.yellow ?? 0) > 0;
  const p = clampP(
    M.dribbleBase + M.dribbleSpread * (duel(sk(tc, SK.drib, carrier), sk(dc, SK.tack, marker) * (booked ? M.cautionedTackle : 1)) - 0.5) * 2 -
      M.pressEffect * (pressure - 0.5) + guardShift(ms.teams[opp]!.tactic, lane, band),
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
      } else if (second && ms.tieAgg.length === 2 && ms.score[0]! + ms.tieAgg[0]! === ms.score[1]! + ms.tieAgg[1]!) {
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
