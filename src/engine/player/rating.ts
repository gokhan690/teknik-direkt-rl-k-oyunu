/**
 * Mevki puanı ve mevcut yetenek (CA). Hepsi özelliklerin mevki ağırlıklı ortalamasıdır; maç motoru,
 * YZ kadro seçimi, değer ve gelişim aynı fonksiyonları kullanır.
 */

import { dataEpoch as dataEpoch_i } from '../core/dataEpoch';
import { BALANCE as BALANCE_i } from '../balance';
import { POS_COMPETENT, POS_COUNT as POS_COUNT_i, POS_MAX as POS_MAX_i, POS_NATURAL as POS_NATURAL_i, POS_WEIGHTS as POS_WEIGHTS_i, POS_WEIGHT_SUMS as POS_WEIGHT_SUMS_i } from '../model/attrs';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const dataEpoch = dataEpoch_i;
const BALANCE = BALANCE_i;
const POS_COUNT = POS_COUNT_i;
const POS_MAX = POS_MAX_i;
const POS_NATURAL = POS_NATURAL_i;
const POS_WEIGHTS = POS_WEIGHTS_i;
const POS_WEIGHT_SUMS = POS_WEIGHT_SUMS_i;

/** Özelliklerin verilen mevki için ağırlıklı ortalaması (10..200). */
export function positionRating(attrs: readonly number[], pos: number): number {
  const at = SPARSE_AT[pos]!;
  const w = SPARSE_W[pos]!;
  let sum = 0;
  for (let k = 0; k < at.length; k++) sum += attrs[at[k]!]! * w[k]!;
  return sum / POS_WEIGHT_SUMS[pos]!;
}

/**
 * Mevki ağırlıklarının sıfır olmayanları (dizin ve değer, özellik sırasıyla). Sıfır ağırlıklı terim toplamı değiştirmez
 * (özellikler sonlu, `x * 0 = 0` ve `sum + 0 = sum`): sonuç tam toplamla bit bit aynıdır, toplama sırası da aynıdır.
 */
const SPARSE_AT: readonly Int32Array[] = POS_WEIGHTS.map((w) => Int32Array.from(w.flatMap((v, i) => (v !== 0 ? [i] : []))));
const SPARSE_W: readonly Float64Array[] = POS_WEIGHTS.map((w, p) => Float64Array.from(SPARSE_AT[p]!, (i) => w[i]!));

/**
 * Mevki puanı önbelleği: özellik dizisi başına, mevki sırasıyla (henüz hesaplanmayan NaN). Kayıt dizinin içeriğinin bir
 * kopyasını tutar; içerik değiştiyse (haftalık gelişim diziyi yerinde değiştirir) satır sıfırlanır. Değer her zaman
 * `positionRating` ile aynı işlemle hesaplanır: sonuç bit bit aynıdır. Durumun parçası değildir, kaydedilmez.
 */
const rows = new WeakMap<readonly number[], { snap: number[]; row: Float64Array; stamp: number }>();

/**
 * Güvenli kapsam (`withRatingTrust`): kapsam boyunca bir dizinin satırı ilk kullanımda içerikle doğrulanır, sonraki
 * kullanımlarda doğrulama atlanır. Yalnızca özelliklerin yerinde değişmediği (ya da değişince `touchRatings` çağrılan)
 * işler için: tek yazıcı `develop.ts`tir. Kapsam dışında her çağrı doğrular (testler özellikleri doğrudan değiştirebilir).
 * 0: kapsam yok.
 */
let trust = 0;
let scopeCounter = 0;

/** Hata ayıklama: güvenli kapsamda atlanan her doğrulama yine de yapılır ve eskimiş satır hata verir (testler açar). */
export const ratingAudit = { on: false, skipped: 0 };

export function withRatingTrust<T>(fn: () => T): T {
  const prev = trust;
  trust = ++scopeCounter;
  try {
    return fn();
  } finally {
    trust = prev;
  }
}

/** Dizinin özellikleri yerinde değişti: sonraki kullanım içeriği yeniden doğrular. */
export function touchRatings(attrs: readonly number[]): void {
  dataEpoch.n++;
  const hit = rows.get(attrs);
  if (hit) hit.stamp = 0;
}

/**
 * Özellik dizisinin doğrulanmış önbellek satırı. Satır, dizi bir sonraki yerinde değişikliğe kadar geçerlidir: çağıran
 * aynı eşzamanlı adımda kullanır (`cachedRating`).
 */
export function ratingRow(attrs: readonly number[]): Float64Array {
  const hit = rows.get(attrs);
  if (hit) {
    const skip = trust !== 0 && hit.stamp === trust;
    if (skip && !ratingAudit.on) return hit.row;
    const snap = hit.snap;
    let same = snap.length === attrs.length;
    for (let i = 0; same && i < snap.length; i++) if (snap[i] !== attrs[i]) same = false;
    if (same) {
      if (skip) ratingAudit.skipped++;
      hit.stamp = trust;
      return hit.row;
    }
    if (skip) throw new Error('mevki puanı satırı eskidi: özellikler güvenli kapsamda değişti');
    hit.snap = attrs.slice();
    hit.row.fill(NaN);
    hit.stamp = trust;
    return hit.row;
  }
  const row = new Float64Array(POS_COUNT).fill(NaN);
  rows.set(attrs, { snap: attrs.slice(), row, stamp: trust });
  return row;
}

/** `positionRating(attrs, pos)`; `row` aynı dizinin `ratingRow` satırıdır. */
export function cachedRating(row: Float64Array, attrs: readonly number[], pos: number): number {
  let rating = row[pos]!;
  if (rating !== rating) {
    rating = positionRating(attrs, pos);
    row[pos] = rating;
  }
  return rating;
}

/** Mevki yatkınlığının (0..20) verim çarpanı. */
export function familiarity(value: number): number {
  const floor = BALANCE.player.familiarityFloor;
  return floor + ((1 - floor) * Math.min(value, POS_MAX)) / POS_MAX;
}

/** `familiarity` değerlerinin tam sayı yatkınlık için tablosu (taban değişirse yenilenir); tam sayı olmayan girdi doğrudan hesaplanır. */
let famTable: Float64Array | null = null;
let famFloor = NaN;

/** Yatkınlık tablosu (güncel tabanla); sıcak döngüler tabloyu bir kez alıp `table[v] ?? familiarity(v)` okur (`familiarityFast` ile aynı değer). */
export function familiarityTable(): Float64Array {
  const floor = BALANCE.player.familiarityFloor;
  if (famTable === null || famFloor !== floor) {
    famTable = new Float64Array(POS_MAX + 1);
    for (let i = 0; i <= POS_MAX; i++) famTable[i] = familiarity(i);
    famFloor = floor;
  }
  return famTable;
}

export function familiarityFast(value: number): number {
  const f = familiarityTable()[value];
  return f !== undefined ? f : familiarity(value);
}

/** Oyuncunun verilen mevkideki etkin puanı: mevki puanı × yatkınlık. */
export function ratingAt(attrs: readonly number[], posFam: readonly number[], pos: number): number {
  return positionRating(attrs, pos) * familiarity(posFam[pos]!);
}

/**
 * En yatkın mevki; eşitlikte mevki puanı yüksek olan (o da eşitse sırası önce gelen).
 * Çoğu oyuncunun en yatkın olduğu mevki tektir: o durumda mevki puanı hiç hesaplanmaz (sık çağrılan bir işlev).
 */
export function bestPosition(attrs: readonly number[], posFam: readonly number[]): number {
  let top = -1;
  let first = 0;
  let count = 0;
  for (let p = 0; p < POS_COUNT; p++) {
    const fam = posFam[p]!;
    if (fam > top) {
      top = fam;
      first = p;
      count = 1;
    } else if (fam === top) count++;
  }
  if (count === 1) return first;
  let best = first;
  let bestRating = positionRating(attrs, first);
  for (let p = first + 1; p < POS_COUNT; p++) {
    if (posFam[p]! !== top) continue;
    const rating = positionRating(attrs, p);
    if (rating > bestRating) {
      best = p;
      bestRating = rating;
    }
  }
  return best;
}

/** Doğal sayılan mevkiler (yatkınlık ≥ POS_NATURAL); hiç yoksa en yatkını. */
export function naturalPositions(posFam: readonly number[]): number[] {
  const out: number[] = [];
  for (let p = 0; p < POS_COUNT; p++) if (posFam[p]! >= POS_NATURAL) out.push(p);
  if (out.length === 0) {
    let best = 0;
    for (let p = 1; p < POS_COUNT; p++) if (posFam[p]! > posFam[best]!) best = p;
    out.push(best);
  }
  return out;
}

/** Asıl mevki dışında oynayabildiği mevkiler (yatkınlık ≥ POS_COMPETENT): yatkınlığı yüksek olan önce, eşitlikte POS sırası. */
export function otherPositions(posFam: readonly number[], best: number): number[] {
  const out: number[] = [];
  for (let p = 0; p < POS_COUNT; p++) if (p !== best && posFam[p]! >= POS_COMPETENT) out.push(p);
  return out.sort((a, b) => posFam[b]! - posFam[a]! || a - b);
}

/** Mevcut yetenek: en iyi doğal mevkideki mevki puanı (1..200). */
export function computeCa(attrs: readonly number[], posFam: readonly number[]): number {
  // `naturalPositions` listesi kurulmadan aynı hesap: doğal mevkilerin en yüksek puanı; hiçbiri doğal değilse en yatkın mevki.
  let best = 0;
  let natural = false;
  for (let p = 0; p < POS_COUNT; p++) {
    if (posFam[p]! >= POS_NATURAL) {
      natural = true;
      best = Math.max(best, positionRating(attrs, p));
    }
  }
  if (!natural) {
    let top = 0;
    for (let p = 1; p < POS_COUNT; p++) if (posFam[p]! > posFam[top]!) top = p;
    best = Math.max(best, positionRating(attrs, top));
  }
  return Math.max(1, Math.min(200, Math.round(best)));
}
