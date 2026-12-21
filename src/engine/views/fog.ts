/**
 * Bilgi sisi: kullanıcının az tanıdığı oyuncuların özellikleri aralık olarak gösterilir. Aralık tohumdan
 * türetilir (aynı oyuncu + aynı bilgi düzeyi = aynı aralık) ve gerçek değeri içerir, ama ortalamaz. Ölçeğin ucunda da
 * aralık tek değere inmez (genişlik, ölçek izin verdiği sürece korunur).
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import type { GameState, Player } from '../model/state';

const S = BALANCE.scouting;
const E = BALANCE.economy;

/** Kariyer boyunca oynadığı maç (bu sezon + geçmiş sezon satırları). */
export function knownApps(p: Player): number {
  let apps = p.stats.apps + p.stats.subs;
  for (const h of p.history) apps += h.apps;
  return apps;
}

/** Genç ve henüz az süre almış oyuncu: hakkındaki her tahmin (güç, potansiyel, değer) daha geniş aralıkla verilir. */
export function isRaw(state: GameState, p: Player): boolean {
  return ageOn(p.birth, state.today) <= E.rawAge && knownApps(p) < E.rawApps;
}

/** Tahmin aralığına eklenen genişlik (1..20 ölçeğinde): tam tanınmayan ham oyuncuda `rawWidth`. */
export function rawExtra(state: GameState, p: Player): number {
  return isRaw(state, p) && knownOf(state, p) < S.exact ? E.rawWidth : 0;
}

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
  /** Genç ve az süre almış oyuncu: potansiyeli, tam tanınsa bile aralık olarak verilir. */
  raw: boolean;
  /** Gerçek değeri [lo, hi] aralığına çevirir; her çağrı aralığın kaymasını sıradaki sayıdan alır. */
  range(value: number, width: number, min: number, max: number): [number, number];
}

export function fogFor(state: GameState, p: Player, part: string): Fog {
  const width = fogWidth(knownOf(state, p)) + rawExtra(state, p);
  const raw = isRaw(state, p);
  if (width === 0 && !raw) return { width, raw, range: (value) => [value, value] };
  const rng = deriveRng(state.meta.seed, 'fog', part, p.id, width);
  return {
    width,
    raw,
    range(value, w, min, max) {
      const shift = rng.int(0, w);
      const hi = Math.min(max, Math.max(value, Math.max(min, value - shift) + w));
      // Ölçeğin üst ucuna dayanan aralık da genişliğini korur (V4 A2.4): yoksa en yüksek değerde [20, 20] gibi tek
      // değere iner ve az tanınan oyuncunun gerçek değerini (ör. sakatlığa yatkınlık 20) ele verirdi.
      return [Math.max(min, Math.min(value - shift, hi - w)), hi];
    },
  };
}
