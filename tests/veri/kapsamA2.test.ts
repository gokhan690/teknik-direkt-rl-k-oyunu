/**
 * V4 A2 — kapsamın yeniden ölçümü. Tek sorgu (`dataInfo` → `measure`) başlangıç dünyasını, `packMeasure` bütün
 * paketi aynı etiket kuralıyla sayar; veri ekranı da aynı sorguyu gösterir. `A2_OLCUM=<yol>` verilirse sayılar
 * JSON olarak o dosyaya yazılır (`docs/V4-VERI-DENETIM.md` A2 bölümündeki tablo bu çıktıdan alınır).
 * Ölçülen dünya V3 raporuyla aynıdır: altı ülke, tohum 'istanbul', 1 Temmuz 2026.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_PACK, runQuery } from '../../src/engine';
import { DATA_LABELS, LABEL_FIELDS, OFFICIAL_KINDS, packMeasure, sharePct, type DataMeasure } from '../../src/engine/datapack/provenance';
import { packSquadTeams } from '../../src/engine/datapack/schema';

const START = '2026-07-01';
const game = createGame({ seed: 'istanbul', managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
const info = runQuery(game, 'dataInfo', {});
const world = info.measure!;
const whole = packMeasure(DEFAULT_PACK, START);

function consistent(m: DataMeasure): void {
  expect(m.official + m.press + m.estimate).toBe(m.cells);
  expect(m.officialKinds.reduce((a, b) => a + b, 0)).toBe(m.official);
  for (const row of m.labels.slice(0, LABEL_FIELDS.length)) expect(row.counts.reduce((a, b) => a + b, 0), row.field).toBe(m.players);
  expect(m.labels.find((r) => r.field === 'contractEnd')!.counts[DATA_LABELS.indexOf('disclosed')]).toBe(m.contractEnds);
  expect(m.labels.find((r) => r.field === 'wage')!.counts[DATA_LABELS.indexOf('disclosed')]).toBe(m.wages);
}

describe('V4 A2 — kapsam ölçümü', () => {
  it('ölçüm kendi içinde tutarlıdır (başlangıç dünyası ve bütün paket)', () => {
    consistent(world);
    consistent(whole);
    expect(world.players).toBe(info.packPlayers);
    expect(world.official).toBe(info.verified.reduce((a, b) => a + b, 0));
    expect(sharePct(world.official, world.cells)).toBe(info.verifiedPct);
    expect(whole.players).toBe(packSquadTeams(DEFAULT_PACK.nations).reduce((n, t) => n + t.players.length, 0));
  });

  it('resmî kaynak payı, basın teyidi ve tahmin ayrı ayrı raporlanır; birleşik teyit oranı resmî sayılmaz', () => {
    // Resmî + basın birlikte "teyit" oranını verir; resmî pay bunun yalnızca bir parçasıdır.
    const confirmed = sharePct(world.official + world.press, world.cells);
    expect(sharePct(world.official, world.cells)).toBeLessThanOrEqual(confirmed);
    expect(sharePct(world.official, world.cells) + sharePct(world.press, world.cells) + sharePct(world.estimate, world.cells)).toBeCloseTo(100, 0);
  });

  it('doğrudan ölçülmüş özelliği olan oyuncu sayısı paketten sayılanla aynıdır', () => {
    let direct = 0;
    let stats = 0;
    for (const team of packSquadTeams(DEFAULT_PACK.nations)) {
      for (const p of team.players) {
        if (p.attrs && Object.keys(p.attrs).length > 0) direct++;
        if (p.stats) stats++;
      }
    }
    expect(whole.directAttrs).toBe(direct);
    expect(whole.withStats).toBe(stats);
  });

  it('sayıları yazar', () => {
    const out = {
      pack: { id: DEFAULT_PACK.id, version: info.version, date: info.date }, start: START, labels: DATA_LABELS, officialKinds: OFFICIAL_KINDS,
      world: { ...world, generated: info.generated, verifiedDeals: info.deals, unverifiedDeals: info.dealsUnverified,
        officialPct: sharePct(world.official, world.cells), pressPct: sharePct(world.press, world.cells), estimatePct: sharePct(world.estimate, world.cells) },
      whole: { ...whole, officialPct: sharePct(whole.official, whole.cells), pressPct: sharePct(whole.press, whole.cells), estimatePct: sharePct(whole.estimate, whole.cells) },
    };
    if (process.env.A2_OLCUM) writeFileSync(process.env.A2_OLCUM, `${JSON.stringify(out, null, 1)}\n`);
    expect(out.world.players).toBeGreaterThan(0);
  });
});
