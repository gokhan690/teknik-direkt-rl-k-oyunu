/**
 * §15 süre ölçümü (taban ↔ birleşik, aynı dosya iki ağaçta): maç motoru (izlenmeyen / izlenen maç ms), canlı maç
 * görünümü sorgusu, hafta süresi (tam mod 6 ülke ve hızlı mod) ve kayıt boyutu. Makine yük ortalaması başta ve sonda.
 * Ortam: PERF_PART=engine,view,full,quick (hepsi), PERF_OUT (json). Ölçümler sırayla koşar.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { it } from 'vitest';
import { encodeSaveFile, serializeGame } from '../../src/engine';
import { playToEnd } from '../../src/engine/match/engine';
import { setupMatch } from '../../src/engine/sim/matchday';
import { startUserMatch, stepUserMatch } from '../../src/engine/sim/userMatch';
import { newGame, playToFirstMatch } from '../../src/engine/testkit';
import { matchView } from '../../src/engine/views/matchView';
import { simulateSeasons } from '../balance/harness';

const load = () => readFileSync('/proc/loadavg', 'utf8').trim().split(' ').slice(0, 3).join(' ');
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
const NATIONS = [0, 1, 2, 3, 4, 5];

it('süre ölçümü', () => {
  const parts = (process.env.PERF_PART ?? 'engine,view,full,quick').split(',');
  const out: Record<string, unknown> = { loadStart: load() };
  if (parts.includes('engine')) {
    const g = newGame('sahne-olcum');
    const N = 40;
    const run = (verbose: boolean) => {
      const t0 = performance.now();
      for (let f = 0; f < N; f++) playToEnd(setupMatch(g, g.fixtures[f]!, verbose, [true, true]));
      return (performance.now() - t0) / N;
    };
    run(false);
    run(true);
    const quiet: number[] = [];
    const verbose: number[] = [];
    for (let k = 0; k < 7; k++) {
      quiet.push(run(false));
      verbose.push(run(true));
    }
    out.engine = { quietMs: median(quiet), verboseMs: median(verbose), load: load() };
  }
  if (parts.includes('view')) {
    const live = newGame('sahne-olcum-canli', 5);
    playToFirstMatch(live);
    startUserMatch(live);
    for (let i = 0; i < 20 && live.live!.sec < 3600; i++) stepUserMatch(live, 600);
    const reps = 300;
    const times: number[] = [];
    let size = 0;
    for (let k = 0; k < 5; k++) {
      const t0 = performance.now();
      for (let i = 0; i < reps; i++) size = JSON.stringify(matchView(live)).length;
      times.push((performance.now() - t0) / reps);
    }
    const count = live.live!.events.length;
    const inc: number[] = [];
    let incSize = 0;
    for (let k = 0; k < 5; k++) {
      const t0 = performance.now();
      for (let i = 0; i < reps; i++) incSize = JSON.stringify(matchView(live, count - 3)).length;
      inc.push((performance.now() - t0) / reps);
    }
    // İzlenen maçın 10 dakikalık adımı (canlı oynatma): tam bir maç baştan sona adım adım.
    const step = newGame('sahne-olcum-canli', 5);
    playToFirstMatch(step);
    startUserMatch(step);
    const t0 = performance.now();
    let steps = 0;
    for (let i = 0; i < 200 && step.live!.period !== 4; i++, steps++) stepUserMatch(step, 60);
    const stepMs = (performance.now() - t0) / steps;
    out.view = { fullMs: median(times), fullKB: size / 1024, incMs: median(inc), incKB: incSize / 1024, step60sMs: stepMs, steps, load: load() };
  }
  if (parts.includes('full')) {
    const full = simulateSeasons('dunya-2026-tam', 2, 0, false, { nations: NATIONS, active: NATIONS });
    out.full = {
      avgWeek: full.elapsedMs / full.weeks, slowest: full.slowestNormalWeekMs, rollover: full.rolloverWeekMs, weeks: full.weeks,
      saveBytes: Buffer.byteLength(encodeSaveFile(serializeGame(full.game)), 'utf8'), load: load(),
    };
  }
  if (parts.includes('quick')) {
    const quick = simulateSeasons('dunya-2026', 3, 0, false, { nations: NATIONS, active: [0] });
    out.quick = {
      avgWeek: quick.elapsedMs / quick.weeks, slowest: quick.slowestNormalWeekMs, rollover: quick.rolloverWeekMs, weeks: quick.weeks,
      active: quick.game.world.active, saveBytes: Buffer.byteLength(encodeSaveFile(serializeGame(quick.game)), 'utf8'), load: load(),
    };
  }
  out.loadEnd = load();
  const file = process.env.PERF_OUT ?? '/tmp/uzun-perf.json';
  writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
});
