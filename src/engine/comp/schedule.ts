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

/**
 * Tek tablolu lig aşaması: her takım `matches` farklı rakiple birer kez oynar, her maç gününde bütün takımlar
 * sahadadır. `teams` çift sayıda, `matches` en çok takım sayısının bir eksiği olmalıdır. `matches` çiftse her
 * takım maçlarının yarısını içeride oynar (eşleşmeler kapalı turlar boyunca yönlendirilir).
 */
export function leaguePhase(teams: readonly number[], matches: number, rng: Rng): Pairing[] {
  const n = teams.length;
  if (n < 2 || n % 2 !== 0 || matches < 1 || matches > n - 1) throw new Error('lig aşaması kurulamaz');
  const order = rng.shuffle([...teams]);
  const at = (round: number, position: number) =>
    position === 0 ? order[0]! : order[1 + ((position - 1 + round * (n - 2)) % (n - 1))]!;
  const all: number[] = [];
  for (let r = 0; r < n - 1; r++) all.push(r);
  const picked = rng.shuffle(all).slice(0, matches);
  const out: Pairing[] = [];
  picked.forEach((r, i) => {
    for (let k = 0; k < n / 2; k++) out.push({ round: i + 1, home: at(r, k), away: at(r, n - 1 - k) });
  });
  return orientPairings(teams, order, out);
}

/**
 * Eşleşmeleri kapalı turlar boyunca yönlendirir: her takımın maç sayısı çiftse maçlarının yarısı içeridedir.
 * Yürüyüş `order` sırasındaki takımlardan başlar; eşleşmeler yerinde değiştirilir.
 */
function orientPairings(teams: readonly number[], order: readonly number[], out: Pairing[]): Pairing[] {
  const edgesOf = new Map<number, number[]>();
  for (const team of teams) edgesOf.set(team, []);
  out.forEach((p, i) => {
    edgesOf.get(p.home)!.push(i);
    edgesOf.get(p.away)!.push(i);
  });
  // Her takımın maç sayısı çift olduğundan yürüyüş başladığı takımda biter: yürüyüş yönünde çıkan ev sahibidir.
  const used = new Array<boolean>(out.length).fill(false);
  const next = new Map<number, number>();
  const step = (team: number): number => {
    const list = edgesOf.get(team)!;
    let i = next.get(team) ?? 0;
    while (i < list.length && used[list[i]!]) i++;
    next.set(team, i);
    return i < list.length ? list[i]! : -1;
  };
  for (const start of order) {
    let team = start;
    for (let e = step(team); e >= 0; e = step(team)) {
      used[e] = true;
      const p = out[e]!;
      const other = p.home === team ? p.away : p.home;
      p.home = team;
      p.away = other;
      team = other;
    }
  }
  return out;
}

/**
 * Kısıtlı lig aşaması kurası: `leaguePhase` ile aynı düzen (her takım `matches` farklı rakiple, her maç gününde
 * herkes sahada), ama aynı kümeden (ülkeden) iki takım eşleşmez ve bir takım aynı kümeden en çok `cap` rakiple
 * oynar. Kısıtlar olabildiğince tutulur: tutmayan eşleşme sayısı en az olan kura seçilir. Maç günleri sırayla,
 * rastgele sıralı açgözlü eşleştirmeyle kurulur; kurulamayan düzen `leaguePhase` ile (kısıtsız) çekilir.
 */
export function leaguePhaseBy(teams: readonly number[], matches: number, rng: Rng, groupOf: (team: number) => number, cap = 2): Pairing[] {
  const n = teams.length;
  if (n < 2 || n % 2 !== 0 || matches < 1 || matches > n - 1) throw new Error('lig aşaması kurulamaz');
  const order = rng.shuffle([...teams]);
  const group = new Map<number, number>();
  for (const team of teams) group.set(team, groupOf(team));
  let best: Pairing[] | null = null;
  let bestCost = -1;
  for (let attempt = 0; attempt < 12 && bestCost !== 0; attempt++) {
    const met = new Map<number, Set<number>>();
    const versus = new Map<number, Map<number, number>>();
    for (const team of teams) {
      met.set(team, new Set());
      versus.set(team, new Map());
    }
    const seen = (a: number, b: number) => versus.get(a)!.get(group.get(b)!) ?? 0;
    const cost = (a: number, b: number) =>
      (group.get(a) === group.get(b) ? 100 : 0) + (seen(a, b) >= cap ? 1 : 0) + (seen(b, a) >= cap ? 1 : 0);
    const out: Pairing[] = [];
    let total = 0;
    let failed = false;
    for (let round = 1; round <= matches && !failed; round++) {
      let pick: [number, number][] | null = null;
      let pickCost = -1;
      for (let tries = 0; tries < 24 && pickCost !== 0; tries++) {
        const pool = rng.shuffle([...teams]);
        const pairs: [number, number][] = [];
        let sum = 0;
        while (pool.length > 0) {
          const a = pool.shift()!;
          let at = -1;
          let low = 0;
          for (let i = 0; i < pool.length; i++) {
            const b = pool[i]!;
            if (met.get(a)!.has(b)) continue;
            const c = cost(a, b);
            if (at < 0 || c < low) {
              at = i;
              low = c;
            }
          }
          if (at < 0) break;
          pairs.push([a, pool.splice(at, 1)[0]!]);
          sum += low;
        }
        if (pool.length > 0 || pairs.length !== n / 2) continue;
        if (pickCost < 0 || sum < pickCost) {
          pick = pairs;
          pickCost = sum;
        }
      }
      if (!pick) {
        failed = true;
        break;
      }
      for (const [a, b] of pick) {
        met.get(a)!.add(b);
        met.get(b)!.add(a);
        versus.get(a)!.set(group.get(b)!, seen(a, b) + 1);
        versus.get(b)!.set(group.get(a)!, seen(b, a) + 1);
        out.push({ round, home: a, away: b });
      }
      total += pickCost;
    }
    if (failed) continue;
    if (bestCost < 0 || total < bestCost) {
      best = out;
      bestCost = total;
    }
  }
  if (!best) return leaguePhase(teams, matches, rng);
  return orientPairings(teams, order, best);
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
