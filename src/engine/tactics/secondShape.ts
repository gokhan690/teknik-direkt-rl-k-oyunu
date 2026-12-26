/**
 * İkinci diziliş (şema v22): top rakipteyken alınan yerleşim. Oyuncular ikinci dizilişe hücum yerlerinden az koşuyla ve
 * mevkilerine yakın yerlere oturur (ön libero stoperlerin arasına girer, bek kanat beki olur); kullanıcı iki oyuncunun yerini elle değiştirebilir. Bedel `tactics/shape.ts` (`travel`) üzerinden iki takıma
 * aynı işler: uzağa koşan oyuncu top kaybında geç yerleşir, daha çok yorulur ve top kazanılınca hücuma geç katılır.
 *
 * Saf ve belirlenimcidir; yalnızca dizilişlerin kendi yerleşimini okur.
 */

import type { DefShape, Tactic } from '../model/state';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i, variantCount as variantCount_i } from './formations';
import { extraRun as extraRun_i, recoveryRun as recoveryRun_i } from './shape';

const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const variantCount = variantCount_i;
const extraRun = extraRun_i;
const recoveryRun = recoveryRun_i;

type ShapeKey = Pick<Tactic, 'formation' | 'variant'>;

const SIZE = 11;
/**
 * Asıl mevkisi satırdaki olan oyuncunun başka mevkilere olağan yatkınlığı (0..20; sütunlar POS sırasıyla). Otomatik eşleme
 * oyuncuların kendisini değil bu tabloyu okur: aynı iki diziliş her takımda aynı yerlere oturur.
 */
const USUAL: readonly (readonly number[])[] = [
  [20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 20, 8, 7, 14, 4, 5, 10, 5, 4, 7, 3, 2, 2],
  [0, 8, 20, 8, 4, 4, 12, 2, 6, 2, 2, 2, 2, 2],
  [0, 7, 8, 20, 4, 14, 5, 4, 5, 10, 2, 3, 7, 2],
  [0, 17, 4, 5, 20, 4, 4, 11, 4, 5, 8, 4, 2, 2],
  [0, 5, 4, 17, 4, 20, 4, 5, 4, 11, 2, 4, 8, 2],
  [0, 5, 11, 5, 4, 4, 20, 4, 15, 4, 3, 5, 3, 2],
  [0, 9, 2, 3, 11, 4, 4, 20, 9, 8, 16, 8, 8, 5],
  [0, 4, 5, 4, 4, 4, 14, 7, 20, 7, 5, 13, 5, 4],
  [0, 3, 2, 9, 4, 11, 4, 8, 9, 20, 8, 8, 16, 5],
  [0, 5, 2, 2, 8, 3, 2, 15, 7, 7, 20, 11, 14, 10],
  [0, 2, 2, 2, 2, 2, 5, 7, 14, 7, 11, 20, 11, 10],
  [0, 2, 2, 5, 3, 8, 2, 7, 7, 15, 14, 11, 20, 10],
  [0, 2, 2, 2, 2, 2, 2, 4, 4, 4, 10, 11, 10, 20],
];
/** Bu yatkınlığın altındaki yer yabancıdır; tam yabancı yer bir dilimlik koşu kadar pahalıdır. */
const KNOWN = 12;

function strange(from: number, to: number): number {
  return Math.max(0, KNOWN - USUAL[from]![to]!) / KNOWN;
}
const mapCache = new Map<number, readonly number[]>();
const keyOf = (a: ShapeKey, b: ShapeKey): number => ((a.formation * 16 + a.variant) * 64 + b.formation) * 16 + b.variant;

/**
 * Asıl dizilişin yerlerinden ikinci dizilişin yerlerine en ucuz eşleme: koşuların kareleri (bir oyuncunun sahayı boydan
 * boya geçmesi iki kısa koşudan pahalıdır) ve yabancı mevki payı. Kaleci yerinde kalır. Eşitlikte küçük yer önce gelir.
 */
export function autoMap(from: ShapeKey, to: ShapeKey): number[] {
  const key = keyOf(from, to);
  let map = mapCache.get(key);
  if (!map) {
    map = solve(from, to);
    mapCache.set(key, map);
  }
  return [...map];
}

function solve(from: ShapeKey, to: ShapeKey): number[] {
  const a = layoutOf(from);
  const b = layoutOf(to);
  const n = SIZE - 1;
  const full = 1 << n;
  // best[mask]: ilk `popcount(mask)` oyuncunun `mask` yerlerine en ucuz dağılımı; pick: son yerleşenin yeri.
  const best = new Float64Array(full).fill(Infinity);
  const pick = new Int8Array(full).fill(-1);
  best[0] = 0;
  for (let mask = 0; mask < full; mask++) {
    const sofar = best[mask]!;
    if (sofar === Infinity) continue;
    let i = 1;
    for (let m = mask; m > 0; m &= m - 1) i++;
    if (i > n) continue;
    const p = a[i]!;
    for (let j = 0; j < n; j++) {
      if ((mask & (1 << j)) !== 0) continue;
      const q = b[j + 1]!;
      const run = recoveryRun(p.pos, p.x, q.pos, q.x);
      const next = mask | (1 << j);
      const cost = sofar + run * run + strange(p.pos, q.pos);
      if (cost < best[next]! - 1e-9) {
        best[next] = cost;
        pick[next] = j;
      }
    }
  }
  const map = new Array<number>(SIZE).fill(0);
  let mask = full - 1;
  for (let i = n; i > 0; i--) {
    const j = pick[mask]!;
    map[i] = j + 1;
    mask &= ~(1 << j);
  }
  return map;
}

/** İkinci dizilişi kurar (yerler otomatik); asıl dizilişin kendisi seçilirse ya da `to` null ise tek dizilişe döner. */
export function setSecond(tactic: Tactic, to: ShapeKey | null): void {
  if (to === null || (to.formation === tactic.formation && to.variant === tactic.variant)) {
    tactic.defShape = null;
    return;
  }
  tactic.defShape = { formation: to.formation, variant: to.variant, map: autoMap(tactic, to) };
}

/** Asıl diziliş değişince eşlemeyi yeniler (ikinci diziliş aynı kalır). */
export function remapSecond(tactic: Tactic): void {
  if (tactic.defShape) setSecond(tactic, tactic.defShape);
}

/** Bilinen bir diziliş ve varyant mı? */
export function knownShape(formation: number, variant: number): boolean {
  return Number.isInteger(formation) && formation >= 0 && formation < FORMATIONS.length &&
    Number.isInteger(variant) && variant >= 0 && variant < variantCount(formation);
}

/** Oyuncu başına ek koşu (dilim birimi; yer sırasıyla, kaleci 0). */
export function secondRuns(from: ShapeKey, second: DefShape): number[] {
  const a = layoutOf(from);
  const b = layoutOf(second);
  return a.map((p, i) => {
    if (i === 0) return 0;
    const q = b[second.map[i]!]!;
    return extraRun(p.pos, p.x, q.pos, q.x);
  });
}

/** Ekranda gösterilen koşu düzeyi (0 yakın, 1 orta, 2 uzak): oyuncu başına ve takım ortalamasıyla. */
export function runLevel(run: number, team = false): number {
  const [mid, far] = team ? [0.1, 0.22] : [0.35, 0.9];
  return run >= far! ? 2 : run >= mid! ? 1 : 0;
}

/** Takımın ortalama ek koşusu (on saha oyuncusu). */
export function meanRun(from: ShapeKey, second: DefShape): number {
  let sum = 0;
  for (const r of secondRuns(from, second)) sum += r;
  return sum / (SIZE - 1);
}
