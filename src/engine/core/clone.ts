/**
 * Oyun durumunun kopyası. Durum düz bir ağaçtır (düz nesne, dizi, sayı, metin, mantıksal, null; paylaşılan nesne ve sınıf örneği yok), bu yüzden
 * tarayıcının genel kopyalayıcısından ≈3 kat hızlı, dilimlere bölünebilen küçük bir kopyalayıcı yeter.
 */

/** Dilim başına kopyalanan nesne sayısı: çağıran saatini bu sıklıkta denetleyebilir. */
const SLICE_NODES = 2000;

interface Counter {
  n: number;
}

function copy(value: object, count: Counter): object {
  count.n++;
  if (Array.isArray(value)) {
    const out = value.slice() as unknown[];
    for (let i = 0; i < out.length; i++) {
      const v = out[i];
      if (typeof v === 'object' && v !== null) out[i] = copy(v, count);
    }
    return out;
  }
  if (value instanceof Uint8Array) return value.slice();
  const out = { ...value } as Record<string, unknown>;
  for (const key in out) {
    const v = out[key];
    if (typeof v === 'object' && v !== null) out[key] = copy(v, count);
  }
  return out;
}

/** Düz veri ağacının bağımsız kopyası. */
export function cloneTree<T extends object>(value: T): T {
  return copy(value, { n: 0 }) as T;
}

/**
 * `cloneTree`nin dilimli hâli: kökün alanlarını sırayla kopyalar, uzun dizilerde her `SLICE_NODES` nesnede bir durur (`yield`). Kopya bitene kadar
 * kaynak DEĞİŞMEMELİDİR; değişirse yarım kopya atılır.
 */
export function* cloneSlices<T extends object>(root: T): Generator<undefined, T, undefined> {
  const out = { ...root } as Record<string, unknown>;
  const count: Counter = { n: 0 };
  let next = SLICE_NODES;
  for (const key in out) {
    const value = out[key];
    if (typeof value !== 'object' || value === null) continue;
    if (!Array.isArray(value)) {
      out[key] = copy(value, count);
    } else {
      const list = value.slice() as unknown[];
      out[key] = list;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (typeof v === 'object' && v !== null) list[i] = copy(v, count);
        if (count.n >= next) {
          next = count.n + SLICE_NODES;
          yield undefined;
        }
      }
    }
    if (count.n >= next) {
      next = count.n + SLICE_NODES;
      yield undefined;
    }
  }
  return out as T;
}
