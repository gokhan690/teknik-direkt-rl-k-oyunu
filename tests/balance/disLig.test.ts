/**
 * En büyük dünya: altı Avrupa ülkesi + kıta havuzu + üç Avrupa dışı lig ve onların kıta kupaları (290 lig kulübü, 90 + 32 havuz kulübü). Bu ligler yeni oyunda
 * kapalı gelir; hepsini açan kullanıcı için süre ve kayıt bütçesi var olan sınırlarla ölçülür (`world.test.ts` ile aynı eşikler).
 */

import { describe, expect, it } from 'vitest';
import { OUTER_NATIONS } from '../../src/engine';
import { championOf, CUP } from '../../src/engine/comp/cup';
import { REGION_CUPS } from '../../src/engine/comp/regions';
import { annualIncome } from '../../src/engine/finance/income';
import { packNation } from '../../src/engine/world/pack';
import { formatReport, isInRange, saveSizeBytes, simulateSeasons, type Metric } from './harness';

const SEASONS = Number(process.env.BALANCE_WORLD_SEASONS ?? 10);
const SEED = `${process.env.BALANCE_SEED ?? 'dunya-2026'}-dis`;
const SCALE = Number(process.env.PERF_SCALE ?? 1);
const WEEK_BUDGET_MS = 330 * SCALE;
const POOL_WEEK_LIMIT_MS = 450 * SCALE;
const FULL_WEEK_LIMIT_MS = 900 * SCALE;
const ROLLOVER_LIMIT_MS = 750 * SCALE;
const SAVE_BUDGET_BYTES = 20 * 1024 * 1024;

describe(`Avrupa dışı ligler açık: ${SEASONS} sezon`, () => {
  const run = simulateSeasons(SEED, SEASONS, 0, false, { nations: [0, 1, 2, 3, 4, 5, ...OUTER_NATIONS], active: [0], light: true });
  const { game, seasons } = run;
  const first = seasons[0]!;
  const last = seasons[seasons.length - 1]!;
  const avg = (pick: (s: (typeof seasons)[number]) => number) => seasons.reduce((sum, s) => sum + pick(s), 0) / seasons.length;
  /** Ligin yıllık maaşının gelirine oranı (son sezon sonu). */
  const wages = (nation: number) => {
    const clubs = game.clubs.filter((c) => c.nation === nation);
    const income = clubs.reduce((sum, c) => sum + annualIncome(c.rep, packNation(game, nation).wealth), 0);
    const paid = game.players.reduce((sum, p) => sum + (p.clubId !== null && game.clubs[p.clubId]!.nation === nation ? p.contract!.wage * 52 : 0), 0);
    return (100 * paid) / income;
  };
  const complete = game.archive.filter((a) => OUTER_NATIONS.every((n) =>
    a.comps.some((c) => game.comps[c.comp]!.nation === n && championOf(c) >= 0) && a.cups.some((c) => c.nation === n && c.kind === CUP.national && c.winner >= 0))).length;

  const regions = game.archive.filter((a) => REGION_CUPS.every((r) => a.cups.some((c) => c.nation < 0 && c.kind === r.kind && c.winner >= 0))).length;

  const metrics: Metric[] = [
    { id: 'outer.clubs', label: 'Kulüp sayısı (lig + havuz)', value: game.clubs.length, min: 412, max: 412 },
    { id: 'outer.integrity', label: 'Durum bütünlüğü sorunu', value: seasons.reduce((n, s) => n + s.problems.length, 0), min: 0, max: 0 },
    { id: 'outer.complete', label: 'Üç ligin de şampiyonu ve kupa sahibi olan sezon', value: complete, min: SEASONS, max: SEASONS },
    { id: 'outer.regions', label: 'Üç kıta kupasının da sahibini bulduğu sezon', value: regions, min: SEASONS, max: SEASONS },
    { id: 'outer.caDrift', label: 'Ortalama CA kayması', value: (100 * (last.avgCa - run.start.avgCa)) / run.start.avgCa, min: -4, max: 4, unit: '%' },
    { id: 'outer.wages', label: 'Maaş / gelir (bütün dünya)', value: 100 * avg((s) => s.wageToIncome), min: 45, max: 70, unit: '%' },
    { id: 'outer.valueMedian', label: 'Oyuncu değeri medyanı (ilk sezon sonuna göre)', value: (100 * (last.valueMedian - first.valueMedian)) / first.valueMedian, min: -25, max: 25, unit: '%' },
    { id: 'outer.bankrupt', label: 'İflas eden kulüp', value: Math.max(...seasons.map((s) => s.bankrupt)), min: 0, max: 0 },
    { id: 'outer.squadMin', label: 'En küçük kadro', value: Math.min(...seasons.map((s) => s.squadMin)), min: 20, max: 32 },
    { id: 'outer.squadMax', label: 'En büyük kadro', value: Math.max(...seasons.map((s) => s.squadMax)), min: 20, max: 32 },
    ...OUTER_NATIONS.map((n) => ({ id: `outer.wages.${game.nations[n]!.code}`, label: `${game.nations[n]!.name}: maaş / gelir (son sezon)`, value: wages(n), min: 30, max: 70, unit: '%' })),
    { id: 'outer.slowestWeek', label: 'En yavaş hafta (sezon devri hariç)', value: run.slowestNormalWeekMs, min: 0, max: POOL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'outer.avgWeek', label: 'Ortalama hafta', value: run.fastWeeks > 0 ? run.fastElapsedMs / run.fastWeeks : 0, min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'outer.rollover', label: 'Sezon devri haftası', value: run.rolloverWeekMs, min: 0, max: ROLLOVER_LIMIT_MS, unit: 'ms' },
    { id: 'outer.movedSlowest', label: 'Bot yurt dışında: en yavaş hafta', value: run.movedSlowestWeekMs, min: 0, max: FULL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'outer.save', label: 'Kayıt boyutu (sıkıştırılmamış)', value: saveSizeBytes(game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
  ];

  it('metrik raporu', () => {
    console.log(formatReport(`Avrupa dışı ligler — tohum "${SEED}", ${SEASONS} sezon`, metrics));
    expect(metrics.length).toBeGreaterThan(0);
  });

  it.each(metrics.map((m) => [m.id, m] as const))('%s hedef aralıkta', (_id, metric) => {
    expect(isInRange(metric), `${metric.label}: ${metric.value} ∉ [${metric.min}, ${metric.max}]`).toBe(true);
  });
});
