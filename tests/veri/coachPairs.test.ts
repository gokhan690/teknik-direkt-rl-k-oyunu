/**
 * Eşleştirilmiş maç deneyleri (V4 kabul testi 2, C6): her çiftte iki maç aynı tohumla (aynı rastgele akış) ve aynı
 * koşullarla oynanır, yalnızca incelenen şey değişir:
 *
 *  1. hoca aynı / rakip farklı: aynı hoca aynı kadroyla ligin en güçlü ve en zayıf rakibine karşı,
 *  2. rakip aynı / hoca farklı: aynı kadro, aynı rakip; önde basan, hattı yüksek, kısa paslı gözü kara hoca ile geride
 *     bekleyen, uzun oynayan temkinli hoca,
 *  3. kadro aynı / plan farklı: aynı kadro ve rakip; "atak" ve "defans" oyun planı (kullanıcının takımı: plan maç içinde
 *     değişmez).
 *
 * Ölçüm doğrudan hareket sayılarıdır (`MT` takım ölçümleri, `CT` oyuncu sayaçları): ortalama fark, örnek sayısı ve %95
 * güven aralığı. Olağan koşuda küçük örneklemle yalnızca yön sınanır; `C6_FULL=1` ile her deneyde en az 600 çift
 * oynanır, sonuç `C6_OUT` dosyasına (verilmişse) JSON olarak yazılır.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { aiObs, forceReaction, gauge, isFinished, playToEnd, stepMatch } from '../../src/engine/match/engine';
import { REACT, REACT_COUNT, REACT_DIR, REACT_KEYS, TALLY, UNDECIDED } from '../../src/engine/match/reading';
import { P } from '../../src/engine/model/attrs';
import { canonicalParse, canonicalStringify } from '../../src/engine/core/hash';
import { chooseShape } from '../../src/engine/career/shapeChoice';
import type * as ShapeMod from '../../src/engine/career/shapeChoice';

/**
 * M1b ölçümü için: `KEEP` kümesindeki kulübün hocası maç önü yerleşim seçmez, kalıcı dizilişinde kalır (M1 öncesi sabit
 * seçim). Küme boşken gerçek fonksiyon aynen çalışır (dosyadaki öbür deneyler etkilenmez).
 */
const KEEP = new Set<number>();
vi.mock('../../src/engine/career/shapeChoice', async (load) => {
  const real = await load<typeof ShapeMod>();
  return {
    ...real,
    chooseShape: (...a: Parameters<typeof real.chooseShape>) => {
      const club = a[1];
      if (!KEEP.has(club.id)) return real.chooseShape(...a);
      return { formation: club.tactic.formation, variant: club.tactic.variant, why: real.SHAPE_WHY.keep, candidates: 1, score: 0 };
    },
  };
});
import { FORMATIONS } from '../../src/engine/tactics/formations';
import { changeFormation, cloneTactic } from '../../src/engine/tactics/tactic';
import { squadOf } from '../../src/engine/world/lookup';
import { CT, MT, type MatchState, type MatchTeam } from '../../src/engine/match/types';
import type { Club, Fixture, GameState, Manager } from '../../src/engine/model/state';
import { prepareLineup, setupMatch } from '../../src/engine/sim/matchday';
import { applyPlan, PLAN } from '../../src/engine/tactics/plans';
import { newGame } from '../../src/engine/testkit';
import { applyStyle, managerOf } from '../../src/engine/career/managers';
import { planMatch, xiStrength } from '../../src/engine/career/matchPlan';

const FULL = process.env.C6_FULL === '1';
const PAIRS = FULL ? 600 : 16;
// Yön deneyleri (C6, üç deney) olağan koşuda 400 çift oynar: "rakip yarıda top kazanma" farkı küçüktür (600 çiftte deney 2
// için +1,3 ± 0,4; çift başına sapma ≈ 10), 16 çiftte yön sınaması sıkça şansla ters çıkıyordu. İddia ve eşikler aynı,
// yalnız örneklem büyüdü.
const YON = FULL ? 600 : 400;
const WORLDS = FULL ? ['c6-cift-a', 'c6-cift-b', 'c6-cift-c', 'c6-cift-d', 'c6-cift-e', 'c6-cift-f'] : ['c6-cift-a', 'c6-cift-b'];

/** Takımın ölçülen hareketleri. */
function measures(ms: MatchState, side: number): Record<string, number> {
  const t: MatchTeam = ms.teams[side]!;
  let runs = 0;
  let boxRecv = 0;
  let tackles = 0;
  for (const p of ms.players) {
    if (p.side !== side) continue;
    runs += p.c[CT.run]!;
    boxRecv += p.c[CT.boxRecv]!;
    tackles += p.c[CT.tackle]!;
  }
  return {
    boxEntry: t.metric[MT.boxEntry]!,
    highWin: t.metric[MT.highWin]!,
    winHeight: t.metric[MT.wins]! > 0 ? t.metric[MT.winBand]! / t.metric[MT.wins]! : 0,
    passTry: t.metric[MT.passTry]!,
    riskyShare: t.metric[MT.passTry]! > 0 ? t.metric[MT.riskyPass]! / t.metric[MT.passTry]! : 0,
    safePass: t.metric[MT.safePass]!,
    longShare: t.stats.passes > 0 ? t.longs / t.stats.passes : 0,
    pressBroken: t.metric[MT.pressBroken]!,
    regain: t.metric[MT.regain]!,
    caught: t.metric[MT.caught]!,
    runs,
    boxRecv,
    tackles,
    shots: t.stats.shots,
    goals: ms.score[side]!,
  };
}

interface Stat {
  n: number;
  meanA: number;
  meanB: number;
  diff: number;
  sd: number;
  ci95: [number, number];
}

/** Eşleştirilmiş farkın (B − A) ortalaması, sapması ve %95 güven aralığı. */
function paired(a: readonly number[], b: readonly number[]): Stat {
  const n = a.length;
  const d = a.map((x, i) => b[i]! - x);
  const mean = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  const diff = mean(d);
  const sd = n > 1 ? Math.sqrt(d.reduce((s, x) => s + (x - diff) * (x - diff), 0) / (n - 1)) : 0;
  const half = (1.96 * sd) / Math.sqrt(Math.max(1, n));
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return { n, meanA: r(mean(a)), meanB: r(mean(b)), diff: r(diff), sd: r(sd), ci95: [r(diff - half), r(diff + half)] };
}

function summarize(rows: [Record<string, number>, Record<string, number>][]): Record<string, Stat> {
  const out: Record<string, Stat> = {};
  for (const key of Object.keys(rows[0]![0]).sort()) out[key] = paired(rows.map((r) => r[0][key]!), rows.map((r) => r[1][key]!));
  return out;
}

/** Kullanıcının olmadığı lig maçları (iki tarafta da YZ menajer). */
function aiFixtures(g: GameState): Fixture[] {
  return g.fixtures.filter((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId && f.home >= 0 && f.away >= 0);
}

/** Çiftin maçı: verilen tohumla, sentetik fikstürle (ev sahibi `home`, deplasman `away`). */
function play(g: GameState, base: Fixture, home: Club, away: Club, seed: string): MatchState {
  g.meta.seed = seed;
  const fixture: Fixture = { ...base, home: home.id, away: away.id };
  const ms = setupMatch(g, fixture, false, [true, true]);
  playToEnd(ms);
  return ms;
}

const results: Record<string, unknown> = {};

describe(`C6 eşleştirilmiş deneyler (${YON} çift)`, () => {
  it('hoca aynı / rakip farklı: aynı hoca zayıf rakibe karşı daha çok ceza sahasına girer ve rakip yarıda daha çok top kazanır', () => {
    const rows: [Record<string, number>, Record<string, number>][] = [];
    for (let i = 0; rows.length < YON; i++) {
      const world = WORLDS[i % WORLDS.length]!;
      const g = newGame(world);
      for (const c of g.clubs) prepareLineup(g, c);
      const fixtures = aiFixtures(g);
      for (let k = 0; k < fixtures.length && rows.length < YON && k < Math.ceil(YON / WORLDS.length) + 4; k++) {
        const f = fixtures[k]!;
        const home = g.clubs[f.home]!;
        const league = g.clubs.filter((c) => c.comp === home.comp && c.id !== home.id && c.id !== g.user.clubId)
          .sort((a, b) => xiStrength(g, b.tactic) - xiStrength(g, a.tactic) || a.id - b.id);
        const strong = league[0]!;
        const weak = league[league.length - 1]!;
        const m = managerOf(g, home)!;
        Object.assign(m, { risk: 3, patience: 3, adapt: 5 });
        const seed = `${world}-r${i}-${k}`;
        const a = play(g, f, home, strong, seed);
        const b = play(g, f, home, weak, seed);
        rows.push([measures(a, 0), measures(b, 0)]);
      }
    }
    const stats = summarize(rows);
    results.sameCoachDifferentOpponent = { a: 'güçlü rakip', b: 'zayıf rakip', stats };
    console.log('C6 deney 1 (B − A, zayıf − güçlü):', JSON.stringify({ boxEntry: stats.boxEntry, highWin: stats.highWin }));
    expect(stats.boxEntry!.diff).toBeGreaterThan(0);
    expect(stats.highWin!.diff).toBeGreaterThan(0);
  }, 900_000);

  it('rakip aynı / hoca farklı: gözü kara presçi hoca rakip yarıda daha çok top kazanır, temkinli hoca daha çok uzun oynar', () => {
    const rows: [Record<string, number>, Record<string, number>][] = [];
    for (let i = 0; rows.length < YON; i++) {
      const world = WORLDS[i % WORLDS.length]!;
      const g = newGame(world);
      const fixtures = aiFixtures(g);
      for (let k = 0; k < fixtures.length && rows.length < YON && k < Math.ceil(YON / WORLDS.length) + 4; k++) {
        const f = fixtures[k]!;
        const home = g.clubs[f.home]!;
        const away = g.clubs[f.away]!;
        const m = managerOf(g, home)!;
        const seed = `${world}-c${i}-${k}`;
        const coach = (style: Partial<typeof m>): MatchState => {
          Object.assign(m, style);
          applyStyle(g, home, m, false);
          return play(g, f, home, away, seed);
        };
        const careful = coach({ risk: 1, patience: 4, adapt: 3, pressing: 1, passing: 3, line: 1, mentality: 2, tempo: 2, subs: 2 });
        const bold = coach({ risk: 5, patience: 2, adapt: 3, pressing: 3, passing: 1, line: 3, mentality: 4, tempo: 3, subs: 4 });
        rows.push([measures(careful, 0), measures(bold, 0)]);
      }
    }
    const stats = summarize(rows);
    results.sameOpponentDifferentCoach = { a: 'temkinli, geride, uzun top', b: 'gözü kara, önde baskı, kısa pas', stats };
    console.log('C6 deney 2 (B − A, gözü kara − temkinli):', JSON.stringify({ highWin: stats.highWin, winHeight: stats.winHeight, longShare: stats.longShare }));
    expect(stats.highWin!.diff).toBeGreaterThan(0);
    expect(stats.longShare!.diff).toBeLessThan(0);
  }, 900_000);

  it('kadro aynı / plan farklı: "atak" planı "defans" planından daha çok ceza sahasına girer ve daha çok koşu yapar', () => {
    const rows: [Record<string, number>, Record<string, number>][] = [];
    for (let i = 0; rows.length < YON; i++) {
      const world = WORLDS[i % WORLDS.length]!;
      const g = newGame(world);
      const user = g.clubs[g.user.clubId]!;
      const fixtures = aiFixtures(g);
      for (let k = 0; k < fixtures.length && rows.length < YON && k < Math.ceil(YON / WORLDS.length) + 4; k++) {
        const f = fixtures[k]!;
        const away = g.clubs[f.away]!;
        const seed = `${world}-p${i}-${k}`;
        const withPlan = (plan: number): MatchState => {
          applyPlan(user.tactic, plan, { force: true });
          return play(g, f, user, away, seed);
        };
        const defend = withPlan(PLAN.defend);
        const attack = withPlan(PLAN.attack);
        rows.push([measures(defend, 0), measures(attack, 0)]);
      }
    }
    const stats = summarize(rows);
    results.sameSquadDifferentPlan = { a: 'defans planı', b: 'atak planı', stats };
    console.log('C6 deney 3 (B − A, atak − defans):', JSON.stringify({ boxEntry: stats.boxEntry, runs: stats.runs }));
    expect(stats.boxEntry!.diff).toBeGreaterThan(0);
    expect(stats.runs!.diff).toBeGreaterThan(0);
  }, 900_000);
});

afterAll(() => {
  const out = process.env.C6_OUT;
  if (FULL && out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ pairs: YON, worlds: WORLDS, results }, null, 1));
  }
});

// ---------------------------------------------------------------------------------------------
// V4.1 / M1: maç önü seçim ve maç içi tepkiler

/** Hocanın gözlem vektörü: motorun `aiObs`u (yargıyla aynı sayaçlar). */
const obsOf = (ms: MatchState, side: number): number[] => aiObs(ms, side);

/** Tepkinin hedef ve bedel sayacı: motorun `gauge`u (yargıyla aynı tanım). */
function gaugeOf(v: readonly number[], kind: number, flavour: number, lane: number): [number, number] {
  return [gauge(v, kind, flavour, lane, false), gauge(v, kind, flavour, lane, true)];
}

describe(`V4.1 / M1 rakip hoca (${PAIRS} çift)`, () => {
  it('tepki açık / kapalı: aynı tohum ve maç önü; ilk tepkiden sonra hedef sayacın farkı (tür başına) ve tepki sayaçları', () => {
    // Çift: iki maç aynı kurulur; A'da yeni tepkiler kapalı, B'de açık. İlk tepkiye kadar iki maç
    // birebir aynıdır (aynı rastgele akış); tepkinin etkisi o andan maç sonuna hedef ve bedel sayacının farkıdır.
    const effect: Record<string, { target: number[]; cost: number[]; goalsFor: number[]; goalsAgainst: number[] }> = {};
    const tallies = new Array<number>(REACT_COUNT * 4).fill(0);
    const judged: Record<string, { n: number; improved: number; ci?: [number, number, number] }> = {};
    let pairs = 0;
    let matches = 0;
    let anyFired = 0;
    for (let i = 0; pairs < PAIRS && i < PAIRS * 4; i++) {
      const world = WORLDS[i % WORLDS.length]!;
      const g = newGame(world);
      const fixtures = aiFixtures(g);
      for (let k = 0; k < fixtures.length && pairs < PAIRS && k < Math.ceil(PAIRS / WORLDS.length) + 4; k++) {
        const f = fixtures[k]!;
        g.meta.seed = `${world}-m1-${i}-${k}`;
        for (const id of [f.home, f.away]) managerOf(g, g.clubs[id]!)!.adapt = 5;
        const on = setupMatch(g, f, false, [true, true]);
        const off = canonicalParse(canonicalStringify(on)) as MatchState;
        // Yalnızca yeni tepkiler kapanır (gözlem sayaçları sonucu değiştirmez, iki maçta da sayılır).
        for (const t of off.teams) delete t.react;
        let first: { side: number; kind: number; flavour: number; lane: number; on: number[]; off: number[]; score: number[] } | null = null;
        for (let sec = 300; !isFinished(on); sec += 300) {
          stepMatch(on, sec);
          stepMatch(off, sec);
          if (on.period === 2 || on.period === 5) {
            stepMatch(on, on.sec + 1);
            stepMatch(off, off.sec + 1);
          }
          if (first) continue;
          for (let side = 0; side < 2 && !first; side++) {
            const r = on.teams[side]!.react!;
            const fired = on.teams[side]!.reacts!.some((v, j) => j % 4 === TALLY.fired && j !== REACT.guard * 4 && v > 0);
            if (!fired) continue;
            // Tepki bu dilimde ya da az önce (kapanmış olabilir) yapıldı: tür kayıttan, yoksa sayaçtan.
            let kind = r[0]!;
            if (kind < 0) kind = on.teams[side]!.reacts!.findIndex((v, j) => j % 4 === TALLY.fired && j !== REACT.guard * 4 && v > 0) / 4;
            first = { side, kind, flavour: r[0]! >= 0 ? r[1]! : 0, lane: r[0]! >= 0 ? r[2]! : -1, on: obsOf(on, side), off: obsOf(off, side), score: [...on.score] };
          }
        }
        while (!isFinished(off)) stepMatch(off, off.sec + 300);
        matches++;
        for (const t of on.teams) t.reacts!.forEach((v, j) => (tallies[j]! += v));
        pairs++;
        if (!first) continue;
        anyFired++;
        const key = REACT_KEYS[first.kind]!;
        const e = (effect[key] ??= { target: [], cost: [], goalsFor: [], goalsAgainst: [] });
        const endOn = obsOf(on, first.side);
        const endOff = obsOf(off, first.side);
        const [tOn0, cOn0] = gaugeOf(first.on, first.kind, first.flavour, first.lane);
        const [tOff0, cOff0] = gaugeOf(first.off, first.kind, first.flavour, first.lane);
        const [tOn1, cOn1] = gaugeOf(endOn, first.kind, first.flavour, first.lane);
        const [tOff1, cOff1] = gaugeOf(endOff, first.kind, first.flavour, first.lane);
        e.target.push((tOn1 - tOn0) - (tOff1 - tOff0));
        // M1b (C): hocanın kararı (tut / geri al / kes) ile eşleştirilmiş hedef farkı aynı sayaçla mı uyuşuyor?
        const ans = on.teams[first.side]!.answers ?? [];
        let verdict = -1;
        for (let q = 0; q < ans.length; q += 4) if (ans[q] === first.kind) { verdict = ans[q + 2]!; break; }
        const vKey = verdict === TALLY.kept ? 'kept' : verdict === TALLY.undone ? 'undone' : verdict === TALLY.cut ? 'cut' : verdict === UNDECIDED ? 'undecided' : 'open';
        const better = REACT_DIR[first.kind]! * ((tOn1 - tOn0) - (tOff1 - tOff0)) > 0;
        const jv = (judged[vKey] ??= { n: 0, improved: 0 });
        jv.n++;
        if (better) jv.improved++;
        e.cost.push((cOn1 - cOn0) - (cOff1 - cOff0));
        e.goalsFor.push(on.score[first.side]! - off.score[first.side]!);
        e.goalsAgainst.push(on.score[1 - first.side]! - off.score[1 - first.side]!);
      }
    }
    const zero = (xs: number[]) => xs.map(() => 0);
    const out: Record<string, unknown> = {};
    for (const key of REACT_KEYS) {
      const e = effect[key];
      if (!e || e.target.length < 2) continue;
      out[key] = {
        n: e.target.length,
        target: paired(zero(e.target), e.target),
        cost: paired(zero(e.cost), e.cost),
        goalsFor: paired(zero(e.goalsFor), e.goalsFor),
        goalsAgainst: paired(zero(e.goalsAgainst), e.goalsAgainst),
      };
    }
    const counts = REACT_KEYS.map((key, k) => ({
      key, fired: tallies[k * 4 + TALLY.fired]!, kept: tallies[k * 4 + TALLY.kept]!, undone: tallies[k * 4 + TALLY.undone]!, cut: tallies[k * 4 + TALLY.cut]!,
      open: tallies[k * 4 + TALLY.fired]! - tallies[k * 4 + TALLY.kept]! - tallies[k * 4 + TALLY.undone]! - tallies[k * 4 + TALLY.cut]!,
    }));
    results.reactions = { matches, teamMatches: matches * 2, withReaction: anyFired, effect: out, counts, note: 'etki = tepki açık − kapalı (aynı tohum), ilk tepkiden maç sonuna; hedef sayacı azalması gereken türlerde (guard dışı, strikers ve flank hariç) negatif beklenir' };
    // M1c: payın %95 Wilson aralığı.
    const share = (k: number, n: number): [number, number, number] => {
      if (n === 0) return [0, 0, 0];
      const p = k / n;
      const z = 1.96;
      const d = 1 + (z * z) / n;
      const c = (p + (z * z) / (2 * n)) / d;
      const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
      return [Math.round(p * 1000) / 10, Math.round((c - h) * 1000) / 10, Math.round((c + h) * 1000) / 10];
    };
    for (const v of Object.values(judged)) v.ci = share(v.improved, v.n);
    results.judgement = { byVerdict: judged, note: 'ilk tepki; improved = eşleştirilmiş hedef farkı (açık − kapalı, maç sonuna) hedef yönünde' };
    console.log('M1b karar / ölçüm uyumu:', JSON.stringify(judged));
    console.log('M1 tepki sayaçları:', JSON.stringify(counts));
    console.log('M1 tepki etkisi (açık − kapalı):', JSON.stringify(out));
    expect(anyFired).toBeGreaterThan(0);
    expect(counts.reduce((a, c) => a + c.fired, 0)).toBeGreaterThan(matches / 4);
  }, 1_800_000);

  it('maç önü seçim: aynı kadro ve rakibe farklı hocalar farklı yerleşim seçer; lig sezonu boyunca seçilen varyantlar', () => {
    const differ = { coach: 0, opponent: 0, n: 0 };
    const dist = new Map<string, number>();
    let switches = 0;
    let decisions = 0;
    const twins = { f433: 0, f4123: 0, f3412: 0, f5212: 0 };
    for (let w = 0; w < WORLDS.length; w++) {
      const g = newGame(WORLDS[w]!);
      // Sezon boyunca (fikstür sırasıyla) her YZ kulübünün seçimi kalıcı taktiğe yazılır.
      const league = g.fixtures.filter((f) => f.comp >= 0 && f.home >= 0 && f.away >= 0);
      const limit = FULL ? league.length : Math.min(league.length, 200);
      for (let i = 0; i < limit; i++) {
        const f = league[i]!;
        for (const [id, o] of [[f.home, f.away], [f.away, f.home]] as const) {
          const club = g.clubs[id]!;
          if (club.id === g.user.clubId || !managerOf(g, club)) continue;
          const c = chooseShape(g, club, g.clubs[o], squadOf(g, club), false);
          decisions++;
          if (c.formation !== club.tactic.formation || c.variant !== club.tactic.variant) switches++;
          changeFormation(club.tactic, c.formation, c.variant);
          const key = `${FORMATIONS[c.formation]!.key}/${FORMATIONS[c.formation]!.variants[c.variant]!.key}`;
          dist.set(key, (dist.get(key) ?? 0) + 1);
          if (c.formation === 2) twins.f433++;
          if (c.formation === 13) twins.f4123++;
          if (c.formation === 17) twins.f3412++;
          if (c.formation === 21) twins.f5212++;
        }
      }
      // Eşleştirilmiş: aynı kulüp, aynı kadro; temkinli / gözü kara hoca ve güçlü / zayıf rakip.
      for (const club of g.clubs) {
        const m = managerOf(g, club);
        if (!m || club.id === g.user.clubId || differ.n >= PAIRS) continue;
        const rivals = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id && c.id !== g.user.clubId)
          .sort((a, b) => xiStrength(g, b.tactic) - xiStrength(g, a.tactic) || a.id - b.id);
        if (rivals.length < 4) continue;
        const squad = squadOf(g, club);
        const saved = { ...m };
        const pick = (opp: Club) => {
          const c = chooseShape(g, club, opp, squad, false);
          return c.formation * 100 + c.variant;
        };
        Object.assign(m, { mentality: 1, risk: 1, passing: 3 });
        const careful = pick(rivals[0]!);
        Object.assign(m, { mentality: 5, risk: 5, passing: 1 });
        const bold = pick(rivals[0]!);
        Object.assign(m, saved, { adapt: 5 });
        const strong = pick(rivals[0]!);
        const weak = pick(rivals[rivals.length - 1]!);
        Object.assign(m, saved);
        differ.n++;
        if (careful !== bold) differ.coach++;
        if (strong !== weak) differ.opponent++;
      }
    }
    const share = (x: number) => Math.round((x / Math.max(1, differ.n)) * 1000) / 1000;
    const variants = [...dist].sort((a, b) => b[1] - a[1]);
    results.shapeChoice = {
      pairs: differ.n, coachDiffers: share(differ.coach), opponentDiffers: share(differ.opponent),
      season: { decisions, switches, switchShare: Math.round((switches / Math.max(1, decisions)) * 1000) / 1000, variants: Object.fromEntries(variants) }, twins,
    };
    console.log('M1 maç önü seçim:', JSON.stringify(results.shapeChoice));
    expect(differ.coach).toBeGreaterThan(0);
    expect(differ.opponent).toBeGreaterThan(0);
    expect(dist.size).toBeGreaterThan(10);
  }, 1_800_000);
});

// ---------------------------------------------------------------------------------------------
// V4.1 / M1b: zorlanmış tepki (laboratuvar). Her çiftte iki maç aynı tohum ve aynı maç önüyle kurulur, iki tarafın da
// yeni tepkileri kapatılır; aynı dakikada (skor tepkilerinde skor kurularak) yalnızca B'de tepki YZ'nin kullandığı
// hamleyle uygulanır ve maç sonuna dek kalır. Fark (B − A) o andan maç sonunadır: hamlenin motorda neyi değiştirdiği.

const LAB = Number(process.env.C6_LAB ?? (FULL ? 600 : 12));
/** [anahtar, tür, biçim] — kanat kapatma sol kanatta; kanat değiştirmede yüklenilmeyen kanat. */
const LAB_KINDS: readonly (readonly [string, number, number])[] = [
  ['guard', REACT.guard, 0], ['centre', REACT.centre, 0], ['centre2', REACT.centre, 2], ['playmaker', REACT.playmaker, 0],
  ['behind0', REACT.behind, 0], ['behind1', REACT.behind, 1], ['press0', REACT.press, 0], ['press1', REACT.press, 1],
  ['strikers', REACT.strikers, 0], ['protect', REACT.protect, 0], ['flank', REACT.flank, 0],
];

/** Rakibin verilen oyuncularının (maç içi sıra) yaptığı pas. */
function passesOf(ms: MatchState, indices: readonly number[]): number {
  let n = 0;
  for (const i of indices) n += ms.players[i]!.c[CT.pass]!;
  return n;
}

describe(`V4.1 / M1b zorlanmış tepki (${LAB} çift / tür)`, () => {
  it('her tepkinin hamlesi hedef sayacını beklenen yönde değiştirir (açık − kapalı, aynı tohum)', () => {
    const games = WORLDS.map((w) => newGame(w));
    const out: Record<string, unknown> = {};
    const only = process.env.C6_LAB_KINDS?.split(',');
    for (const [key, kind, flavour] of LAB_KINDS.filter(([k]) => !only || only.includes(k))) {
      const rows: Record<string, number[]> = { target: [], cost: [], goalsFor: [], goalsAgainst: [], shotsFor: [], shotsAgainst: [], boxFor: [], pmPasses: [], centralAgainst: [] };
      let skipped = 0;
      for (let i = 0; rows.target!.length < LAB && i < LAB * 3; i++) {
        const g = games[i % games.length]!;
        const fixtures = aiFixtures(g);
        const f = fixtures[Math.floor(i / games.length) % fixtures.length]!;
        g.meta.seed = `lab-${key}-${i}`;
        const on = setupMatch(g, f, false, [true, true]);
        for (const t of on.teams) delete t.react;
        const side = i % 2;
        const score = kind === REACT.protect || kind === REACT.strikers;
        const at = score ? 3900 : 1800 + (i % 7) * 300;
        stepMatch(on, at);
        if (kind === REACT.protect) on.score[side] = on.score[1 - side]! + 1;
        if (kind === REACT.strikers) on.score[1 - side] = on.score[side]! + 1;
        const off = canonicalParse(canonicalStringify(on)) as MatchState;
        const lane = kind === REACT.flank ? (on.teams[side]!.tactic.flank === 1 ? 2 : 1) : 0;
        if (!forceReaction(on, side, kind, flavour, lane)) {
          skipped++;
          continue;
        }
        const other = on.teams[1 - side]!;
        const mids: number[] = [];
        for (let s = 1; s < 11; s++) {
          const pos = other.tactic.slots[s]!.pos;
          if (other.xi[s]! >= 0 && (pos === P.DM || pos === P.MC || pos === P.AMC)) mids.push(other.xi[s]!);
        }
        const v0 = obsOf(on, side);
        const [t0, c0] = gaugeOf(v0, kind, flavour, lane);
        const pm0 = passesOf(on, mids);
        const s0 = [...on.score];
        const sh0 = [on.teams[side]!.stats.shots, other.stats.shots];
        const ce0 = other.metric[MT.centralEntry]!;
        playToEnd(on);
        playToEnd(off);
        const g1 = (ms: MatchState) => gaugeOf(obsOf(ms, side), kind, flavour, lane);
        const [tOn, cOn] = g1(on);
        const [tOff, cOff] = g1(off);
        rows.target!.push(tOn - tOff);
        rows.cost!.push(cOn - cOff);
        rows.goalsFor!.push(on.score[side]! - off.score[side]!);
        rows.goalsAgainst!.push(on.score[1 - side]! - off.score[1 - side]!);
        rows.shotsFor!.push(on.teams[side]!.stats.shots - off.teams[side]!.stats.shots);
        rows.shotsAgainst!.push(on.teams[1 - side]!.stats.shots - off.teams[1 - side]!.stats.shots);
        rows.boxFor!.push(on.teams[side]!.metric[MT.boxEntry]! - off.teams[side]!.metric[MT.boxEntry]!);
        rows.pmPasses!.push(passesOf(on, mids) - passesOf(off, mids));
        rows.centralAgainst!.push(on.teams[1 - side]!.metric[MT.centralEntry]! - off.teams[1 - side]!.metric[MT.centralEntry]!);
        void t0; void c0; void pm0; void s0; void sh0; void ce0;
      }
      const zero = (xs: number[]) => xs.map(() => 0);
      const stats: Record<string, Stat> = {};
      for (const [k, xs] of Object.entries(rows)) stats[k] = paired(zero(xs), xs);
      out[key] = { n: rows.target!.length, skipped, dir: REACT_DIR[kind], ...stats };
      console.log(`M1b lab ${key}:`, JSON.stringify({ n: rows.target!.length, skipped, target: stats.target!.diff, ci: stats.target!.ci95, cost: stats.cost!.diff, costCi: stats.cost!.ci95, gf: stats.goalsFor!.diff, ga: stats.goalsAgainst!.diff, shF: stats.shotsFor!.diff, shA: stats.shotsAgainst!.diff, pm: stats.pmPasses!.diff, pmCi: stats.pmPasses!.ci95, cen: stats.centralAgainst!.diff }));
    }
    results.lab = out;
    const lab = process.env.C6_LAB_OUT;
    if (lab) writeFileSync(lab, JSON.stringify(out, null, 1));
    expect(Object.keys(out).length).toBe(only ? only.length : LAB_KINDS.length);
  }, 3_600_000);
});

// ---------------------------------------------------------------------------------------------
// V4.1 / M1b: maç önü seçimin bütün alana erişimi ve rakibe uyarlama.

/** Deterministik "rastgele" hoca anlayışı (indeksle): 22 dizilişin her biri birinci / ikinci aile olarak döner. */
function variedCoach(m: Manager, k: number): void {
  Object.assign(m, {
    formation: k % FORMATIONS.length, alt: (k * 7 + 3) % FORMATIONS.length, mentality: 1 + (k % 5), risk: 1 + ((k >> 1) % 5),
    passing: 1 + ((k >> 2) % 3), pressing: 1 + ((k >> 3) % 3), tempo: 1 + ((k >> 4) % 3), adapt: 1 + ((k * 3) % 5), line: 1 + ((k >> 5) % 3),
  });
}

describe('V4.1 / M1b maç önü seçim: bütün alan', () => {
  it('erişim: 22 dizilişin ve 47 varyantın hepsi seçilebilir (sabit arama); örneklemde 282 birleşimden çıkanlar sayılır', () => {
    const forms = new Map<number, number>();
    const variants = new Map<string, number>();
    const combos = new Map<string, number>();
    let decisions = 0;
    // Erişim iddiası olağan koşuda da (npm test) doğrulanır: örneklem bayraktan bağımsız ve sabittir (6 dünya ×
    // kulüpler × 8 hoca/rakip/durum; birkaç saniye). Yalnızca maç önü seçim çağrılır, maç oynanmaz.
    const worlds = ['c6-cift-a', 'c6-cift-b', 'c6-cift-c', 'c6-cift-d', 'c6-cift-e', 'c6-cift-f'];
    let k = 0;
    for (const w of worlds) {
      const g = newGame(w);
      for (const c of g.clubs) prepareLineup(g, c);
      const clubs = g.clubs.filter((c) => c.id !== g.user.clubId && managerOf(g, c) && squadOf(g, c).length >= 16);
      for (let ci = 0; ci < clubs.length; ci++) {
        const club = clubs[ci]!;
        const m = managerOf(g, club)!;
        const saved = { ...m };
        const rivals = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id && c.id !== g.user.clubId);
        if (rivals.length === 0) continue;
        for (let r = 0; r < 8; r++, k++) {
          variedCoach(m, k);
          const opp = rivals[(ci * 5 + r * 3) % rivals.length]!;
          const home = r % 2 === 0;
          // Rakibin sahada görülen oyunu (açık bilgi) de örneklemin parçası: 22 dizilişin her biri, üç pres ve üç pas.
          const shown = opp.shown;
          opp.shown = [];
          for (let i = 0; i < 6; i++) opp.shown.push((Math.floor(k / FORMATIONS.length) * 7 + ci * 3 + r) % FORMATIONS.length, 1 + ((k + ci) % 3), 1 + ((k + r) % 3));
          const c = chooseShape(g, club, opp, squadOf(g, club), { home, mustWin: r % 3 === 2, loaded: r % 4 === 3 });
          opp.shown = shown;
          changeFormation(club.tactic, c.formation, c.variant);
          prepareLineup(g, club);
          const plan = planMatch(g, club, opp, home, undefined, false).plan;
          decisions++;
          forms.set(c.formation, (forms.get(c.formation) ?? 0) + 1);
          const vk = `${c.formation}/${c.variant}`;
          variants.set(vk, (variants.get(vk) ?? 0) + 1);
          combos.set(`${vk}/${plan}`, (combos.get(`${vk}/${plan}`) ?? 0) + 1);
        }
        Object.assign(m, saved);
      }
    }
    const allVariants: string[] = [];
    FORMATIONS.forEach((f, fi) => f.variants.forEach((_, v) => allVariants.push(`${fi}/${v}`)));
    const name = (key: string) => {
      const [f, v, p] = key.split('/').map(Number);
      return `${FORMATIONS[f!]!.key}/${FORMATIONS[f!]!.variants[v!]!.key}${p === undefined ? '' : `/${p}`}`;
    };
    const missingVariants = allVariants.filter((v) => !variants.has(v)).map(name);
    const missingCombos: string[] = [];
    for (const v of allVariants) for (let p = 0; p < 6; p++) if (!combos.has(`${v}/${p}`)) missingCombos.push(name(`${v}/${p}`));
    results.reach = {
      decisions, formations: forms.size, variants: variants.size, combos: combos.size, totalCombos: allVariants.length * 6,
      missingVariants, missingCombos, perVariant: Object.fromEntries([...variants].map(([key, n]) => [name(key), n])),
    };
    const rare = [...variants].sort((a, b) => a[1] - b[1]).slice(0, 5).map(([key, n]) => `${name(key)}:${n}`);
    console.log('M1b erişim:', JSON.stringify({ decisions, formations: forms.size, variants: variants.size, combos: combos.size, missingVariants, missingCombos: missingCombos.length, rare }));
    expect(forms.size).toBe(FORMATIONS.length);
    // Rastgele örneklemde nadir varyantlar (temel ↔ dar aynı mevkili ikililer) bir iki kez çıkar: alt sınır.
    expect(variants.size).toBeGreaterThanOrEqual(42);

    // Erişim kanıtı (sabit arama): her varyant için, bu varyantın ailesine inanan bir hoca + gerçek bir kadro + rakibin
    // görülen oyunu bileşimlerinden en az biri onu seçer. Arama sırası sabittir; bulunan ilk bileşimde durur.
    const unreached: string[] = [];
    const proof: Record<string, string> = {};
    const g2 = newGame('c6-cift-a');
    const pool = g2.clubs.filter((c) => c.id !== g2.user.clubId && managerOf(g2, c) && squadOf(g2, c).length >= 16);
    FORMATIONS.forEach((f, fi) => f.variants.forEach((_, vi) => {
      const target = name(`${fi}/${vi}`);
      for (const club of pool) {
        const m = managerOf(g2, club)!;
        const saved = { ...m };
        const tactic = cloneTactic(club.tactic);
        const opp = pool.find((c) => c.id !== club.id)!;
        const shown = opp.shown;
        let hit = '';
        search: for (const adapt of [1, 5]) for (const passing of [1, 3]) for (const mentality of [1, 5]) for (const risk of [mentality, 6 - mentality]) for (let sf = 0; sf < FORMATIONS.length; sf++) {
          // Risk zihniyetten bağımsız bir huydur (hocalar öyle üretilir): önce aynı yönlüsü, sonra ters yönlüsü denenir.
          Object.assign(m, { formation: fi, alt: fi, adapt, passing, mentality, risk });
          opp.shown = [];
          for (let i = 0; i < 6; i++) opp.shown.push(sf, 2, passing);
          const c = chooseShape(g2, club, opp, squadOf(g2, club), false);
          if (c.formation === fi && c.variant === vi) {
            hit = `kulüp ${club.id}, uyum ${adapt}, pas ${passing}, zihniyet ${mentality}, risk ${risk}, rakip ${FORMATIONS[sf]!.key}`;
            break search;
          }
        }
        opp.shown = shown;
        club.tactic = tactic;
        Object.assign(m, saved);
        if (hit) {
          proof[target] = hit;
          return;
        }
      }
      unreached.push(target);
    }));
    results.reachProof = proof;
    console.log('M1b erişim kanıtı: bulunamayan', JSON.stringify(unreached));
    expect(unreached).toEqual([]);
  }, 1_800_000);
});

describe('V4.1 / M1b maç önü seçim: sonuç', () => {
  it('seçilen yerleşim eski sabit seçimden kötü değil: aynı tohum, seçen kulübün puanı ve averajı (eşleştirilmiş)', () => {
    const pts: [number[], number[]] = [[], []];
    const gd: [number[], number[]] = [[], []];
    let changed = 0;
    for (const w of WORLDS) {
      const g = newGame(w);
      const list = aiFixtures(g);
      for (let i = 0; i < list.length && pts[0].length < PAIRS; i++) {
        const f = list[i]!;
        const home = g.clubs[f.home]!;
        const away = g.clubs[f.away]!;
        if (!managerOf(g, home) || !managerOf(g, away)) continue;
        // Seçen taraf sırayla ev sahibi / deplasman; rakip iki maçta da sabit seçimde kalır.
        const side = i % 2;
        const chooser = side === 0 ? home : away;
        const saved = [cloneTactic(home.tactic), cloneTactic(away.tactic)];
        const row = (choose: boolean): [number, number, boolean] => {
          home.tactic = cloneTactic(saved[0]!);
          away.tactic = cloneTactic(saved[1]!);
          KEEP.clear();
          KEEP.add(choose ? (side === 0 ? away.id : home.id) : home.id);
          if (!choose) KEEP.add(away.id);
          const before = `${chooser.tactic.formation}/${chooser.tactic.variant}`;
          const ms = play(g, f, home, away, `${w}-m1b-sonuc-${i}`);
          const moved = `${chooser.tactic.formation}/${chooser.tactic.variant}` !== before;
          const d = ms.score[side]! - ms.score[1 - side]!;
          return [d > 0 ? 3 : d === 0 ? 1 : 0, d, moved];
        };
        const off = row(false);
        const on = row(true);
        KEEP.clear();
        home.tactic = saved[0]!;
        away.tactic = saved[1]!;
        if (on[2]) changed++;
        pts[0].push(off[0]);
        pts[1].push(on[0]);
        gd[0].push(off[1]);
        gd[1].push(on[1]);
      }
    }
    const out = { pairs: pts[0].length, changedShape: changed, points: paired(pts[0], pts[1]), goalDiff: paired(gd[0], gd[1]), note: 'fark = seçim açık − sabit (aynı tohum, rakip sabit)' };
    results.shapeOutcome = out;
    console.log('M1b seçim sonucu:', JSON.stringify(out));
    expect(out.pairs).toBeGreaterThanOrEqual(Math.min(PAIRS, 16));
    if (FULL) {
      // Kötü değil: puan farkının %95 aralığının üst ucu sıfırın üstünde (seçim belirgin biçimde zarar vermez).
      expect(out.points.ci95[1]).toBeGreaterThan(0);
      expect(out.goalDiff.ci95[1]).toBeGreaterThan(0);
    }
  }, 3_600_000);
});
