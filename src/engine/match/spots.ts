/**
 * Oyuncu konumları: motorun bir mevki için hesapladığı hücum ve savunma konumu (`tactics/shape.ts` `slotShape`,
 * maç hazırlığının bölge varlık haritası aynı fonksiyondan kurulur) sahanın mutlak koordinatına çevrilir.
 *
 * Mutlak koordinat binde birdir: x 0 ev sahibinin kalesi … 1000 deplasmanın kalesi, y 0 üst çizgi … 1000 alt
 * çizgi (olay kaydındaki bölge numarasıyla aynı bakış: koridor 0 ev sahibinin solu). Motor koridor ve dilim
 * merkezlerini tam sayı kabul eder (koridor 1 = orta, dilim 0 = kendi ceza sahası); burada aynı ızgaranın
 * merkezine yerleştirilir.
 *
 * Bu modül yalnızca okur: rastgele sayı tüketmez, maç durumunu değiştirmez.
 */

import type { Tactic } from '../model/state';
import { P } from '../model/attrs';
import { slotShape } from '../tactics/shape';
import type { MatchState } from './types';

/** Binde bir koordinat. */
export type Spot = [number, number];

const clamp = (v: number): number => (v < 0 ? 0 : v > 1000 ? 1000 : v);

/**
 * Hücum edenin bakışıyla (koridor, dilim) noktasını mutlak binde bir koordinata çevirir. Ev sahibi (taraf 0)
 * x büyüyen yöne hücum eder; deplasman ters yöne.
 */
export function absSpot(side: number, lane: number, band: number): Spot {
  const x = ((band + 0.5) / 6) * 1000;
  const y = ((lane + 0.5) / 3) * 1000;
  return side === 0 ? [clamp(Math.round(x)), clamp(Math.round(y))] : [clamp(Math.round(1000 - x)), clamp(Math.round(1000 - y))];
}

/** Mutlak bölgenin (dilim × 3 + koridor) merkezi. */
export function zoneSpot(zone: number): Spot {
  const z = Math.max(0, Math.min(17, Math.floor(zone)));
  return absSpot(0, z % 3, Math.floor(z / 3));
}

/** Mevkinin motorun hesapladığı hücum (`attacking`) ya da savunma konumu. */
export function slotSpot(tactic: Tactic, slot: number, side: number, attacking: boolean): Spot {
  const shape = slotShape(tactic, slot);
  return attacking ? absSpot(side, shape.ax, shape.ay) : absSpot(side, shape.dx, shape.dy);
}

/**
 * Savunma hattı: savunan takımın sahadaki saha oyuncularından kalesine en yakın olanın savunma konumu (motorun
 * yerleşimi; ofsayt çizgisi olarak çizilir). Mutlak x (binde bir); sahada saha oyuncusu yoksa -1.
 */
export function defensiveLine(ms: MatchState, side: number): number {
  const team = ms.teams[side]!;
  let deepest = Infinity;
  for (let slot = 0; slot < team.xi.length; slot++) {
    if (team.xi[slot]! < 0 || team.tactic.slots[slot]!.pos === P.GK) continue;
    const dy = slotShape(team.tactic, slot).dy;
    if (dy < deepest) deepest = dy;
  }
  if (deepest === Infinity) return -1;
  return absSpot(side, 1, deepest)[0];
}

/** Sahadaki her oyuncunun motor konumu (oyuncu dizini → [hücum, savunma]); sahada olmayan yoktur. */
export function teamSpots(ms: MatchState, side: number): Map<number, [Spot, Spot]> {
  const team = ms.teams[side]!;
  const out = new Map<number, [Spot, Spot]>();
  team.xi.forEach((index, slot) => {
    if (index < 0) return;
    out.set(index, [slotSpot(team.tactic, slot, side, true), slotSpot(team.tactic, slot, side, false)]);
  });
  return out;
}
