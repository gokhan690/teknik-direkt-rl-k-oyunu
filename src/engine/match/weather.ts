/**
 * Maçın havası (şema v23): ev sahibi kulübün ülkesinin iklimi ve maç gününün mevsiminden, kendi adlandırılmış RNG akışıyla. Aynı gün
 * aynı sahada hava hep aynıdır (maç önü ekranı ile maç aynı havayı görür). Etkisi iki takıma da eşit işler; tarafsız sahada da ev
 * sahibi görünen kulübün iklimi geçerlidir.
 */

import { BALANCE } from '../balance';
import { toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { teamNation } from '../model/friendly';
import type { Fixture, GameState } from '../model/state';

/** Hava: 0 açık (etkisiz), 1 yağmur, 2 kar, 3 sıcak, 4 rüzgâr. */
export const WEATHER = { clear: 0, rain: 1, snow: 2, heat: 3, wind: 4 } as const;

const C = BALANCE.climate;
/** Bölgesi yazılmayan ülke karasal iklimlidir. */
const REGION = new Map<string, number>(C.regions.flatMap((codes, i) => codes.split(' ').map((code): [string, number] => [code, i])));
const CONTINENTAL = 0;

/** Ay (1..12) → mevsim: 0 kış, 1 ilkbahar, 2 yaz, 3 sonbahar. */
function seasonOf(month: number): number {
  return Math.floor((month % 12) / 3);
}

/** Ülke kodunun o aydaki olasılıkları (yüzde): [yağmur, kar, sıcak, rüzgâr]; kalanı açık hava. */
export function climateOf(code: string, month: number): readonly number[] {
  return C.odds[REGION.get(code) ?? CONTINENTAL]![seasonOf(month)]!;
}

/** Maçın havası (`WEATHER`). */
export function weatherOf(state: GameState, fixture: Pick<Fixture, 'home' | 'day'>): number {
  // Milli maçta ev sahibi ülkenin kendisi.
  const nation = fixture.home < 0 ? teamNation(fixture.home) : state.clubs[fixture.home]?.nation;
  if (nation === undefined || !state.nations[nation]) return WEATHER.clear;
  const odds = climateOf(state.nations[nation].code, toYmd(fixture.day).month);
  let r = deriveRng(state.meta.seed, 'weather', fixture.home, fixture.day).float() * 100;
  for (let i = 0; i < odds.length; i++) if ((r -= odds[i]!) < 0) return i + 1;
  return WEATHER.clear;
}
