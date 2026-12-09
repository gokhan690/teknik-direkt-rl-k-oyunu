/**
 * Platformdan bağımsız matematik yardımcıları.
 *
 * `Math.exp/pow/log/sin…` JS motorları arasında son bitte farklı sonuç verebilir; bu da
 * "aynı tohum = aynı sonuç" sözünü bozar. Buradaki fonksiyonlar yalnızca IEEE-754'te sonucu
 * kesin tanımlı işlemleri (+ − × ÷) kullanır, dolayısıyla her yerde bit bit aynıdır.
 */

const LN2 = 0.6931471805599453;
const SQRT_HALF = 0.7071067811865476;
const SQRT_TWO = 1.4142135623730951;

export function clamp(x: number, min: number, max: number): number {
  return x < min ? min : x > max ? max : x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Tam sayı üs: taban^n (n ≥ 0 tam sayı), kare alarak üs alma ile. */
export function powInt(base: number, n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`powInt: geçersiz üs ${n}`);
  let result = 1;
  let b = base;
  let e = n;
  while (e > 0) {
    if (e % 2 === 1) result *= b;
    b *= b;
    e = (e - (e % 2)) / 2;
  }
  return result;
}

/**
 * Cebirsel sigmoid: (−∞, ∞) → (0, 1), sigmoid(0) = 0,5, monoton artan.
 * İkili mücadelelerde "fark → olasılık" dönüşümü için kullanılır. Lojistik eğriye göre
 * kuyrukları daha kalındır (büyük farkta bile sürprize pay kalır).
 */
export function sigmoid(x: number): number {
  return 0.5 + (0.5 * x) / (1 + (x < 0 ? -x : x));
}

/** Deterministik e^x (bağıl hata ~1e-15). */
export function exp(x: number): number {
  if (x !== x) return x;
  if (x > 709) return Infinity;
  if (x < -745) return 0;
  // x = k·ln2 + r, |r| ≤ ln2/2
  const k = Math.round(x / LN2);
  const r = x - k * LN2;
  // Taylor serisi (Horner), 13. dereceye kadar
  let sum = 1;
  for (let i = 13; i >= 1; i--) sum = 1 + (r / i) * sum;
  return k >= 0 ? sum * powInt(2, k) : sum / powInt(2, -k);
}

/** Deterministik doğal logaritma (x > 0). */
export function ln(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  // x = m·2^e, m ∈ [√½, √2)
  let m = x;
  let e = 0;
  while (m >= SQRT_TWO) {
    m /= 2;
    e++;
  }
  while (m < SQRT_HALF) {
    m *= 2;
    e--;
  }
  // ln(m) = 2·atanh(z), z = (m−1)/(m+1), |z| ≤ 0,172
  const z = (m - 1) / (m + 1);
  const z2 = z * z;
  let sum = 0;
  for (let i = 21; i >= 1; i -= 2) sum = 1 / i + z2 * sum;
  return 2 * z * sum + e * LN2;
}

/** Deterministik genel üs: taban^üs (taban > 0). */
export function pow(base: number, exponent: number): number {
  if (Number.isInteger(exponent) && exponent >= 0 && exponent <= 64) return powInt(base, exponent);
  return exp(exponent * ln(base));
}

/** Belirtilen ondalık basamağa yuvarlar. */
export function roundTo(x: number, digits: number): number {
  const f = powInt(10, digits);
  return Math.round(x * f) / f;
}
