/**
 * Özet (hash) ve kanonik serileştirme.
 *
 * `canonicalStringify` aynı değer için her zaman aynı metni üretir (anahtarlar sıralı,
 * ikili diziler etiketli base64). Hem durum özeti hem de dışa aktarılan kayıt dosyası bunu kullanır.
 */

/** Metinden 128 bit özet (cyrb128): dört adet 32 bit işaretsiz tam sayı. */
export function hash128(text: string): readonly [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** Metnin 32 haneli onaltılık özeti. */
export function hashHex(text: string): string {
  const h = hash128(text);
  let out = '';
  for (let i = 0; i < 4; i++) out += (h[i] as number).toString(16).padStart(8, '0');
  return out;
}

/** 32 bit FNV-1a; küçük, hızlı anahtar özetleri için. */
export function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// ---- base64 (motor tarayıcı API'si kullanamadığı için kendi uygulaması)

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i] as number;
    const b1 = i + 1 < n ? (bytes[i + 1] as number) : 0;
    const b2 = i + 2 < n ? (bytes[i + 2] as number) : 0;
    out += B64[b0 >> 2];
    out += B64[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < n ? B64[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    out += i + 2 < n ? B64[b2 & 63] : '=';
  }
  return out;
}

export function base64ToBytes(text: string): Uint8Array {
  let len = text.length;
  if (len % 4 !== 0) throw new RangeError('base64: uzunluk 4\'ün katı değil');
  let pad = 0;
  if (len > 0 && text[len - 1] === '=') pad++;
  if (len > 1 && text[len - 2] === '=') pad++;
  const out = new Uint8Array((len / 4) * 3 - pad);
  len -= pad;
  let o = 0;
  let acc = 0;
  let bits = 0;
  for (let i = 0; i < len; i++) {
    const v = B64.indexOf(text[i] as string);
    if (v < 0) throw new RangeError('base64: geçersiz karakter');
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (acc >> bits) & 255;
    }
  }
  return out;
}

// ---- kanonik JSON

const U8_TAG = '$u8';

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/** Anahtarın yazılmış biçimi (`"ad":`). Alan adları azdır ve hep yinelenir; değişken anahtarlı kayıtlar belleği şişirmesin diye sınırlıdır. */
const KEY_TEXT = new Map<string, string>();
const KEY_TEXT_LIMIT = 4096;

function keyText(key: string): string {
  let text = KEY_TEXT.get(key);
  if (text === undefined) {
    text = JSON.stringify(key) + ':';
    if (KEY_TEXT.size < KEY_TEXT_LIMIT) KEY_TEXT.set(key, text);
  }
  return text;
}

/** Serileştirilemeyen değer; yolu, hata çıkınca `problemIn` ayrıca bulur (yazma sırasında yol tutmak pahalıdır). */
class Unwritable extends Error {}

function write(value: unknown): string {
  if (typeof value === 'number') {
    if (value - value !== 0) throw new Unwritable();
    return '' + value;
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value !== 'object') throw new Unwritable();
  if (Array.isArray(value)) {
    const n = value.length;
    if (n === 0) return '[]';
    let out = '[' + write(value[0]);
    for (let i = 1; i < n; i++) out += ',' + write(value[i]);
    return out + ']';
  }
  if (value instanceof Uint8Array) return `{"${U8_TAG}":"${bytesToBase64(value)}"}`;
  if (!isPlainObject(value)) throw new Unwritable();
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  let out = '';
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const v = record[key];
    if (v === undefined) continue;
    out += (out === '' ? '{' : ',') + keyText(key) + write(v);
  }
  return out === '' ? '{}' : out + '}';
}

/** İlk serileştirilemeyen değerin açıklaması ve yolu; sorun yoksa null. Metin üretmez: hızlı yolun denetimi de budur (orada ikili dizi de sorundur). */
function problemIn(value: unknown, binaryOk: boolean): { text: string; path: string } | null {
  switch (typeof value) {
    case 'boolean':
    case 'string':
      return null;
    case 'number':
      return value - value === 0 ? null : { text: `Serileştirilemez sayı (${value})`, path: '' };
    case 'object':
      break;
    default:
      return { text: `Serileştirilemez tür (${typeof value})`, path: '' };
  }
  if (value === null) return null;
  if (value instanceof Uint8Array) return binaryOk ? null : { text: 'İkili dizi', path: '' };
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const v = value[i] as unknown;
      if (typeof v === 'number' && v - v === 0) continue;
      const found = problemIn(v, binaryOk);
      if (found !== null) return { text: found.text, path: `[${i}]${found.path}` };
    }
    return null;
  }
  if (!isPlainObject(value)) return { text: 'Düz nesne değil', path: '' };
  const record = value as Record<string, unknown>;
  for (const key in record) {
    const v = record[key];
    if (v === undefined || typeof v === 'string' || v === null) continue;
    const found = problemIn(v, binaryOk);
    if (found !== null) return { text: found.text, path: `.${key}${found.path}` };
  }
  return null;
}

function refuse(value: unknown): never {
  const found = problemIn(value, true);
  throw new TypeError(found === null ? 'Serileştirilemez değer @ $' : `${found.text} @ $${found.path}`);
}

/** Değerin kanonik JSON metni. `undefined` alanlar atlanır; NaN/Infinity ve sınıf örnekleri hata verir. */
export function canonicalStringify(value: unknown): string {
  try {
    return write(value);
  } catch (error) {
    if (error instanceof Unwritable) refuse(value);
    throw error;
  }
}

/**
 * Aynı değerin JSON metni, anahtarları SIRALAMADAN: kayıt yazmanın hızlı yolu (tarayıcının kendi yazıcısı ~8 kat hızlıdır). `canonicalStringify` ile aynı
 * değerleri reddeder ve `canonicalParse` ile aynı değere açılır; metnin kendisi anahtar sırasına bağlı olduğundan durum özeti için KULLANILMAZ.
 * İkili dizi taşıyan değer (bugün oyun durumunda yok) yavaş yola düşer; reddedilen değerin hatasını da o yol verir.
 */
export function plainStringify(value: unknown): string {
  return problemIn(value, false) === null ? JSON.stringify(value) : canonicalStringify(value);
}

/** `canonicalStringify` çıktısını geri okur (etiketli ikili diziler `Uint8Array` olur). */
export function canonicalParse(text: string): unknown {
  // Etiket metinde hiç geçmiyorsa ikili dizi yoktur: her değer için geri çağrı yapan yol (birkaç kat yavaş) atlanır.
  if (!text.includes(U8_TAG)) return JSON.parse(text) as unknown;
  return JSON.parse(text, (_key, v: unknown) => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const keys = Object.keys(v);
      const tagged = (v as Record<string, unknown>)[U8_TAG];
      if (keys.length === 1 && typeof tagged === 'string') return base64ToBytes(tagged);
    }
    return v;
  });
}

/** Herhangi bir düz veri değerinin 32 haneli özeti. */
export function hashValue(value: unknown): string {
  return hashHex(canonicalStringify(value));
}
