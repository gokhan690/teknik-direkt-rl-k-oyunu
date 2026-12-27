/** Oyunun veri paketi: kayıtla taşınan özel paket ya da yerleşik paket. */

import { DEFAULT_PACK } from '../datapack/defaultPack';
import { withOuter } from '../datapack/outer';
import { packDataInfo, withRules, type DataPack, type PackNation, type PackTeam } from '../datapack/schema';
import type { Club, GameMeta, GameState } from '../model/state';
import { clubPackName } from '../names/active';

/**
 * Yerleşik paketle başlamış kariyerin okuduğu paket. Kariyer güncel paketle aynı veri sürümündeyse güncel
 * pakettir; paket sonradan güncellenmişse kayıttaki kurallar (lig düzeni, ekonomi ölçeği, yabancı sınırı)
 * geçerlidir: veri güncellemesi süren kariyerin ligini ve ekonomisini değiştirmez.
 */
export function builtinPack(meta: GameMeta, live: DataPack = DEFAULT_PACK): DataPack {
  const info = packDataInfo(live);
  if (!meta.data.rules || (meta.data.version === info.version && meta.data.date === info.date)) return live;
  return withRules(live, meta.data.rules);
}

export function packOf(state: GameState): DataPack {
  return state.pack ?? builtinPack(state.meta, state.world.outer.length > 0 ? withOuter(state.world.outer) : DEFAULT_PACK);
}

export function packNation(state: GameState, nation: number): PackNation {
  const found = packOf(state).nations[nation];
  if (!found) throw new Error(`pakette ülke yok: ${nation}`);
  return found;
}

/** Milli turnuvaya katılan ülke sayısı: pakette ligi olan Avrupa ülkeleri (paketin başında dururlar). */
export function intlNationCount(state: GameState): number {
  let n = 0;
  for (const nation of packOf(state).nations) if (nation.leagues.length > 0 && !nation.outside) n++;
  return Math.min(n, state.nations.length);
}

/** Kulübün paketteki hazır kaydı (stadyum adı, başkan gibi künye bilgileri için); yoksa null. */
export function packTeam(state: GameState, club: Club): PackTeam | null {
  const nation = packOf(state).nations[club.nation];
  if (!nation) return null;
  // Gerçek isim gösteriminde `club.name` geçici olarak gerçek addır; paket kaydı özgün (kurgusal) adla aranır.
  const name = clubPackName(club);
  for (const league of nation.leagues) {
    for (const team of league.teams ?? []) if (team.name === name) return team;
  }
  return null;
}
