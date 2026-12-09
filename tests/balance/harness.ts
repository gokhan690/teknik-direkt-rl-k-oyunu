/**
 * Arayüzsüz denge testi koşum takımı.
 *
 * Motoru Worker ve arayüz olmadan doğrudan çalıştırır, sezonlar boyunca simüle eder ve
 * metrikleri hedef aralıklarla karşılaştırır. Faz 1'de maç, lig ve ekonomi metrikleri
 * (docs/PLAN.md §4) buradaki listeye eklenir.
 */
import { performance } from 'node:perf_hooks';
import { advance, createGame, encodeSaveFile, hashGame, serializeGame, type GameState } from '../../src/engine';

export interface Metric {
  id: string;
  label: string;
  value: number;
  /** Kabul aralığı (uçlar dahil). */
  min: number;
  max: number;
  unit?: string;
}

export interface SimulationRun {
  game: GameState;
  seasons: number;
  weeks: number;
  /** Simülasyonun toplam süresi (ms). */
  elapsedMs: number;
  /** En yavaş haftanın süresi (ms). */
  slowestWeekMs: number;
  /** Her sezon sonundaki durum özeti. */
  seasonHashes: string[];
}

export const DAYS_PER_SEASON = 364;

/** Verilen tohumla `seasons` sezonu hafta hafta simüle eder. */
export function simulateSeasons(seed: string, seasons: number): SimulationRun {
  const game = createGame({ seed, managerName: 'Denge Testi' });
  const seasonHashes: string[] = [];
  let slowestWeekMs = 0;
  let weeks = 0;
  const start = performance.now();
  for (let season = 0; season < seasons; season++) {
    const seasonEnd = game.today + DAYS_PER_SEASON;
    while (game.today < seasonEnd) {
      const weekStart = performance.now();
      const weekEnd = Math.min(game.today + 7, seasonEnd);
      while (game.today < weekEnd) advance(game, { maxDays: weekEnd - game.today });
      slowestWeekMs = Math.max(slowestWeekMs, performance.now() - weekStart);
      weeks++;
    }
    seasonHashes.push(hashGame(game));
  }
  return { game, seasons, weeks, elapsedMs: performance.now() - start, slowestWeekMs, seasonHashes };
}

/** Kayıt dosyasının sıkıştırılmamış boyutu (bayt). */
export function saveSizeBytes(game: GameState): number {
  return Buffer.byteLength(encodeSaveFile(serializeGame(game)), 'utf8');
}

export function isInRange(metric: Metric): boolean {
  return metric.value >= metric.min && metric.value <= metric.max;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3));

/** Metrikleri hizalı bir tablo olarak yazar. */
export function formatReport(title: string, metrics: Metric[]): string {
  const rows = metrics.map((m) => [
    isInRange(m) ? 'OK ' : 'DIŞ',
    m.label,
    `${fmt(m.value)}${m.unit ? ' ' + m.unit : ''}`,
    `${fmt(m.min)} – ${fmt(m.max)}`,
  ]);
  const header = ['', 'Metrik', 'Değer', 'Hedef'];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join('  ');
  return [`\n${title}`, line(header), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line), ''].join('\n');
}
