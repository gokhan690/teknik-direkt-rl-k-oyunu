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
