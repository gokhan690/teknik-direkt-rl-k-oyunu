/**
 * Tohumlu, deterministik rastgele sayı üreteci (sfc32).
 *
 * Yalnızca 32 bit tam sayı aritmetiği kullanır; sonuç her JS motorunda bit bit aynıdır.
 * Alt sistemler `deriveRng(seed, 'ad', anahtar…)` ile kendi bağımsız akışını türetir:
 * bir akışa yeni çağrı eklemek diğer akışların ürettiği sayıları değiştirmez.
 */

import { fnv1a32 as fnv1a32_i, hash128 as hash128_i } from './hash';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const fnv1a32 = fnv1a32_i;
const hash128 = hash128_i;

export type RngState = readonly [number, number, number, number];

export type RngKey = string | number;

const TWO_POW_32 = 4294967296;
const SQRT_2 = 1.4142135623730951;

/** Metin tohumunu 128 bit üreteç durumuna çevirir. */
export function seedFromString(text: string): RngState {
  return hash128(text);
}

/** `Rng.below` için ret sınırı. */
export function rejectLimit(span: number): number {
  return TWO_POW_32 - (TWO_POW_32 % span);
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  private constructor(state: RngState) {
    this.a = state[0] >>> 0;
    this.b = state[1] >>> 0;
    this.c = state[2] >>> 0;
    this.d = state[3] >>> 0;
  }

  /** Metin tohumundan yeni üreteç. İlk çıktılar ısınma turlarıyla atılır. */
  static fromSeed(seed: string): Rng {
    const rng = new Rng(seedFromString(seed));
    for (let i = 0; i < 15; i++) rng.u32();
    return rng;
  }

  /** Kaydedilmiş durumdan devam eder (ısınma yok). */
  static fromState(state: RngState): Rng {
    return new Rng(state);
  }

  getState(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }

  /** Bu üretecin o anki durumundan, onu ilerletmeden bağımsız bir alt akış türetir. */
  fork(...keys: RngKey[]): Rng {
    return Rng.fromSeed(`${this.getState().join(':')}|${keys.join('|')}`);
  }

  /** [0, 2^32) aralığında tam sayı. */
  u32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** [0, 1) aralığında kesir (32 bit çözünürlük). */
  float(): number {
    return this.u32() / TWO_POW_32;
  }

  /** [min, max] aralığında (uçlar dahil) yansız tam sayı. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Rng.int: geçersiz aralık [${min}, ${max}]`);
    }
    const span = max - min + 1;
    if (span > TWO_POW_32) throw new RangeError('Rng.int: aralık 2^32 değerinden büyük');
    // Modulo yanlılığını önlemek için aralığın tam katı olmayan üst dilimi reddedilir.
    const limit = TWO_POW_32 - (TWO_POW_32 % span);
    let x = this.u32();
    while (x >= limit) x = this.u32();
    return min + (x % span);
  }

  /**
   * `int(0, span - 1)` ile aynı değer ve aynı akış tüketimi; sıcak örnekleme döngüleri için doğrulamasız ve `limit`
   * (= 2^32 − 2^32 mod span, `rejectLimit(span)`) dışarıda bir kez hesaplanmış. `span` 1..2^32 aralığında tam sayı olmalıdır.
   */
  below(span: number, limit: number): number {
    let x = this.u32();
    while (x >= limit) x = this.u32();
    return x % span;
  }

  /** [min, max) aralığında kesir. */
  range(min: number, max: number): number {
    return min + (max - min) * this.float();
  }

  /** p olasılıkla true. */
  chance(p: number): boolean {
    return this.float() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Rng.pick: boş dizi');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Diziyi yerinde karıştırır (Fisher–Yates) ve aynı diziyi döndürür. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = items[i] as T;
      items[i] = items[j] as T;
      items[j] = tmp;
    }
    return items;
  }

  /** Ağırlıklara orantılı olasılıkla bir indeks seçer. Negatif ağırlık sıfır sayılır. */
  weightedIndex(weights: readonly number[]): number {
    let total = 0;
    for (let i = 0; i < weights.length; i++) {
      const w = weights[i] as number;
      if (w > 0) total += w;
    }
    if (!(total > 0)) throw new RangeError('Rng.weightedIndex: toplam ağırlık sıfır');
    let roll = this.float() * total;
    let last = -1;
    for (let i = 0; i < weights.length; i++) {
      const w = weights[i] as number;
      if (!(w > 0)) continue;
      last = i;
      if (roll < w) return i;
      roll -= w;
    }
    return last; // kayan nokta artığı: son pozitif ağırlık
  }

  /**
   * Yaklaşık normal dağılım. Altı eşit dağılımlı sayının toplamı (Irwin–Hall) kullanılır;
   * log/cos gerektirmediği için platformdan bağımsızdır. Uçlar ±4,24 sapma ile sınırlıdır.
   */
  normal(mean = 0, sd = 1): number {
    let sum = 0;
    for (let i = 0; i < 6; i++) sum += this.float();
    return mean + (sum - 3) * SQRT_2 * sd;
  }
}

/** Ana tohum ve akış anahtarlarından bağımsız üreteç türetir: `deriveRng(seed, 'match', 4012)`. */
export function deriveRng(seed: string, ...keys: RngKey[]): Rng {
  return Rng.fromSeed(`${seed}|${keys.join('|')}`);
}

let unitKey = '';
let unitBase = 0;

/**
 * Tohumdan, akış adından ve iki tam sayıdan türetilen sabit 0..1 değeri. Aynı girdiler hep aynı sonucu verir;
 * üreteç kurmadığı için sıcak döngülerde (kulüp × oyuncu başına kalıcı sapma) `deriveRng`den çok daha ucuzdur.
 * Yalnızca 32 bit tam sayı aritmetiği kullanır.
 */
export function stableUnit(seed: string, stream: string, a: number, b: number): number {
  const key = `${seed}|${stream}`;
  if (key !== unitKey) {
    unitKey = key;
    unitBase = fnv1a32(key);
  }
  let h = unitBase ^ Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / TWO_POW_32;
}
