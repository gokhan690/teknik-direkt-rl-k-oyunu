import type { MatchState } from './types';

/**
 * Maçın plan kaydı, beşliler hâlinde [dakika, taraf, plan, diziliş, varyant]: önce iki takımın başlama
 * vuruşundaki planı (dakika 0), sonra maç içindeki değişiklikler dakika sırasıyla.
 */
export function planLog(ms: MatchState): number[] {
  const out: number[] = [];
  const rows: number[][] = [];
  ms.teams.forEach((team, side) => {
    out.push(0, side, team.base[0]!, team.base[14]!, team.base[15]!);
    for (let i = 0; i + 3 < team.changes.length; i += 4) rows.push([team.changes[i]!, side, team.changes[i + 1]!, team.changes[i + 2]!, team.changes[i + 3]!]);
  });
  rows.sort((a, b) => a[0]! - b[0]!);
  for (const row of rows) out.push(...row);
  return out;
}
