/**
 * Oyun planı deneyleri için ortak yardımcılar (yalnızca testler ve ölçüm betiği `tests/lab/plans.lab.ts` kullanır).
 *
 * Eşleştirilmiş deney: dünya bir kez kurulur; her koşu aynı dünyanın kopyasında, aynı kadroyla, aynı başlangıç
 * kondisyonuyla ve aynı rakibe karşı oynanır. Değişen yalnızca maçın rastgelelik tohumu ve kullanıcının takımının
 * planıdır; bir tohumun bütün planlarda aynı olması karşılaştırmayı eşleştirir. "Sabit rakip" kipinde iki tarafta da
 * maç içi karar yoktur (değişiklik ve tepki yok); "normal" kipte rakip hoca tepki verir, kullanıcının tarafında
 * yardımcı yalnızca oyuncu değiştirir (plana dokunmaz).
 */
import { isPlaying } from './match/clock';
import { stepMatch } from './match/engine';
import type { MatchState } from './match/types';
import { MT, MT_COUNT } from './match/types';
import type { Fixture, GameState } from './model/state';
import { setupMatch } from './sim/matchday';
import { createGame } from './sim/newGame';
import { autoPickUserLineup } from './sim/userMatch';
import { applyPlan } from './tactics/plans';
import { changeFormation } from './tactics/tactic';

export interface LabOptions {
  variant?: number;
  mirror?: number;
  outlet?: number;
  /** Rakip hoca tepki versin mi (varsayılan: hayır = sabit rakip). */
  adapt?: boolean;
  verbose?: boolean;
  /** Maç kurulmadan önce kullanıcının taktiğinde yapılacak ek değişiklik. */
  tweak?: (state: GameState) => void;
}

export interface Lab {
  g: GameState;
  ms: MatchState;
  /** Kullanıcının tarafı (0 ev sahibi, 1 deplasman). */
  side: number;
  fixture: Fixture;
}

/** Deney dünyası: verilen kulüple yeni oyun (kopyalanarak kullanılır). */
export function labWorld(seed: string, club: number): GameState {
  return createGame({ seed, managerName: 'Test Menajer', clubId: club });
}

/** Kullanıcının ilk `n` lig maçı (fikstür kimlikleri, sırasıyla; rakipler deneyin sabit rakipleridir). */
export function labFixtures(world: GameState, n: number): number[] {
  const id = world.user.clubId;
  return world.fixtures.filter((f) => f.comp >= 0 && f.cup < 0 && (f.home === id || f.away === id)).slice(0, n).map((f) => f.id);
}

/**
 * Dünyanın kopyasında kullanıcının `fixture` maçını kurar: takım verilen diziliş, varyant ve planla çıkar
 * (plan < 0 ise taktiğin planına dokunulmaz), maçın rastgelelik tohumu `matchSeed`.
 */
export function labMatch(world: GameState, fixture: number, matchSeed: string, formation: number, plan: number, options: LabOptions = {}): Lab {
  const g = JSON.parse(JSON.stringify(world)) as GameState;
  g.meta.seed = matchSeed;
  const id = g.user.clubId;
  const tactic = g.clubs[id]!.tactic;
  changeFormation(tactic, formation, options.variant ?? 0);
  autoPickUserLineup(g);
  if (plan >= 0) {
    applyPlan(tactic, plan, {
      force: true,
      ...(options.mirror === undefined ? {} : { mirror: options.mirror }),
      ...(options.outlet === undefined ? {} : { outlet: options.outlet }),
    });
  }
  options.tweak?.(g);
  const fx = g.fixtures.find((f) => f.id === fixture)!;
  const adapt = options.adapt === true;
  const ms = setupMatch(g, fx, options.verbose === true, [adapt, adapt]);
  return { g, ms, side: fx.home === id ? 0 : 1, fixture: fx };
}

/** Kısa yol: tek tohumlu dünya, ilk lig maçı. */
export function planLab(seed: string, formation: number, plan: number, options: LabOptions & { club?: number } = {}): Lab {
  const world = labWorld(seed, options.club ?? 0);
  return labMatch(world, labFixtures(world, 1)[0]!, world.meta.seed, formation, plan, options);
}

/** Bir maçtan (ya da maç kesitinden) okunan plan ölçümleri; hepsi `side` takımının bakışıyla. */
export interface PlanSample {
  goals: number;
  against: number;
  points: number;
  shots: number;
  shotsAgainst: number;
  xg: number;
  xgAgainst: number;
  /** Topa sahip olma payı (0..1) ve topun oyunda olduğu süre (sn). */
  poss: number;
  inPlay: number;
  boxEntries: number;
  boxRuns: number;
  /** Rakibin ceza sahasına girişi, merkezden (orta koridordan ceza sahasına) tehlikeli girişi ve ceza sahası önüne gelişi. */
  boxAgainst: number;
  centralAgainst: number;
  zone14Against: number;
  /** Karşı preste hemen geri kazanılan top. */
  regains: number;
  /** Top kazanılan ortalama dilim (savunma yüksekliği; 0 kendi ceza sahası … 5 rakip ceza sahası). */
  winHeight: number;
  highWins: number;
  riskyShare: number;
  safeShare: number;
  passes: number;
  /** Top kazanıldıktan sonraki ilk saniyelerde kat edilen dilim (top kazanma başına) ve o sürede ceza sahasına giriş. */
  breakGain: number;
  breakBox: number;
  /** Rakibin top kazandıktan sonraki ilerlemesi (karşı presin etkisi). */
  breakGainAgainst: number;
  pressBroken: number;
  brokenShots: number;
  brokenXg: number;
  /** Top kaybında ileride yakalanan oyuncu (top kaybı başına). */
  caught: number;
  /** Sahadaki oyuncuların ortalama kondisyonu (sonda) ve ölçülen süredeki kayıp. */
  cond: number;
  condLoss: number;
}

/** Sahadaki oyuncuların ortalama kondisyonu. */
export function meanCond(ms: MatchState, side: number): number {
  let sum = 0;
  let n = 0;
  for (const index of ms.teams[side]!.xi) {
    if (index < 0) continue;
    sum += ms.players[index]!.cond;
    n++;
  }
  return n > 0 ? sum / n : 0;
}

/** Ölçümlerin anlık kopyası (bir maç kesitinin farkını almak için). */
export interface LabMark {
  metric: number[][];
  stats: number[][];
  score: number[];
}

function statsOf(ms: MatchState, side: number): number[] {
  const s = ms.teams[side]!.stats;
  return [s.shots, s.xg, s.poss];
}

export function markOf(ms: MatchState): LabMark {
  return {
    metric: [[...ms.teams[0]!.metric], [...ms.teams[1]!.metric]],
    stats: [statsOf(ms, 0), statsOf(ms, 1)],
    score: [ms.score[0]!, ms.score[1]!],
  };
}

const ZERO_MARK: LabMark = {
  metric: [new Array<number>(MT_COUNT).fill(0), new Array<number>(MT_COUNT).fill(0)],
  stats: [[0, 0, 0], [0, 0, 0]],
  score: [0, 0],
};

/** Plan ölçümleri: maçın tamamı (`from` verilmezse) ya da `from` kesitinden bu yana. */
export function samplePlan(ms: MatchState, side: number, condAtStart: number, from: LabMark = ZERO_MARK): PlanSample {
  const o = 1 - side;
  const m = ms.teams[side]!.metric.map((v, i) => v - from.metric[side]![i]!);
  const d = ms.teams[o]!.metric.map((v, i) => v - from.metric[o]![i]!);
  const now = [statsOf(ms, 0), statsOf(ms, 1)];
  const st = (s: number, k: number): number => now[s]![k]! - from.stats[s]![k]!;
  const goals = ms.score[side]! - from.score[side]!;
  const against = ms.score[o]! - from.score[o]!;
  const poss = st(side, 2) + st(o, 2);
  const cond = meanCond(ms, side);
  const per = (a: number, b: number): number => (b > 0 ? a / b : 0);
  return {
    goals,
    against,
    points: goals > against ? 3 : goals === against ? 1 : 0,
    shots: st(side, 0),
    shotsAgainst: st(o, 0),
    xg: st(side, 1),
    xgAgainst: st(o, 1),
    poss: poss > 0 ? st(side, 2) / poss : 0.5,
    inPlay: poss,
    boxEntries: m[MT.boxEntry]!,
    boxRuns: m[MT.boxRun]!,
    boxAgainst: d[MT.boxEntry]!,
    centralAgainst: d[MT.centralEntry]!,
    zone14Against: d[MT.zone14]!,
    regains: m[MT.regain]!,
    winHeight: per(m[MT.winBand]!, m[MT.wins]!),
    highWins: m[MT.highWin]!,
    riskyShare: per(m[MT.riskyPass]!, m[MT.passTry]!),
    safeShare: per(m[MT.safePass]!, m[MT.passTry]!),
    passes: m[MT.passTry]!,
    breakGain: per(m[MT.breakGain]!, m[MT.breakN]!),
    breakBox: m[MT.breakBox]!,
    breakGainAgainst: per(d[MT.breakGain]!, d[MT.breakN]!),
    pressBroken: m[MT.pressBroken]!,
    brokenShots: m[MT.brokenShots]!,
    brokenXg: m[MT.brokenXg]!,
    caught: per(m[MT.caught]!, d[MT.wins]!),
    cond,
    condLoss: condAtStart - cond,
  };
}

export const SAMPLE_KEYS: readonly (keyof PlanSample)[] = [
  'goals', 'against', 'points', 'shots', 'shotsAgainst', 'xg', 'xgAgainst', 'poss', 'inPlay', 'boxEntries', 'boxRuns', 'boxAgainst',
  'centralAgainst', 'zone14Against', 'regains', 'winHeight', 'highWins', 'riskyShare', 'safeShare', 'passes', 'breakGain', 'breakBox', 'breakGainAgainst', 'pressBroken',
  'brokenShots', 'brokenXg', 'caught', 'cond', 'condLoss',
];

/** Örneklerin alan alan ortalaması. */
export function meanSample(samples: readonly PlanSample[]): PlanSample {
  const out = {} as Record<keyof PlanSample, number>;
  for (const key of SAMPLE_KEYS) {
    let sum = 0;
    for (const s of samples) sum += s[key];
    out[key] = samples.length > 0 ? sum / samples.length : 0;
  }
  return out;
}

/**
 * Maçı `untilSec`e (maç saati) kadar küçük adımlarla oynatır ve `side` takımında topu kimin nerede aldığını
 * sayar: `grid[mevki * 6 + dilim]` (taşıyan ya da dilim her değiştiğinde bir sayım). Adım büyüklüğü motorun
 * sonucunu değiştirmez (bkz. plans.test.ts); yalnızca gözlem sıklığıdır. Devre aralarını kendisi geçer.
 */
export function stepSampled(ms: MatchState, untilSec: number, side: number, grid: number[]): void {
  let last = -1;
  for (let guard = 0; guard < 20000 && ms.period !== 4; guard++) {
    const before = ms.sec;
    const period = ms.period;
    if (ms.sec >= untilSec && isPlaying(period)) break;
    stepMatch(ms, Math.min(untilSec, ms.sec + 2));
    if (ms.side === side && ms.carrier >= 0) {
      const key = ms.carrier * 6 + ms.band;
      if (key !== last) grid[key] = (grid[key] ?? 0) + 1;
      last = key;
    } else last = -1;
    if (ms.sec === before && ms.period === period) break;
  }
}
