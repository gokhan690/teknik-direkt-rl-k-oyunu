// Rapor/terminal çıktıları için ortak "gösterim adı" yardımcıları (YALNIZ geliştirici aracı; SIFIR sorgu). Merkezi çözümleyicinin (`isim-coz.mjs`) üstünde ince bir katman:
// kullanıcıya gösterilen ad = çözümleyiciden (gerçek isim modu açık + doğrulanmış kayıt varsa gerçek ad; yoksa kurgusal ad). SAKLANAN alanlar/kimlikler (esleme.json,
// kimlik-tablosu.json, ligler.json, katmanlar, paket) bu modülden ETKİLENMEZ: yalnız ekrana/CSV'ye/HTML'e basılan metin çevrilir.
//
// Denetim sütunları (menü 14 ile AYNI adlar): `kurgusal_ad`, `paket_kimligi`, `ad_kaynagi` ('gercek' | 'kurgusal'); CSV'de en sona eklenir, ad sütunu gerçek ad olur.
// Eşleşmeyene ASLA gerçek ad uydurulmaz: çözümleyici kayıt bulamazsa verilen kurgusal ad aynen döner.

import { isimCozucu } from './isim-coz.mjs';

export const DENETIM_SUTUNLARI = ['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi'];

/** Verilmişse onu, yoksa ortamdan (mod bayrağı/yerel paket) çözümleyici kurar. Paket yoksa kurgusal çalışır (tek uyarı). */
export function cozucuAl(isim, env = process.env) {
  return isim ?? isimCozucu({ env });
}

/** Oyuncu gösterimi: { ad, kurgusalAd, kimlik, gercek }. `kimlik` = oyun paketi döküm oyuncu anahtarı (oyuncu.key / oyunKimlik). */
export function oyuncuGosterim(isim, kimlik, kurgusalAd) {
  const b = isim.oyuncuBilgi(kimlik, kurgusalAd);
  return { ad: b.ad, kurgusalAd, kimlik, gercek: b.gercek };
}

/** Denetim sütunu değerleri (CSV): [kurgusal_ad, paket_kimligi, ad_kaynagi]. */
export function denetimDegerleri(g) {
  return [g.kurgusalAd ?? '', g.kimlik ?? '', g.gercek ? 'gercek' : 'kurgusal'];
}

/** Kulüp adı: ülke kodu + paket kulüp adı → gösterim adı (kayıt yoksa paket adı). */
export function kulupGoster(isim, ulke, paketKulup) {
  if (paketKulup === null || paketKulup === undefined || paketKulup === '') return paketKulup ?? '';
  return isim.kulup(ulke, paketKulup);
}

/**
 * Oyun paketi dökümünden arama dizini: oyuncu anahtarı → { ulke, kulup, first, last }; kulüp adı → ülke (aynı ad birden çok ülkede varsa null: belirsiz, çözülmez).
 * Yalnız ad gösteren, ülke kodu taşımayan kayıtlar (eşleştirme CSV'leri, düşük dakika raporu) için.
 */
export function dokIndeksi(dok) {
  const oyuncu = new Map();
  const kulupUlke = new Map();
  for (const n of dok?.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) {
    kulupUlke.set(c.name, kulupUlke.has(c.name) && kulupUlke.get(c.name) !== n.code ? null : n.code);
    for (const p of c.players ?? []) oyuncu.set(p.key, { ulke: n.code, kulup: c.name, first: p.first, last: p.last });
  }
  return { oyuncu, kulupUlke };
}

/** Dizinden kulüp gösterimi (ülke belirsizse paket adı aynen). */
export function kulupGosterAdla(isim, indeks, paketKulup) {
  const ulke = indeks?.kulupUlke?.get(paketKulup);
  return ulke ? kulupGoster(isim, ulke, paketKulup) : paketKulup;
}
