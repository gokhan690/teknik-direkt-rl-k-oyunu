/** Fikstür üretimi: çift devreli lig (Berger tablosu) ve maç günlerinin takvime yerleşimi. */

import { fromYmd, nextWeekday, type Day, type Weekday } from '../core/gameDate';
import type { Rng } from '../core/rng';

export interface Pairing {
  round: number;
  home: number;
  away: number;
}

/**
 * Çift devreli fikstür. `teams` çift sayıda olmalıdır. İlk yarıda her çift bir kez karşılaşır, ikinci
 * yarıda saha değişir. Takım sırası `rng` ile karıştırılır.
 */
export function doubleRoundRobin(teams: readonly number[], rng: Rng): Pairing[] {
  const n = teams.length;
  if (n < 2 || n % 2 !== 0) throw new Error('takım sayısı çift olmalı');
  const order = rng.shuffle([...teams]);
  const half = n - 1;
  const out: Pairing[] = [];
  // Konum 0 sabit; diğerleri her turda bir konum döner.
  const at = (round: number, position: number) =>
    position === 0 ? order[0]! : order[1 + ((position - 1 + round * (n - 2)) % (n - 1))]!;
  for (let r = 0; r < half; r++) {
    for (let k = 0; k < n / 2; k++) {
      const a = at(r, k);
      const b = at(r, n - 1 - k);
      const aHome = k === 0 ? r % 2 === 0 : k % 2 === 1;
      out.push({ round: r + 1, home: aHome ? a : b, away: aHome ? b : a });
    }
  }
  // İkinci yarı: ilk yarının turları bir kaydırılmış sırayla ve saha değişerek. Kaydırma, iki yarının
  // birleştiği yerde art arda üç iç saha/deplasman maçı oluşmasını önler.
  const perRound = n / 2;
  for (let j = 0; j < half; j++) {
    const source = (j + 1) % half;
    for (let k = 0; k < perRound; k++) {
      const p = out[source * perRound + k]!;
      out.push({ round: half + j + 1, home: p.away, away: p.home });
    }
  }
  return out;
}

/** Sezonun ilk lig haftası bu tarihten sonraki ilk maç günüdür. */
export const SEASON_KICKOFF: readonly [number, number] = [8, 14];
/** Lig en geç bu tarihte biter. */
export const SEASON_LAST: readonly [number, number] = [5, 31];

/**
 * Tur başına maç günü. Haftada bir tur oynanır; takvim elverdiği ölçüde araya boş haftalar konur:
 * devre arasında en çok 3, milli maç aralarını temsilen dört noktada birer hafta.
 */
export function roundDays(year: number, weekday: number, rounds: number): Day[] {
  const start = nextWeekday(fromYmd(year, SEASON_KICKOFF[0], SEASON_KICKOFF[1]), weekday as Weekday);
  const last = fromYmd(year + 1, SEASON_LAST[0], SEASON_LAST[1]);
  const weeks = Math.floor((last - start) / 7) + 1;
  let spare = Math.max(0, weeks - rounds);
  const breakAfter = new Map<number, number>();
  const give = (round: number, max: number) => {
    const n = Math.min(max, spare);
    if (n > 0 && round > 0 && round < rounds) {
      breakAfter.set(round, (breakAfter.get(round) ?? 0) + n);
      spare -= n;
    }
  };
  const half = Math.floor(rounds / 2);
  give(half, 2);
  give(Math.floor(rounds * 0.24), 1);
  give(Math.floor(rounds * 0.77), 1);
  give(half, 1);
  give(Math.floor(rounds * 0.36), 1);
  const days: Day[] = [];
  let week = 0;
  for (let r = 1; r <= rounds; r++) {
    days.push(start + week * 7);
    week += 1 + (breakAfter.get(r) ?? 0);
  }
  return days;
}
