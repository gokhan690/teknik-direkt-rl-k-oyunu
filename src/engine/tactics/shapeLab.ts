/**
 * Diziliş ve varyant deneyleri için ölçüm düzeneği (yalnızca testler kullanır; bkz. tests/veri/dizilis-davranis.test.ts).
 *
 * Eşleştirilmiş deney: dünya bir kez kurulur; her koşul (diziliş, varyant, plan) aynı dünyanın kopyasında, aynı
 * kadro havuzuyla, aynı rakiplere karşı ve aynı maç tohumlarıyla oynanır. İki tarafta da maç içi karar yoktur
 * (oyuncu değişikliği ve hoca tepkisi kapalı): ölçülen fark yalnızca kullanıcının takımının şeklinden gelir.
 *
 * Ölçümler motorun maç sırasında gerçekten tuttuğu kayıtlardan okunur: plan ölçümleri (`MT`), takım istatistikleri,
 * oyuncu sayaçları (`CT`; mevkiye göre toplanır) ve topun kimde, hangi dilim ve koridorda olduğu (maç iki saniyelik
 * adımlarla oynatılıp gözlenir; adım büyüklüğü sonucu değiştirmez, bkz. planLab.test.ts). Hiçbir ölçüm skordan ya da
 * plan adından türetilmez; düzenek motora sayaç eklemez, rastgele sayı tüketmez.
 *
 * İki kip:
 *  - `measureShape`: koşul başına toplamlar (mevki başına dokunuş, dilim, koridor; adım adım gözlem).
 *  - `pairedRows` + `pairedDiff`: maç başına satırlar ve eşleştirilmiş fark. İki koşulun i. maçı aynı fikstür ve aynı
 *    tohumla oynanır; fark maç maç alınır, ortalama farkın %95 güven aralığı bu farkların dağılımından çıkar
 *    (normal yaklaşım, 1,96 × standart hata). Maçlar tek seferde oynatılır (gözlem adımı yok), olay kaydı açıktır
 *    (ortalar olaylardan sayılır; olay kaydı sonucu değiştirmez, bkz. dizilis-davranis.test.ts).
 */
import { playToEnd, stepMatch } from '../match/engine';
import { CT, ENTRY, EV, MT, MT_COUNT, type MatchState } from '../match/types';
import { P } from '../model/attrs';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { autoPickUserLineup } from '../sim/userMatch';
import { layoutOf } from './formations';
import { applyPlan } from './plans';
import { changeFormation } from './tactic';

/** Mevki öbekleri: stoper, kanat savunmacısı (bek / kanat beki), ön libero, merkez, kenar orta saha, kanat, 10 numara, forvet. */
export const GROUP = { cb: 0, wd: 1, dm: 2, cm: 3, wm: 4, w: 5, am: 6, st: 7 } as const;
export const GROUP_COUNT = 8;
const GROUP_OF: readonly number[] = (() => {
  const out = new Array<number>(14).fill(-1);
  out[P.DC] = GROUP.cb;
  out[P.DL] = out[P.DR] = out[P.WBL] = out[P.WBR] = GROUP.wd;
  out[P.DM] = GROUP.dm;
  out[P.MC] = GROUP.cm;
  out[P.ML] = out[P.MR] = GROUP.wm;
  out[P.AML] = out[P.AMR] = GROUP.w;
  out[P.AMC] = GROUP.am;
  out[P.ST] = GROUP.st;
  return out;
})();

/** Mevki (ya da öbek) başına toplanan sayımlar; hepsi ölçülen maçların toplamıdır. */
export interface Tally {
  /** Topu aldığı an sayısı (taşıyan, dilim ya da koridor her değiştiğinde bir sayım). */
  touch: number;
  /** Dokunuşların dilim toplamı (ortalama yükseklik = band / touch; 0 kendi ceza sahası … 5 rakip ceza sahası). */
  band: number;
  /** Orta koridordaki dokunuş. */
  central: number;
  /** Son üçte birdeki (dilim 4–5) dokunuş ve bunların kanat koridorlarında olanı. */
  final3: number;
  final3Wide: number;
  /** Rakip ceza sahasındaki (dilim 5) dokunuş. */
  box: number;
  shots: number;
  key: number;
  drib: number;
  /** Top kapma + pas arası. */
  def: number;
  pass: number;
}

const TALLY_KEYS: readonly (keyof Tally)[] = ['touch', 'band', 'central', 'final3', 'final3Wide', 'box', 'shots', 'key', 'drib', 'def', 'pass'];
const emptyTally = (): Tally => ({ touch: 0, band: 0, central: 0, final3: 0, final3Wide: 0, box: 0, shots: 0, key: 0, drib: 0, def: 0, pass: 0 });

export interface ShapeStats {
  formation: number;
  variant: number;
  plan: number;
  /** Ölçülen maç sayısı. */
  n: number;
  /** Mevki indeksine göre (0 kaleci). */
  slots: Tally[];
  /** Kullanıcının ve rakibin plan ölçümleri (MT indeksleri; toplam). */
  metric: number[];
  against: number[];
  /** Takım istatistikleri (toplam). */
  shots: number;
  passes: number;
  longs: number;
  offsides: number;
  /** Rakibin yakalandığı ofsayt (kendi hattının yüksekliği). */
  trapped: number;
  corners: number;
  /** Topa sahip olma süresi (sn): kendi ve rakip. */
  poss: number;
  possAgainst: number;
  /** Maç skorlarının dizisi (belirlenimcilik denetimi için): "ev-deplasman" sırasıyla. */
  scores: string;
}

export interface ShapeWorld {
  world: GameState;
  /** Kullanıcının ilk lig maçları (deneyin sabit rakipleri). */
  fixtures: number[];
}

/** Deney dünyası ve kullanıcının ilk `fixtures` lig maçı. */
export function shapeWorld(seed: string, club: number, fixtures: number): ShapeWorld {
  const world = createGame({ seed, managerName: 'Test Menajer', clubId: club });
  const id = world.user.clubId;
  const list = world.fixtures.filter((f) => f.comp >= 0 && f.cup < 0 && (f.home === id || f.away === id)).slice(0, fixtures).map((f) => f.id);
  return { world, fixtures: list };
}

/** Dünyanın kopyası: kullanıcının takımı verilen diziliş, varyant ve planla (ayna kapalı), en iyi 11'iyle kurulmuş. */
export function shapeState(lab: ShapeWorld, formation: number, variant: number, plan: number): GameState {
  const g = JSON.parse(JSON.stringify(lab.world)) as GameState;
  const tactic = g.clubs[g.user.clubId]!.tactic;
  changeFormation(tactic, formation, variant);
  autoPickUserLineup(g);
  applyPlan(tactic, plan, { force: true, mirror: 0 });
  return g;
}

/** Deney maçının tohumu: yalnızca fikstüre ve sıra numarasına bağlıdır (koşullar arasında eşleştirme). */
export function shapeSeed(fixture: number, index: number): string {
  return `sekil-${fixture}-${index}`;
}

/**
 * Kullanıcının takımını verilen diziliş, varyant ve planla her sabit rakibe karşı `seeds` kez oynatır ve ölçümleri
 * toplar. İki koşulun aynı sıradaki maçı aynı zar akışıyla başlar (eşleştirme).
 */
export function measureShape(lab: ShapeWorld, formation: number, variant: number, plan: number, seeds: number): ShapeStats {
  return observeShape(lab, formation, variant, plan, seeds, false)[0]!;
}

/**
 * `measureShape` ile aynı maçlar, aynı sırayla (fikstür fikstür, her fikstürde tohum tohum), ama maç başına ayrı
 * sayımlar (her öğede `n` = 1). Adım adım gözlenen ölçülerin eşleştirilmiş farkı için: iki koşulun i. öğesi aynı
 * rakip ve aynı tohumla oynanmıştır.
 */
export function measureShapeRuns(lab: ShapeWorld, formation: number, variant: number, plan: number, seeds: number): ShapeStats[] {
  return observeShape(lab, formation, variant, plan, seeds, true);
}

function observeShape(lab: ShapeWorld, formation: number, variant: number, plan: number, seeds: number, each: boolean): ShapeStats[] {
  const g = shapeState(lab, formation, variant, plan);
  const id = g.user.clubId;
  const fresh = (): ShapeStats => ({
    formation, variant, plan, n: 0, slots: Array.from({ length: 11 }, emptyTally),
    metric: new Array<number>(MT_COUNT).fill(0), against: new Array<number>(MT_COUNT).fill(0),
    shots: 0, passes: 0, longs: 0, offsides: 0, trapped: 0, corners: 0, poss: 0, possAgainst: 0, scores: '',
  });
  const runs: ShapeStats[] = [];
  let out = fresh();
  const scores: string[] = [];
  for (const fixtureId of lab.fixtures) {
    const fixture = g.fixtures.find((f) => f.id === fixtureId)!;
    const side = fixture.home === id ? 0 : 1;
    for (let s = 0; s < seeds; s++) {
      if (each) out = fresh();
      g.meta.seed = shapeSeed(fixtureId, s);
      const ms = setupMatch(g, fixture, false, [false, false]);
      let last = -1;
      for (let guard = 0; guard < 40000 && ms.period !== 4; guard++) {
        stepMatch(ms, ms.sec + 2);
        if (ms.side !== side || ms.carrier <= 0) {
          last = -1;
          continue;
        }
        const key = (ms.carrier * 6 + ms.band) * 3 + ms.lane;
        if (key !== last) {
          const t = out.slots[ms.carrier]!;
          t.touch++;
          t.band += ms.band;
          if (ms.lane === 1) t.central++;
          if (ms.band >= 4) {
            t.final3++;
            if (ms.lane !== 1) t.final3Wide++;
          }
          if (ms.band === 5) t.box++;
        }
        last = key;
      }
      for (const p of ms.players) {
        if (p.side !== side || p.slot < 0) continue;
        const t = out.slots[p.slot]!;
        t.shots += p.c[CT.shot]!;
        t.key += p.c[CT.key]!;
        t.drib += p.c[CT.drib]!;
        t.def += p.c[CT.tackle]! + p.c[CT.intercept]!;
        t.pass += p.c[CT.pass]!;
      }
      const T = ms.teams[side]!;
      const O = ms.teams[1 - side]!;
      for (let i = 0; i < MT_COUNT; i++) {
        out.metric[i]! += T.metric[i]!;
        out.against[i]! += O.metric[i]!;
      }
      out.shots += T.stats.shots;
      out.passes += T.stats.passes;
      out.longs += T.longs;
      out.offsides += T.stats.offsides;
      out.trapped += O.stats.offsides;
      out.corners += T.stats.corners;
      out.poss += T.stats.poss;
      out.possAgainst += O.stats.poss;
      scores.push(`${ms.score[0]}-${ms.score[1]}`);
      out.n++;
      if (each) {
        out.scores = scores.pop()!;
        runs.push(out);
      }
    }
  }
  if (each) return runs;
  out.scores = scores.join(' ');
  return [out];
}

/** Verilen mevkilerin toplamı. */
export function tallyOf(stats: ShapeStats, slots: readonly number[]): Tally {
  const out = emptyTally();
  for (const slot of slots) for (const key of TALLY_KEYS) out[key] += stats.slots[slot]![key];
  return out;
}

/** Mevki öbeklerinin toplamı (o öbeklerde oyuncu yoksa sıfırlar). */
export function groupTally(stats: ShapeStats, groups: readonly number[]): Tally {
  const layout = layoutOf(stats);
  const slots: number[] = [];
  for (let i = 1; i < 11; i++) if (groups.includes(GROUP_OF[layout[i]!.pos]!)) slots.push(i);
  return tallyOf(stats, slots);
}

/** Saha oyuncularının toplamı. */
export function teamTally(stats: ShapeStats): Tally {
  return tallyOf(stats, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
}

/** Güvenli bölme. */
export function ratio(a: number, b: number): number {
  return b > 0 ? a / b : 0;
}

// ---------------------------------------------------------------------------------------------
// Maç başına satırlar ve eşleştirilmiş fark

/**
 * Maç başına ölçüler (kullanıcının takımı; `ROW` indeksleri). Hepsi motorun maç sırasında tuttuğu kayıtlardandır:
 * plan ölçümleri (`MT`), takım istatistikleri, oyuncu sayaçları (`CT`; mevki öbeğine göre) ve olay kaydı (orta).
 * Oran ölçüleri (pay / payda) maç içinde hesaplanır; paydası sıfır olan maçta 0 yazılır.
 */
export const ROW = {
  shots: 0, oppShots: 1, longs: 2, passes: 3, poss: 4,
  /** Ceza sahasına giriş: toplam, orta koridordan, kanatlardan ve orta (olay kaydından). */
  boxEntry: 5, centralEntry: 6, wideEntry: 7, cross: 8,
  boxRun: 9, zone14: 10,
  /** Top kazanma: sayısı, ortalama dilimi, rakip yarıda kazanılan, karşı preste geri kazanılan. */
  wins: 11, winHeight: 12, highWin: 13, regain: 14,
  /** Kendi presinin kırılması; top kaybında ileride yakalanan oyuncu payı (top kaybı başına). */
  pressBroken: 15, caught: 16,
  /** Pas payları: güvenli kısa pas, riskli pas. */
  safeShare: 17, riskyShare: 18,
  /** Top kazanınca ilk eylemlerde kat edilen dilim (kazanma başına) ve kontra penceresinde ceza sahasına giriş. */
  breakGain: 19, breakBox: 20,
  /** Savunma arkasına koşu (ara pası hedefi), topu arkada alma, ceza sahasında pas alma (CT toplamları). */
  run: 21, runOk: 22, boxRecv: 23,
  /** Şutların mevki öbeklerine payı: forvet, 10 numara, kanat (AML/AMR), bek / kanat beki. */
  stShotShare: 24, amShotShare: 25, wingShotShare: 26, wdShotShare: 27,
  /** Bek / kanat beklerinin ceza sahasında pas alması. */
  wdBoxRecv: 28,
  /** Ön hattın (ST/AMC/AML/AMR) top kapma + pas arası; rakibin ofsayta düşmesi (hat yüksekliği). */
  frontDef: 29, trapped: 30,
  /** Kendi ofsaytı. */
  offsides: 31,
  /** Maç sonunda sahadaki oyuncuların ortalama kondisyonu (pres ve koşu bedeli). */
  cond: 32,
  /** Rakibin ceza sahasına girişi: orta koridordan ve kanatlardan (bloğun sıkılığı). */
  oppCentral: 33, oppWide: 34,
} as const;
export const ROW_COUNT = 35;
export const ROW_KEYS = Object.keys(ROW) as (keyof typeof ROW)[];

/** Bitmiş maçtan kullanıcının tarafının satırı. */
export function matchRow(ms: MatchState, side: number): number[] {
  const out = new Array<number>(ROW_COUNT).fill(0);
  const T = ms.teams[side]!;
  const O = ms.teams[1 - side]!;
  const m = T.metric;
  const r = ratio;
  out[ROW.shots] = T.stats.shots;
  out[ROW.oppShots] = O.stats.shots;
  out[ROW.longs] = T.longs;
  out[ROW.passes] = T.stats.passes;
  out[ROW.poss] = r(T.stats.poss, T.stats.poss + O.stats.poss);
  out[ROW.boxEntry] = m[MT.boxEntry]!;
  out[ROW.centralEntry] = m[MT.centralEntry]!;
  out[ROW.wideEntry] = m[MT.boxEntry]! - m[MT.centralEntry]!;
  let cross = 0;
  for (const e of ms.events) if (e.t === EV.entry && e.s === side && e.x === ENTRY.cross) cross++;
  out[ROW.cross] = cross;
  out[ROW.boxRun] = m[MT.boxRun]!;
  out[ROW.zone14] = m[MT.zone14]!;
  out[ROW.wins] = m[MT.wins]!;
  out[ROW.winHeight] = r(m[MT.winBand]!, m[MT.wins]!);
  out[ROW.highWin] = m[MT.highWin]!;
  out[ROW.regain] = m[MT.regain]!;
  out[ROW.pressBroken] = m[MT.pressBroken]!;
  out[ROW.caught] = r(m[MT.caught]!, O.metric[MT.wins]!);
  out[ROW.safeShare] = r(m[MT.safePass]!, m[MT.passTry]!);
  out[ROW.riskyShare] = r(m[MT.riskyPass]!, m[MT.passTry]!);
  out[ROW.breakGain] = r(m[MT.breakGain]!, m[MT.breakN]!);
  out[ROW.breakBox] = m[MT.breakBox]!;
  const layout = layoutOf(T.tactic);
  const shotsBy = new Array<number>(GROUP_COUNT).fill(0);
  let shots = 0;
  let cond = 0;
  let onPitch = 0;
  for (const p of ms.players) {
    if (p.side !== side) continue;
    if (p.slot >= 0) {
      cond += p.cond;
      onPitch++;
    }
    out[ROW.run]! += p.c[CT.run]!;
    out[ROW.runOk]! += p.c[CT.runOk]!;
    out[ROW.boxRecv]! += p.c[CT.boxRecv]!;
    // Mevki öbeği maç sonundaki yerden okunur (oyundan çıkan sayılmaz; maç içi karar kapalı deneylerde oyuncu
    // değişikliği yalnızca sakatlıkta olur, payı küçüktür).
    if (p.slot < 0 || p.slot > 10) continue;
    const group = GROUP_OF[layout[p.slot]!.pos]!;
    if (group < 0) continue;
    shotsBy[group]! += p.c[CT.shot]!;
    shots += p.c[CT.shot]!;
    if (group === GROUP.wd) out[ROW.wdBoxRecv]! += p.c[CT.boxRecv]!;
    if (group === GROUP.st || group === GROUP.am || group === GROUP.w) out[ROW.frontDef]! += p.c[CT.tackle]! + p.c[CT.intercept]!;
  }
  out[ROW.stShotShare] = r(shotsBy[GROUP.st]!, shots);
  out[ROW.amShotShare] = r(shotsBy[GROUP.am]!, shots);
  out[ROW.wingShotShare] = r(shotsBy[GROUP.w]!, shots);
  out[ROW.wdShotShare] = r(shotsBy[GROUP.wd]!, shots);
  out[ROW.trapped] = O.stats.offsides;
  out[ROW.offsides] = T.stats.offsides;
  out[ROW.cond] = r(cond, onPitch);
  out[ROW.oppCentral] = O.metric[MT.centralEntry]!;
  out[ROW.oppWide] = O.metric[MT.boxEntry]! - O.metric[MT.centralEntry]!;
  return out;
}

/**
 * Kullanıcının takımını verilen diziliş, varyant ve planla `pairs` maç oynatır; maç başına satırları döndürür.
 * i. maç: rakip `fixtures[i % fixtures.length]`, tohum `shapeSeed(fikstür, ⌊i / fikstür sayısı⌋)`. Aynı `pairs`
 * ile çağrılan iki koşulun i. satırları eşleşir.
 */
export function pairedRows(lab: ShapeWorld, formation: number, variant: number, plan: number, pairs: number): number[][] {
  const g = shapeState(lab, formation, variant, plan);
  const id = g.user.clubId;
  const fixtures = lab.fixtures.map((fid) => g.fixtures.find((f) => f.id === fid)!);
  const rows: number[][] = [];
  for (let i = 0; i < pairs; i++) {
    const fixture = fixtures[i % fixtures.length]!;
    g.meta.seed = shapeSeed(fixture.id, Math.floor(i / fixtures.length));
    const ms = setupMatch(g, fixture, true, [false, false]);
    playToEnd(ms);
    rows.push(matchRow(ms, fixture.home === id ? 0 : 1));
  }
  return rows;
}

/** Eşleştirilmiş fark: B − A, maç maç. */
export interface PairedDiff {
  n: number;
  meanA: number;
  meanB: number;
  /** Ortalama fark ve %95 güven aralığı. */
  diff: number;
  lo: number;
  hi: number;
  /** Farkların standart sapması. */
  sd: number;
}

/** İki koşulun aynı ölçüdeki eşleştirilmiş farkı (satırlar `pairedRows` çıktısı, aynı uzunlukta). */
export function pairedDiff(a: readonly number[][], b: readonly number[][], key: number): PairedDiff {
  const n = Math.min(a.length, b.length);
  let sa = 0;
  let sb = 0;
  let sd = 0;
  for (let i = 0; i < n; i++) {
    sa += a[i]![key]!;
    sb += b[i]![key]!;
    sd += b[i]![key]! - a[i]![key]!;
  }
  const mean = n > 0 ? sd / n : 0;
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const d = b[i]![key]! - a[i]![key]! - mean;
    ss += d * d;
  }
  const dev = n > 1 ? Math.sqrt(ss / (n - 1)) : 0;
  const half = n > 1 ? (1.96 * dev) / Math.sqrt(n) : 0;
  return { n, meanA: n > 0 ? sa / n : 0, meanB: n > 0 ? sb / n : 0, diff: mean, lo: mean - half, hi: mean + half, sd: dev };
}

export { MT };
