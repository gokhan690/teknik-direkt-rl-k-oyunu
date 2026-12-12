/**
 * §12 ölçümü (2B maç görünümü): izlenen maçın motor süresi, maç görünümünün (canlı sorgu) boyutu ve süresi,
 * kritik an konum kaydının kayıt dosyasına etkisi ve çizimin kare başına hesap süresi.
 * Çalıştırma: `npx vitest run --config vitest.lab.config.ts tests/lab/scene.lab.ts`. Sonuç `scratch/lab/scene.md`.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { it } from 'vitest';
import { canonicalStringify } from '../../src/engine/core/hash';
import { playToEnd } from '../../src/engine/match/engine';
import type { MatchEvent } from '../../src/engine/match/types';
import { encodeSaveFile, serializeGame } from '../../src/engine/save/save';
import { setupMatch } from '../../src/engine/sim/matchday';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../../src/engine/sim/userMatch';
import { newGame, playToFirstMatch } from '../../src/engine/testkit';
import { matchView } from '../../src/engine/views/matchView';
import { spotTarget, type DotInput } from '../../src/app/ui/pitchLayout';

const NEW_FIELDS = ['rp', 'dp', 'l', 'oa'] as const;
const strip = (events: MatchEvent[]): MatchEvent[] =>
  events.map((e) => {
    const c = { ...e } as Record<string, unknown>;
    for (const k of NEW_FIELDS) delete c[k];
    return c as unknown as MatchEvent;
  });
const kb = (n: number) => (n / 1024).toFixed(1);
const now = () => performance.now();

it('sahne ölçümü', () => {
  const out: string[] = ['# §12 ölçümü', ''];
  const N = Number(process.env.N ?? 30);

  // 1) Motor: izlenen (verbose) ve izlenmeyen maçın süresi.
  const g = newGame('sahne-olcum');
  let entries = 0;
  let traced = 0;
  const run = (verbose: boolean, count = false): number => {
    const t0 = now();
    for (let f = 0; f < N; f++) {
      const ms = setupMatch(g, g.fixtures[f]!, verbose, [true, true]);
      playToEnd(ms);
      if (count) {
        entries += ms.events.filter((e) => e.t === 24).length;
        traced += ms.events.filter((e) => e.rp !== undefined || e.dp !== undefined).length;
      }
    }
    return (now() - t0) / N;
  };
  run(true, true);
  run(false);
  const rounds: [number[], number[]] = [[], []];
  for (let k = 0; k < 5; k++) {
    rounds[0].push(run(false));
    rounds[1].push(run(true));
  }
  const median = (a: number[]) => [...a].sort((x, y) => x - y)[2]!;
  const times = { quiet: median(rounds[0]), verbose: median(rounds[1]) };
  out.push(`## Motor (${N} maç × 5 tur, ortanca; bu makine)`, '', '| maç | ms/maç |', '|---|---:|',
    `| izlenmeyen | ${times.quiet.toFixed(1)} |`, `| izlenen (olay + iz) | ${times.verbose.toFixed(1)} |`, '',
    `İzlenen maç başına giriş: ${(entries / N).toFixed(1)}, konum kaydı taşıyan olay: ${(traced / N).toFixed(1)}`, '');

  // 2) Canlı görünüm: 60. dakikada tam görünüm ve artımlı sorgu.
  const live = newGame('sahne-olcum-canli', 5);
  playToFirstMatch(live);
  startUserMatch(live);
  for (let i = 0; i < 20 && live.live!.sec < 3600; i++) stepUserMatch(live, 600);
  const reps = 200;
  let t0 = now();
  let size = 0;
  for (let i = 0; i < reps; i++) size = JSON.stringify(matchView(live)).length;
  const fullMs = (now() - t0) / reps;
  const count = live.live!.events.length;
  t0 = now();
  let inc = 0;
  for (let i = 0; i < reps; i++) inc = JSON.stringify(matchView(live, count - 3)).length;
  const incMs = (now() - t0) / reps;
  const view = matchView(live)!;
  const spotBytes = JSON.stringify(view.players.map((p) => p.spot ?? null)).length + JSON.stringify(view.lines).length;
  out.push('## Canlı maç görünümü (60. dk)', '', '| sorgu | KB | ms |', '|---|---:|---:|',
    `| tam (olaylar dahil) | ${kb(size)} | ${fullMs.toFixed(2)} |`, `| artımlı (son 3 olay) | ${kb(inc)} | ${incMs.toFixed(2)} |`, '',
    `Oyuncu konumları + savunma hatları: ${spotBytes} bayt / sorgu.`, '');

  // 3) Kayıt boyutu: maç içinde (60. dk) ve maç sonrası (rapor) — yeni alanlarla ve onlarsız.
  const measure = (state: typeof live) => {
    const text = encodeSaveFile(serializeGame(state));
    return { raw: text.length, gz: gzipSync(text).length };
  };
  const withLive = measure(live);
  const liveEvents = live.live!.events;
  live.live!.events = strip(liveEvents);
  const withoutLive = measure(live);
  live.live!.events = liveEvents;
  for (let i = 0; i < 40 && live.live!.period !== 4; i++) stepUserMatch(live, 600);
  finishUserMatch(live);
  const report = live.lastMatch!;
  const withReport = measure(live);
  const reportEvents = report.events;
  report.events = strip(reportEvents);
  const withoutReport = measure(live);
  report.events = reportEvents;
  const eventBytes = canonicalStringify(reportEvents).length - canonicalStringify(strip(reportEvents)).length;
  out.push('## Kayıt dosyası', '', '| an | yeni alanlarla (KB / gzip KB) | yeni alanlar olmadan | fark (bayt / gzip bayt) |', '|---|---:|---:|---:|',
    `| maç içinde, 60. dk | ${kb(withLive.raw)} / ${kb(withLive.gz)} | ${kb(withoutLive.raw)} / ${kb(withoutLive.gz)} | ${withLive.raw - withoutLive.raw} / ${withLive.gz - withoutLive.gz} |`,
    `| maç sonrası (son maç raporu) | ${kb(withReport.raw)} / ${kb(withReport.gz)} | ${kb(withoutReport.raw)} / ${kb(withoutReport.gz)} | ${withReport.raw - withoutReport.raw} / ${withReport.gz - withoutReport.gz} |`,
    '', `Son maç raporundaki ${reportEvents.length} olayın yeni alanları: ${eventBytes} bayt (yalnızca son maç saklanır).`, '');

  // 4) Çizim: kare başına 22 oyuncunun hedef hesabı.
  const dots: DotInput[] = view.players.filter((p) => p.spot).map((p) => ({ side: p.side, row: p.pos === 0 ? 0 : 2, lateral: p.x, spot: p.spot! }));
  const frames = 20000;
  t0 = now();
  let sink = 0;
  for (let i = 0; i < frames; i++) {
    const ball = { x: (i % 97) / 97, y: (i % 31) / 31 };
    for (const d of dots) sink += spotTarget(d, ball, i & 1).x;
  }
  const perFrame = ((now() - t0) * 1000) / frames;
  out.push('## Çizim hesabı', '', `${dots.length} oyuncu: kare başına ${perFrame.toFixed(2)} µs (bu makine; ${sink > 0 ? 'ok' : ''}).`, '');

  mkdirSync('scratch/lab', { recursive: true });
  writeFileSync('scratch/lab/scene.md', out.join('\n'));
  console.log(out.join('\n'));
});
