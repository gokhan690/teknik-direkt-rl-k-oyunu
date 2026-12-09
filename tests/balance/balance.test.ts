import { describe, expect, it } from 'vitest';
import { formatReport, isInRange, saveSizeBytes, simulateSeasons, type Metric } from './harness';

const SEASONS = 10;
const SEED = 'denge-2026';

/**
 * Performans bütçesi: orta seviye Android telefonda bir hafta < 2 sn.
 * Telefonun bu makineden ~6 kat yavaş olduğu varsayılır → burada hafta başına 350 ms eşiği.
 */
const WEEK_BUDGET_MS = 350;
const SAVE_BUDGET_BYTES = 20 * 1024 * 1024;

describe(`denge testi: ${SEASONS} sezon arayüzsüz simülasyon`, () => {
  const run = simulateSeasons(SEED, SEASONS);

  const metrics: Metric[] = [
    { id: 'perf.slowestWeek', label: 'En yavaş hafta', value: run.slowestWeekMs, min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'perf.avgWeek', label: 'Ortalama hafta', value: run.elapsedMs / run.weeks, min: 0, max: WEEK_BUDGET_MS / 4, unit: 'ms' },
    { id: 'save.size', label: 'Kayıt boyutu (sıkıştırılmamış)', value: saveSizeBytes(run.game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
    { id: 'sim.weeks', label: 'Simüle edilen hafta', value: run.weeks, min: SEASONS * 52, max: SEASONS * 52 },
    { id: 'sim.queue', label: 'Kuyruktaki olay (sızıntı yok)', value: run.game.queue.length, min: 1, max: 1 },
    { id: 'sim.inbox', label: 'Gelen kutusu kaydı (sınırlı)', value: run.game.inbox.length, min: 1, max: 200 },
  ];

  it('metrik raporu', () => {
    console.log(formatReport(`Denge raporu — tohum "${SEED}", ${SEASONS} sezon`, metrics));
    expect(metrics.length).toBeGreaterThan(0);
  });

  it.each(metrics.map((m) => [m.id, m] as const))('%s hedef aralıkta', (_id, metric) => {
    expect(isInRange(metric), `${metric.label}: ${metric.value} ∉ [${metric.min}, ${metric.max}]`).toBe(true);
  });

  it('aynı tohumla ikinci koşu her sezon sonunda aynı özeti verir', () => {
    expect(simulateSeasons(SEED, SEASONS).seasonHashes).toEqual(run.seasonHashes);
  });

  it('farklı tohum farklı sonuç verir', () => {
    expect(simulateSeasons(`${SEED}-b`, 2).seasonHashes).not.toEqual(run.seasonHashes.slice(0, 2));
  });
});
