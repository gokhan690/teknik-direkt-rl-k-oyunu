// Uzun koşu raporu: `npm run long` çıktısını (long-results/*.json) V3 taban ölçümleriyle (tests/long/baseline/*.json)
// aynı tohum ve aynı ayarla yan yana koyar ve Markdown yazar.
//
//   node scripts/long-report.mjs [çıktı.md]          (verilmezse standart çıktıya yazar)
//   LONG_OUT=long-results LONG_TAG=v4 node scripts/long-report.mjs docs/V4-UZUN-KARIYER-TABLO.md
//
// Rapor yalnız dosyalarda bulunan koşuları yazar; eksik koşu "koşulmadı" olarak görünür, başka tohumla doldurulmaz.

import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const BASE_DIR = 'tests/long/baseline';
const NEW_DIR = process.env.LONG_OUT ?? 'long-results';
const NEW_TAG = process.env.LONG_TAG ?? 'v4';
const BASE_TAG = 'v3';
const WORLDS = [
  ['tek', 'Tek ülke'],
  ['alti', 'Altı ülke'],
  ['havuz', 'Altı ülke + kıta havuzu'],
  ['istanbul', 'Senaryo "istanbul" (altı ülke + havuz, kulüp 0)'],
];
const TUNING = ['v4-ayar-1', 'v4-ayar-2', 'v4-ayar-3'];
const VALIDATION = ['v4-dogrulama-1', 'v4-dogrulama-2', 'v4-dogrulama-3'];
const CHECKPOINTS = [1, 5, 10, 15, 20, 25, 30];

function load(dir, tag) {
  const runs = new Map();
  if (!existsSync(dir)) return runs;
  for (const file of readdirSync(dir).sort()) {
    if (!file.startsWith(`${tag}-`) || !file.endsWith('.json')) continue;
    const run = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    if (!Array.isArray(run.lines)) continue;
    runs.set(`${run.world}|${run.seed}|${run.seasons}`, run);
  }
  return runs;
}

const base = load(BASE_DIR, BASE_TAG);
const next = load(NEW_DIR, NEW_TAG);

const pct = (x) => (x === undefined || x === null ? '—' : `%${(x * 100).toFixed(1).replace('.', ',')}`);
const num = (x, digits = 0) => (x === undefined || x === null ? '—' : Number(x).toFixed(digits).replace('.', ','));
const money = (x) => (x === undefined || x === null ? '—' : x >= 1e9 ? `${num(x / 1e9, 2)} Mr` : x >= 1e6 ? `${num(x / 1e6, 1)} M` : `${num(x / 1e3, 0)} B`);
const mb = (x) => (x === undefined || x === null ? '—' : `${num(x / 1048576, 1)} MB`);
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const mean = (list) => (list.length === 0 ? null : list.reduce((a, b) => a + b, 0) / list.length);
const lineAt = (run, n) => run?.lines[n - 1];
const seedKind = (seed) => (TUNING.includes(seed) ? 'ayar' : VALIDATION.includes(seed) ? 'doğrulama' : 'senaryo');

const out = [];
out.push('# Uzun kariyer ölçümleri: V3 ↔ V4', '');
out.push(`Taban: \`${BASE_DIR}\` (V3, bc3dae8; aynı ölçüm betiği V3 kaynak ağacında koşuldu). Yeni: \`${NEW_DIR}\` (${NEW_TAG}).`);
out.push('Her satır aynı tohum ve aynı dünya ayarıyla iki sürümün ölçümüdür. Ayar tohumları katsayı seçerken görülmüştür;', 'doğrulama tohumları yalnız son ölçümde kullanılır. Eksik koşu "—" olarak görünür.', '');

function pairRows(world, seasons, pick) {
  const rows = [];
  for (const seed of [...TUNING, ...VALIDATION, 'istanbul']) {
    const a = base.get(`${world}|${seed}|${seasons}`);
    const b = next.get(`${world}|${seed}|${seasons}`);
    if (!a && !b) continue;
    rows.push([`\`${seed}\``, seedKind(seed), ...pick(a, b)]);
  }
  return rows;
}

for (const [world, title] of WORLDS) {
  const has = [...base.keys(), ...next.keys()].some((k) => k.startsWith(`${world}|`));
  if (!has) continue;
  out.push(`## ${title}`, '');
  out.push('### 10 sezon: maaş / gelir, iflas, ortalama güç', '');
  out.push(table(
    ['Tohum', 'Tür', 'M/G 1. sezon V3', 'V4', 'M/G 5. V3', 'V4', 'M/G 10. V3', 'V4', 'İflas V3', 'V4', 'Ort. CA 10. V3', 'V4', 'Kayıt 10. V3', 'V4'],
    pairRows(world, 10, (a, b) => [
      pct(lineAt(a, 1)?.all.ratio), pct(lineAt(b, 1)?.all.ratio), pct(lineAt(a, 5)?.all.ratio), pct(lineAt(b, 5)?.all.ratio),
      pct(lineAt(a, 10)?.all.ratio), pct(lineAt(b, 10)?.all.ratio),
      num(a ? Math.max(...a.lines.map((l) => l.all.bankrupt)) : null), num(b ? Math.max(...b.lines.map((l) => l.all.bankrupt)) : null),
      num(lineAt(a, 10)?.caMean, 1), num(lineAt(b, 10)?.caMean, 1), mb(a?.finalSaveBytes), mb(b?.finalSaveBytes),
    ]),
  ), '');
  const a30 = [...base.values()].find((r) => r.world === world && r.seasons === 30);
  const b30 = [...next.values()].find((r) => r.world === world && r.seasons === 30 && (!a30 || r.seed === a30.seed));
  if (a30 || b30) {
    const seed = (a30 ?? b30).seed;
    out.push(`### 30 sezon (tohum \`${seed}\`): sezon kesitleri`, '');
    out.push(table(
      ['Sezon', 'M/G V3', 'V4', 'Lig M/G V3', 'V4', 'İflas V3', 'V4', 'Eksi kasa V3', 'V4', 'Ort. CA V3', 'V4', 'İlk 100 CA V3', 'V4', 'Ortanca değer V3', 'V4', 'Ort. ücret V3', 'V4', 'U21 dk payı V3', 'V4'],
      CHECKPOINTS.map((n) => {
        const a = lineAt(a30, n);
        const b = lineAt(b30, n);
        return [
          String(n), pct(a?.all.ratio), pct(b?.all.ratio), pct(a?.league.ratio), pct(b?.league.ratio), num(a?.all.bankrupt), num(b?.all.bankrupt),
          num(a?.negativeCash), num(b?.negativeCash), num(a?.caMean, 1), num(b?.caMean, 1), num(a?.caTop100, 1), num(b?.caTop100, 1),
          money(a?.valueMedian), money(b?.valueMedian), money(a?.wageMean), money(b?.wageMean), pct(a?.minsU21), pct(b?.minsU21),
        ];
      }),
    ), '');
    out.push('### 30 sezon: on yıllık ortalamalar', '');
    const decade = (run, from, to, pick) => (run ? mean(run.lines.slice(from - 1, to).map(pick).filter((x) => typeof x === 'number')) : null);
    out.push(table(
      ['On yıl', 'M/G V3', 'V4', 'Lig M/G V3', 'V4', 'Hafif M/G V3', 'V4', 'En yüksek iflas V3', 'V4', 'Ort. CA V3', 'V4', 'Satış bedel/değer ortancası V3', 'V4'],
      [[1, 10], [11, 20], [21, 30]].map(([from, to]) => [
        `${from}–${to}`,
        pct(decade(a30, from, to, (l) => l.all.ratio)), pct(decade(b30, from, to, (l) => l.all.ratio)),
        pct(decade(a30, from, to, (l) => l.league.ratio)), pct(decade(b30, from, to, (l) => l.league.ratio)),
        pct(decade(a30, from, to, (l) => (l.light.clubs > 0 ? l.light.ratio : undefined))), pct(decade(b30, from, to, (l) => (l.light.clubs > 0 ? l.light.ratio : undefined))),
        num(a30 ? Math.max(...a30.lines.slice(from - 1, to).map((l) => l.all.bankrupt)) : null), num(b30 ? Math.max(...b30.lines.slice(from - 1, to).map((l) => l.all.bankrupt)) : null),
        num(decade(a30, from, to, (l) => l.caMean), 1), num(decade(b30, from, to, (l) => l.caMean), 1),
        num(decade(a30, from, to, (l) => l.sales?.median), 2), num(decade(b30, from, to, (l) => l.sales?.median), 2),
      ]),
    ), '');
    out.push('### 30 sezon: ülke ve gelir grubuna göre maaş / gelir (on yıllık ortalama)', '');
    const groups = new Map();
    for (const [tag, run] of [['V3', a30], ['V4', b30]]) {
      if (!run) continue;
      for (const [d, [from, to]] of [[1, 10], [11, 20], [21, 30]].entries()) {
        for (const line of run.lines.slice(from - 1, to)) {
          for (const g of [...line.nations.filter((n) => n.clubs >= 18), ...line.tiers, ...line.incomeGroups]) {
            const key = g.key;
            if (!groups.has(key)) groups.set(key, {});
            const slot = groups.get(key);
            const id = `${tag}${d}`;
            (slot[id] ??= []).push(g.ratio);
          }
        }
      }
    }
    out.push(table(
      ['Grup', '1–10 V3', 'V4', '11–20 V3', 'V4', '21–30 V3', 'V4'],
      [...groups.entries()].map(([key, slot]) => [key, pct(mean(slot.V30 ?? [])), pct(mean(slot.V40 ?? [])), pct(mean(slot.V31 ?? [])), pct(mean(slot.V41 ?? [])), pct(mean(slot.V32 ?? [])), pct(mean(slot.V42 ?? []))]),
    ), '');
    out.push(`Kayıt boyutu (30. sezon sonu): V3 ${mb(a30?.finalSaveBytes)}, V4 ${mb(b30?.finalSaveBytes)} (bütçe 20 MB). En yavaş hafta: V3 ${num(a30?.slowestWeekMs)} ms, V4 ${num(b30?.slowestWeekMs)} ms.`, '');
  }
}

const problems = [...next.values()].filter((r) => r.problems.length > 0);
out.push('## Bütünlük', '');
out.push(problems.length === 0 ? `${NEW_TAG}: ${next.size} koşunun hiçbirinde durum bütünlüğü sorunu yok.` : problems.map((r) => `- ${r.world} / ${r.seed} / ${r.seasons}: ${r.problems.slice(0, 5).join('; ')}`).join('\n'), '');

const text = `${out.join('\n')}\n`;
if (process.argv[2]) writeFileSync(process.argv[2], text);
else process.stdout.write(text);
