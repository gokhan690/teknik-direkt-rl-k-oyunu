/**
 * Yerel isim paketi (V4.1 / MOTOR-İSİM): kullanıcının kendi bilgisayarında ürettiği, yalnız GÖSTERİM katmanı olan dosya.
 * Pakette oyun durumuna girecek hiçbir alan yoktur; oyun durumu, kayıt dosyası ve durum özeti paketten etkilenmez.
 * Dosya depoda, dağıtım derlemesinde ya da Android paketinde bulunmaz; ayarlardan yüklenir (`worker/nameStore.ts`).
 *
 * İçerik güvenilmez veridir: sürüm/tür/kimlik kipi doğrulanır, her anahtar kendi biçimine uymalıdır, her metin temizlenir
 * (denetim ve yön karakterleri silinir, boşluklar sadeleşir) ve uzunluk sınırına uymayan tek kayıt atlanır. Metinler yalnız
 * React metin düğümleriyle çizilir; yine de i18n değer yerleştirme/iç içe çeviri söz dizimi (`{{`, `$t(`) taşıyan kayıt reddedilir.
 *
 * Anahtarlar (sözleşme: `KATMAN-SOZLESME.md` "İSİM ŞEMASI KESİN"): oyuncu `playerKey(paket kimliği)`, kulüp ve hoca
 * `clubKey(ülke kodu, paket kulüp adı)`, lig `ÜLKE|kademe`, kupa `tür|ÜLKE` ya da `tür|-`.
 */

export const NAME_PACK_VERSION = 1;
export const NAME_PACK_TYPE = 'isim-paketi';
export const NAME_PACK_KEY_MODE = 'sha256-16';
/** Dosya boyutu üst sınırı (bayt); arayüz dosyayı okumadan önce de denetler. */
export const NAME_PACK_MAX_BYTES = 24 * 1024 * 1024;

const MAX_PLAYERS = 200_000;
const MAX_CLUBS = 5_000;
const MAX_COACHES = 5_000;
const MAX_LEAGUES = 1_000;
const MAX_CUPS = 1_000;

const LEN_NAME = 60;
/** Resmi tam ad (`tam`): bilinen addan uzun olabilir (birden çok ad ve soyad). */
const LEN_FULL = 100;
const LEN_SHORT = 30;
const LEN_STAMP = 40;

const PLAYER_KEY = /^h[0-9a-f]{16}$/;
const CLUB_KEY = /^k[0-9a-f]{16}$/;
const LEAGUE_KEY = /^[A-Z0-9]{2,5}\|\d{1,2}$/;
const CUP_KEY = /^[0-5]\|([A-Z0-9]{2,5}|-)$/;
const CODE = /^[\p{L}\p{N}]{3}$/u;

/**
 * Kişi adı. TEK SÖZCÜKLÜ ad (takma ad / yaygın ad) için paket kaydında `ad` ALANI YOKTUR (ya da null) ve sözcük `soyad` içindedir;
 * doğrulama sonrası `ad` boş dizedir. Açıkça yazılmış boş `ad` ("") geçersizdir (eski araç sürümlerinin yazdığı paketler değişmeden geçerli kalır).
 */
export interface NamePerson {
  ad: string;
  soyad: string;
  /**
   * RESMİ TAM AD (isteğe bağlı): yalnız bilinen (gösterim) addan farklıysa yazılır; profil ayrıntısında "Tam adı" satırında
   * görünür, aramada da bulunur. Eski paketlerde yoktur. Geçersiz (uzun/boş/çeviri söz dizimi taşıyan) `tam` kaydı
   * düşürmez, yalnız `tam` yok sayılır.
   */
  tam?: string;
}

/** Görünen tam ad: boş `ad` (tek sözcüklü ad) başında boşluk bırakmaz. */
export function personFull(p: NamePerson): string {
  return p.ad === '' ? p.soyad : `${p.ad} ${p.soyad}`;
}

export interface NameClub {
  ad: string;
  kisa?: string;
  kod?: string;
  stadyum?: string;
}

export interface NameComp {
  ad: string;
  kisa?: string;
}

/** Doğrulanmış (temizlenmiş) paket: düz nesnelerdir, depoya olduğu gibi yazılır. */
export interface NamePack {
  surum: typeof NAME_PACK_VERSION;
  tur: typeof NAME_PACK_TYPE;
  kimlikKipi: typeof NAME_PACK_KEY_MODE;
  uretim: string;
  oyuncular: Record<string, NamePerson>;
  kulupler: Record<string, NameClub>;
  hocalar: Record<string, NamePerson>;
  ligler: Record<string, NameComp>;
  kupalar: Record<string, { ad: string }>;
}

export interface NamePackCounts {
  players: number;
  clubs: number;
  coaches: number;
  leagues: number;
  cups: number;
  stadiums: number;
  /** Geçersiz olduğu için atlanan kayıt sayısı. */
  skipped: number;
}

/** Paket reddedilirse nedeni (arayüz kısa kodu gösterir). */
export type NamePackReason = 'notObject' | 'version' | 'type' | 'keyMode' | 'tooLarge' | 'empty' | 'section';

export class NamePackError extends Error {
  readonly reason: NamePackReason;

  constructor(reason: NamePackReason) {
    super(`isim paketi geçersiz: ${reason}`);
    this.name = 'NamePackError';
    this.reason = reason;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Denetim karakterleri, sıfır genişlikli ve yön denetimi karakterleri, BOM, satır/paragraf ayırıcıları.
// eslint-disable-next-line no-control-regex
const STRIP = /[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g;

/** Metni temizler; geçersizse (metin değil, boş, uzun, çeviri söz dizimi taşıyor) null. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(STRIP, ' ').replace(/\s+/g, ' ').trim().normalize('NFC');
  if (text.length === 0 || text.length > max) return null;
  if (text.includes('{{') || text.includes('}}') || text.includes('$t(')) return null;
  return text;
}

function optional(raw: Record<string, unknown>, field: string, max: number): { value?: string; bad: boolean } {
  const v = raw[field];
  if (v === undefined || v === null) return { bad: false };
  const text = cleanText(v, max);
  return text === null ? { bad: true } : { value: text, bad: false };
}

function person(raw: unknown): NamePerson | null {
  if (!isRecord(raw)) return null;
  // `ad` yok ya da null: tek sözcüklü ad (sözcük soyad alanında). Var olan `ad` metin olmalı ve boş kalmamalı.
  const ad = raw.ad === undefined || raw.ad === null ? '' : cleanText(raw.ad, LEN_NAME);
  const soyad = cleanText(raw.soyad, LEN_NAME);
  if (ad === null || soyad === null) return null;
  const out: NamePerson = { ad, soyad };
  const tam = raw.tam === undefined || raw.tam === null ? null : cleanText(raw.tam, LEN_FULL);
  // Bilinen adla aynı olan tam ad bilgi taşımaz: yazılmaz.
  if (tam !== null && tam !== personFull(out)) out.tam = tam;
  return out;
}

function club(raw: unknown): NameClub | null {
  if (!isRecord(raw)) return null;
  const ad = cleanText(raw.ad, LEN_NAME);
  if (ad === null) return null;
  const kisa = optional(raw, 'kisa', LEN_SHORT);
  const stadyum = optional(raw, 'stadyum', LEN_NAME);
  const kodRaw = raw.kod;
  let kod: string | undefined;
  if (kodRaw !== undefined && kodRaw !== null) {
    const text = cleanText(kodRaw, 3);
    if (text === null || !CODE.test(text)) return null;
    kod = text.toLocaleUpperCase('tr');
  }
  if (kisa.bad || stadyum.bad) return null;
  const out: NameClub = { ad };
  if (kisa.value !== undefined) out.kisa = kisa.value;
  if (kod !== undefined) out.kod = kod;
  if (stadyum.value !== undefined) out.stadyum = stadyum.value;
  return out;
}

function comp(raw: unknown): NameComp | null {
  if (!isRecord(raw)) return null;
  const ad = cleanText(raw.ad, LEN_NAME);
  if (ad === null) return null;
  const kisa = optional(raw, 'kisa', LEN_SHORT);
  if (kisa.bad) return null;
  return kisa.value === undefined ? { ad } : { ad, kisa: kisa.value };
}

function cup(raw: unknown): { ad: string } | null {
  if (!isRecord(raw)) return null;
  const ad = cleanText(raw.ad, LEN_NAME);
  return ad === null ? null : { ad };
}

/** Bir bölümü işler: anahtar biçimi + kayıt dönüştürücü + sayı sınırı. Bölüm yoksa boş; nesne değilse paket reddedilir. */
function section<T>(
  raw: unknown, keyOk: RegExp, convert: (entry: unknown) => T | null, limit: number, tally: { skipped: number },
): Record<string, T> {
  const out: Record<string, T> = {};
  if (raw === undefined || raw === null) return out;
  if (!isRecord(raw)) throw new NamePackError('section');
  const keys = Object.keys(raw);
  let taken = 0;
  for (const key of keys) {
    const value = keyOk.test(key) ? convert(raw[key]) : null;
    if (value === null || taken >= limit) {
      tally.skipped++;
      continue;
    }
    out[key] = value;
    taken++;
  }
  return out;
}

/**
 * Ayrıştırılmış JSON'u doğrular ve temizlenmiş paketi ile sayımları döndürür. Başlık (sürüm, tür, kimlik kipi) uymazsa ya da
 * hiç geçerli kayıt yoksa `NamePackError` fırlatır.
 */
/**
 * Doğrulanmış paketin SAKLAMA biçimi: tek sözcüklü adlarda boş `ad` alanı yazılmaz (paket üreticisiyle aynı biçim). Böylece cihazdan
 * okunan paket yeniden doğrulandığında aynı sonucu verir (`validateNamePack(namePackForStorage(p)).pack` ≡ `p`); açık boş `ad` girdi
 * olarak hâlâ geçersizdir.
 */
export function namePackForStorage(pack: NamePack): NamePack {
  const strip = (m: Record<string, NamePerson>): Record<string, NamePerson> => {
    const out: Record<string, NamePerson> = {};
    // Sıra korunur (yalnız biçim değişir): saklanan ve yeni doğrulanan paket aynı serileştirmeyi verir.
    for (const [k, p] of Object.entries(m)) {
      out[k] = (p.ad === '' ? { soyad: p.soyad, ...(p.tam !== undefined ? { tam: p.tam } : {}) } : { ...p }) as NamePerson;
    }
    return out;
  };
  return { ...pack, oyuncular: strip(pack.oyuncular), hocalar: strip(pack.hocalar) };
}

export function validateNamePack(raw: unknown): { pack: NamePack; counts: NamePackCounts } {
  if (!isRecord(raw)) throw new NamePackError('notObject');
  if (raw.surum !== NAME_PACK_VERSION) throw new NamePackError('version');
  if (raw.tur !== NAME_PACK_TYPE) throw new NamePackError('type');
  if (raw.kimlikKipi !== NAME_PACK_KEY_MODE) throw new NamePackError('keyMode');
  const tally = { skipped: 0 };
  const pack: NamePack = {
    surum: NAME_PACK_VERSION,
    tur: NAME_PACK_TYPE,
    kimlikKipi: NAME_PACK_KEY_MODE,
    uretim: cleanText(raw.uretim, LEN_STAMP) ?? '',
    oyuncular: section(raw.oyuncular, PLAYER_KEY, person, MAX_PLAYERS, tally),
    kulupler: section(raw.kulupler, CLUB_KEY, club, MAX_CLUBS, tally),
    hocalar: section(raw.hocalar, CLUB_KEY, person, MAX_COACHES, tally),
    ligler: section(raw.ligler, LEAGUE_KEY, comp, MAX_LEAGUES, tally),
    kupalar: section(raw.kupalar, CUP_KEY, cup, MAX_CUPS, tally),
  };
  const counts: NamePackCounts = {
    players: Object.keys(pack.oyuncular).length,
    clubs: Object.keys(pack.kulupler).length,
    coaches: Object.keys(pack.hocalar).length,
    leagues: Object.keys(pack.ligler).length,
    cups: Object.keys(pack.kupalar).length,
    stadiums: Object.values(pack.kulupler).filter((c) => c.stadyum !== undefined).length,
    skipped: tally.skipped,
  };
  if (counts.players + counts.clubs + counts.coaches + counts.leagues + counts.cups === 0) throw new NamePackError('empty');
  return { pack, counts };
}
