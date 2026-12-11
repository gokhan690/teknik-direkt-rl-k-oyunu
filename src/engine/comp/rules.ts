/** Lig kuralları: veri paketindeki lig tanımından o sezonun kuralları çözülür. */

import { BALANCE } from '../balance';
import { leagueSeasonRules, type PackLeague } from '../datapack/schema';
import type { GameState, LeagueRules } from '../model/state';
import { packOf } from '../world/pack';

/** Ligin `season` sezonundaki kuralları (puanlama sabittir; kalanı paketten ve sezona göre değişikliklerden gelir). */
export function leagueRules(league: Omit<PackLeague, 'teams'>, season: number): LeagueRules {
  const r = leagueSeasonRules(league, season);
  return {
    pointsWin: 3, pointsDraw: 1, promoted: r.promoted, relegated: r.relegated, subs: r.subs ?? 5, bench: r.bench ?? 9,
    yellowLimit: r.yellowLimit ?? BALANCE.sim.yellowLimit, h2h: r.h2h, playoff: r.playoff,
  };
}

/**
 * Yeni sezonun kuralları: her lig, paketteki tanımından o sezon için yeniden okunur (ikili averaj, play-off,
 * çıkan/düşen sayısı, kart sınırı sezona göre değişebilir). Pakette karşılığı olmayan lig kurallarını korur.
 */
export function refreshLeagueRules(state: GameState): void {
  const nations = packOf(state).nations;
  for (const comp of state.comps) {
    const league = nations[comp.nation]?.leagues[comp.tier - 1];
    if (league) comp.rules = leagueRules(league, state.season);
  }
}
