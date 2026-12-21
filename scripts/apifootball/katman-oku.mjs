// Yerel kalibrasyon katmanı: kimlik üretimi, okuma ve uygulama yardımcıları (YALNIZ geliştirici aracı; oyun kodu bunu içe aktarmaz).
// Oyunun yerel geliştirme derlemesinde okuması için tasarım: docs/V41-API-FOOTBALL.md "Oyuna giriş noktası".
//
// Katman AD İÇERMEZ: oyuncular, paket kimliğinin SHA-256 özetinin ilk 16 onaltılık hanesiyle (`h` + 16 hane) anahtarlanır.
// Oyun tarafı aynı özeti `packKeys` kimliğinden hesaplayarak bakar. Kulüp adı, kişi adı ve API oyuncu kimliği katmanda yoktur.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { ATTR_KEYS } from './reyting.mjs';
import { yerelKlasoru, yol } from './ortak.mjs';

export const KATMAN_DOSYASI = 'kalibrasyon-katmani.json';
export const KATMAN_DOSYASI_GUNCEL = 'kalibrasyon-katmani-guncel.json';
export const KATMAN_SURUM = 1;
export const KIP_TEMMUZ = 'temmuz-2026';
export const KIP_GUNCEL = 'guncel-2026-27';
export const KATMAN_DOSYALARI = { [KIP_TEMMUZ]: KATMAN_DOSYASI, [KIP_GUNCEL]: KATMAN_DOSYASI_GUNCEL };
/** Kipin reyting sonucu dosyası (cikti.mjs `reytingHesapla` yazar): başlangıç = reyting-sonuc.json, güncel = reyting-sonuc-guncel.json. */
export const REYTING_SONUC_DOSYALARI = { [KIP_TEMMUZ]: 'reyting-sonuc.json', [KIP_GUNCEL]: 'reyting-sonuc-guncel.json' };
/** Kipe özgü çıktı dosyası eki: başlangıç kipi eski adları korur (''), güncel kip '-guncel' ekler (eski dosyaların üzerine yazılmaz). */
export const kipEki = (kip) => (kip === KIP_GUNCEL ? '-guncel' : '');

/**
 * `--kip` değerini kipe çevirir. Bayrak yoksa (undefined) ya da değersizse (true) başlangıç (temmuz-2026) kipidir; `baslangic`, `başlangıç`, `temmuz` = temmuz-2026,
 * `guncel`, `güncel` = guncel-2026-27. Bilinmeyen değer hata verir (yanlış kadro sessizce seçilmez).
 */
export function kipCoz(deger) {
  if (deger === undefined || deger === true || deger === 'temmuz' || deger === 'baslangic' || deger === 'başlangıç') return KIP_TEMMUZ;
  if (deger === 'guncel' || deger === 'güncel') return KIP_GUNCEL;
  throw new Error(`Bilinmeyen --kip değeri: ${String(deger)} (başlangıç | temmuz | guncel).`);
}

/** Paket oyuncu kimliği (packKeys çıktısı) → katman anahtarı. */
export function kimlikAnahtari(paketKimligi) {
  return `h${createHash('sha256').update(String(paketKimligi), 'utf8').digest('hex').slice(0, 16)}`;
}

/** Kulüp anahtarı (motor `clubKey` ile aynı): `k` + SHA-256("<ülke kodu>|<kulüp adı>") ilk 16 hane. Ülke kodu/ad dökümdeki `nations[].code` ve `clubs[].name`. */
export function kulupAnahtari(ulkeKodu, kulupAdi) {
  return `k${createHash('sha256').update(`${ulkeKodu}|${kulupAdi}`, 'utf8').digest('hex').slice(0, 16)}`;
}

export function katmanYolu(env = process.env, kip = KIP_TEMMUZ) {
  const ad = KATMAN_DOSYALARI[kip];
  if (!ad) throw new Error(`Bilinmeyen katman kipi: ${kip}`);
  return yol(yerelKlasoru(env), ad);
}

/** Katmanı okur; yoksa null. Sürüm uyuşmazlığında hata verir (sessizce yanlış uygulanmaz). */
export function katmanYukle(env = process.env, kip = KIP_TEMMUZ) {
  const p = katmanYolu(env, kip);
  if (!existsSync(p)) return null;
  const k = JSON.parse(readFileSync(p, 'utf8'));
  if (k.surum !== KATMAN_SURUM) throw new Error(`Kalibrasyon katmanı sürümü desteklenmiyor: ${k.surum} (beklenen ${KATMAN_SURUM}).`);
  // `kip` alanı olmayan eski tek-katman dosyası temmuz-2026 sayılır; dosya adıyla çelişen kip hata verir (yanlış katman sessizce uygulanmaz).
  if ((k.kip ?? KIP_TEMMUZ) !== kip) throw new Error(`Katman kipi ${k.kip}, beklenen ${kip}.`);
  return k;
}

/** Güncel katmandaki kadro bilgisi: { kulup: 'k'+özet(ülke|ad) | null } ya da null (kayıt yok: oyuncu hakkında bilgi yok, motor kendi atamasını korur). */
export function kadroKaydi(katman, paketKimligi) {
  return katman?.kadro?.[kimlikAnahtari(paketKimligi)] ?? null;
}

/** Bir oyuncunun katman kaydı (paket kimliğiyle) ya da null. */
export function oyuncuKatmani(katman, paketKimligi) {
  return katman?.oyuncular?.[kimlikAnahtari(paketKimligi)] ?? null;
}

/**
 * Katmanı bir oyuncunun özellik dizisine (ATTR_KEYS sırası, 10..200) uygular. Yalnız `uygulanir: true` adaylar işlenir;
 * katmanda olmayan (API ölçmeyen) özellikler olduğu gibi kalır (tahmin etiketi korunur). Girdiyi değiştirmez.
 * @returns {{attrs:number[], ca:number|null, degisen:string[]}}
 */
export function katmaniUygula(attrs, kayit, ca = null) {
  const yeni = [...attrs];
  const degisen = [];
  for (const [ad, a] of Object.entries(kayit?.ozellikler ?? {})) {
    const i = ATTR_KEYS.indexOf(ad);
    if (i < 0 || a.uygulanir !== true || typeof a.deger !== 'number') continue;
    yeni[i] = a.deger;
    degisen.push(ad);
  }
  const yeniCA = kayit?.ca && kayit.ca.uygulanir === true ? kayit.ca.deger : ca;
  return { attrs: yeni, ca: yeniCA, degisen };
}
