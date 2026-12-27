/** Fikstür üretimi: çift devreli lig (Berger tablosu) ve maç günlerinin takvime yerleşimi. */

import { fromYmd as fromYmd_i, nextWeekday as nextWeekday_i, type Day, type Weekday } from '../core/gameDate';
import type { Rng } from '../core/rng';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const fromYmd = fromYmd_i;
const nextWeekday = nextWeekday_i;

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

/** İki konferanslı ligde bütün kulüplerin öbür konferansla oynadığı tur sayısı (boş geçen turların maçları ayrıca). */
const CONF_EXTRA = 4;

/**
 * İki konferanslı ligin fikstürü: konferansın içinde çift devre, öbür konferansla kulüp başına altı maç. Konferanslar tek sayıda
 * kulüptür: her turda birer kulüp boşta kalır ve bu ikisi birbiriyle oynar; kalan dört turda bütün maçlar konferanslar arasıdır.
 * Böylece her turda herkes sahadadır (15'er kulüpte 34 tur), kimse öbür konferanstan aynı rakiple iki kez karşılaşmaz ve herkes
 * maçlarının yarısını içeride oynar.
 */
export function conferenceRounds(conf: readonly (readonly number[])[], rng: Rng): { pairings: Pairing[]; rounds: number } {
  const [east, west] = [conf[0]!, conf[1]!];
  const n = east.length;
  if (n !== west.length || n < 7 || n % 2 === 0) throw new Error('konferanslar eşit ve tek sayıda olmalı');
  // Tek devre: `turns[r]` turun maçları, `free[r]` o turda boşta kalan kulüp.
  const single = (teams: readonly number[]) => {
    const turns: [number, number][][] = [];
    const free: number[] = [];
    for (const p of doubleRoundRobin([...teams, -1], rng)) {
      if (p.round > n) break;
      const turn = (turns[p.round - 1] ??= []);
      if (p.home < 0 || p.away < 0) free[p.round - 1] = p.home < 0 ? p.away : p.home;
      else turn.push([p.home, p.away]);
    }
    return { turns, free };
  };
  const a = single(east);
  const b = single(west);
  const list: [number, number][][] = [];
  const shift = Math.floor(n / 3);
  for (let r = 0; r < n; r++) list.push([...a.turns[r]!, ...b.turns[r]!, [a.free[r]!, b.free[r]!]]);
  for (let j = 0; j < n; j++) {
    const s = (j + 1) % n;
    const w = (s + shift) % n;
    const back = (m: [number, number]): [number, number] => [m[1], m[0]];
    list.push([...a.turns[s]!.map(back), ...b.turns[w]!.map(back), [b.free[w]!, a.free[s]!]]);
  }
  // Boşta kalma sırası `free` her konferansın bütün kulüplerini birer kez taşır: kaydırılmış eşleşmeler hep yeni rakiptir.
  const offsets: number[] = [];
  for (let k = 1; k < n && offsets.length < CONF_EXTRA; k++) if (k !== shift) offsets.push(k);
  offsets.forEach((k, i) => {
    const turn = a.free.map((home, r): [number, number] => {
      const away = b.free[(r + k) % n]!;
      return i % 2 === 0 ? [home, away] : [away, home];
    });
    list.splice(Math.floor(((i + 1) * n * 2) / (CONF_EXTRA + 1)) + i, 0, turn);
  });
  const pairings: Pairing[] = [];
  list.forEach((turn, r) => turn.forEach(([home, away]) => pairings.push({ round: r + 1, home, away })));
  return { pairings: spreadVenues(pairings, list.length, rng), rounds: list.length };
}

/** Art arda üçüncü ve sonraki iç saha (ya da deplasman) maçlarının bedeli. */
function runCost(side: readonly boolean[]): number {
  let cost = 0;
  let run = 1;
  for (let i = 1; i < side.length; i++) {
    run = side[i] === side[i - 1] ? run + 1 : 1;
    if (run > 2) cost += run * run;
  }
  return cost;
}

/**
 * Uzun iç saha ve deplasman dizilerini kısaltır: birbiriyle iki kez oynayan kulüplerin iki maçının sahası, dizilerin toplam
 * bedelini düşürüyorsa yer değiştirir (bedeli eşit bırakan değişiklik yarı olasılıkla yapılır: takılıp kalmasın). Dörtten
 * uzun dizi kalmayınca biter. İç saha sayıları değişmez; eşleşmeler yerinde değiştirilir.
 */
function spreadVenues(pairings: Pairing[], rounds: number, rng: Rng): Pairing[] {
  const side = new Map<number, boolean[]>();
  const first = new Map<string, Pairing>();
  const twice: [Pairing, Pairing][] = [];
  for (const p of pairings) {
    for (const club of [p.home, p.away]) if (!side.has(club)) side.set(club, new Array<boolean>(rounds).fill(false));
    side.get(p.home)![p.round - 1] = true;
    const back = first.get(`${p.away}-${p.home}`);
    if (back) twice.push([back, p]);
    else first.set(`${p.home}-${p.away}`, p);
  }
  const long = () => [...side.values()].some((list) => list.some((v, i) => i >= 4 && list.slice(i - 4, i).every((w) => w === v)));
  for (let pass = 0; pass < 60 && (pass < 4 || long()); pass++) {
    for (const [p, q] of twice) {
      const [x, y] = [side.get(p.home)!, side.get(p.away)!];
      const flip = () => {
        for (const club of [x, y]) for (const m of [p, q]) club[m.round - 1] = !club[m.round - 1];
      };
      const before = runCost(x) + runCost(y);
      flip();
      const after = runCost(x) + runCost(y);
      if (after < before || (after === before && rng.int(0, 1) === 1)) [p.home, p.away, q.home, q.away] = [p.away, p.home, q.away, q.home];
      else flip();
    }
  }
  return pairings;
}

/** Sezonun ilk lig haftası bu tarihten sonraki ilk maç günüdür. */
export const SEASON_KICKOFF: readonly [number, number] = [8, 14];
/** Lig en geç bu tarihte biter. */
export const SEASON_LAST: readonly [number, number] = [5, 31];

/**
 * Tur başına maç günü. Haftada bir tur oynanır; takvim elverdiği ölçüde araya boş haftalar konur:
 * devre arasında en çok 3, milli maç aralarını temsilen dört noktada birer hafta. `after`: ligden sonraki play-off'a ayrılan hafta.
 */
export function roundDays(year: number, weekday: number, rounds: number, after = 0): Day[] {
  const start = nextWeekday(fromYmd(year, SEASON_KICKOFF[0], SEASON_KICKOFF[1]), weekday as Weekday);
  const last = fromYmd(year + 1, SEASON_LAST[0], SEASON_LAST[1]) - after * 7;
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

// --- ligler başlangıç ---
/**
 * Hafif ligin fikstürü: kulüp sayısı tek olabilir (her turda bir kulüp boş geçer). Çift devre, kulüp başına en az
 * `target` maç olana dek tekrarlanır. Dönen `rounds` takvimdeki tur sayısıdır (boş geçilen turlar dahil).
 */
export function lightRoundRobin(teams: readonly number[], rng: Rng, target: number): { pairings: Pairing[]; rounds: number } {
  const n = teams.length;
  if (n < 2) return { pairings: [], rounds: 0 };
  const slots = n % 2 === 0 ? [...teams] : [...teams, -1];
  const cycle = doubleRoundRobin(slots, rng);
  const perCycle = (slots.length - 1) * 2;
  const cycles = Math.max(1, Math.ceil(target / ((n - 1) * 2)));
  const pairings: Pairing[] = [];
  for (let c = 0; c < cycles; c++) {
    for (const p of cycle) if (p.home >= 0 && p.away >= 0) pairings.push({ round: p.round + c * perCycle, home: p.home, away: p.away });
  }
  return { pairings, rounds: perCycle * cycles };
}

/** Hafif ligin tur günleri: tam bir lig takvimine (`calendar` tur) eşit aralıklarla yayılır. */
export function spreadDays(year: number, weekday: number, rounds: number, calendar = 34): Day[] {
  const days = roundDays(year, weekday, Math.max(rounds, calendar));
  const out: Day[] = [];
  for (let r = 0; r < rounds; r++) out.push(days[Math.floor((r * days.length) / rounds)]!);
  return out;
}

interface PotEdge {
  round: number;
  /** Ev sahibi ve deplasman yuvası: torba * büyüklük + sıra. */
  home: number;
  away: number;
}

/**
 * Torbalı lig aşamasının iskeleti (yuvalar arasında). Yalnızca resmî iki düzen kurulur:
 *  - 4 torba × 9 takım, 8 maç: her takım her torbadan (kendi torbası dahil) iki rakiple, birine içeride birine
 *    dışarıda oynar. Beş maç günü torbalar arası tam eşleşmedir; üç karma maç gününde her torbanın altı takımı
 *    kendi torbasında, üç takımı karşı torbayla oynar.
 *  - 6 torba × 6 takım, 6 maç: her takım her torbadan (kendi torbası dahil) bir rakiple oynar.
 * Başka ölçüde null döner (kura torbasız çekilir).
 */
function potSkeleton(pots: number, size: number, matches: number, rng: Rng): PotEdge[] | null {
  const at = (pot: number, index: number) => pot * size + (((index % size) + size) % size);
  const edges: PotEdge[] = [];
  if (pots === 4 && size === 9 && matches === 8) {
    const role = rng.shuffle([0, 1, 2, 3]);
    const rounds = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    const p = (r: number) => role[r]!;
    // Çift maçlı torba çiftleri: (0,1) ile (2,3) ve (0,2) ile (1,3). İki kayma farklı rakip verecek biçimde seçilir.
    const double = (round1: number, round2: number, x: number, y: number) => {
      const a = rng.int(0, size - 1);
      let b = rng.int(0, size - 1);
      if ((a + b) % size === 0) b = (b + 1) % size;
      for (let i = 0; i < size; i++) {
        edges.push({ round: round1, home: at(p(x), i), away: at(p(y), i + a) });
        edges.push({ round: round2, home: at(p(y), i), away: at(p(x), i + b) });
      }
    };
    double(rounds[0]!, rounds[1]!, 0, 1);
    double(rounds[0]!, rounds[1]!, 2, 3);
    double(rounds[2]!, rounds[3]!, 0, 2);
    double(rounds[2]!, rounds[3]!, 1, 3);
    // Tek tam eşleşmeli çiftler: (0,3) ve (1,2); ikinci rakip karma maç günlerinden gelir (kayma 3'ün katı değildir).
    const single = (x: number, y: number) => {
      const a = rng.int(0, 2) * 3 + rng.int(1, 2);
      for (let i = 0; i < size; i++) edges.push({ round: rounds[4]!, home: at(p(x), i), away: at(p(y), i + a) });
      for (let r = 0; r < 3; r++) {
        const c = rng.int(0, 2) * 3;
        for (let i = r; i < size; i += 3) edges.push({ round: rounds[5 + r]!, home: at(p(y), i + c), away: at(p(x), i) });
      }
    };
    single(0, 3);
    single(1, 2);
    for (let r = 0; r < 3; r++) {
      for (let pot = 0; pot < 4; pot++) for (let i = (r + 1) % 3; i < size; i += 3) edges.push({ round: rounds[5 + r]!, home: at(pot, i), away: at(pot, i + 1) });
    }
    return edges;
  }
  if (pots === 6 && size === 6 && matches === 6) {
    const role = rng.shuffle([0, 1, 2, 3, 4, 5]);
    const rounds = rng.shuffle([1, 2, 3, 4, 5, 6]);
    for (let r = 0; r < 5; r++) {
      const pairs: [number, number][] = [[5, r], [(r + 1) % 5, (r + 4) % 5], [(r + 2) % 5, (r + 3) % 5]];
      for (const [x, y] of pairs) {
        const a = rng.int(0, size - 1);
        for (let i = 0; i < size; i++) edges.push({ round: rounds[r]!, home: at(role[x]!, i), away: at(role[y]!, i + a) });
      }
    }
    for (let pot = 0; pot < 6; pot++) for (let i = 0; i < 3; i++) edges.push({ round: rounds[5]!, home: at(pot, i), away: at(pot, i + 3) });
    return edges;
  }
  return null;
}

/**
 * Torbalı lig aşaması kurası (2026/27 düzeni). `pots`: torbalar, güçlüden zayıfa; her torba eşit büyüklüktedir.
 * Takımlar torbalarının yuvalarına rastgele oturur; aynı kümeden (ülkeden) iki takım eşleşmesin ve bir takım
 * aynı kümeden en çok `cap` rakiple oynasın diye torba içinde yer değiştirilerek aranır (`search` adım). Kısıtlar
 * olabildiğince tutulur. 8 maçlı düzende ev/deplasman dengesi iskeletten gelir (her torbaya karşı bir iç, bir dış
 * saha); 6 maçlı düzende eşleşmeler yarı yarıya yönlendirilir. Desteklenmeyen ölçüde null döner.
 */
export function pottedPhase(
  pots: readonly (readonly number[])[], matches: number, rng: Rng, groupOf: (team: number) => number, cap = 2, search = 400,
): Pairing[] | null {
  const size = pots[0]?.length ?? 0;
  if (pots.some((pot) => pot.length !== size)) return null;
  let bestOut: Pairing[] | null = null;
  let bestCost = -1;
  // Birkaç bağımsız deneme (yeni iskelet, yeni oturma düzeni): yerel arama çabuk durulur, yeniden başlamak daha etkilidir.
  const tries = 6;
  for (let attempt = 0; attempt < tries && bestCost !== 0; attempt++) {
    const edges = potSkeleton(pots.length, size, matches, rng);
    if (!edges) return null;
    const seat: number[] = [];
    for (const pot of pots) seat.push(...rng.shuffle([...pot]));
    const found = seatSearch(edges, seat, size, rng, groupOf, cap, Math.ceil(search / tries));
    if (bestCost >= 0 && found >= bestCost) continue;
    bestCost = found;
    bestOut = edges.map((e) => ({ round: e.round, home: seat[e.home]!, away: seat[e.away]! }));
    if (matches === 6) orientPairings(seat, seat, bestOut);
  }
  bestOut?.sort((a, b) => a.round - b.round);
  return bestOut;
}

/** Torba içi yer değiştirmelerle kısıt ihlalini azaltır; `seat` en iyi yerleşimle güncellenir, kalan maliyet döner. */
function seatSearch(
  edges: readonly PotEdge[], seat: number[], size: number, rng: Rng, groupOf: (team: number) => number, cap: number, steps: number,
): number {
  // Kümeler 0..G-1 olarak numaralanır; sayaçlar düz dizide tutulur (kura sezonda üç kez çekilir, hızlı olmalıdır).
  const ids = new Map<number, number>();
  const groupAt: number[] = seat.map((team) => {
    const key = groupOf(team);
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  });
  const groups = ids.size;
  const versus = new Uint8Array(seat.length * groups);
  const bad = new Uint8Array(seat.length);
  const cost = (mark: boolean): number => {
    let sum = 0;
    versus.fill(0);
    if (mark) bad.fill(0);
    for (const e of edges) {
      const gh = groupAt[e.home]!;
      const ga = groupAt[e.away]!;
      if (gh === ga) {
        sum += 100;
        if (mark) bad[e.home] = bad[e.away] = 1;
      }
      // Sınırı aşan eşleşmenin iki ucu da aday olur: fazlalık çoğu kez rakibin yeri değişince çözülür.
      if (++versus[e.home * groups + ga]! > cap) {
        sum += 1;
        if (mark) bad[e.home] = bad[e.away] = 1;
      }
      if (++versus[e.away * groups + gh]! > cap) {
        sum += 1;
        if (mark) bad[e.home] = bad[e.away] = 1;
      }
    }
    return sum;
  };
  const swap = (a: number, b: number) => {
    const t = seat[a]!;
    seat[a] = seat[b]!;
    seat[b] = t;
    const g = groupAt[a]!;
    groupAt[a] = groupAt[b]!;
    groupAt[b] = g;
  };
  let current = cost(true);
  let best = [...seat];
  let bestCost = current;
  for (let step = 0; step < steps && bestCost > 0; step++) {
    const list: number[] = [];
    for (let i = 0; i < bad.length; i++) if (bad[i]) list.push(i);
    const slot = list[rng.int(0, list.length - 1)]!;
    const base = Math.floor(slot / size) * size;
    let pick = -1;
    let pickCost = -1;
    const first = rng.int(0, size - 1);
    for (let n = 0; n < size; n++) {
      const k = base + ((first + n) % size);
      if (k === slot) continue;
      swap(slot, k);
      const c = cost(false);
      swap(slot, k);
      if (pick < 0 || c < pickCost) {
        pick = k;
        pickCost = c;
      }
    }
    // Kötüleştiren takas çoğunlukla yapılmaz; ara sıra yapılır (yerel en iyiden çıkmak için). En iyi yerleşim saklanır.
    if (pickCost > current && rng.float() >= 0.2) continue;
    swap(slot, pick);
    current = cost(true);
    if (current < bestCost) {
      bestCost = current;
      best = [...seat];
    }
  }
  for (let i = 0; i < seat.length; i++) seat[i] = best[i]!;
  return bestCost;
}
// --- ligler son ---
