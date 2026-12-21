// `pilot-rapor` ve `karsilastir` komutları: okunabilir HTML + CSV raporları (veri-ham/api-football/rapor/, Git dışı).
// Girdi yalnız yerel dosyalardır (oyun-paketi.json, esleme.json, reyting-sonuc.json, pilot.json); ağ yok, anahtar yok.

import { bilinmeyenTurBolumu, csvUret, htmlUret } from './rapor-html.mjs';
import { bilinmeyenTurMetni, bilinmeyenTurOzeti, denetimOzeti, eslesmeyenler, raporOzeti, raporSatiri } from './rapor-veri.mjs';
import { ayrilisBolumu, ayrilisCsv, ayrilisHtml, ayrilisJson, ayrilisKanitlari } from './ayrilis-denetim.mjs';
import { Depo } from './depo.mjs';
import { caDokumBolumu, caDokumCsv, caDokumHtml, caDokumuKur } from './ca-dokum.mjs';
import { ozetle } from './cikti.mjs';
import { PILOT_ENAZ, pilotEksikMetni, pilotHedefi, pilotHedefMetni, pilotOzetYaz } from './pilot-hedef.mjs';
import { kokenOzetSatirlari, ozellikSatirlari, ozellikSayilari } from './reyting.mjs';
import { dolulukHazirla } from './doluluk.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { cozucuAl } from './gosterim-ad.mjs';
import { KIP_GUNCEL, KIP_TEMMUZ, REYTING_SONUC_DOSYALARI, kipEki } from './katman-oku.mjs';

export { PILOT_ENAZ };

const OZELLIK_TABLO = () => ozellikSatirlari().map((x) => ({ ad: x.ad, alan: x.alanlar.join(', ') || '—', formul: x.formul, kokenAd: x.kokenAd, seviye: x.seviye, mevki: x.mevkiler, enAz: x.enAz, doluluk: x.doluluk }));
const KOKEN_OZET = () => kokenOzetSatirlari(ozellikSayilari());
const esikOzeti = (sonuc, eslesmeyenOyun) => ozetle(sonuc, { eslesmeyenOyun });

/**
 * Rapor girdileri. `kip`: temmuz-2026 (varsayılan; başlangıç kadrosu → reyting-sonuc.json) ya da guncel-2026-27 (güncel kadro → reyting-sonuc-guncel.json).
 * Güncel dosya yoksa sessizce başlangıç dosyasına DÜŞÜLMEZ (yanlış kadro raporlanmasın): hata verir.
 */
function yukle(klasor, kip = KIP_TEMMUZ) {
  const sonucDosyasi = REYTING_SONUC_DOSYALARI[kip];
  if (!sonucDosyasi) throw new Error(`Bilinmeyen kadro kipi: ${kip}`);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  const sonuc = jsonOku(yol(klasor, sonucDosyasi), null);
  if (!dok || !esleme || !sonuc) throw new Error(`Rapor için oyun-paketi.json, esleme.json ve ${sonucDosyasi} gerekli: önce paket dökümü, sonra menü 7 (eşleştir + reyting)${kip === KIP_GUNCEL ? '; güncel sonuç menü 7 (eşleştir + reytingle) ve menü 9 ile üretilir' : ''}.`);
  const oyunByKey = new Map();
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) oyunByKey.set(p.key, { ...p, kulup: c.name, kulupKey: c.key ?? null, ulke: n.code, tier: l.tier });
  return { dok, esleme, sonuc, oyunByKey };
}

/** pilot.json: { league, season, teams: [id | {id}], ulke, kademe } ya da genişletilmiş biçimler (takimlar, takimIds). */
export function pilotTakimlari(p) {
  const ham = p?.teams ?? p?.takimlar ?? p?.takimIds ?? [];
  return ham.map((t) => (typeof t === 'object' && t !== null ? Number(t.id ?? t.takimId ?? t.apiId) : Number(t))).filter((x) => Number.isInteger(x) && x > 0);
}

/** Pilot raporu. `pilot.json` yoksa Türkiye 1. kademe kulüpleri esas alınır. @returns {{yol:string, oyuncu:number, hedefKarsilandi:boolean, uyarilar:string[]}} */
export function pilotRaporu({ env = process.env, enAz = PILOT_ENAZ, tarih = new Date().toISOString().slice(0, 10), kip = KIP_TEMMUZ, isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const cozucu = cozucuAl(isim, env); // gerçek isim modu (V8.1): ad/kulüp gösterimi çözümleyiciden; saklanan sonuç değişmez
  const ek = kipEki(kip);
  const { dok, esleme, sonuc, oyunByKey } = yukle(klasor, kip);
  const doluluk = dolulukHazirla(klasor); // ölçülen doluluk (yoksa null: "ölçülmedi", temkinli yedek)
  const pilot = jsonOku(yol(klasor, 'pilot.json'), null);
  const takimlar = new Set(pilotTakimlari(pilot));
  const seciliKulup = esleme.kulupler.filter((k) => takimlar.has(k.apiTakimId));
  const anahtarlar = new Set(seciliKulup.map((k) => k.oyunKulupKey).filter(Boolean));
  const adlar = new Set(seciliKulup.map((k) => k.oyunKulup));
  const uyarilar = [];
  if (kip === KIP_GUNCEL) uyarilar.push(`Kadro kipi: GÜNCEL (reyting-sonuc-guncel.json). Dosyalar "-guncel" ekiyle yazıldı; pilot hedef özeti (pilot-ozet.json, tam indirme kapısı) BAŞLANGIÇ kipine aittir ve bu çalıştırmada DEĞİŞTİRİLMEDİ.`);
  let kapsam;
  let secilen;
  if (pilot && takimlar.size > 0) {
    kapsam = (key, ad) => (key ? anahtarlar.has(key) : adlar.has(ad));
    secilen = sonuc.sonuc.filter((s) => kapsam(s.kulupKey, s.kulup));
    const eslesmeyenTakim = [...takimlar].filter((t) => !seciliKulup.some((k) => k.apiTakimId === t));
    if (eslesmeyenTakim.length) uyarilar.push(`Pilot takımlarından ${eslesmeyenTakim.length} tanesi oyundaki bir kulüple eşleşmedi (API takım kimlikleri: ${eslesmeyenTakim.join(', ')}); bu takımların oyuncuları raporda yok.`);
  } else {
    kapsam = (key, ad) => oyunByKey.size > 0 && [...oyunByKey.values()].some((g) => g.kulup === ad && g.ulke === 'TUR' && g.tier === 1);
    secilen = sonuc.sonuc.filter((s) => s.ulke === 'TUR' && s.tier === 1);
    uyarilar.push('pilot.json bulunamadı: Türkiye 1. kademe kulüpleri esas alındı.');
  }
  const satirlar = secilen.map((s) => raporSatiri(s, oyunByKey.get(s.oyunKimlik), { tam: true, isim: cozucu }));
  const hedef = pilotHedefi(satirlar, enAz);
  // İki sayı AYRI gösterilir: eşleşen (kimliği bulunan) ≠ hesaplanan (reytingi gerçekten hesaplanan ve oyun verisi olan). Hedef yalnız hesaplananla ölçülür.
  if (!hedef.karsilandi) uyarilar.unshift(`DİKKAT: PİLOT HEDEFİ KARŞILANMADI. Eşleşen oyuncu: ${hedef.eslesen}. Reytingi hesaplanan (oyun verisi olan) oyuncu: ${hedef.hesaplanan}; hedef en az ${hedef.enAz} (${hedef.eksik} eksik). ${pilotEksikMetni(hedef)} Sonuçları kesin saymayın.`);
  else uyarilar.unshift(pilotHedefMetni(hedef));
  if (satirlar.length > 0 && hedef.hesaplanan < satirlar.length) uyarilar.push(`Eşleşen ${hedef.eslesen} oyuncunun ${hedef.eslesen - hedef.hesaplanan} tanesinde reyting hesaplanmadı (oyunda kadro yok ${hedef.oyunVerisiYok}, veri yetersiz ${hedef.yetersizVeri}); bunlarda değişiklik yoktur.`);
  const bilinmeyen = bilinmeyenTurOzeti(satirlar);
  const bilinmeyenMetin = bilinmeyenTurMetni(bilinmeyen);
  if (bilinmeyenMetin) uyarilar.push(bilinmeyenMetin);
  // CA dökümü: raporda katlanmış bölüm (en çok değişen oyuncular, |ΔCA| sırasıyla) + tam döküm ca-dokum.html/.csv. Ağırlık tablosu (dok.esit) yoksa bölüm atlanır, rapor bozulmaz.
  let caDokum = '';
  const klasorRapor = yol(klasor, 'rapor');
  try {
    const tam = caDokumuKur({ sonuc: secilen, dok }, { enCok: 60, sirala: 'mutlak', isim: cozucu });
    if (tam.length > 0) {
      atomikYaz(yol(klasorRapor, `ca-dokum${ek}.csv`), caDokumCsv(tam));
      atomikYaz(yol(klasorRapor, `ca-dokum${ek}.html`), caDokumHtml(tam, { baslik: 'CA değişimi dökümü (pilot)' }));
      caDokum = caDokumBolumu(tam.slice(0, 12));
    }
  } catch (e) {
    uyarilar.push(`CA dökümü üretilemedi: ${e.message}`);
  }
  // Tarihli ayrılış/geliş kaynak denetimi (sorgusuz; ham veriden): rapora bölüm olarak gömülür, ayrıca rapor/ayrilis-denetim.* yazılır.
  let ayrilis = '';
  try {
    const kanit = ayrilisKanitlari({ dok, esleme, depo: new Depo(klasor) });
    if (kanit.satirlar.length > 0) {
      atomikYaz(yol(klasorRapor, 'ayrilis-denetim.csv'), ayrilisCsv(kanit.satirlar, { isim: cozucu }));
      atomikYaz(yol(klasorRapor, 'ayrilis-denetim.html'), ayrilisHtml(kanit, { isim: cozucu }));
      atomikYaz(yol(klasorRapor, 'ayrilis-denetim.json'), JSON.stringify(ayrilisJson(kanit)));
      ayrilis = ayrilisBolumu(kanit, { isim: cozucu });
    }
  } catch (e) {
    uyarilar.push(`Tarihli ayrılış denetimi üretilemedi: ${e.message}`);
  }
  const em = eslesmeyenler({ isim: cozucu, esleme, oyunByKey, kapsam, apiKapsam: (x) => !pilot || takimlar.size === 0 || (x.takimlar ?? []).some((t) => takimlar.has(t)) });
  const ozet = raporOzeti(satirlar, { enAz });
  const dosya = yol(klasorRapor, `pilot${ek}.html`);
  atomikYaz(dosya, htmlUret({ baslik: 'Pilot raporu: gerçek performansla kalibrasyon', gruplar: [{ ad: 'Pilot kulüpleri', satirlar }], ozet, eslesmeyen: em, uyarilar, tarih, neden: esikOzeti(secilen, em.oyun.length), denetim: denetimOzeti(satirlar), ozellikTablo: OZELLIK_TABLO(), kokenOzet: KOKEN_OZET(), doluluk, caDokum, ayrilis, bilinmeyenTur: bilinmeyenTurBolumu(bilinmeyen), notlar: ['CA ve özellikler oyunun formülüyle hesaplanır; yeni CA = uygulanan adaylarla motorun computeCa değeridir. Köken: ölçülen (API doğrudan ölçer), dolaylı (0,4 katsayılı vekil), tahmin-değişmedi (API ölçmez; mevcut değer kalır).'] }));
  atomikYaz(yol(klasorRapor, `pilot${ek}.csv`), csvUret(satirlar));
  // pilot-ozet.json tam indirme kapısıdır (başlangıç kadrosu hedefi): güncel kipte DEĞİŞTİRİLMEZ.
  if (kip !== KIP_GUNCEL) pilotOzetYaz(klasor, hedef, tarih, { denetim: { ...denetimOzeti(satirlar).ozet }, ozellikSayilari: ozellikSayilari(), dolulukOlculdu: doluluk !== null, bilinmeyenTur: { oyuncu: bilinmeyen.oyuncu, dakika: bilinmeyen.dakika, yarisma: bilinmeyen.yarisma } });
  return { kip, yol: dosya, oyuncu: satirlar.length, hesaplanan: hedef.hesaplanan, hedef, hedefKarsilandi: hedef.karsilandi, bilinmeyenTur: bilinmeyen, uyarilar, eslesmeyenOyun: em.oyun.length, eslesmeyenApi: em.api.length };
}

/** Karşılaştırma raporu: toplanan her şey, ülke/kademe/kulüp gruplarıyla (tembel ayrıştırma + sayfalama). Özellik ayrıntısı yalnız değişenler. */
export function karsilastirmaRaporu({ env = process.env, tarih = new Date().toISOString().slice(0, 10), kip = KIP_TEMMUZ, isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const cozucu = cozucuAl(isim, env);
  const ek = kipEki(kip);
  const { esleme, sonuc, oyunByKey } = yukle(klasor, kip);
  const doluluk = dolulukHazirla(klasor);
  const satirlar = sonuc.sonuc.map((s) => raporSatiri(s, oyunByKey.get(s.oyunKimlik), { tam: false, isim: cozucu }));
  const gruplarHarita = new Map();
  for (const x of satirlar) {
    const a = `${x.ulke} · ${x.kademe === 0 ? 'havuz' : `${x.kademe}. kademe`} · ${x.kulup}`;
    if (!gruplarHarita.has(a)) gruplarHarita.set(a, []);
    gruplarHarita.get(a).push(x);
  }
  const gruplar = [...gruplarHarita.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([ad, s]) => ({ ad, satirlar: s }));
  const em = eslesmeyenler({ esleme, oyunByKey, isim: cozucu });
  const ozet = raporOzeti(satirlar);
  const hedef = yol(klasor, 'rapor');
  const dosya = yol(hedef, `karsilastirma${ek}.html`);
  atomikYaz(dosya, htmlUret({
    baslik: 'Eski ↔ yeni oyuncu özellikleri (toplanan bütün veri)', gruplar, ozet, eslesmeyen: em, tarih, neden: esikOzeti(sonuc.sonuc, em.oyun.length), denetim: denetimOzeti(satirlar), ozellikTablo: OZELLIK_TABLO(), kokenOzet: KOKEN_OZET(), doluluk,
    notlar: ['Büyük rapor: oyuncular kulüp gruplarıyla tembel yüklenir (üstteki "Grup" listesi). Bu raporda yalnız değişen özellikler gösterilir; 54 özelliğin tamamı ve sezon istatistikleri pilot raporundadır.', 'Lig sınıfı (A–E, KA–KC) katsayıları ölçülmemiş varsayımdır: gerçek veriyle ayrıca sınanmalıdır.'],
  }));
  atomikYaz(yol(hedef, `karsilastirma${ek}.csv`), csvUret(satirlar));
  return { kip, yol: dosya, oyuncu: satirlar.length, grup: gruplar.length, hesaplanan: ozet.hesaplanan };
}
