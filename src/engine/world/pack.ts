/** Oyunun veri paketi: kayıtla taşınan özel paket ya da yerleşik paket. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { DataPack, PackNation, PackTeam } from '../datapack/schema';
import type { Club, GameState } from '../model/state';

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

/** Kulübün paketteki hazır kaydı (stadyum adı, başkan gibi künye bilgileri için); yoksa null. */
export function packTeam(state: GameState, club: Club): PackTeam | null {
  const nation = packOf(state).nations[club.nation];
  if (!nation) return null;
  for (const league of nation.leagues) {
    for (const team of league.teams ?? []) if (team.name === club.name) return team;
  }
  return null;
}
