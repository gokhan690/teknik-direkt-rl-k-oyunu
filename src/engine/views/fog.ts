/**
 * Bilgi sisi: kullanıcının az tanıdığı oyuncuların özellikleri aralık olarak gösterilir. Aralık tohumdan
 * türetilir (aynı oyuncu + aynı bilgi düzeyi = aynı aralık) ve gerçek değeri içerir, ama ortalamaz.
 */

import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import type { GameState, Player } from '../model/state';

const S = BALANCE.scouting;

/** Kullanıcının oyuncu hakkındaki bilgisi 0..100 (kendi oyuncusu her zaman 100). */
export function knownOf(state: GameState, p: Player): number {
  return p.clubId === state.user.clubId ? 100 : p.known;
}

/** Özellik aralığının genişliği (1..20 ölçeğinde); 0 = kesin bilgi. */
export function fogWidth(known: number): number {
  return known >= S.exact ? 0 : Math.ceil((S.exact - known) / S.step);
}

export interface Fog {
  width: number;
  /** Gerçek değeri [lo, hi] aralığına çevirir; her çağrı aralığın kaymasını sıradaki sayıdan alır. */
  range(value: number, width: number, min: number, max: number): [number, number];
}

export function fogFor(state: GameState, p: Player, part: string): Fog {
  const width = fogWidth(knownOf(state, p));
  if (width === 0) return { width, range: (value) => [value, value] };
  const rng = deriveRng(state.meta.seed, 'fog', part, p.id, width);
  return {
    width,
    range(value, w, min, max) {
      const shift = rng.int(0, w);
      const lo = Math.max(min, value - shift);
      return [lo, Math.min(max, Math.max(value, lo + w))];
    },
  };
}
