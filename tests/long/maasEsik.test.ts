/**
 * Ücret tahmininin yetenek (CA) karşısındaki süreksizlik taraması (V4.1 / EKONOMI): `MAAS_ESIK=1 npm run long -- tests/long/maasEsik.test.ts`.
 * Her kulüplü oyuncunun CA'sı ±8 aralığında birer birer değiştirilip `estimateCurrentWage` ile ücret ızgarası çıkarılır;
 * CA başına en büyük göreli sıçrama (eski tam sayı sıra `rankBlend` 0 ile, yeni kesirli sıra ile) ve ligler bazında toplam ücret
 * yazılır. Sonuç `LONG_OUT` klasörüne `maas-esik.json`. `MAAS_ESIK` yoksa atlanır.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame, type GameState } from '../../src/engine';
import { BALANCE } from '../../src/engine/balance';
import { estimateCurrentWage, squadRankAt, squadRankSoft } from '../../src/engine/transfer/wages';
import type { Player } from '../../src/engine/model/state';

const run = process.env.MAAS_ESIK === '1';
const out = process.env.LONG_OUT ?? 'long-results';
const SPAN = 8;

interface Scan {
  mode: string;
  players: number;
  steps: number;
  maxJump: number;
  p999: number;
  p99: number;
  p95: number;
  p50: number;
  over5: number;
  over10: number;
  over15: number;
  worst: { ca: number; clubRep: number; from: number; to: number; jump: number; rankA: number; rankB: number }[];
  leagueWage: { comp: string; contracts: number; estimates: number }[];
  total: { contracts: number; estimates: number };
  contractWages: Record<number, number>;
  disclosed: number[];
}

function scan(mode: string, blend: number, lead = 0): Scan {
  (BALANCE.wage as unknown as { rankBlend: number; rankLead: number }).rankBlend = blend;
  (BALANCE.wage as unknown as { rankLead: number }).rankLead = lead;
  const g: GameState = createGame({ seed: 'maas-esik', managerName: 'Tarama', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
  const jumps: number[] = [];
  const worst: Scan['worst'] = [];
  const contractWages: Record<number, number> = {};
  const disclosed: number[] = [];
  const comps = new Map<number, { contracts: number; estimates: number }>();
  let players = 0;
  for (const p of g.players) {
    if (p.clubId === null || !p.contract || p.loan) continue;
    const club = g.clubs[p.clubId]!;
    if (!comps.has(club.comp)) comps.set(club.comp, { contracts: 0, estimates: 0 });
    const c = comps.get(club.comp)!;
    c.contracts += p.contract.wage;
    c.estimates += estimateCurrentWage(g, p) ?? 0;
    contractWages[p.id] = p.contract.wage;
    // Kaynaklı ücret: açıklanan sözleşme yürürlükte ve tutarı çevrilmiş (aksi hâlde ücret oyunun tahminidir).
    const d = p.data?.deal;
    if (p.contract.disclosed && d && d.verified === true && (d.wage !== null || (d.wages?.length ?? 0) > 0)) disclosed.push(p.id);
    players++;
    const grid: number[] = [];
    const cas: number[] = [];
    for (let d = -SPAN; d <= SPAN; d++) {
      const ca = Math.max(1, Math.min(200, p.ca + d));
      const copy = ca === p.ca ? p : ({ ...p, ca } as Player);
      grid.push(estimateCurrentWage(g, copy) ?? 0);
      cas.push(ca);
    }
    let best = 0;
    let at = -1;
    for (let i = 0; i + 1 < grid.length; i++) {
      if (cas[i + 1] === cas[i] || grid[i]! <= 0) continue;
      const j = Math.abs(grid[i + 1]! / grid[i]! - 1);
      jumps.push(j);
      if (j > best) { best = j; at = i; }
    }
    if (at >= 0 && best > 0.08) {
      const a = { ...p, ca: cas[at]! } as Player;
      const b = { ...p, ca: cas[at + 1]! } as Player;
      worst.push({ ca: cas[at]!, clubRep: club.rep, from: grid[at]!, to: grid[at + 1]!, jump: best, rankA: squadRankAt(g, club, a), rankB: blend > 0 ? squadRankSoft(g, club, b) : squadRankAt(g, club, b) });
    }
  }
  jumps.sort((a, b) => a - b);
  const q = (f: number) => jumps[Math.min(jumps.length - 1, Math.floor(jumps.length * f))] ?? 0;
  worst.sort((a, b) => b.jump - a.jump);
  const leagueWage = [...comps.entries()].sort((a, b) => a[0] - b[0]).map(([id, v]) => ({ comp: g.comps[id]!.name, ...v }));
  return {
    mode, players, steps: jumps.length, maxJump: jumps[jumps.length - 1] ?? 0, p999: q(0.999), p99: q(0.99), p95: q(0.95), p50: q(0.5),
    over5: jumps.filter((j) => j > 0.05).length, over10: jumps.filter((j) => j > 0.1).length, over15: jumps.filter((j) => j > 0.15).length,
    worst: worst.slice(0, 12), leagueWage,
    total: { contracts: leagueWage.reduce((s, l) => s + l.contracts, 0), estimates: leagueWage.reduce((s, l) => s + l.estimates, 0) },
    contractWages, disclosed,
  };
}

describe.skipIf(!run)('ücret süreksizlik taraması', () => {
  it('eski (tam sayı sıra) ve yeni (kesirli sıra) tarama', () => {
    const saved = BALANCE.wage.rankBlend;
    const savedLead = (BALANCE.wage as unknown as { rankLead: number }).rankLead;
    try {
      const before = scan('eski', 0);
      if (process.env.MAAS_GRID) {
        for (const cfg of process.env.MAAS_GRID.split(';')) {
          const [b, c] = cfg.split(':').map(Number);
          const s = scan(cfg, b!, c!);
          const lv = s.leagueWage.map((l, i) => ((l.contracts / before.leagueWage[i]!.contracts - 1) * 100).toFixed(1)).join(' ');
          const le = s.leagueWage.map((l, i) => ((l.estimates / before.leagueWage[i]!.estimates - 1) * 100).toFixed(1)).join(' ');
          console.log('GRID', cfg, 'max', s.maxJump.toFixed(3), 'p99', s.p99.toFixed(3), 'p95', s.p95.toFixed(3), '>10%', s.over10, '>15%', s.over15, 'tot c', ((s.total.contracts / before.total.contracts - 1) * 100).toFixed(2), 'e', ((s.total.estimates / before.total.estimates - 1) * 100).toFixed(2), '| c', lv, '| e', le);
        }
      }
      const after = scan('yeni', saved || 3, savedLead);
      mkdirSync(out, { recursive: true });
      const strip = ({ contractWages: _c, disclosed: _d, ...rest }: Scan) => rest;
      writeFileSync(join(out, 'maas-esik.json'), JSON.stringify({ before: strip(before), after: strip(after) }, null, 1));
      let changed = 0;
      for (const id of Object.keys(before.contractWages)) if (before.contractWages[Number(id)] !== after.contractWages[Number(id)]) changed++;
      const sourced = before.disclosed.filter((id) => before.contractWages[id] !== after.contractWages[id]).length;
      console.log('maas-esik', JSON.stringify({ before: strip(before).maxJump, after: strip(after).maxJump, changedContracts: changed, players: before.players, sourcedContracts: before.disclosed.length, sourcedChanged: sourced }));
      expect(sourced).toBe(0);
      expect(after.maxJump).toBeLessThan(before.maxJump);
      // V8 / MAAS8: CA başına sıçrama sınırı. Sürekli eğim (%4,3 yetenek + kadro sırası) en çok ~%8'dir; en büyük ölçüm,
      // 500'lük yuvarlama basamağının (10 bin üstü tutarlarda %2,5'e kadar) iki uçtaki payını da içerir.
      expect(after.p99).toBeLessThan(0.1);
      expect(after.p999).toBeLessThan(0.115);
      expect(after.maxJump).toBeLessThan(0.125);
      expect(after.over15).toBe(0);
    } finally {
      (BALANCE.wage as unknown as { rankBlend: number }).rankBlend = saved;
      (BALANCE.wage as unknown as { rankLead: number }).rankLead = savedLead;
    }
  });
});
