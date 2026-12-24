/**
 * Kullanıcının kulübüne yeni gelen oyuncu ve maç kadrosu. YZ kulüplerinin maç kadrosu her maç yeniden seçilir
 * (`sim/matchday.ts`); kullanıcının seçtiği kadro ise kendiliğinden değişmez, yeni gelen dışarıda unutulurdu.
 */

import type { GameState, Player } from '../model/state';
import { benchFor } from '../world/lookup';
import { BENCH_MAX } from './tactic';

/** Yeni gelen oyuncu boş yedek yeri varsa oraya girer. Dolu kulübeye ve ilk 11'e dokunulmaz. */
export function benchNewcomer(state: GameState, player: Player): void {
  const club = state.clubs[state.user.clubId];
  if (!club || player.clubId !== club.id) return;
  const { bench, slots } = club.tactic;
  if (bench.length >= Math.min(benchFor(state, club), BENCH_MAX)) return;
  if (bench.includes(player.id) || slots.some((s) => s.player === player.id)) return;
  bench.push(player.id);
}
