/**
 * §15 ücret ayrıştırması: sezon başı (1 Temmuz, devirden sonra) ücret ortancasının değişimini kaynaklarına ayırır.
 * Ardışık iki sezon başı arasında: kalan oyuncu + aynı sözleşme, yenilenen sözleşme (aynı kulüp), kulüp değiştiren,
 * yeni giren (altyapı / serbest / başka), çıkan. Ülke kırılımı kulübün ülkesine göre.
 * Ortam: UZUN_SEED, UZUN_SEASONS (3), UZUN_OUT. Çalıştırma: `npx vitest run --config vitest.lab.config.ts tests/lab/ucret.lab.ts`.
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, autoPickUserLineup, createGame, finishUserMatch, takeJob, type GameState,
} from '../../src/engine';
import { clubPay } from '../../src/engine/transfer/contract';
import { splitDemand, wageDemand } from '../../src/engine/player/value';
import { groupOf } from '../../src/engine/player/groups';

interface Row { wage: number; start: number; club: number; nation: number; ca: number; age: number; demand: number; pay: number }

const med = (a: number[]) => (a.length === 0 ? 0 : [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!);

function take(game: GameState): Map<number, Row> {
  const m = new Map<number, Row>();
  for (const p of game.players) {
    if (p.clubId === null || !p.contract) continue;
    const club = game.clubs[p.clubId]!;
    m.set(p.id, {
      wage: p.contract.wage, start: p.contract.start, club: club.id, nation: club.nation, ca: p.ca,
      age: (game.today - p.birth) / 365.2425, demand: splitDemand(wageDemand(p, game.today) * clubPay(game, club), p.contract.role, groupOf(p)).wage, pay: clubPay(game, club),
    });
  }
  return m;
}

it('ücret ayrıştırması', () => {
  const seed = process.env.UZUN_SEED ?? 'istanbul';
  const seasons = Number(process.env.UZUN_SEASONS ?? 3);
  const game = createGame({ seed, managerName: 'Ucret', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0] });
  const snaps: Map<number, Row>[] = [take(game)];
  const reps: number[][] = [game.clubs.map((c) => c.rep)];
  const kinds: Record<string, string>[] = [];
  const final = game.season + seasons;
  while (game.season < final) {
    const before = game.season;
    const r = advance(game, { maxDays: 1 });
    if (r.stop === 'match') {
      autoPickUserLineup(game);
      finishUserMatch(game);
    }
    if (r.stop === 'fired') takeJob(game, game.user.offers.find((id) => game.world.active.includes(game.clubs[id]!.nation)) ?? game.user.offers[0]!);
    if (r.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
    if (game.season !== before) {
      snaps.push(take(game));
      reps.push(game.clubs.map((c) => c.rep));
      const k: Record<string, string> = {};
      for (const t of game.transfers.history) k[t.player] = t.kind;
      kinds.push(k);
    }
  }
  const lines: string[] = [];
  for (let i = 1; i < snaps.length; i++) {
    const a = snaps[i - 1]!;
    const b = snaps[i]!;
    for (const nation of [-1, 0, 1, 2, 3, 4, 5]) {
      const inN = (r: Row) => nation < 0 || r.nation === nation;
      const A = [...a.values()].filter(inN);
      const B = [...b.values()].filter(inN);
      const same: number[] = [];
      const renew: [number, number, number][] = [];
      const moved: [number, number][] = [];
      const entered: Record<string, number[]> = {};
      const exited: number[] = [];
      for (const [id, rb] of b) {
        if (!inN(rb)) continue;
        const ra = a.get(id);
        if (!ra) {
          const kind = kinds[i - 1]![id] ?? 'önceki';
          (entered[kind] ??= []).push(rb.wage);
        } else if (ra.club !== rb.club) moved.push([ra.wage, rb.wage]);
        else if (ra.start !== rb.start) renew.push([ra.wage, rb.wage, rb.demand]);
        else same.push(rb.wage);
      }
      for (const [id, ra] of a) if (inN(ra) && !(b.get(id)?.nation === ra.nation)) exited.push(ra.wage);
      const ratio = (l: [number, number][]) => med(l.map(([x, y]) => y / Math.max(1, x))).toFixed(3);
      const repA = game.clubs.filter((c) => nation < 0 || c.nation === nation).map((c) => reps[i - 1]![c.id]!);
      const repB = game.clubs.filter((c) => nation < 0 || c.nation === nation).map((c) => reps[i]![c.id]!);
      lines.push([
        `s${i}`, `n${nation}`, `med ${med(A.map((r) => r.wage))}→${med(B.map((r) => r.wage))}`, `n ${A.length}→${B.length}`,
        `same ${same.length} med ${med(same)}`, `renew ${renew.length} ratio ${ratio(renew.map(([x, y]) => [x, y]))} down ${renew.filter(([x, y]) => y < x).length}`,
        `moved ${moved.length} ratio ${ratio(moved)}`,
        `in ${Object.entries(entered).map(([k, v]) => `${k}:${v.length}/${med(v)}`).join(' ')}`, `out ${exited.length}/${med(exited)}`,
        `demand/wage(A) ${med(A.map((r) => r.demand / Math.max(1, r.wage))).toFixed(2)}`, `pay ${med(A.map((r) => r.pay)).toFixed(2)}→${med(B.map((r) => r.pay)).toFixed(2)}`,
        `rep ${med(repA)}→${med(repB)}`,
      ].join(' | '));
    }
  }
  const out = process.env.UZUN_OUT ?? `/tmp/uzun-ucret-${seed}.txt`;
  writeFileSync(out, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
