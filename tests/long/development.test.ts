/**
 * Gelişim ölçümü (V8 / GELISIM8): `LONG_WORLD`, `LONG_SEEDS`, `LONG_SEASONS`, `LONG_OUT`, `LONG_TAG` ile `npm run long`
 * yapılandırmasında koşar (`npx vitest run --config vitest.long.config.ts tests/long/development.test.ts`).
 * Simülasyonu değiştirmez: her sezon sonunda oyuncuların yaş/CA/PA örneklerini toplar, `<etiket>-gelisim-<dünya>-<tohum>-<sezon>.json` yazar.
 * Rapor: `node scripts/development-report.mjs <klasör> <etiket>` (ya da dış betik).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/engine';
import { simulateSeasons } from '../balance/harness';
import { ageOn } from '../../src/engine/core/gameDate';
import { P } from '../../src/engine/model/attrs';
import { bestPosition } from '../../src/engine/player/rating';

const WORLDS: Record<string, { nations: number[]; active?: number[]; light?: boolean } | undefined> = {
  tek: undefined,
  alti: { nations: [0, 1, 2, 3, 4, 5] },
};
const worlds = (process.env.LONG_WORLD ?? 'tek').split(',').map((w) => w.trim()).filter(Boolean);
const seasons = Number(process.env.LONG_SEASONS ?? 10);
const out = process.env.LONG_OUT ?? 'long-results';
const tag = process.env.LONG_TAG ?? 'gelisim';
const seeds = (process.env.LONG_SEEDS ?? 'v4-ayar-1').split(',').map((s) => s.trim()).filter(Boolean);

/** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 orta saha, 4 kanat/AMC, 5 forvet. */
function groupOf(pos: number): number {
  if (pos === P.GK) return 0;
  if (pos === P.DC) return 1;
  if (pos === P.DL || pos === P.DR || pos === P.WBL || pos === P.WBR) return 2;
  if (pos === P.DM || pos === P.MC || pos === P.ML || pos === P.MR) return 3;
  if (pos === P.ST) return 5;
  return 4;
}

interface Track {
  group: number;
  /** [yaş, CA, PA] örnekleri (her sezon sonu). */
  s: [number, number, number][];
}

const quantile = (sorted: number[], q: number) => (sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!);

describe.each(worlds)('gelişim koşusu: %s', (world) => {
  it.each(seeds)(`%s, ${seasons} sezon`, (seed) => {
    expect(world in WORLDS).toBe(true);
    const tracks = new Map<number, Track>();
    const perSeason: Record<string, number>[] = [];
    const run = simulateSeasons(seed, seasons, 0, false, WORLDS[world], {
      onSeasonEnd: (game: GameState) => {
        const cas: number[] = [];
        const add = (p: GameState['players'][number], inClub: boolean) => {
          const age = ageOn(p.birth, game.today);
          let t = tracks.get(p.id);
          if (!t) {
            t = { group: groupOf(bestPosition(p.attrs, p.pos)), s: [] };
            tracks.set(p.id, t);
          }
          t.s.push([age, p.ca, p.pa]);
          if (inClub && age >= 17) cas.push(p.ca);
        };
        for (const p of game.players) add(p, p.clubId !== null);
        for (const club of game.clubs) for (const p of club.u19) add(p, false);
        cas.sort((a, b) => b - a);
        const n = cas.length;
        perSeason.push({
          season: game.season, n,
          mean: cas.reduce((s, v) => s + v, 0) / Math.max(1, n),
          top100: cas.slice(0, 100).reduce((s, v) => s + v, 0) / Math.max(1, Math.min(100, n)),
          ge140: cas.filter((v) => v >= 140).length, ge150: cas.filter((v) => v >= 150).length,
          ge160: cas.filter((v) => v >= 160).length, ge170: cas.filter((v) => v >= 170).length,
          p50: quantile([...cas].reverse(), 0.5), p90: quantile([...cas].reverse(), 0.9), p99: quantile([...cas].reverse(), 0.99),
        });
      },
    });
    const result = {
      tag, world, seed, seasons, elapsedMs: Math.round(run.elapsedMs), perSeason,
      tracks: [...tracks.entries()].map(([id, t]) => [id, t.group, t.s]),
    };
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `${tag}-gelisim-${world}-${seed}-${seasons}.json`), JSON.stringify(result));
    expect(perSeason.length).toBe(seasons);
  }, 7_200_000);
});
