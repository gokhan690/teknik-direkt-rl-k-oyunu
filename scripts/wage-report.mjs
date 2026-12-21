// Maaş / gelir ayrıştırma raporu (V4 B5): uzun koşu çıktılarındaki `lines[].wage` alanını (tests/long/wageBreakdown.ts)
// dönemlere (1–10, 11–20, 21–30) ve gruplara (ülke, lig kademesi, gelir çeyreği, hafif havuz) göre Markdown'a döker.
//
//   node scripts/wage-report.mjs [çıktı.md]
//   LONG_OUT=long-results LONG_TAG=v4 node scripts/wage-report.mjs docs/V4-MAAS-AYRISTIRMA.md
//
// V3 taban dosyalarında (tests/long/baseline) `wage` alanı yoktur; onlar için mevcut alanlardan (oran, ülke/kademe/çeyrek
// oranı, ortalama ve yeni imza ücreti, tek seferlik gelir, 30+ payı, en iyi 100'ün CA'sı) aynı dönem tablosu yazılır.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE_DIR = 'tests/long/baseline';
const NEW_DIR = process.env.LONG_OUT ?? 'long-results';
const NEW_TAG = process.env.LONG_TAG ?? 'v4';

function load(dir, tag) {
  const runs = [];
  if (!existsSync(dir)) return runs;
  for (const file of readdirSync(dir).sort()) {
    if (!file.startsWith(`${tag}-`) || !file.endsWith('.json')) continue;
    const run = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    if (Array.isArray(run.lines)) runs.push(run);
  }
  return runs;
}

const pct = (x) => (x === undefined || x === null || Number.isNaN(x) ? '—' : `%${(x * 100).toFixed(1).replace('.', ',')}`);
const num = (x, d = 0) => (x === undefined || x === null || Number.isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ','));
const mr = (x) => (x === undefined || x === null ? '—' : `${num(x / 1e9, 2)} Mr`);
const money = (x) => (x === undefined || x === null ? '—' : x >= 1e9 ? `${num(x / 1e9, 2)} Mr` : x >= 1e6 ? `${num(x / 1e6, 2)} M` : `${num(x / 1e3, 0)} B`);
const mean = (list) => (list.length === 0 ? null : list.reduce((a, b) => a + b, 0) / list.length);
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const PERIODS = [[1, 10], [11, 20], [21, 30]];
const periodLines = (run, [a, b]) => run.lines.slice(a - 1, b);

/** Dönem toplamlarından oran (ortalama oran değil: toplam ücret / toplam gelir). */
function ratioOf(groups) {
  const w = groups.reduce((s, g) => s + g.ledgerWages, 0);
  const i = groups.reduce((s, g) => s + g.income, 0);
  return i > 0 ? w / i : null;
}

const out = [];
out.push('# Maaş / gelir ayrıştırması', '');
out.push('Oran = defterdeki ücret gideri / düzenli gelir (bilet, yayın, sponsor, ödül; kıta kupası dahil). Dönem değeri toplam / toplamdır.');
out.push('"Çekirdek" oran kıta kupası gelirini paydadan çıkarır. Ücret kökeni sezon sonunda yürürlükteki sözleşmelerin yıllık karşılığıdır.', '');

for (const run of load(NEW_DIR, NEW_TAG)) {
  if (!run.lines[0]?.wage) continue;
  out.push(`## ${run.tag} · ${run.world} · ${run.seed} · ${run.seasons} sezon`, '');
  const keys = run.lines[0].wage.map((g) => g.key).filter((k) => !/-\d$/.test(k));
  const periods = PERIODS.filter(([a]) => run.lines.length >= a);
  out.push('### Dönem oranları (grup başına)', '');
  out.push(table(
    ['Grup', ...periods.flatMap(([a, b]) => [`${a}–${b} oran`, `${a}–${b} çekirdek`])],
    keys.map((key) => [
      key,
      ...periods.flatMap((p) => {
        const gs = periodLines(run, p).map((l) => l.wage.find((g) => g.key === key)).filter(Boolean);
        const core = gs.reduce((s, g) => s + g.income - g.euro, 0);
        return [pct(ratioOf(gs)), pct(core > 0 ? gs.reduce((s, g) => s + g.ledgerWages, 0) / core : null)];
      }),
    ]),
  ), '');
  out.push('### Lig: sezon sezon ayrıştırma', '');
  out.push(table(
    ['Sezon', 'Oran', 'Gelir', 'Gelir Δ', 'Ücret Δ', 'Kıta payı', 'Tek seferlik / gelir', 'Ücret toplamı', 'Devreden', 'Yenilenen', 'Yeni gelen', 'Altyapı', 'Ayrılan', 'Başlangıç sözl. payı', '30+ payı', 'Yaş ort.', 'CA ort.', 'En iyi 3 CA'],
    run.lines.map((l, i) => {
      const g = l.wage.find((x) => x.key === 'league');
      return [
        `${i + 1} (${l.season})`, pct(g.ratio), mr(g.income), pct(g.incomeGrowth), pct(g.wageGrowth), pct(g.euro / Math.max(1, g.income)),
        pct(g.oneOff / Math.max(1, g.income)), mr(g.bill), mr(g.inherited), mr(g.renewed), mr(g.signed), mr(g.youth), mr(g.leavers),
        pct(g.fromStart / Math.max(1, g.bill)), pct(g.age30), num(g.ageMean, 1), num(g.caMean, 1), num(g.caTop3, 1),
      ];
    }),
  ), '');
  out.push('### Yeni gelen ve yenilenen sözleşmelerin ortalama yıllık ücreti (lig)', '');
  out.push(table(
    ['Dönem', 'Yeni gelen ort.', 'Yenilenen ort.', 'Tüm sözleşmeler ort.'],
    periods.map((p) => {
      const gs = periodLines(run, p).map((l) => l.wage.find((g) => g.key === 'league'));
      const per = (f, n) => {
        const total = gs.reduce((s, g) => s + g[n], 0);
        return total > 0 ? gs.reduce((s, g) => s + g[f], 0) / total : null;
      };
      return [`${p[0]}–${p[1]}`, money(per('signed', 'signedN')), money(per('renewed', 'renewedN')), money(per('bill', 'players'))];
    }),
  ), '');
}

out.push('## V3 taban (mevcut alanlardan)', '');
for (const run of load(BASE_DIR, 'v3')) {
  if (run.seasons < 20) continue;
  out.push(`### ${run.world} · ${run.seed} · ${run.seasons} sezon`, '');
  const rows = [];
  for (const p of PERIODS) {
    const ls = periodLines(run, p);
    if (ls.length === 0) continue;
    const r = (pick) => mean(ls.map(pick).filter((x) => x !== undefined && x !== null));
    rows.push([
      `${p[0]}–${p[1]}`, pct(r((l) => l.league.ratio)), pct(r((l) => l.incomeGroups[0]?.ratio)), pct(r((l) => l.incomeGroups[3]?.ratio)),
      pct(r((l) => l.tiers[0]?.ratio)), pct(r((l) => l.tiers[1]?.ratio)), mr(r((l) => l.league.income)), mr(r((l) => l.league.wages)),
      num(r((l) => l.wageMean)), num(r((l) => l.newWageMean)), pct(r((l) => l.oneOff / Math.max(1, l.league.income))), pct(r((l) => l.age30)),
      num(r((l) => l.caMean), 1), num(r((l) => l.caTop100), 1),
    ]);
  }
  out.push(table(['Dönem', 'Oran', 'Q1', 'Q4', '1. kademe', '2. kademe', 'Gelir', 'Ücret', 'Haftalık ücret ort.', 'Yeni imza ort.', 'Tek seferlik / gelir', '30+ oyuncu payı', 'CA ort.', 'En iyi 100 CA'], rows), '');
  const nations = run.lines[0].nations.map((n) => n.key).filter((k) => run.lines[0].nations.find((n) => n.key === k).clubs > 0);
  out.push(table(
    ['Dönem', ...nations],
    PERIODS.filter(([a]) => run.lines.length >= a).map((p) => [
      `${p[0]}–${p[1]}`, ...nations.map((k) => pct(mean(periodLines(run, p).map((l) => l.nations.find((n) => n.key === k)?.ratio ?? 0)))),
    ]),
  ), '');
}

const text = out.join('\n');
if (process.argv[2]) writeFileSync(process.argv[2], text);
else process.stdout.write(`${text}\n`);
