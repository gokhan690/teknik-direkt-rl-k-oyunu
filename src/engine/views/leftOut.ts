/** Ana ekran uyarısı: maç kadrosunun dışında kalan güçlü oyuncu. İlk 11 değiştirilmez, yalnız haber verilir. */

import { BALANCE } from '../balance';
import type { Club, GameState, Player } from '../model/state';
import { ratingAt } from '../player/rating';
import { canPlay, findPlayer, squadOf } from '../world/lookup';
import { toOverall } from './common';

export interface LeftOut {
  /** Maç kadrosunun dışındaki oyuncu ve o mevkideki gücü. */
  out: Player;
  ovr: number;
  /** İlk 11'de o mevkide oynayan oyuncu ve gücü. */
  xi: Player;
  xiOvr: number;
  pos: number;
}

/**
 * Oynayabilecek durumda olup ne ilk 11'de ne yedekte olan, ilk 11'deki bir oyuncudan onun mevkisinde en az
 * `tactics.leftOutGap` puan iyi oyuncu (farkı en büyük olan). Yoksa null.
 */
export function strongestLeftOut(state: GameState, club: Club, disc = 0): LeftOut | null {
  const inTeam = new Set<number>(club.tactic.bench);
  const xi: { player: Player; pos: number; ovr: number }[] = [];
  for (const slot of club.tactic.slots) {
    const player = slot.player === null ? undefined : findPlayer(state, slot.player);
    if (!player) continue;
    inTeam.add(player.id);
    xi.push({ player, pos: slot.pos, ovr: toOverall(ratingAt(player.attrs, player.pos, slot.pos)) });
  }
  let best: LeftOut | null = null;
  for (const p of squadOf(state, club)) {
    if (inTeam.has(p.id) || !canPlay(state, club, p, disc)) continue;
    for (const x of xi) {
      const ovr = toOverall(ratingAt(p.attrs, p.pos, x.pos));
      if (ovr - x.ovr < BALANCE.tactics.leftOutGap) continue;
      if (best === null || ovr - x.ovr > best.ovr - best.xiOvr) best = { out: p, ovr, xi: x.player, xiOvr: x.ovr, pos: x.pos };
    }
  }
  return best;
}
