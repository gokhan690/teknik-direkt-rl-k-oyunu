/**
 * Hızlı ve ayrıntılı motorun dağılım karşılaştırması (ölçüm). Olağan test koşusunda çalışmaz; tabloyu üretmek için:
 *
 *   MEASURE=1 npx vitest run --config vitest.balance.config.ts tests/balance/engineCompare.test.ts
 *     (maç başına: dakika, gol, kart, asist, sakatlık)
 *   MEASURE=2 npx vitest run --config vitest.balance.config.ts tests/balance/engineCompare.test.ts
 *     (ek olarak bir sezon: sezon dakikaları ve oyuncu gelişimi)
 *
 * Sonuçlar MEASURE_OUT klasörüne (varsayılan /tmp) JSON olarak yazılır.
 *
 * Maç başına ölçümde iki motor aynı fikstürleri aynı kadrolarla oynar (dünyaya işlenmez). Sezon ölçümünde aynı
 * tohumla iki dünya kurulur: birinde ikinci ülke ayrıntılı, öbüründe hızlı oynanır; o ülkenin üst ligi kıyaslanır.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ageOn } from '../../src/engine/core/gameDate';
import { deriveRng } from '../../src/engine/core/rng';
import { playToEnd } from '../../src/engine/match/engine';
import { minutesPlayed, positionPlayed } from '../../src/engine/match/rating';
import { CT, EV, SHOT } from '../../src/engine/match/types';
import { POS_LINE } from '../../src/engine/model/attrs';
import type { GameState, Player } from '../../src/engine/model/state';
import { leagueStats } from '../../src/engine/player/stats';
import { advance } from '../../src/engine/sim/advance';
import { setupMatch } from '../../src/engine/sim/matchday';
import { quickCredits, quickMatch, quickMinutes } from '../../src/engine/sim/quick';
import { newGame, newWorldGame, resolveStop } from '../../src/engine/testkit';

const LEVEL = Number(process.env.MEASURE ?? 0);
const OUT = process.env.MEASURE_OUT ?? '/tmp';

interface Tally {
  matches: number;
  goals: number;
  /** Penaltıdan ve doğrudan serbest vuruştan gelen goller. */
  penGoals: number;
  fkGoals: number;
  assists: number;
  yellow: number;
  red: number;
  hurt: number;
  subs: number;
  subMinute: number;
  starterMins: number;
  starters: number;
  subMins: number;
  /** Oyuncu dakikası dağılımı: 1–30, 31–60, 61–89, 90+. */
  bands: number[];
  /** Hatta göre gol ve asist (kaleci, savunma, orta saha, hücum). */
  scored: number[];
  assisted: number[];
  /** Maçı 11'den az oyuncuyla bitiren takım sayısı ve uzatma. */
  short: number;
}

const empty = (): Tally => ({
  matches: 0, goals: 0, penGoals: 0, fkGoals: 0, assists: 0, yellow: 0, red: 0, hurt: 0, subs: 0, subMinute: 0, starterMins: 0, starters: 0, subMins: 0,
  bands: [0, 0, 0, 0], scored: [0, 0, 0, 0], assisted: [0, 0, 0, 0], short: 0,
});
const band = (mins: number): number => (mins <= 30 ? 0 : mins <= 60 ? 1 : mins < 90 ? 2 : 3);

function perMatch(seed: string, count: number, full: Tally, quick: Tally): void {
  const g = newGame(seed);
  const fixtures = g.fixtures.filter((f) => f.cup < 0 && !f.played).slice(0, count);
  for (const f of fixtures) {
    const ms = setupMatch(g, f, true, [true, true]);
    playToEnd(ms);
    full.matches++;
    full.goals += ms.score[0] + ms.score[1];
    for (const e of ms.events) {
      if (e.t === EV.sub) {
        full.subs++;
        full.subMinute += e.m;
      }
      if (e.t === EV.goal && e.x === SHOT.penalty) full.penGoals++;
      if (e.t === EV.goal && e.x === SHOT.freeKick) full.fkGoals++;
    }
    for (let side = 0; side < 2; side++) if (ms.teams[side]!.xi.filter((i) => i >= 0).length < 11) full.short++;
    ms.players.forEach((p, i) => {
      if (p.onAt < 0) return;
      const mins = minutesPlayed(ms, p);
      if (p.yellow > 0) full.yellow++;
      if (p.red) full.red++;
      if (p.injury >= 0) full.hurt++;
      if (p.onAt === 0) {
        full.starters++;
        full.starterMins += mins;
      } else full.subMins += mins;
      full.bands[band(mins)]!++;
      const line = POS_LINE[positionPlayed(ms, i)]!;
      full.scored[line]! += p.c[CT.goal]!;
      full.assisted[line]! += p.c[CT.assist]!;
      full.assists += p.c[CT.assist]!;
    });

    const rng = deriveRng(g.meta.seed, 'quick', g.season, f.id);
    const { match } = quickMatch(g, f, rng);
    quick.matches++;
    for (let s = 0; s < 2; s++) {
      const parts = match.parts[s]!;
      const club = g.clubs[s === 0 ? f.home : f.away]!;
      const credit = quickCredits(rng, parts, match.goals[s]!, club.tactic.pens, club.tactic.freeKicks);
      quick.goals += match.goals[s]!.length;
      quick.penGoals += credit.penalties;
      quick.fkGoals += credit.freeKickGoals;
      if (parts.filter((x) => x.to >= match.end && !x.red).length < 11) quick.short++;
      parts.forEach((x, i) => {
        const mins = quickMinutes(x);
        if (x.yellow > 0) quick.yellow++;
        if (x.red) quick.red++;
        if (x.hurt >= 0) quick.hurt++;
        if (x.started) {
          quick.starters++;
          quick.starterMins += mins;
        } else {
          quick.subs++;
          quick.subMinute += x.from;
          quick.subMins += mins;
        }
        quick.bands[band(mins)]!++;
        const line = POS_LINE[x.pos]!;
        quick.scored[line]! += credit.scored[i]!;
        quick.assisted[line]! += credit.assisted[i]!;
        quick.assists += credit.assisted[i]!;
      });
    }
  }
}

const pct = (x: number, total: number): string => `${((100 * x) / Math.max(1, total)).toFixed(1)}%`;
const f2 = (x: number): string => x.toFixed(2);

function matchTable(full: Tally, quick: Tally): string[][] {
  const row = (name: string, pick: (t: Tally) => string): string[] => [name, pick(full), pick(quick)];
  const players = (t: Tally) => t.bands.reduce((a, b) => a + b, 0);
  return [
    ['ölçü', 'ayrıntılı', 'hızlı'],
    row('maç', (t) => String(t.matches)),
    row('gol / maç', (t) => f2(t.goals / t.matches)),
    row('penaltı golü payı', (t) => pct(t.penGoals, t.goals)),
    row('serbest vuruş golü payı', (t) => pct(t.fkGoals, t.goals)),
    row('asist / gol', (t) => f2(t.assists / t.goals)),
    row('sarı kartlı oyuncu / maç', (t) => f2(t.yellow / t.matches)),
    row('kırmızı kart / maç', (t) => f2(t.red / t.matches)),
    row('sakatlık / maç', (t) => f2(t.hurt / t.matches)),
    row('değişiklik / maç', (t) => f2(t.subs / t.matches)),
    row('ortalama değişiklik dakikası', (t) => f2(t.subMinute / Math.max(1, t.subs))),
    row('ilk 11 oyuncusunun ortalama dakikası', (t) => f2(t.starterMins / t.starters)),
    row('yedeğin ortalama dakikası', (t) => f2(t.subMins / Math.max(1, t.subs))),
    row('dakika 1–30 (oyuncu payı)', (t) => pct(t.bands[0]!, players(t))),
    row('dakika 31–60', (t) => pct(t.bands[1]!, players(t))),
    row('dakika 61–89', (t) => pct(t.bands[2]!, players(t))),
    row('dakika 90+', (t) => pct(t.bands[3]!, players(t))),
    row('maçı eksik bitiren takım / maç', (t) => f2(t.short / t.matches)),
    row('gol payı: savunma', (t) => pct(t.scored[1]!, t.goals)),
    row('gol payı: orta saha', (t) => pct(t.scored[2]!, t.goals)),
    row('gol payı: hücum', (t) => pct(t.scored[3]!, t.goals)),
    row('asist payı: savunma', (t) => pct(t.assisted[1]!, t.assists)),
    row('asist payı: orta saha', (t) => pct(t.assisted[2]!, t.assists)),
    row('asist payı: hücum', (t) => pct(t.assisted[3]!, t.assists)),
  ];
}

interface SeasonTally {
  seasons: number;
  matches: number;
  /** Sonuçlar (ev / beraberlik / deplasman) ve fikstürlerden toplam gol. */
  results: number[];
  fixtureGoals: number;
  /** Şampiyonun ve sonuncunun maç başına puanı (sezonların toplamı). */
  championPpg: number;
  bottomPpg: number;
  players: number;
  /** Lig dakikası: kadro içi sıraya göre (ilk 11, 12–16, 17+) toplam. */
  mins: number[];
  /** Hiç lig dakikası almayan oyuncu sayısı; maç başına forma giyen oyuncu (ilk 11 + yedek). */
  unused: number;
  apps: number;
  /** Sezonların gol ve asist krallarının toplamı. */
  topScorer: number;
  topAssist: number;
  goals: number;
  assists: number;
  yellows: number;
  reds: number;
  cleanSheets: number;
  motm: number;
  /** Puan ortalaması toplamı ve puanı olan oyuncu sayısı. */
  ratingSum: number;
  rated: number;
  /** Yaş kuşağına göre CA değişimi toplamı ve oyuncu sayısı: ≤21, 22–25, 26–30, 31+. */
  growth: number[];
  count: number[];
  /** Sezon sonu durağında sakat (hastalık dahil) oyuncu sayısı ve sezon içinde haftalık ortalama sakat sayısı. */
  injured: number;
  injuredWeekly: number;
}

const emptySeason = (): SeasonTally => ({
  seasons: 0, matches: 0, results: [0, 0, 0], fixtureGoals: 0, championPpg: 0, bottomPpg: 0, players: 0, mins: [0, 0, 0], unused: 0, apps: 0,
  topScorer: 0, topAssist: 0, goals: 0, assists: 0, yellows: 0, reds: 0, cleanSheets: 0, motm: 0, ratingSum: 0, rated: 0,
  growth: [0, 0, 0, 0], count: [0, 0, 0, 0], injured: 0, injuredWeekly: 0,
});

const squadOf = (g: GameState, clubId: number): Player[] =>
  g.clubs[clubId]!.squad.map((id) => g.players.find((p) => p.id === id)).filter((p): p is Player => p !== undefined);

/** Ligin sezon sonu özeti (sezon devrinden hemen önce, istatistikler sıfırlanmadan okunur). */
function seasonTally(out: SeasonTally, g: GameState, comp: number, before: Map<number, number>): void {
  out.seasons++;
  for (const f of g.fixtures) {
    if (f.cup >= 0 || f.comp !== comp || !f.played) continue;
    out.matches++;
    out.fixtureGoals += f.hg + f.ag;
    out.results[f.hg > f.ag ? 0 : f.hg === f.ag ? 1 : 2]!++;
  }
  const table = g.comps[comp]!.table;
  out.championPpg += table[0]!.pts / Math.max(1, table[0]!.p);
  out.bottomPpg += table[table.length - 1]!.pts / Math.max(1, table[table.length - 1]!.p);
  let topScorer = 0;
  let topAssist = 0;
  for (const clubId of g.comps[comp]!.clubs) {
    const squad = squadOf(g, clubId);
    const mins = squad.map((p) => leagueStats(p, comp)?.mins ?? 0).sort((a, b) => b - a);
    mins.forEach((m, i) => {
      out.mins[i < 11 ? 0 : i < 16 ? 1 : 2]! += m;
      if (m === 0) out.unused++;
    });
    for (const p of squad) {
      out.players++;
      const s = leagueStats(p, comp);
      if (s) {
        topScorer = Math.max(topScorer, s.goals);
        topAssist = Math.max(topAssist, s.assists);
        out.goals += s.goals;
        out.assists += s.assists;
        out.yellows += s.yellows;
        out.reds += s.reds;
        out.cleanSheets += s.cleanSheets;
        out.motm += s.motm;
        out.apps += s.apps + s.subs;
        if (s.rated > 0) {
          out.ratingSum += s.ratingSum / s.rated / 10;
          out.rated++;
        }
      }
      if (p.injury) out.injured++;
      const start = before.get(p.id);
      if (start === undefined) continue;
      const age = ageOn(p.birth, g.today);
      const k = age <= 21 ? 0 : age <= 25 ? 1 : age <= 30 ? 2 : 3;
      out.growth[k]! += p.ca - start;
      out.count[k]!++;
    }
  }
  out.topScorer += topScorer;
  out.topAssist += topAssist;
}

function season(out: SeasonTally, seed: string, fullEngine: boolean): void {
  // Kullanıcı birinci ülkede; ikinci ülke ya ayrıntılı (etkin) ya da hızlı oynanır.
  const g = newWorldGame(seed, 0, [0, 1], fullEngine ? [0, 1] : [0]);
  const comp = g.comps.find((c) => c.nation === 1 && c.tier === 1)!.id;
  const before = new Map<number, number>();
  for (const clubId of g.comps[comp]!.clubs) for (const p of squadOf(g, clubId)) before.set(p.id, p.ca);
  // Sezon sonu durağına kadar hafta hafta oynanır: istatistikler yeni sezonda sıfırlanmadan önce okunur.
  let weeks = 0;
  let hurt = 0;
  for (let guard = 0; guard < 400; guard++) {
    const result = advance(g, { maxDays: 7 });
    if (result.stop === 'seasonEnd') break;
    resolveStop(g, result.stop);
    if (result.stop === 'maxDays') {
      weeks++;
      for (const clubId of g.comps[comp]!.clubs) for (const p of squadOf(g, clubId)) if (p.injury) hurt++;
    }
  }
  out.injuredWeekly += hurt / Math.max(1, weeks);
  seasonTally(out, g, comp, before);
}

function seasonTable(full: SeasonTally, quick: SeasonTally): string[][] {
  const row = (name: string, pick: (t: SeasonTally) => string): string[] => [name, pick(full), pick(quick)];
  const total = (t: SeasonTally) => t.mins.reduce((a, b) => a + b, 0);
  const bands = ['≤21', '22–25', '26–30', '31+'];
  return [
    ['ölçü', 'ayrıntılı', 'hızlı'],
    row('sezon / maç', (t) => `${t.seasons} / ${t.matches}`),
    row('gol / maç', (t) => f2(t.fixtureGoals / t.matches)),
    row('ev / beraberlik / deplasman', (t) => t.results.map((n) => pct(n, t.matches)).join(' / ')),
    row('şampiyon puan / maç', (t) => f2(t.championPpg / t.seasons)),
    row('sonuncu puan / maç', (t) => f2(t.bottomPpg / t.seasons)),
    row('gol kralı (sezon ortalaması)', (t) => f2(t.topScorer / t.seasons)),
    row('asist kralı (sezon ortalaması)', (t) => f2(t.topAssist / t.seasons)),
    row('asist / gol', (t) => f2(t.assists / t.goals)),
    row('sarı kart / maç', (t) => f2(t.yellows / t.matches)),
    row('kırmızı kart / maç', (t) => f2(t.reds / t.matches)),
    row('forma giyen oyuncu / maç', (t) => f2(t.apps / t.matches)),
    row('dakika payı: kadronun ilk 11\'i', (t) => pct(t.mins[0]!, total(t))),
    row('dakika payı: 12–16. oyuncular', (t) => pct(t.mins[1]!, total(t))),
    row('dakika payı: 17+. oyuncular', (t) => pct(t.mins[2]!, total(t))),
    row('oyuncu başına lig dakikası', (t) => f2(total(t) / t.players)),
    row('hiç dakika almayan oyuncu', (t) => pct(t.unused, t.players)),
    row('gol yememe hanesi / maç', (t) => f2(t.cleanSheets / t.matches)),
    row('oyuncu puan ortalaması', (t) => f2(t.ratingSum / Math.max(1, t.rated))),
    row('haftalık ortalama sakat / hasta (lig, sezon başına)', (t) => f2(t.injuredWeekly / t.seasons)),
    ...bands.map((name, k) => row(`CA değişimi, yaş ${name} (oyuncu başına)`, (t) => f2(t.growth[k]! / Math.max(1, t.count[k]!)))),
  ];
}

describe.runIf(LEVEL >= 1)('ölçüm: hızlı ve ayrıntılı motor', () => {
  it('maç başına dağılımlar (aynı fikstürler, iki motor)', () => {
    const full = empty();
    const quick = empty();
    for (const seed of ['v2-olcum', 'v2-olcum-b', 'v2-olcum-c']) perMatch(seed, 300, full, quick);
    const table = matchTable(full, quick);
    writeFileSync(`${OUT}/oduller-olcum-mac.json`, JSON.stringify({ full, quick, table }, null, 1));
    expect(full.matches).toBe(quick.matches);
  }, 600_000);

  it.runIf(LEVEL >= 2)('sezon: sonuçlar, lig dakikalarının kadroya dağılımı, gol / asist kralı, kartlar ve oyuncu gelişimi', () => {
    const full = emptySeason();
    const quick = emptySeason();
    for (const seed of ['v2-olcum-sezon', 'v2-olcum-sezon-b', 'v2-olcum-sezon-c']) {
      season(full, seed, true);
      season(quick, seed, false);
    }
    const table = seasonTable(full, quick);
    writeFileSync(`${OUT}/oduller-olcum-sezon.json`, JSON.stringify({ full, quick, table }, null, 1));
    expect(full.matches).toBe(quick.matches);
  }, 3_600_000);
});
