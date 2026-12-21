// Pilot hedefinin TEK ölçüm yeri. Hedef: reytingi GERÇEKTEN hesaplanan ve oyun verisi (dökümde `game`) bulunan en az 100 oyuncu.
// Eşleşen oyuncu sayısı hedef DEĞİLDİR (118 eşleşme + 74 hesaplanan = hedef karşılanmadı). HTML rapor, CSV/JSON özet, CLI çıktısı,
// durum metni ve tam indirme kapısı bu dosyadaki işlevleri kullanır; başka yerde sayı karşılaştırması yapılmaz.
// Dosya ad İÇERMEZ: yalnız sayılar yazılır (rapor/pilot-ozet.json).

import { existsSync } from 'node:fs';
import { atomikYaz, jsonOku, yol } from './ortak.mjs';

export const PILOT_ENAZ = 100;
/** Hedef karşılanmadan tam indirmeyi bilinçle başlatmanın AYRI onay ifadesi (ASCII; büyük/küçük harf ve boşluk önemsiz). */
export const HEDEFSIZ_ONAY_IFADESI = 'HEDEFSIZ BASLA';
export const PILOT_OZET_DOSYASI = 'pilot-ozet.json';
export const PILOT_OZET_SURUM = 1;

/** Bu rapor satırı "reytingi gerçekten hesaplanan ve oyun verisi olan" oyuncu mu? `game: null` (oyunda kadro yok) satırı sayılmaz. */
export const hesaplananSatir = (x) => x?.durum === 'tamam' && x?.kategori !== 'oyun-verisi-yok' && x?.oyunVar !== false;

/**
 * Pilot hedefi. `satirlar`: rapor satırları ({ durum, kategori, oyunVar? }).
 * @returns {{eslesen:number, hesaplanan:number, oyunVerisiYok:number, yetersizVeri:number, enAz:number, karsilandi:boolean, eksik:number}}
 */
export function pilotHedefi(satirlar, enAz = PILOT_ENAZ) {
  const L = satirlar ?? [];
  const hesaplanan = L.filter(hesaplananSatir).length;
  const oyunVerisiYok = L.filter((x) => x?.kategori === 'oyun-verisi-yok' || x?.oyunVar === false).length;
  return {
    eslesen: L.length, hesaplanan, oyunVerisiYok, yetersizVeri: Math.max(0, L.length - hesaplanan - oyunVerisiYok),
    enAz, karsilandi: hesaplanan >= enAz, eksik: Math.max(0, enAz - hesaplanan),
  };
}

/** İki sayıyı AYRI gösteren tek cümle (eşleşen ≠ hesaplanan). */
export function pilotHedefMetni(h) {
  const durum = h.karsilandi ? 'KARŞILANDI' : `KARŞILANMADI (${h.eksik} oyuncu eksik)`;
  return `Pilot hedefi: reytingi hesaplanan ve oyun verisi olan oyuncu ${h.hesaplanan} / en az ${h.enAz}: ${durum}. Eşleşen oyuncu ${h.eslesen} (bunun ${h.oyunVerisiYok} tanesi oyunda kadro yok, ${h.yetersizVeri} tanesinde veri yetersiz); hedef eşleşme sayısına değil hesaplanan sayısına bakar.`;
}

/** Hedef karşılanmadıysa uyarı ve çözüm adımları (CLI, kapı ve rapor aynı metni kullanır). */
export function pilotEksikMetni(h) {
  return `Pilot hedefi karşılanmadı: hesaplanan ${h.hesaplanan}, gereken en az ${h.enAz} (${h.eksik} oyuncu eksik; eşleşen ${h.eslesen} hedef sayılmaz). Çözüm: 1) "run --pilot-tamamla" (eşleşmiş oyuncuların eksik sezonları) ve menü 7 ile yeniden reyting; 2) yetmezse önce "plan --pilot-ek N" ile maliyeti görüp "run --pilot-oto --pilot-ek N" ile pilota kulüp ekleyin; ardından pilot raporunu yeniden üretin.`;
}

/** Ad içermeyen özet dosyası (rapor/pilot-ozet.json). `ek`: ek sayılar (denetim, doluluk özeti vb.). */
export function pilotOzetYaz(klasor, h, tarih, ek = {}) {
  const dosya = yol(klasor, 'rapor', PILOT_OZET_DOSYASI);
  atomikYaz(dosya, { surum: PILOT_OZET_SURUM, tarih, ...h, ...ek });
  return dosya;
}

export const pilotOzetOku = (klasor) => jsonOku(yol(klasor, 'rapor', PILOT_OZET_DOSYASI), null);
export const pilotOzetVar = (klasor) => existsSync(yol(klasor, 'rapor', PILOT_OZET_DOSYASI));

/**
 * Tam indirme ön koşulu: pilot özeti yoksa ya da hedef karşılanmamışsa engel metinleri (boş dizi = geçti).
 * Hedef KARŞILANMAMIŞSA yalnız açık bilinçli onay (`bilincliOnay`) engeli kaldırır; sessiz geçiş yoktur.
 */
export function pilotHedefEngeli(klasor, { bilincliOnay = false } = {}) {
  const o = pilotOzetOku(klasor);
  if (!o) return ['Pilot hedef özeti yok (rapor\\pilot-ozet.json): pilot raporunu menü 3 / "pilot-rapor" ile yeniden üretin; hedef (en az 100 hesaplanan oyuncu) o raporda ölçülür.'];
  if (o.karsilandi === true) return [];
  if (bilincliOnay) return [];
  return [pilotEksikMetni(o), `Hedef karşılanmadan tam indirmeyi bilerek başlatmak isterseniz, tam indirme onayına ek olarak ayrıca şu ifadeyi aynen yazın: ${HEDEFSIZ_ONAY_IFADESI} (komut satırında: --hedefsiz-onay "${HEDEFSIZ_ONAY_IFADESI}"). Sessiz geçiş yoktur.`];
}
