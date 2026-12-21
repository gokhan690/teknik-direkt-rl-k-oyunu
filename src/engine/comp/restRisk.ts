/**
 * Kısa dinlenme ve yolculuğun sakatlık riskine doğrudan etkisi (V4.1 / D9.4). Kondisyon yükünden (`comp/travel.ts`)
 * ayrı, ölçülebilir bir çarpandır: oyuncunun son ağır maçından (`Player.played`) bu yana az gün geçtiyse maç içi
 * sakatlık olasılığı artar; o maç kıta kupası deplasmanıysa uzaklığa göre biraz daha artar. Katsayılar
 * `BALANCE.rest` içindedir. Rastgelelik yoktur: çarpan maç motorunun kendi sakatlık çekilişini büyütür.
 *
 * Tam motor maçında çarpan maç kurulduktan hemen sonra oyuncunun `relapse` çarpanına işlenir (`applyRestRisk`); hızlı
 * sonuçta (`sim/quick.ts`) aynı çarpan sakatlık olasılığına girer.
 */

import { BALANCE } from '../balance';
import type { ClubId, Fixture, GameState, Player } from '../model/state';
import type { MatchState } from '../match/types';
import { findPlayer } from '../world/lookup';
import { travelClass } from './travel';

const R = BALANCE.rest;

/** Kulübün `day` günündeki maçı (fikstür dizisi güne göre sıralıdır). */
function fixtureOf(state: GameState, clubId: ClubId, day: number): Fixture | null {
  const list = state.fixtures;
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day < day) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < list.length && list[i]!.day === day; i++) {
    const f = list[i]!;
    if (f.home === clubId || f.away === clubId) return f;
  }
  return null;
}

/**
 * Oyuncunun `today` günündeki maçta sakatlık çarpanı (1 = etkisiz): son ağır maçından bu yana geçen gün
 * `injShort` uzunluğunu aşmıyorsa kısa dinlenme payı, o maç kulübün deplasmanıysa yolculuk payı eklenir.
 */
export function restRisk(state: GameState, clubId: ClubId, p: Pick<Player, 'played'>, today: number): number {
  if (p.played <= 0) return 1;
  const gap = today - p.played;
  if (gap <= 0 || gap > R.injShort.length) return 1;
  let k = 1 + R.injShort[gap - 1]!;
  const last = fixtureOf(state, clubId, p.played);
  if (last) k += R.injTravel[travelClass(state, last, clubId)] ?? 0;
  return k;
}

/** Kurulan maçın oyuncularına kısa dinlenme çarpanını işler (maç başlamadan, bir kez). */
export function applyRestRisk(state: GameState, ms: MatchState): void {
  for (const mp of ms.players) {
    const p = findPlayer(state, mp.id);
    if (!p) continue;
    const k = restRisk(state, ms.clubs[mp.side]!, p, state.today);
    if (k !== 1) mp.relapse *= k;
  }
}
