/** Mevki grupları: kadro ihtiyacı analizi ve sözleşme beklentileri için. */

import type { Player } from '../model/state';
import { bestPosition } from './rating';

/** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
export const GROUP_OF_POS: readonly number[] = [0, 2, 1, 2, 2, 2, 3, 4, 3, 4, 4, 3, 4, 5];
export const GROUP_COUNT = 6;
export const GROUP_MIN: readonly number[] = [2, 3, 3, 4, 3, 2];
export const GROUP_TARGET: readonly number[] = [3, 4, 4, 6, 4, 4];

export function groupOf(player: Player): number {
  return GROUP_OF_POS[bestPosition(player.attrs, player.pos)]!;
}

export function groupCounts(squad: readonly Player[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const p of squad) counts[groupOf(p)]!++;
  return counts;
}

/** Oyuncunun kadrodaki yetenek sırası (0 = en iyi). */
export function rankInSquad(squad: readonly Player[], player: Player): number {
  let rank = 0;
  for (const p of squad) if (p.id !== player.id && p.ca > player.ca) rank++;
  return rank;
}
