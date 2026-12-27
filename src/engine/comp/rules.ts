/** Lig kuralları: veri paketindeki lig tanımından o sezonun kuralları çözülür. */

import { BALANCE } from '../balance';
import { leagueSeasonRules, leagueTie, type PackLeague } from '../datapack/schema';
import type { GameState, LeagueRules } from '../model/state';
import { cardRules } from '../player/discipline';
import { packOf } from '../world/pack';

/** Ligin `season` sezonundaki kuralları (puanlama sabittir; kalanı paketten ve sezona göre değişikliklerden gelir). */
export function leagueRules(league: Omit<PackLeague, 'teams'>, season: number): LeagueRules {
  const r = leagueSeasonRules(league, season);
  return {
    ...(r.relPlayoff > 0 ? { relPlayoff: r.relPlayoff } : {}),
    ...(league.title ? { title: league.title } : {}),
    pointsWin: 3, pointsDraw: 1, promoted: r.promoted, relegated: r.relegated, subs: r.subs ?? 5, bench: r.bench ?? 9,
    yellowLimit: r.yellowLimit ?? BALANCE.sim.yellowLimit, h2h: r.h2h, playoff: r.playoff,
    // Kart kuralları da o sezonun kuralıdır: paket vermediyse oyun varsayılanı.
    cards: cardRules(0, { ...(r.redBan ? { redBan: r.redBan } : {}), ...(r.carryRed !== undefined ? { carryRed: r.carryRed } : {}) }),
    // Zincir paketteki koddan; sezon değişikliği ikili averajı açıp kapattıysa o geçerlidir.
    tie: (league.h2h === true) === r.h2h ? leagueTie(league, r.h2h) : r.h2h ? 1 : 0,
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
    if (!league) continue;
    comp.rules = leagueRules(league, state.season);
    // Arka plan ülkesinin kısa liginde düşme, çıkma ve play-off yoktur.
    if (state.world.background.includes(comp.nation)) comp.rules = { ...comp.rules, promoted: 0, relegated: 0, playoff: 0, relPlayoff: 0 };
  }
}
