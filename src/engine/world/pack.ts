/** Oyunun veri paketi: kayıtla taşınan özel paket ya da yerleşik paket. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { DataPack, PackNation } from '../datapack/schema';
import type { GameState } from '../model/state';

export function packOf(state: GameState): DataPack {
  return state.pack ?? DEFAULT_PACK;
}

export function packNation(state: GameState, nation: number): PackNation {
  const found = packOf(state).nations[nation];
  if (!found) throw new Error(`pakette ülke yok: ${nation}`);
  return found;
}

/** Milli turnuvaya katılan ülke sayısı: pakette ligi olan ülkeler (paketin başında dururlar). */
export function intlNationCount(state: GameState): number {
  let n = 0;
  for (const nation of packOf(state).nations) if (nation.leagues.length > 0) n++;
  return Math.min(n, state.nations.length);
}
