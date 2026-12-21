// API-Football veri toplama aracı: ortak yardımcılar (yapılandırma, dosya, metin). Yalnız Node, bağımlılıksız.
// Güvenlik: anahtar yalnız `process.env.API_FOOTBALL_KEY`'den okunur; hiçbir dosyaya/loga yazılmaz.

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const VARSAYILAN_ADRES = 'https://v3.football.api-sports.io/';
export const KOTA_GUNLUK = 100;
export const KOTA_KULLAN = 95;
export const KOTA_PAY = 5;
export const PAY_YUZDE_VARSAYILAN = 5;

// SERT SINIRLAR (kodda sabit; ayar, ortam değişkeni ya da seçenekle YUKARI doğru değiştirilemez, yalnız düşürülebilir).
/** Bir UTC günde en çok bu kadar gerçek sorgu atılır (paketin günlük sınırından ayrıca pay düşülür). */
export const SERT_GUNLUK = 7000;
/** Dakikada en çok bu kadar sorgu başlatılır. */
export const SERT_DAKIKA = 180;
/** İki sorgunun başlangıcı arasındaki en kısa süre (ms) = ceil(60000 / SERT_DAKIKA). Sorgular sıralıdır: aynı anda yolda en çok bir sorgu. */
export const MIN_ARALIK_MS = Math.ceil(60000 / SERT_DAKIKA);

/** Güvenlik payı yüzdesi (`API_FOOTBALL_PAY_YUZDE`, 0-50; varsayılan 5). Geçersiz değer varsayılana döner. */
export function payYuzdeOku(env = process.env, secenek = undefined) {
  const ham = secenek !== undefined && secenek !== true ? secenek : env.API_FOOTBALL_PAY_YUZDE;
  const n = Number(ham);
  return ham !== undefined && ham !== '' && Number.isFinite(n) && n >= 0 && n <= 50 ? n : PAY_YUZDE_VARSAYILAN;
}

/**
 * Günlük sınırdan (API'nin bildirdiği) kullanılabilir sorgu: sınırın `payYuzde`'si kadar pay düşülür (en az 1) ve sonuç hiçbir zaman SERT_GUNLUK'u aşmaz.
 * `pay` = sınırın kullanılmayan kısmı (yanıt başlığındaki kalan hak bu değere inince gün biter).
 */
export function kotaSiniri(limitGun, payYuzde = PAY_YUZDE_VARSAYILAN) {
  const pay0 = Math.max(1, Math.ceil((limitGun * payYuzde) / 100));
  const kullan = Math.min(SERT_GUNLUK, Math.max(0, limitGun - pay0));
  return { kullan, pay: Math.max(pay0, limitGun - kullan) };
}

/** Dakikalık sınırdan (başlık ya da ayar) istekler arası en kısa bekleme (ms): sınırın %80'ine kadar kullanır; hiçbir zaman MIN_ARALIK_MS'in altına inmez. */
export function bekleHesapla(dakikaLimit, { enAzMs = MIN_ARALIK_MS, hizPayi = 0.8 } = {}) {
  if (!(dakikaLimit > 0)) return null;
  return Math.max(enAzMs, MIN_ARALIK_MS, Math.ceil(60000 / (dakikaLimit * hizPayi)));
}

/** Ortam değişkeninden dakikalık sınır ayarı (başlık gelmezse kullanılır). */
export function dakikaLimitAyari(env = process.env) {
  const n = Number(env.API_FOOTBALL_DAKIKA_LIMIT);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Plan adı "free" değilse ve bilinmiyorsa değil → ücretli (Pro vb.). */
export function ucretliPlan(paket) {
  const p = String(paket?.plan ?? '').trim().toLowerCase();
  return p !== '' && p !== 'free';
}

/** Taban adres: yalnız test için `API_FOOTBALL_BASE` ile değişir; varsayılan gerçek adrestir. */
export function tabanAdres(env = process.env) {
  const a = env.API_FOOTBALL_BASE && env.API_FOOTBALL_BASE.trim() !== '' ? env.API_FOOTBALL_BASE.trim() : VARSAYILAN_ADRES;
  return a.endsWith('/') ? a : `${a}/`;
}

export function veriKlasoru(env = process.env) {
  return resolve(env.API_FOOTBALL_DIR && env.API_FOOTBALL_DIR.trim() !== '' ? env.API_FOOTBALL_DIR : 'veri-ham/api-football');
}

/** İçe aktarmanın ürettiği yerel kalibrasyon katmanı klasörü (Git dışı; dağıtım paketine girmez). */
export function yerelKlasoru(env = process.env) {
  return resolve(env.API_FOOTBALL_YEREL && env.API_FOOTBALL_YEREL.trim() !== '' ? env.API_FOOTBALL_YEREL : 'veri-yerel/kalibrasyon');
}

export class AnahtarYok extends Error {}

/** Anahtarı yalnız ortam değişkeninden okur; yoksa anlaşılır Türkçe hata verir. */
export function anahtarOku(env = process.env) {
  const k = env.API_FOOTBALL_KEY;
  if (typeof k !== 'string' || k.trim() === '') {
    throw new AnahtarYok(
      'API_FOOTBALL_KEY ortam değişkeni tanımlı değil. Windows\'ta en kolayı BASLAT.cmd (ya da scripts\\apifootball\\windows\\baslat.cmd) dosyasına çift tıklamaktır (anahtarı sorar ve şifreli saklar); elle: setx API_FOOTBALL_KEY "anahtarınız" (sonra yeni bir terminal açın). Anahtarı dosyaya yazmayın.',
    );
  }
  return k.trim();
}

/** Metinden anahtarı siler (hata iletilerine karşı son savunma). */
export function sansurle(metin, anahtar) {
  let s = String(metin);
  if (anahtar) s = s.split(anahtar).join('***');
  return s;
}

export function klasorYap(yol) {
  mkdirSync(yol, { recursive: true });
}

/** Atomik yazım: geçici dosya + rename. */
export function atomikYaz(yol, icerik) {
  klasorYap(dirname(yol));
  const gecici = `${yol}.tmp-${process.pid}`;
  writeFileSync(gecici, typeof icerik === 'string' ? icerik : JSON.stringify(icerik));
  renameSync(gecici, yol);
}

export function jsonOku(yol, varsayilan = null) {
  if (!existsSync(yol)) return varsayilan;
  try {
    const m = readFileSync(yol, 'utf8');
    return JSON.parse(m.charCodeAt(0) === 0xfeff ? m.slice(1) : m); // PowerShell/Excel BOM'u eklese de okunur
  } catch {
    return varsayilan;
  }
}

export function satirEkle(yol, nesne) {
  klasorYap(dirname(yol));
  appendFileSync(yol, `${JSON.stringify(nesne)}\n`);
}

export function satirlariOku(yol) {
  if (!existsSync(yol)) return [];
  return readFileSync(yol, 'utf8').split('\n').filter((s) => s.trim() !== '').map((s) => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  }).filter(Boolean);
}

export const yol = (...p) => join(...p);

/** UTC gün dizgisi (YYYY-AA-GG). */
export function utcGun(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// --- metin normalleştirme ve benzerlik ---

const OZEL = { ß: 'ss', ø: 'o', Ø: 'o', đ: 'd', Đ: 'd', ł: 'l', Ł: 'l', ı: 'i', İ: 'i', æ: 'ae', Æ: 'ae', œ: 'oe', þ: 'th', ð: 'd' };

/** Küçük harf, aksansız, noktalamasız, tek boşluklu ad. */
export function normalize(s) {
  if (s === null || s === undefined) return '';
  let t = String(s).replace(/[ßøØđĐłŁıİæÆœþð]/g, (c) => OZEL[c]);
  t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return t.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function duzenlemeUzakligi(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let onceki = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const su = [i];
    for (let j = 1; j <= b.length; j++) {
      su[j] = Math.min(onceki[j] + 1, su[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    onceki = su;
  }
  return onceki[b.length];
}

/** 0..1 benzerlik (1 - uzaklık/uzun). */
export function benzerlik(a, b) {
  const m = Math.max(a.length, b.length);
  if (m === 0) return 1;
  return 1 - duzenlemeUzakligi(a, b) / m;
}

export const ortalama = (l) => (l.length === 0 ? 0 : l.reduce((s, x) => s + x, 0) / l.length);
export const sinirla = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
