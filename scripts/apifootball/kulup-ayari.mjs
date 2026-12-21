// Editör kulüp ayarı (YALNIZ geliştirici aracı; SIFIR sorgu): seçilen kulübün ilk 11'inin ortalama CA değerini küçük miktarda (varsayılan +2,5; izinli
// 2,0-3,0) yükseltmek için oyuncu bazında, o oyuncunun mevkisinde ağırlığı yüksek ve geliştirilebilir birkaç özelliği artırır.
//
// AYRI KATMAN: sonuç `veri-yerel/kalibrasyon/kulup-ayari.json` dosyasına yazılır (kaynak: 'editor-kulup-ayari'); API kalibrasyon katmanlarına
// (`kalibrasyon-katmani*.json`) HİÇ dokunulmaz ve onlar bu dosyanın var olup olmadığından bağımsız olarak bit bit aynı kalır. Oyun, ayarı API
// kalibrasyonundan SONRA, kalibre değerlerin üzerine ARTIŞ olarak uygular (motor: `datapack/localCalibration.ts`); bu yüzden sonraki bir API
// kalibrasyonu ayarı ezmez, ayar da kalibrasyonu ezmez. Dosyayı silmek (ya da `--kaldir`) ayarı tamamen geri alır.
//
// PA (potansiyel): VARSAYILAN olarak DEĞİŞMEZ; CA artışı PA'da durur (CA ≤ PA). PA artışı yalnız AÇIK seçenekle (`--pa-artir`) ve raporda AYRI sütun/bölümle:
// CA'sı PA'ya dayalı oyuncuda artışın CA ≤ PA kalması için o oyuncunun PA'sı YALNIZ gereken kadar (ceil(yeni CA − PA); CA artışından fazla olamaz) artırılır;
// dosyada yalnız ayarlanan oyuncunun kaydında `paArtisi: n` olarak durur (eski sürümün `pa` alanı artık UYGULANMAZ; motor sayar, bu araç dosyayı okurken uyarır).
// `--pa-dokunma` eski bayraktır: artık varsayılan davranıştır (etkisiz).
//
// KADRO KAPSAMI (güncel ve KALICI kadro): ilk 11 adayları 1 Temmuz başlangıç kadrosunda olup 1 Temmuz'dan SONRA tarihli ayrılışı OLMAYANLARdır; tarihli ayrılışı olanlar
// (kalıcı transfer, kiralık giden, sözleşme bitişi) `yakinda-ayrilacak` (kaynak denetimi `dogrulanmis`) ya da `ayrilis-dogrulanmadi` (tek-kaynak/celiskili/eski-tarihli:
// ayrılmış SAYILMAZ ama güçlendirmeye de katılmaz) nedeniyle dışarıda kalır; `--ayrilisi-yok-say <anahtar,…>` ile tek tek dahil edilebilir. Güncel katman (`--kip guncel`)
// varsa kadro ona göre kurulur: katmanın bu kulübe yazdığı gelenler (kalıcı/kiralık, geliş kaydı çelişkili değilse) eklenir, katmanın başka kulübe yazdığı oyuncular düşer.
// Temmuz kipinde gelenler başlangıçta BAŞKA kulüpte oynadığından (güçlendirme o kulübün oyuncusunu değiştirirdi) eklenmez, rapora yazılır.
// Tarihli ayrılış bilgisi `rapor/ayrilis-denetim.json` (menü 16) dosyasından okunur; dosya yoksa yalnız paketin kendi tarihi (`baslangic.ayrilis`) kullanılır ve `tek-kaynak` sayılır.
//
// DAĞILIM VE OYUNCU BAŞINA SINIR (V8): güçlendirme birkaç oyuncuya YIĞILMAZ. Kurallar (sabitler dosyanın başındadır, belge: docs/V41-API-FOOTBALL.md §8f):
//  1) Oyuncu başına CA artışı en çok `OYUNCU_CA_SINIRI` (4) ve istenen toplamın en çok `OYUNCU_PAY_SINIRI` (%25) kadardır (küçük olanı geçerlidir; en az 1).
//  2) Her oyuncunun KAPASİTESİ = bu sınır, PA − CA alanı ve özellik/adım sınırlarının en küçüğüdür.
//  3) Dağıtım "su doldurma"dır: toplam hedef, en az payı olan ve kapasitesi dolmamış oyuncuya +1 verilerek birer birer dağıtılır (eşitlikte kapasitesi geniş olan önce);
//     böylece pay önce herkeste eşitlenir, alanı dar oyuncunun payı alanı geniş olanlara KAYAR ama yukarıdaki sınırı aşamaz.
//  4) Hedefe bu sınırlar yüzünden ulaşılamazsa GİZLENMEZ ve PA ZORLA artırılmaz: ulaşılan/hedef/neden (kaç oyuncuda CA=PA, kaçı oyuncu sınırında) konsolda, HTML'de
//     ve `ulasma` alanında yazılır; kullanıcıya (a) ulaşılan kadarla devam, (b) iptal, (c) isteğe bağlı `--pa-artir` seçenekleri sunulur. `--pa-artir` de
//     oyuncu başına en çok `PA_ARTIS_SINIRI` (3) PA artırır. İlk 11 seçimi bu seçeneklerden bağımsızdır (aynı kalır; yedeklerden güçlendirme alınmaz).
//
// KALİBRASYON UYARISI: yerel API kalibrasyon katmanı yoksa, boşsa ya da gerçek API toplamasından gelmediyse (sentetik/test kökenli) komut, HİÇBİR hesap ya da dosya
// yazımından ÖNCE açık uyarı verir ve E/H sorar (hayırsa hiçbir şey yazılmaz). `--evet` bu soruyu GEÇMEZ; etkileşimsiz onay için ayrı `--kalibrasyonsuz-evet` gerekir.
// Katmanın gerçek sayıldığı koşullar: `kalibrasyonDurumu` (kaynak `api-football (yerel toplama)`, tür/sürüm/kip tutarlı, `uretim` tarihi, `ozet.katmandakiOyuncu` > 0 ve oyuncu sayısıyla eşit, sentetik işareti yok).
//
// Yapılmayanlar (bilerek): maç motoru, hakem, sonuç, finans, itibar, moral ya da gizli/kişilik özellikleri değişmez; zorunlu galibiyet/gizli avantaj yoktur.
// Ücret: kaynaklı (doğrulanmış) ücret ASLA değişmez; tahmini ücret ve piyasa değeri oyunda CA'dan türediği için CA ile birlikte hareket eder (rapor ızgaradan gösterir).
//
// Girdi: oyun-paketi.json dökümü (+ varsa API kalibrasyon katmanı: ayar kalibre değerlerin ÜSTÜNDE hesaplanır). Deterministik: rastgelelik yok, aynı girdi = aynı dosya.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { pathToFileURL } from 'node:url';
import { kadroKaydi, kimlikAnahtari, KATMAN_DOSYALARI, KATMAN_SURUM, KIP_GUNCEL, KIP_TEMMUZ, kipCoz, kulupAnahtari, oyuncuKatmani } from './katman-oku.mjs';
import { adayListeMetni, isimCozucu, KURGUSAL_COZUCU, takmaAdKaydet } from './isim-coz.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';

export const AYAR_DOSYASI = 'kulup-ayari.json';
export const AYAR_KAYNAK = 'editor-kulup-ayari';
export const HEDEF_VARSAYILAN = 2.5;
export const HEDEF_ARALIK = [2.0, 3.0];
/** Motor `localCalibration.ts` ile aynı sınırlar: özellik başına artış (ham 10..200 ölçeği; 15 = ekranda 1,5) ve oyuncu başına özellik sayısı. */
export const ADIM_SINIRI = 15;
export const OZELLIK_SAYISI_SINIRI = 8;
const ATTR_MIN = 10;
const ATTR_MAX = 200;
/**
 * OYUNCU BAŞINA SINIRLAR (güçlendirme birkaç oyuncuya yığılmasın):
 *  - `OYUNCU_CA_SINIRI`: bir oyuncuya verilebilecek en büyük CA artışı (mutlak).
 *  - `OYUNCU_PAY_SINIRI`: bir oyuncuya düşen pay, istenen toplam artışın (hedef × ilk 11 sayısı) en çok bu oranı kadardır (en az 1 puan).
 *  - `PA_ARTIS_SINIRI`: yalnız isteğe bağlı `--pa-artir` ile; bir oyuncunun PA'sı en çok bu kadar artırılabilir (CA ≤ PA + bu sınır).
 *  - `OYUNCU_OZELLIK`: bir oyuncuya dokunulacak en çok özellik sayısı (çoğu oyuncuda 3-5 özellik yeter).
 */
export const OYUNCU_CA_SINIRI = 4;
export const OYUNCU_PAY_SINIRI = 0.25;
export const PA_ARTIS_SINIRI = 3;
const OYUNCU_OZELLIK = 5;
/** Gerçek API toplamasından üretilen katmanın `kaynak` değeri (`iceaktar.mjs katmanUret` ile aynı; test gerçek üretici çıktısıyla doğrular). */
export const KATMAN_KAYNAK = 'api-football (yerel toplama)';
/** Yeni özellik değeri, oyuncunun kendi CA düzeyinin bu kadar (ham) üstüne çıkamaz: oyuncunun profilinden kopuk uç değer üretilmez. */
const KENDI_DUZEY_PAYI = 20;
/** Motor `BALANCE.player.familiarityFloor` (test motorla eşitliğini doğrular). */
const YATKINLIK_TABANI = 0.55;
const POS_MAX = 20;

/** Dokunulmayan özellikler: kişilik/gizli nitelikler, doğuştan hız ve çalışma/ekip davranışı (antrenmanla "eğitilebilir" sayılmaz). */
export const DOKUNULMAZ = ['naturalFitness', 'leadership', 'determination', 'discipline', 'aggression', 'bravery', 'flair', 'pressure', 'workRate', 'teamwork', 'pace', 'acceleration'];
/** Yalnız kalecilere dokunulabilen özellikler (kaleci olmayana hiç artış verilmez). */
export const KALECI_OZELLIKLERI = ['reflexes', 'handling', 'oneOnOnes', 'aerial', 'distribution', 'commandCrosses', 'gkPositioning', 'rushingOut', 'footwork', 'penaltySaving'];

/** İlk 11 yuvaları (4-1-2-3'e yakın; mevki anahtarları dökümdeki `esit.posKeys`). */
export const YUVALAR = ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'MC', 'AMC', 'AML', 'AMR', 'ST'];

/**
 * AYAR ETKİSİ ÖLÇÜMÜ (V8.2; güncelleme/kontrol ekranı kullanır; ayar dosyası ve PA DEĞİŞMEZ).
 * ESKİ ETİKET YANLIŞTI: "ilk 11 ortalaması" = ayarlı oyuncuların TÜM CA kazancı ÷ 11 idi; oysa ayarlı oyuncunun bir kısmı o kadroda (o tarihte o kulüpte) olmayabilir ve
 * ayarlı oyuncular ilk 11'de olmak zorunda da değildir. Doğru ölçüm kadro kipine göre ikiye ayrılır:
 *   - o tarihte KULÜPTE olan ayarlı oyuncular: sayı, toplam kazanç ve kazanç ÷ 11 ("kulüpteki ayarlı oyuncuların kazancı ÷ 11"; ilk 11 farkının ÜST sınırıdır, ilk 11 farkı değildir);
 *   - BAŞKA kulüpte olan ayarlı oyuncular: ayrı satır (kazançları kulübün gücüne katkı DEĞİLDİR).
 * @param girdiler [{ kulupte: boolean, kazanc: number }] — ayarlı oyuncu başına
 */
export function ayarOlcumu(girdiler, yuvaSayisi = YUVALAR.length) {
  const yuvarla = (x) => Math.round(x * 100) / 100;
  let kulupteOyuncu = 0; let kulupteKazanc = 0; let baskaOyuncu = 0; let baskaKazanc = 0;
  for (const g of girdiler) {
    if (g.kulupte) { kulupteOyuncu += 1; kulupteKazanc += g.kazanc; } else { baskaOyuncu += 1; baskaKazanc += g.kazanc; }
  }
  const tum = kulupteKazanc + baskaKazanc;
  return {
    ayarliOyuncu: girdiler.length,
    kulupteOyuncu, kulupteKazanc, kulupteOnbirOrtalama: yuvarla(kulupteKazanc / yuvaSayisi),
    baskaKulupteOyuncu: baskaOyuncu, baskaKulupteKazanc: baskaKazanc,
    tumKazanc: tum, tumOnbirOrtalama: yuvarla(tum / yuvaSayisi),
  };
}
/** Ölçüm etiketi (kontrol ekranı ve güncelleme metni): "ilk 11 ortalaması" DEĞİL. */
export const AYAR_OLCUM_ETIKETI = "kulüpteki ayarlı oyuncuların CA kazancı ÷ 11 (ilk 11 farkı DEĞİL: ayarlı oyuncular ilk 11'de olmayabilir)";

// ---- oyun mantığının aracı tarafı aynası (dökümdeki `esit` tablosundan) -------------------------------------------------------------------

function esitKur(dok) {
  const e = dok?.esit;
  if (!e?.posWeights || !e.posWeightSums || !e.posKeys) throw new Error('Döküm `esit` tablosunu içermiyor: önce `npm run api:paket` ile yeni bir oyun-paketi.json üretin.');
  return { w: e.posWeights, s: e.posWeightSums, keys: e.posKeys, dogal: e.posNatural ?? 18, attr: dok.attrKeys };
}

function mevkiPuani(E, attrs, p) {
  const w = E.w[p];
  let t = 0;
  for (let i = 0; i < w.length; i++) t += attrs[i] * w[i];
  return t / E.s[p];
}

/** Motor `computeCa` ile aynı: doğal mevkilerin en yükseği (hiçbiri doğal değilse en yatkın mevki), yuvarlanmış. */
export function hesaplaCA(E, attrs, posFam) {
  let best = 0;
  let dogal = false;
  for (let p = 0; p < E.keys.length; p++) if (posFam[p] >= E.dogal) { dogal = true; best = Math.max(best, mevkiPuani(E, attrs, p)); }
  if (!dogal) {
    let top = 0;
    for (let p = 1; p < E.keys.length; p++) if (posFam[p] > posFam[top]) top = p;
    best = Math.max(best, mevkiPuani(E, attrs, top));
  }
  return Math.max(1, Math.min(200, Math.round(best)));
}

/** CA'nın dayandığı mevki: doğal mevkiler içinde puanı en yüksek olan (eşitlikte ilk sıradaki). */
function caMevkisi(E, attrs, posFam) {
  let bp = -1;
  let bv = -1;
  for (let p = 0; p < E.keys.length; p++) {
    if (posFam[p] < E.dogal) continue;
    const v = mevkiPuani(E, attrs, p);
    if (v > bv) { bv = v; bp = p; }
  }
  if (bp >= 0) return bp;
  let top = 0;
  for (let p = 1; p < E.keys.length; p++) if (posFam[p] > posFam[top]) top = p;
  return top;
}

const yatkinlik = (v) => YATKINLIK_TABANI + ((1 - YATKINLIK_TABANI) * Math.min(v, POS_MAX)) / POS_MAX;

/**
 * Oyuncuya API kalibrasyon katmanını motorla aynı biçimde uygular (adaylar, CA ≤ PA için küçültme payı). Katman yoksa ya da oyuncunun kaydı yoksa
 * dökümdeki değerler olduğu gibi kalır. Döner: { attrs, ca }.
 */
export function kalibreEt(E, oyuncu, katman) {
  const g = oyuncu.game;
  const attrs = g.attrs.slice();
  const kayit = katman ? oyuncuKatmani(katman, oyuncu.key) : null;
  const flat = [];
  if (kayit) {
    for (const [ad, a] of Object.entries(kayit.ozellikler ?? {})) {
      const i = E.attr.indexOf(ad);
      if (i < 0 || a?.uygulanir !== true || typeof a.deger !== 'number' || !Number.isFinite(a.deger)) continue;
      flat.push([i, Math.min(ATTR_MAX, Math.max(ATTR_MIN, Math.round(a.olcek === '1-20' ? a.deger * 10 : a.deger)))]);
    }
  }
  if (flat.length === 0) return { attrs, ca: g.ca };
  const at = (pay) => {
    const n = attrs.slice();
    for (const [i, v] of flat) n[i] = Math.min(ATTR_MAX, Math.max(ATTR_MIN, attrs[i] + Math.round(((v - attrs[i]) * pay) / 1000)));
    return n;
  };
  let pay = 1000;
  let next = at(pay);
  if (hesaplaCA(E, next, g.posFam) > g.pa) {
    let lo = 0;
    let hi = 1000;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (hesaplaCA(E, at(mid), g.posFam) <= g.pa) lo = mid; else hi = mid;
    }
    pay = lo;
    next = at(pay);
  }
  return { attrs: next, ca: hesaplaCA(E, next, g.posFam) };
}

// ---- kulüp seçimi ve ilk 11 ---------------------------------------------------------------------------------------------------------------

/** Dökümdeki bütün kulüpler: { ulke, kademe, lig, kulup, anahtar }. */
export function kuluplerListele(dok) {
  const out = [];
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) out.push({ ulke: n.code, kademe: l.tier, lig: l, kulup: c, anahtar: kulupAnahtari(n.code, c.name) });
  return out;
}

/**
 * Seçici (merkezi arama, isim-coz.mjs `kulupBul`): gerçek ad, paket (kurgusal) ad, kısa ad, kod, yerel takma ad, çok sözcüklü adın baş harfleri, döküm anahtarı ("ULKE|kademe|ad")
 * ya da `k…` özeti. Büyük/küçük harf ve aksan duyarsız; sıra tam > kısaltma > önek > içerir. Tek kulüp dönmezse hata verir (asla sessizce yanlış kulüp seçilmez);
 * etkileşimli seçim için `kulupAra` + `kulupSecAsync` kullanılır.
 */
export function kulupSec(dok, secici, isim = KURGUSAL_COZUCU) {
  const s = String(secici ?? '').trim();
  if (!s) throw new Error('Kulüp belirtilmedi: --kulup "<kulüp adı>" (gerçek ad, paket adı ya da başlangıcı).');
  const hepsi = kuluplerListele(dok);
  const b = isim.kulupBul(s, hepsi);
  if (b.durum === 'yok') throw new Error(`"${s}" ile eşleşen paket kulübü yok.`);
  if (b.durum === 'coklu') throw new Error(`"${s}" birden çok kulübe uyuyor: ${b.adaylar.slice(0, 8).map((k) => `${k.gorunenAd} (${k.ulke}, kademe ${k.kademe})`).join('; ')}. Daha uzun ya da tam ad verin.`);
  if (b.onayGerek) throw new Error(`"${s}" yalnız bir kulübün adının içinde geçiyor: ${b.adaylar[0].gorunenAd} (${b.adaylar[0].ulke}, kademe ${b.adaylar[0].kademe}). Yanlış kulüp seçilmemesi için adın başını ya da tamamını yazın.`);
  return b.adaylar[0];
}

/**
 * Etkileşimli kulüp seçimi: tek aday doğrudan; birden çok aday numaralı listelenip seçtirilir; 'içerir' seviyesindeki tek aday onay ister. `soru` yoksa (etkileşimsiz) belirsizlik
 * hata olur (liste mesajda). Döner: seçilen öğe ({ ulke, kademe, kulup, anahtar }).
 */
export async function kulupSecAsync(dok, secici, { isim = KURGUSAL_COZUCU, soru = null, log = (m) => console.log(m) } = {}) {
  const s = String(secici ?? '').trim();
  if (!s) throw new Error('Kulüp belirtilmedi: --kulup "<kulüp adı>" (gerçek ad, paket adı ya da başlangıcı).');
  const b = isim.kulupBul(s, kuluplerListele(dok));
  if (b.durum === 'yok') throw new Error(`"${s}" ile eşleşen paket kulübü yok.`);
  if (b.durum === 'tek' && !b.onayGerek) return b.adaylar[0];
  if (!soru) return kulupSec(dok, s, isim); // etkileşimsiz: belirsizse hata (aday listesi mesajda)
  if (b.durum === 'tek') {
    const a = b.adaylar[0];
    const c = await soru(`"${s}" yalnız şu kulübün adının içinde geçiyor: ${a.gorunenAd} (${a.ulke}, kademe ${a.kademe}). Bu kulüp mü (E/H)? `);
    if (!/^\s*[EeYy]/.test(String(c ?? ''))) throw new Error('Kulüp seçimi onaylanmadı; hiçbir şey yapılmadı.');
    return a;
  }
  const liste = b.adaylar.slice(0, 20);
  log(`"${s}" birden çok kulübe uyuyor:\n${adayListeMetni(liste)}${b.adaylar.length > liste.length ? `\n  ... (+${b.adaylar.length - liste.length} aday daha; aramayı daraltın)` : ''}`);
  const c = String(await soru(`Numara seçin (1-${liste.length}; boş = iptal): `) ?? '').trim();
  const n = /^\d+$/.test(c) ? Number(c) : 0;
  if (n < 1 || n > liste.length) throw new Error('Geçerli bir numara seçilmedi; hiçbir şey yapılmadı.');
  return liste[n - 1];
}

// ---- kadro kapsamı: güncel ve KALICI kadro ------------------------------------------------------------------------------------------------

const baslangicGunu = (dok) => {
  const sd = dok.startDay ?? { year: dok.startYear ?? 2026, month: 7, day: 1 };
  return `${String(sd.year).padStart(4, '0')}-${String(sd.month).padStart(2, '0')}-${String(sd.day).padStart(2, '0')}`;
};

/** Ayrılış nedeni: yalnız KAYNAĞI DOĞRULANMIŞ tarihli ayrılış "yakında ayrılacak"; diğerleri (tek-kaynak, çelişkili, eski-tarihli) "doğrulanmadı". İkisi de güçlendirmeye katılmaz. */
export const ayrilisNedeni = (a) => (a.guven === 'dogrulanmis' ? 'yakinda-ayrilacak' : 'ayrilis-dogrulanmadi');

/**
 * Oyuncu anahtarı (dökümdeki `key`) → 1 Temmuz'dan SONRA tarihli ayrılış { tarih, tur, guven, kaynak, celiskiler, denetimli }.
 * Kaynak: `denetim` (rapor/ayrilis-denetim.json satırları; en erken tarihli ayrılış, eşitlikte doğrulanmış önce); denetimde kaydı olmayan oyuncu için paketin kendi
 * tarihi (`baslangic.ayrilis`) `tek-kaynak` olarak. Başlangıç gününde ya da öncesinde ayrılmış olanlar (`durum: ayrildi`) zaten kadro dışıdır.
 */
export function ayrilisHaritasi(dok, denetim = null) {
  const asOf = baslangicGunu(dok);
  const m = new Map();
  const agirlik = { dogrulanmis: 0, 'eski-tarihli': 1, 'tek-kaynak': 2, 'tarih-dogrulanamadi': 2, celiskili: 3 };
  for (const x of denetim?.satirlar ?? []) {
    if (x.yon !== 'ayrilis' || !(String(x.tarih) >= asOf)) continue;
    const e = m.get(x.oyunKimlik);
    if (!e || x.tarih < e.tarih || (x.tarih === e.tarih && (agirlik[x.guven] ?? 9) < (agirlik[e.guven] ?? 9))) m.set(x.oyunKimlik, { tarih: x.tarih, tur: x.tur, guven: x.guven, kaynak: x.kaynak, celiskiler: x.celiskiler ?? [], denetimli: true });
  }
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const o of c.players ?? []) {
    const t = o.baslangic?.ayrilis;
    if (!m.has(o.key) && typeof t === 'string' && t > asOf) m.set(o.key, { tarih: t, tur: 'belirsiz', guven: 'tek-kaynak', kaynak: 'paket', celiskiler: [], denetimli: false });
  }
  return m;
}

/**
 * Kadro kapsamının girdileri (bir kez kurulur; her kulüp için aynı kural): tarihli ayrılışlar, kullanıcının yok saydıkları, güncel katman varsa oyuncunun kulübü.
 * `kip` güncel ve katman `kadro` tablosu taşıyorsa "güncel kadro" katmandan gelir; yoksa 1 Temmuz kadrosu eksi tarihli ayrılanlar.
 */
export function adayBaglami({ dok, katman = null, kip = KIP_TEMMUZ, denetim = null, yokSay = [] }) {
  const ayrilislar = ayrilisHaritasi(dok, denetim);
  const yok = new Set((yokSay ?? []).map((x) => String(x).trim()).filter(Boolean));
  const guncel = kip === KIP_GUNCEL && katman?.kadro !== undefined && katman?.kadro !== null && typeof katman.kadro === 'object';
  const asOf = baslangicGunu(dok);
  const gelisler = new Map(); // oyuncu anahtarı → en güçlü geliş satırı (çelişkisiz olan önce)
  for (const x of denetim?.satirlar ?? []) {
    if (x.yon !== 'gelis') continue;
    const e = gelisler.get(x.oyunKimlik);
    if (!e || (e.guven === 'celiskili' && x.guven !== 'celiskili')) gelisler.set(x.oyunKimlik, x);
  }
  const kulupler = kuluplerListele(dok);
  const dizin = new Map();
  for (const k of kulupler) { dizin.set(kulupAnahtari(k.ulke, k.kulup.name), k); dizin.set(`${k.ulke}|${k.kulup.name}`, k); }
  const gelen = new Map(); // hedef kulüp (döküm anahtarı) → [oyuncu]
  const tasinan = new Map(); // oyuncu anahtarı → hedef kulüp anahtarı ya da null (oyun dünyasının dışı)
  if (guncel) {
    for (const k of kulupler) {
      for (const o of k.kulup.players ?? []) {
        if (!o.game) continue;
        const rec = kadroKaydi(katman, o.key);
        if (!rec) continue;
        const hedef = typeof rec.kulup === 'string' ? dizin.get(rec.kulup) ?? null : null;
        const kendiKulubu = hedef !== null && hedef.kulup === k.kulup;
        if (kendiKulubu && o.game.clubId === k.kulup.id) continue; // zaten orada başlıyor
        if (!kendiKulubu && o.game.clubId === k.kulup.id) tasinan.set(o.key, hedef?.anahtar ?? null); // başlangıç kulübünden ayrıldı
        if (hedef !== null) { const l = gelen.get(hedef.anahtar) ?? []; l.push(o); gelen.set(hedef.anahtar, l); }
      }
    }
  }
  return { asOf, ayrilislar, yok, guncel, gelisler, gelen, tasinan, kip };
}

/**
 * Bir kulübün İLK KADRO adayları (güncel ve KALICI kadro). Girmeyenler `disi` içinde nedenle:
 *  u19, oyun-verisi-yok, baslangicta-baska-kulupte, rezerv-listesinde, durum-…, guncel-katmanda-baska-kulupte,
 *  yakinda-ayrilacak (kaynağı doğrulanmış tarihli ayrılış), ayrilis-dogrulanmadi (tek-kaynak/çelişkili/eski-tarihli ayrılış: ayrılmış sayılmaz ama güçlendirilmez),
 *  gelis-dogrulanmadi (güncel katmanın yazdığı gelen, geliş kaydı çelişkili).
 * `baglam` (adayBaglami) verilmezse yalnız 1 Temmuz başlangıç kadrosu ve paketin kendi ayrılış tarihi kullanılır.
 * Dönüş: { uygun, disi, yokSayilan (kullanıcının ayrılışını yok saydığı ve dahil edilenler), gelenler (katmandan gelen, dahil edilenler) }.
 */
export function ilkKadroAdaylari(kulup, baglam = null, kulupAnahtariDegeri = null) {
  const uygun = [];
  const disi = [];
  const yokSayilan = [];
  const gelenler = [];
  const b = baglam;
  const ayrilisaBak = (o, gelen) => {
    const a = b?.ayrilislar.get(o.key) ?? (o.baslangic?.ayrilis ? { tarih: o.baslangic.ayrilis, tur: 'belirsiz', guven: 'tek-kaynak', kaynak: 'paket', celiskiler: [], denetimli: false } : null);
    if (a && !(b?.asOf && !(String(a.tarih) >= b.asOf))) {
      if (b?.yok.has(kimlikAnahtari(o.key)) || b?.yok.has(o.key)) yokSayilan.push({ o, ayrilis: a });
      else { disi.push({ o, neden: ayrilisNedeni(a), ayrilis: a }); return; }
    }
    uygun.push(o);
    if (gelen) gelenler.push(o);
  };
  const gelenKeys = new Set((kulupAnahtariDegeri !== null ? b?.gelen.get(kulupAnahtariDegeri) ?? [] : []).map((o) => o.key));
  for (const o of kulup.players ?? []) {
    const g = o.game;
    if (!g) { disi.push({ o, neden: 'oyun-verisi-yok' }); continue; }
    if (gelenKeys.has(o.key)) continue; // güncel katman bu kulübe yazdı: geliş olarak aşağıda değerlendirilir
    if (g.u19) { disi.push({ o, neden: 'u19' }); continue; }
    if (b?.tasinan.has(o.key)) { disi.push({ o, neden: 'guncel-katmanda-baska-kulupte' }); continue; }
    if (g.clubId !== kulup.id) { disi.push({ o, neden: 'baslangicta-baska-kulupte' }); continue; }
    const d = o.baslangic?.durum ?? 'kadro';
    if (d !== 'kadro') { disi.push({ o, neden: d === 'rezerv' ? 'rezerv-listesinde' : `durum-${d}` }); continue; } // rezerv (kadro dışı) listesindeki oyuncu A takımda değildir: ilk 11 adayı olmaz
    ayrilisaBak(o, false);
  }
  if (kulupAnahtariDegeri !== null) {
    for (const o of b?.gelen.get(kulupAnahtariDegeri) ?? []) {
      if (!o.game || o.game.u19) { disi.push({ o, neden: o.game ? 'u19' : 'oyun-verisi-yok' }); continue; }
      const gs = b.gelisler.get(o.key);
      if (gs && gs.guven === 'celiskili') { disi.push({ o, neden: 'gelis-dogrulanmadi', gelis: gs }); continue; }
      ayrilisaBak(o, true);
    }
  }
  return { uygun, disi, yokSayilan, gelenler };
}

/**
 * En iyi 11: 11 yuvaya oyuncu atar (her oyuncu en çok bir yuvada); yuva puanı = mevki puanı × yatkınlık. Deterministik: açgözlü başlangıç + ikili takas iyileştirmesi.
 * `deger(o)` oyuncunun (kalibre) özellik dizisini verir. Döner: yuvaya göre oyuncu dizisi (aday sayısı 11'den azsa kalan yuvalar null).
 */
export function enIyiOnbir(E, adaylar, ozellikOku) {
  const yuvaNo = YUVALAR.map((k) => E.keys.indexOf(k));
  const puan = (o, y) => mevkiPuani(E, ozellikOku(o), yuvaNo[y]) * yatkinlik(o.game.posFam[yuvaNo[y]]);
  const sirali = adaylar.slice().sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const atama = new Array(YUVALAR.length).fill(null);
  const kullanildi = new Set();
  // Açgözlü: (yuva, oyuncu) çiftlerini puana göre en yüksekten ata.
  const ciftler = [];
  for (let y = 0; y < YUVALAR.length; y++) for (const o of sirali) ciftler.push({ y, o, p: puan(o, y) });
  ciftler.sort((a, b) => b.p - a.p || a.y - b.y || (a.o.key < b.o.key ? -1 : 1));
  for (const c of ciftler) {
    if (atama[c.y] !== null || kullanildi.has(c.o.key)) continue;
    atama[c.y] = c.o;
    kullanildi.add(c.o.key);
  }
  // İyileştirme: iki yuvanın oyuncusunu değiştir ya da yuvadaki oyuncuyu kullanılmayan biriyle değiştir; toplam artıyorsa uygula (sonlu).
  for (let tur = 0; tur < 50; tur++) {
    let degisti = false;
    for (let a = 0; a < YUVALAR.length; a++) {
      for (let b = a + 1; b < YUVALAR.length; b++) {
        if (!atama[a] || !atama[b]) continue;
        if (puan(atama[a], b) + puan(atama[b], a) > puan(atama[a], a) + puan(atama[b], b) + 1e-9) { [atama[a], atama[b]] = [atama[b], atama[a]]; degisti = true; }
      }
      for (const o of sirali) {
        if (kullanildi.has(o.key)) continue;
        if (!atama[a] || puan(o, a) > puan(atama[a], a) + 1e-9) {
          if (atama[a]) kullanildi.delete(atama[a].key);
          atama[a] = o;
          kullanildi.add(o.key);
          degisti = true;
        }
      }
    }
    if (!degisti) break;
  }
  return atama;
}

// ---- oyuncu planı -------------------------------------------------------------------------------------------------------------------------

/**
 * Bir oyuncu için, CA'yı `istenen` puan yükseltecek en küçük özellik artışı planı. CA'nın dayandığı mevkinin ağırlığı en yüksek, dokunulabilir ve
 * oyuncunun kendi düzeyinin ALTINDAKİ özellikler öne alınır (öncelik = ağırlık × (açık + 20); açık = max(0, CA − özellik)); en çok `OYUNCU_OZELLIK`
 * özelliğe, birer birer döngüyle +1 verilir (böylece artış birkaç özelliğe dengeli yayılır). Kısıtlar: özellik başına `adimSiniri`, özellik üst sınırı
 * (200 ve kendi düzeyi + 20), CA ≤ PA (`paSerbest` ile CA ≤ PA + `paSiniri`), kaleci özelliği yalnız kalecide, kaynaklı (verilmiş) özelliklere dokunulmaz.
 * Döner: { artis: { ad: n }, kazanc (gerçekleşen CA farkı), sonAttrs, sonCA, engel: null | 'pa' | 'pa-artis' | 'kapasite' } ('pa' = PA sınırı, 'pa-artis' = isteğe bağlı PA artışının oyuncu başı sınırı).
 */
export function oyuncuPlani(E, oyuncu, attrs, ca, istenen, { adimSiniri = ADIM_SINIRI, paSerbest = false, paSiniri = PA_ARTIS_SINIRI } = {}) {
  const g = oyuncu.game;
  const kaleci = E.keys[caMevkisi(E, attrs, g.posFam)] === 'GK';
  const p = caMevkisi(E, attrs, g.posFam);
  const verilmis = new Set(oyuncu.givenAttrs ?? []);
  const yasak = new Set(DOKUNULMAZ);
  const adaylar = [];
  for (let i = 0; i < E.attr.length; i++) {
    const ad = E.attr[i];
    const agirlik = E.w[p][i];
    if (agirlik <= 0 || yasak.has(ad) || verilmis.has(ad)) continue;
    if (KALECI_OZELLIKLERI.includes(ad) && !kaleci) continue;
    const ust = Math.min(ATTR_MAX, Math.max(attrs[i], ca + KENDI_DUZEY_PAYI));
    if (attrs[i] >= ust) continue;
    adaylar.push({ i, ad, agirlik, ust, oncelik: agirlik * (Math.max(0, ca - attrs[i]) + 20) });
  }
  adaylar.sort((a, b) => b.oncelik - a.oncelik || a.i - b.i);
  const secili = adaylar.slice(0, Math.min(OYUNCU_OZELLIK, OZELLIK_SAYISI_SINIRI));
  const yeni = attrs.slice();
  const artis = {};
  const hedefCA = ca + istenen;
  let engel = null;
  let guncelCA = ca;
  let ilerledi = true;
  while (guncelCA < hedefCA && ilerledi) {
    ilerledi = false;
    for (const a of secili) {
      if (guncelCA >= hedefCA) break;
      if ((artis[a.ad] ?? 0) >= adimSiniri || yeni[a.i] >= a.ust) continue;
      yeni[a.i] += 1;
      const c = hesaplaCA(E, yeni, g.posFam);
      if (c > (paSerbest ? g.pa + paSiniri : g.pa)) { yeni[a.i] -= 1; engel = paSerbest ? 'pa-artis' : 'pa'; continue; }
      artis[a.ad] = (artis[a.ad] ?? 0) + 1;
      guncelCA = c;
      ilerledi = true;
    }
  }
  if (guncelCA < hedefCA && engel === null) engel = 'kapasite';
  if (guncelCA >= hedefCA) engel = null;
  return { artis, kazanc: guncelCA - ca, sonAttrs: yeni, sonCA: guncelCA, engel };
}

// ---- ızgaradan değer/ücret ----------------------------------------------------------------------------------------------------------------

/** Döküm ızgarası (CA farkı −15..+15, dökümün kendi CA değerine göre) → değer ya da null (ızgara dışı). */
function izgara(oyuncu, dizi, ca) {
  const g = oyuncu.game;
  if (!dizi) return null;
  const fark = ca - g.ca;
  return fark < -15 || fark > 15 ? null : dizi[fark + 15] ?? null;
}

// ---- ana hesap ----------------------------------------------------------------------------------------------------------------------------

const yuvarla = (x, n = 2) => Number(x.toFixed(n));
const ort = (l) => (l.length === 0 ? 0 : l.reduce((s, x) => s + x, 0) / l.length);

/** Bir kulübün ilk 11'i ve ortalaması (kalibre değerlerle). */
function kulupOnbir(E, kulup, katman, baglam = null, anahtar = null) {
  const adaylar = ilkKadroAdaylari(kulup, baglam, anahtar);
  const { uygun } = adaylar;
  const kal = new Map(uygun.map((o) => [o.key, kalibreEt(E, o, katman)]));
  const atama = enIyiOnbir(E, uygun, (o) => kal.get(o.key).attrs);
  const secilen = atama.filter(Boolean);
  return { atama, kal, uygun, adaylar, ortalama: ort(secilen.map((o) => kal.get(o.key).ca)) };
}

/**
 * Ayarı HESAPLAR (dosya yazmaz). `katman`: API kalibrasyon katmanı (varsa; ayar bunun üstünde hesaplanır) ya da null.
 * @returns {{kulup:object, hedef:number, oyuncular:object[], takim:object, ayar:object, uyarilar:string[]}}
 */
export function ayarHesapla({ dok, katman = null, secici, hedef = HEDEF_VARSAYILAN, adimSiniri = ADIM_SINIRI, paArtir = false, paDokunma = false, kip = KIP_TEMMUZ, denetim = null, yokSay = [], oyuncuSiniri = OYUNCU_CA_SINIRI, paySiniri = OYUNCU_PAY_SINIRI, paArtisSiniri = PA_ARTIS_SINIRI, _onizleme = false, isim = KURGUSAL_COZUCU, hedefKulupSecilen = null }) {
  if (!(hedef >= HEDEF_ARALIK[0] && hedef <= HEDEF_ARALIK[1])) throw new Error(`Hedef ${String(hedef).replace('.', ',')} izinli aralığın dışında (${HEDEF_ARALIK.join(' - ').replace(/\./g, ',')} CA puanı). Bu ayar küçük bir güçlendirmedir.`);
  if (!(adimSiniri >= 1 && adimSiniri <= ADIM_SINIRI)) throw new Error(`Adım sınırı 1-${ADIM_SINIRI} olmalı.`);
  if (!Number.isInteger(oyuncuSiniri) || oyuncuSiniri < 1) throw new Error('Oyuncu başına CA sınırı 1 ya da daha büyük bir tam sayı olmalı.');
  if (!(paySiniri > 0 && paySiniri <= 1)) throw new Error('Oyuncu pay sınırı (0, 1] aralığında olmalı.');
  if (!Number.isInteger(paArtisSiniri) || paArtisSiniri < 0) throw new Error('PA artış sınırı 0 ya da daha büyük bir tam sayı olmalı.');
  const E = esitKur(dok);
  const hedefKulup = hedefKulupSecilen ?? kulupSec(dok, secici, isim);
  // Kullanıcıya gösterilen HER ad merkezi çözümleyiciden geçer (isim-coz.mjs); eşleşmeyen kayıt kurgusal adıyla kalır, ad tahmin edilmez.
  const oyuncuAdi = (o) => isim.oyuncu(o.key, `${o.first} ${o.last}`);
  const kulupAdi = (ulke, ad) => isim.kulup(ulke, ad);
  const uyarilar = [];
  // PA: varsayılan DEĞİŞMEZ (CA artışı PA'da durur); yalnız `paArtir` ile ve en çok CA ≤ PA için gereken kadar. `paDokunma` eski bayrak (varsayılanla aynı; `paArtir` ile birlikte verilirse PA'ya dokunulmaz kazanır).
  const paSerbest = paArtir === true && paDokunma !== true;
  const baglam = adayBaglami({ dok, katman, kip, denetim, yokSay });
  const { atama, kal, uygun, adaylar } = kulupOnbir(E, hedefKulup.kulup, katman, baglam, hedefKulup.anahtar);
  const secilen = atama.map((o, y) => ({ o, yuva: YUVALAR[y] })).filter((x) => x.o);
  if (secilen.length < YUVALAR.length) uyarilar.push(`İlk 11 yalnız ${secilen.length} oyuncuyla kuruldu (uygun aday ${uygun.length}); eksik yuvalar boş.`);
  if (secilen.length === 0) throw new Error('Kulüpte ilk 11 kurulabilecek oyuncu yok.');

  // Her oyuncunun KAPASİTESİ = oyuncu başı sınır ∧ pay sınırı ∧ PA − CA alanı ∧ özellik/adım sınırı. Sonra "su doldurma": +1 puanlar, payı en az olan ve
  // kapasitesi dolmamış oyuncuya birer birer verilir (eşitlikte kapasitesi geniş olan önce); kapasitesi dolan oyuncunun payı diğerlerine kayar, sınır aşılmaz.
  const toplamIstenen = Math.round(hedef * secilen.length);
  const payTavani = Math.max(1, Math.floor(paySiniri * toplamIstenen + 1e-9));
  const oyuncuTavani = Math.min(oyuncuSiniri, payTavani);
  const kapPlan = secilen.map(({ o }) => oyuncuPlani(E, o, kal.get(o.key).attrs, kal.get(o.key).ca, oyuncuTavani, { adimSiniri, paSerbest, paSiniri: paArtisSiniri }));
  const kap = kapPlan.map((p) => Math.min(p.kazanc, oyuncuTavani));
  // Kapasitenin NEDENİ (hedefe ulaşılamazsa rapor için): oyuncu/pay sınırı mı, PA mı (CA = PA), PA artış sınırı mı, özellik kapasitesi mi.
  const kapNeden = kapPlan.map((p) => (p.kazanc >= oyuncuTavani ? 'oyuncu-siniri' : (p.engel ?? 'kapasite')));
  const kazanc = secilen.map(() => 0);
  let dagitilan = 0;
  while (dagitilan < toplamIstenen) {
    let en = -1;
    for (let k = 0; k < secilen.length; k++) {
      if (kazanc[k] >= kap[k]) continue;
      if (en < 0 || kazanc[k] < kazanc[en] || (kazanc[k] === kazanc[en] && kap[k] - kazanc[k] > kap[en] - kazanc[en])) en = k;
    }
    if (en < 0) break;
    kazanc[en] += 1;
    dagitilan += 1;
  }

  const oyuncular = secilen.map(({ o, yuva }, k) => {
    const taban = kal.get(o.key);
    const plan = kazanc[k] > 0 ? oyuncuPlani(E, o, taban.attrs, taban.ca, kazanc[k], { adimSiniri, paSerbest, paSiniri: paArtisSiniri }) : { artis: {}, kazanc: 0, sonAttrs: taban.attrs, sonCA: taban.ca, engel: null };
    if (kap[k] < oyuncuTavani && kap[k] < Math.ceil(hedef)) uyarilar.push(`${oyuncuAdi(o)} (${yuva}): kapasite ${kap[k]} CA puanı (${o.game.ca >= Math.floor(o.game.pa) ? 'PA sınırı' : 'özellik/adım sınırı'}); payı diğerlerine kaydırıldı.`);
    // PA artışı: yalnız CA'nın PA'yı aşması durumunda ve tam gereken kadar (tam sayı); CA artışından fazla olamaz.
    const paArtis = paSerbest ? Math.max(0, Math.ceil(plan.sonCA - o.game.pa)) : 0;
    const ozellikler = Object.entries(plan.artis).map(([ad, n]) => ({ ad, once: taban.attrs[E.attr.indexOf(ad)], sonra: taban.attrs[E.attr.indexOf(ad)] + n, artis: n }));
    const kaynakliUcret = o.game.wageKaynak === 'kaynakli';
    const degerOnce = izgara(o, o.game.gridV, taban.ca);
    const degerSonra = izgara(o, o.game.gridV, plan.sonCA);
    const ucretOnce = o.game.wage ?? null;
    const ucretSonra = kaynakliUcret ? ucretOnce : (izgara(o, o.game.gridW, plan.sonCA) ?? ucretOnce);
    return {
      anahtar: o.key, kimlik: kimlikAnahtari(o.key), ad: oyuncuAdi(o), kurgusalAd: `${o.first} ${o.last}`, adGercek: isim.oyuncuBilgi(o.key, `${o.first} ${o.last}`).gercek, yuva, mevki: o.game.bestPos, yas: yasHesapla(dok, o), pa: Math.round(o.game.pa), paOnce: o.game.pa, paSonra: paSerbest ? Math.max(o.game.pa, plan.sonCA) : o.game.pa, paArtis,
      caOnce: taban.ca, caSonra: plan.sonCA, kazanc: plan.sonCA - taban.ca, engel: plan.engel,
      ozellikler, artis: plan.artis, degerOnce, degerSonra, ucretKaynakli: kaynakliUcret, ucretOnce, ucretSonra,
      ucretOncekiTahmin: kaynakliUcret ? null : (izgara(o, o.game.gridW, taban.ca) ?? null),
    };
  });

  // ULAŞMA: hedef / ulaşılan / neden (gizlenmez). `caPaDoluAdet` = CA'sı PA'ya dayalı (artış alanı olmayan) oyuncu; `nedenler` = kapasite nedenine göre oyuncu sayısı.
  const ulasilanToplam = oyuncular.reduce((t, x) => t + x.kazanc, 0);
  const caPaDoluAdet = secilen.filter(({ o }) => kal.get(o.key).ca >= Math.floor(o.game.pa)).length;
  const nedenSay = (ad) => kapNeden.filter((n) => n === ad).length;
  const ulasma = {
    hedefOrt: hedef, hedefToplam: toplamIstenen, ulasilanToplam, ulasilanOrt: yuvarla(ulasilanToplam / secilen.length), oyuncuSayisi: secilen.length,
    tamam: ulasilanToplam >= toplamIstenen, caPaDoluAdet,
    nedenler: { pa: nedenSay('pa'), paArtis: nedenSay('pa-artis'), kapasite: nedenSay('kapasite'), oyuncuSiniri: nedenSay('oyuncu-siniri') },
    oyuncuSiniri: oyuncuTavani, mutlakSinir: oyuncuSiniri, paySiniri, payTavani, paArtisSiniri, paSerbest,
    secenekler: ulasilanToplam >= toplamIstenen ? [] : ['devam', 'iptal', ...(paSerbest ? [] : ['pa-artir'])],
  };
  if (!ulasma.tamam) uyarilar.push(ulasmaMetni(ulasma));

  // Takım düzeyi: ilk 11 ve kadro ortalaması, ligdeki sıra (aynı seçim kuralı ve aynı kalibre değerlerle her kulüp için).
  const kadroOrt = (liste, f) => ort(liste.map(f));
  const caOnceOnbir = ort(oyuncular.map((x) => x.caOnce));
  const caSonraOnbir = ort(oyuncular.map((x) => x.caSonra));
  const secilenAnahtar = new Set(oyuncular.map((x) => x.anahtar));
  const kadroOnce = kadroOrt(uygun, (o) => kal.get(o.key).ca);
  const kadroSonra = kadroOrt(uygun, (o) => (secilenAnahtar.has(o.key) ? oyuncular.find((x) => x.anahtar === o.key).caSonra : kal.get(o.key).ca));
  const lig = hedefKulup.lig.clubs.map((c) => ({ ad: kulupAdi(hedefKulup.ulke, c.name), kurgusalAd: c.name, id: c.id, ort: c === hedefKulup.kulup ? caOnceOnbir : kulupOnbir(E, c, katman, baglam, kulupAnahtari(hedefKulup.ulke, c.name)).ortalama }));
  const sirayaGore = (liste, bizimOrt) => 1 + liste.filter((x) => x.id !== hedefKulup.kulup.id && x.ort > bizimOrt + 1e-9).length;
  const takim = {
    ligKulupSayisi: lig.length,
    onbirOrtOnce: yuvarla(caOnceOnbir), onbirOrtSonra: yuvarla(caSonraOnbir), onbirFark: yuvarla(caSonraOnbir - caOnceOnbir),
    kadroOrtOnce: yuvarla(kadroOnce), kadroOrtSonra: yuvarla(kadroSonra), kadroAdayAdet: uygun.length,
    ligSiraOnce: sirayaGore(lig, caOnceOnbir), ligSiraSonra: sirayaGore(lig, caSonraOnbir),
    ligOnbirOrtalamasi: yuvarla(ort(lig.map((x) => x.ort))),
    degerToplamOnce: oyuncular.reduce((s, x) => s + (x.degerOnce ?? 0), 0), degerToplamSonra: oyuncular.reduce((s, x) => s + (x.degerSonra ?? 0), 0),
    ucretTahminiToplamOnce: oyuncular.reduce((s, x) => s + (x.ucretKaynakli ? 0 : (x.ucretOncekiTahmin ?? 0)), 0),
    ucretTahminiToplamSonra: oyuncular.reduce((s, x) => s + (x.ucretKaynakli ? 0 : (x.ucretSonra ?? 0)), 0),
    paYukselenOyuncu: oyuncular.filter((x) => x.paArtis > 0).length, paArtisToplam: oyuncular.reduce((s, x) => s + x.paArtis, 0), paArtir: paSerbest,
    kaynakliUcretSayisi: oyuncular.filter((x) => x.ucretKaynakli).length,
  };
  const ligSirali = lig.map((x) => ({ ad: x.ad, kurgusalAd: x.kurgusalAd, biz: x.id === hedefKulup.kulup.id, ort: yuvarla(x.ort) })).sort((a, b) => b.ort - a.ort || (a.ad < b.ad ? -1 : 1));

  const ayarOyuncular = {};
  for (const x of oyuncular) if (Object.keys(x.artis).length > 0) ayarOyuncular[x.kimlik] = { artis: x.artis, ...(x.paArtis > 0 ? { paArtisi: x.paArtis } : {}) };
  const ayar = { kulupAnahtari: hedefKulup.anahtar, hedefCA: hedef, oyuncular: ayarOyuncular };
  // Kadro kapsamı (güncel ve KALICI kadro): kimler neden güçlendirilmedi, kim kullanıcı kararıyla dahil edildi, kim güncel katmandan geldi.
  const ayrKaydi = (x) => ({ anahtar: kimlikAnahtari(x.o.key), ad: oyuncuAdi(x.o), kurgusalAd: `${x.o.first} ${x.o.last}`, neden: x.neden ?? null, tarih: x.ayrilis?.tarih ?? null, tur: x.ayrilis?.tur ?? null, guven: x.ayrilis?.guven ?? null, kaynak: x.ayrilis?.kaynak ?? null, celiskiler: x.ayrilis?.celiskiler ?? [], denetimli: x.ayrilis?.denetimli ?? null });
  const eslesenYok = new Set(adaylar.yokSayilan.flatMap((x) => [kimlikAnahtari(x.o.key), x.o.key]));
  const eslesmeyenYok = [...baglam.yok].filter((k) => !eslesenYok.has(k));
  if (eslesmeyenYok.length > 0) uyarilar.push(`--ayrilisi-yok-say anahtarı bu kulüpte tarihli ayrılışı olan bir oyuncuya uymuyor (yok sayıldı): ${eslesmeyenYok.join(', ')}.`);
  const kadro = {
    kip, guncelKatman: baglam.guncel, denetimVar: denetim !== null, baslangicGunu: baglam.asOf,
    ayrilacak: adaylar.disi.filter((d) => d.neden === 'yakinda-ayrilacak').map(ayrKaydi),
    dogrulanmadi: adaylar.disi.filter((d) => d.neden === 'ayrilis-dogrulanmadi').map(ayrKaydi),
    yokSayilan: adaylar.yokSayilan.map((x) => ayrKaydi({ ...x, neden: 'ayrilisi-yok-sayildi' })),
    gelen: adaylar.gelenler.map((o) => ({ anahtar: kimlikAnahtari(o.key), ad: oyuncuAdi(o), kurgusalAd: `${o.first} ${o.last}` })),
    gelisDogrulanmadi: adaylar.disi.filter((d) => d.neden === 'gelis-dogrulanmadi').map((d) => ({ anahtar: kimlikAnahtari(d.o.key), ad: oyuncuAdi(d.o), kurgusalAd: `${d.o.first} ${d.o.last}`, tarih: d.gelis?.tarih ?? null, celiskiler: d.gelis?.celiskiler ?? [] })),
  };
  if (!denetim && kadro.ayrilacak.length + kadro.dogrulanmadi.length > 0) uyarilar.push('Kaynak denetimi (rapor/ayrilis-denetim.json, menü 16) bulunamadı: tarihli ayrılışlar yalnız paketin kendi tarihinden okundu ve "tek-kaynak" sayıldı (hepsi güçlendirmeden çıkarıldı, ayrılmış sayılmadı).');
  if (!baglam.guncel) {
    const gelisHedef = (denetim?.satirlar ?? []).filter((x) => x.yon === 'gelis' && x.kulup === hedefKulup.kulup.name).length;
    if (gelisHedef > 0) uyarilar.push(`${gelisHedef} oyuncu bu kulübe 1 Temmuz'dan sonra geliyor; 1 Temmuz kipinde onlar başka kulüpte başladığı için güçlendirmeye katılmaz. Güncel kadro için güncel katmanı (menü 7 sonrası import) üretip --kip guncel ile çalıştırın.`);
    if (kip === KIP_GUNCEL) uyarilar.push('--kip guncel verildi ama güncel katman (kalibrasyon-katmani-guncel.json) kadro tablosu taşımıyor: kadro 1 Temmuz başlangıç kadrosu eksi tarihli ayrılanlar olarak kuruldu.');
  }
  // PA önizlemesi: varsayılan (PA korunur) çalışmada, PA artırılsaydı ne olurdu (yalnız bilgi; dosyaya yazılmaz).
  let paOnizleme = null;
  if (!paSerbest && !_onizleme && paDokunma !== true) {
    const on = ayarHesapla({ dok, katman, secici, hedef, adimSiniri, paArtir: true, kip, denetim, yokSay, oyuncuSiniri, paySiniri, paArtisSiniri, _onizleme: true, isim, hedefKulupSecilen: hedefKulup });
    paOnizleme = { onbirFark: on.takim.onbirFark, paYukselenOyuncu: on.takim.paYukselenOyuncu, paArtisToplam: on.takim.paArtisToplam, ulasilanToplam: on.ulasma.ulasilanToplam, ulasilanOrt: on.ulasma.ulasilanOrt, tamam: on.ulasma.tamam };
  }
  return { isimDurumu: { etkin: isim.etkin, paketVar: isim.paketVar, metin: isim.durumMetni() }, kulup: { ad: kulupAdi(hedefKulup.ulke, hedefKulup.kulup.name), kurgusalAd: hedefKulup.kulup.name, ulke: hedefKulup.ulke, kademe: hedefKulup.kademe, anahtar: hedefKulup.anahtar }, hedef, oyuncular, takim, ligSirali, ayar, uyarilar, kadro, paOnizleme, ulasma, disi: adaylar.disi.map((d) => ({ ad: oyuncuAdi(d.o), neden: d.neden })) };
}

/** Hedefe ulaşılamadığında düz Türkçe açıklama: ulaşılan / hedef / neden ve kullanıcının seçenekleri (a: ulaşılan kadarla devam, b: iptal, c: isteğe bağlı --pa-artir). */
export function ulasmaMetni(u) {
  const parca = [];
  const n = u.nedenler;
  if (u.caPaDoluAdet > 0) parca.push(`${u.caPaDoluAdet}/${u.oyuncuSayisi} oyuncuda CA = PA (artış alanı yok${u.paSerbest ? '; PA artışı oyuncu başına sınırlıdır' : ': potansiyel korunur'})`);
  if (n.oyuncuSiniri > 0) parca.push(`${n.oyuncuSiniri} oyuncu oyuncu başı sınıra (+${u.oyuncuSiniri} CA; mutlak sınır ${u.mutlakSinir}, pay sınırı %${Math.round(u.paySiniri * 100)} = ${u.payTavani}) ulaştı`);
  if (n.paArtis > 0) parca.push(`${n.paArtis} oyuncu isteğe bağlı PA artışının oyuncu başı sınırına (+${u.paArtisSiniri} PA) ulaştı`);
  if (n.kapasite > 0) parca.push(`${n.kapasite} oyuncuda özellik/adım kapasitesi doldu`);
  const secenek = u.paSerbest ? '(a) ulaşılan kadarla devam ya da (b) iptal' : `(a) ulaşılan kadarla devam, (b) iptal ya da (c) isteğe bağlı --pa-artir (PA oyuncu başına en çok +${u.paArtisSiniri} artar; varsayılan HAYIR)`;
  return `Hedefin tamamına ulaşılamadı: ulaşılan +${virg(u.ulasilanOrt)} CA (toplam +${u.ulasilanToplam}) / hedef +${virg(u.hedefOrt)} CA (toplam +${u.hedefToplam}). Neden: ${parca.join('; ') || 'kapasite yetersiz'}. Artış yalnız ilk 11'e verilir (ilk 11 seçimi değişmez; yedeklerden alan açılmaz) ve oyuncu başına sınır aşılmaz. Seçenekler: ${secenek}.`;
}

function yasHesapla(dok, o) {
  return o.born ? (dok.startYear ?? 2026) - o.born : null;
}

// ---- dosya biçimi: birden çok kulüp birbirinden bağımsız ----------------------------------------------------------------------------------

/**
 * Dosyaya yeni kulüp ayarını işler: o kulübün önceki kayıtları (aynı kulüp yeniden hesaplanıyorsa) ÖNCE silinir, sonra yenisi eklenir; böylece
 * aynı komutu iki kez çalıştırmak artışı BİRİKTİRMEZ (idempotent) ve başka kulüplerin kayıtları aynen kalır.
 */
export function dosyayaIsle(mevcut, ayar, { tabanOzeti = 'yok' } = {}) {
  const d = mevcut && typeof mevcut === 'object' ? JSON.parse(JSON.stringify(mevcut)) : null;
  const dosya = d && d.tur === 'kulup-ayari' ? d : { surum: 1, tur: 'kulup-ayari', kaynak: AYAR_KAYNAK, kimlikKipi: 'sha256-16', baslangicYili: 2026, kulupler: {}, oyuncular: {} };
  dosya.kulupler ??= {};
  dosya.oyuncular ??= {};
  for (const h of dosya.kulupler[ayar.kulupAnahtari]?.oyuncular ?? []) delete dosya.oyuncular[h];
  for (const [h, v] of Object.entries(ayar.oyuncular)) dosya.oyuncular[h] = v;
  dosya.kulupler[ayar.kulupAnahtari] = { hedefCA: ayar.hedefCA, oyuncular: Object.keys(ayar.oyuncular).sort() };
  dosya.tabanOzeti = tabanOzeti;
  return kanonik(dosya);
}

/** Bir kulübün kayıtlarını dosyadan çıkarır; kalan kulüp yoksa null (dosya silinmeli). */
export function dosyadanCikar(mevcut, kulupAnahtariDegeri) {
  if (!mevcut || typeof mevcut !== 'object') return null;
  const d = JSON.parse(JSON.stringify(mevcut));
  for (const h of d.kulupler?.[kulupAnahtariDegeri]?.oyuncular ?? []) delete d.oyuncular[h];
  if (d.kulupler) delete d.kulupler[kulupAnahtariDegeri];
  return Object.keys(d.kulupler ?? {}).length === 0 ? null : kanonik(d);
}

/** Anahtar sırasını sabitler (aynı içerik = aynı bayt). */
function kanonik(d) {
  const sirala = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
  // `pa` (eski sürüm; artık UYGULANMAZ) olduğu gibi korunur (veri sessizce silinmez); `paArtisi` açık seçenekle üretilen PA artışıdır.
  const oy = Object.fromEntries(Object.keys(d.oyuncular).sort().map((h) => [h, { artis: sirala(d.oyuncular[h].artis), ...(d.oyuncular[h].paArtisi > 0 ? { paArtisi: d.oyuncular[h].paArtisi } : {}), ...(d.oyuncular[h].pa > 0 ? { pa: d.oyuncular[h].pa } : {}) }]));
  const ku = Object.fromEntries(Object.keys(d.kulupler).sort().map((k) => [k, d.kulupler[k]]));
  return { surum: d.surum, tur: d.tur, kaynak: d.kaynak, kimlikKipi: d.kimlikKipi, baslangicYili: d.baslangicYili, tabanOzeti: d.tabanOzeti, kulupler: ku, oyuncular: oy };
}

/** Bir katman dosyasının (varsa) içerik özeti: ayarın hangi kalibrasyon durumunun üstünde hesaplandığını anlamak için. */
export function katmanOzeti(env = process.env, kip = KIP_TEMMUZ) {
  const p = yol(yerelKlasoru(env), KATMAN_DOSYALARI[kip]);
  return existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16) : 'yok';
}

// ---- çıktılar: konsol, CSV, HTML -----------------------------------------------------------------------------------------------------------

const para = (v) => (v === null || v === undefined ? '—' : `${(v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} M€`);
const ucret = (v) => (v === null || v === undefined ? '—' : `${Math.round(v).toLocaleString('tr-TR')}`);
const virg = (v) => String(v).replace('.', ',');
const ekran = (v) => virg((v / 10).toFixed(1));
const engelAdi = (e) => (e === 'pa' ? 'PA sınırı' : e === 'pa-artis' ? 'PA artış sınırı' : 'özellik sınırı');

/** Kadro kapsamı bölümü (konsol): kim neden dışarıda, kim kullanıcı kararıyla dahil, kim katmandan geldi. Anahtar = `--ayrilisi-yok-say` değeri. */
function kadroMetni(r) {
  const k = r.kadro;
  const L = [];
  if (!k) return L;
  L.push(`KADRO KAPSAMI (güncel ve KALICI kadro; ${k.guncelKatman ? 'güncel katmana göre' : '1 Temmuz başlangıç kadrosu eksi tarihli ayrılanlar'}; başlangıç ${k.baslangicGunu}):`);
  const satir = (x) => `  ${x.anahtar} ${x.ad}: ${x.tarih} ${x.tur ?? ''} [${x.guven}${x.kaynak ? `, kaynak ${x.kaynak}` : ''}${x.celiskiler?.length ? `; çelişki ${x.celiskiler.join(', ')}` : ''}]`;
  if (k.ayrilacak.length) { L.push(`- yakinda-ayrilacak (kaynağı doğrulanmış tarihli ayrılış; güçlendirilmedi): ${k.ayrilacak.length}`); L.push(...k.ayrilacak.map(satir)); }
  if (k.dogrulanmadi.length) { L.push(`- ayrilis-dogrulanmadi (ayrılmış SAYILMADI ama güçlendirilmedi; dahil etmek için --ayrilisi-yok-say <anahtar,…>): ${k.dogrulanmadi.length}`); L.push(...k.dogrulanmadi.map(satir)); }
  if (k.yokSayilan.length) { L.push(`- ayrilisi-yok-sayildi (kullanıcı kararıyla güçlendirmeye dahil): ${k.yokSayilan.length}`); L.push(...k.yokSayilan.map(satir)); }
  if (k.gelen.length) L.push(`- güncel katmandan gelen (kalıcı/kiralık; ilk 11 adayı): ${k.gelen.map((x) => x.ad).join(', ')}`);
  if (k.gelisDogrulanmadi.length) L.push(`- gelis-dogrulanmadi (geliş kaydı çelişkili; eklenmedi): ${k.gelisDogrulanmadi.map((x) => x.ad).join(', ')}`);
  if (!k.ayrilacak.length && !k.dogrulanmadi.length && !k.yokSayilan.length) L.push('- tarihli ayrılışı olan aday yok.');
  return L;
}

export function ozetMetni(r) {
  const t = r.takim;
  const L = [];
  L.push(`Editör kulüp ayarı: ${r.kulup.ad} (${r.kulup.ulke}, kademe ${r.kulup.kademe}); hedef +${virg(r.hedef)} CA (ilk 11 ortalaması).`);
  L.push(`İlk 11 ortalama CA: ${virg(t.onbirOrtOnce)} → ${virg(t.onbirOrtSonra)} (fark +${virg(t.onbirFark)}); kadro ortalaması (güçlendirmeye uygun ${t.kadroAdayAdet} aday): ${virg(t.kadroOrtOnce)} → ${virg(t.kadroOrtSonra)}.`);
  L.push(`Ligdeki sıra (ilk 11 ortalamasına göre, ${t.ligKulupSayisi} kulüp; aynı kural herkese): ${t.ligSiraOnce}. → ${t.ligSiraSonra}. (lig ortalaması ${virg(t.ligOnbirOrtalamasi)}).`);
  if (r.ulasma) L.push(`HEDEF / ULAŞILAN: hedef +${virg(r.ulasma.hedefOrt)} CA (toplam +${r.ulasma.hedefToplam}) → ulaşılan +${virg(r.ulasma.ulasilanOrt)} CA (toplam +${r.ulasma.ulasilanToplam}); ${r.ulasma.tamam ? 'hedefe ULAŞILDI' : 'hedefe ULAŞILAMADI (neden ve seçenekler UYARI satırında)'}. Oyuncu başı sınır +${r.ulasma.oyuncuSiniri} CA${r.ulasma.paSerbest ? `, PA artışı en çok +${r.ulasma.paArtisSiniri}/oyuncu` : ''}; en çok pay ${Math.max(0, ...r.oyuncular.map((x) => x.kazanc))} CA (toplamın %${r.ulasma.ulasilanToplam > 0 ? Math.round((100 * Math.max(...r.oyuncular.map((x) => x.kazanc))) / r.ulasma.ulasilanToplam) : 0}'i).`);
  L.push('');
  L.push(...kadroMetni(r));
  L.push(t.paArtir ? `PA ARTIŞI (isteğe bağlı --pa-artir; ayrı sütun): ${t.paYukselenOyuncu} oyuncunun PA değeri toplam +${t.paArtisToplam} yükseltildi (yalnız CA ≤ PA için gereken kadar).` : `PA (potansiyel): DEĞİŞMEDİ (varsayılan; CA artışı PA'da durur).${r.paOnizleme ? ` Bilgi: PA artırılsaydı (--pa-artir) ilk 11 farkı +${virg(r.paOnizleme.onbirFark)} olurdu, ${r.paOnizleme.paYukselenOyuncu} oyuncunun PA'sı toplam +${r.paOnizleme.paArtisToplam} yükselirdi.` : ''}`);
  L.push('Yuva | Oyuncu | Mevki | CA önce → sonra | Özellikler (ekran ölçeği, önce → sonra) | Değer önce → sonra');
  for (const x of r.oyuncular) {
    const oz = x.ozellikler.map((a) => `${a.ad} ${ekran(a.once)}→${ekran(a.sonra)}`).join(', ') || '—';
    L.push(`${x.yuva} | ${x.ad} | ${x.mevki} | ${x.caOnce} → ${x.caSonra} (${x.kazanc >= 0 ? '+' : ''}${x.kazanc}${x.engel ? `; ${engelAdi(x.engel)}` : ''}) ${t.paArtir ? `PA ${Math.round(x.paOnce)} → ${Math.round(x.paSonra)}${x.paArtis > 0 ? ` (PA da +${x.paArtis} yükseltildi)` : ''}` : `PA ${Math.round(x.paOnce)} (değişmez)`} | ${oz} | ${para(x.degerOnce)} → ${para(x.degerSonra)}`);
  }
  L.push('');
  L.push(`İlk 11 piyasa değeri toplamı (ızgaradan): ${para(t.degerToplamOnce)} → ${para(t.degerToplamSonra)}. Tahmini (kaynaksız) ücret toplamı: ${ucret(t.ucretTahminiToplamOnce)} → ${ucret(t.ucretTahminiToplamSonra)}; kaynaklı ücretli oyuncu ${t.kaynakliUcretSayisi}: ücretleri DEĞİŞMEZ.`);
  L.push('Not: Tahmini ücret ve değer oyunda CA\'dan türer; dünya kurulurken yeniden hesaplanır (kulüp ücret bütçesine bağlı olduğundan takım arkadaşlarının tahmini ücreti de çok az oynayabilir).');
  L.push('Sportif etki (puan/sıralama beklentisi) ÖLÇÜLMEDİ: bu araç maç simülasyonu çalıştırmaz; yukarıdaki sıra yalnız ilk 11 CA ortalamasından gelir.');
  for (const u of r.uyarilar) L.push(`UYARI: ${u}`);
  return L.join('\n');
}

const csvAlan = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function csvMetni(r) {
  const satir = [['yuva', 'oyuncu', 'mevki', 'yas', 'pa', 'ca_once', 'ca_sonra', 'pa_once', 'pa_sonra', 'pa_artis', 'ozellikler', 'deger_once', 'deger_sonra', 'ucret_kaynakli', 'ucret_once', 'ucret_sonra', 'engel', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']]; // son üç sütun YALNIZ denetim içindir (eşleştirme kontrolü); ana ad sütunu `oyuncu`
  for (const x of r.oyuncular) {
    satir.push([x.yuva, x.ad, x.mevki, x.yas ?? '', x.pa, x.caOnce, x.caSonra, Math.round(x.paOnce), Math.round(x.paSonra), x.paArtis, x.ozellikler.map((a) => `${a.ad}:${a.once}>${a.sonra}`).join(' '), x.degerOnce ?? '', x.degerSonra ?? '', x.ucretKaynakli ? 'evet' : 'hayır', x.ucretOnce ?? '', x.ucretSonra ?? '', x.engel ?? '', x.kurgusalAd ?? '', x.anahtar, x.adGercek ? 'gercek' : 'kurgusal']);
  }
  return `\ufeff${satir.map((s) => s.map(csvAlan).join(';')).join('\r\n')}\r\n`;
}

const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Hedef / ulaşılan / neden bölümü (HTML): ulaşılamayan hedef GİZLENMEZ. */
function ulasmaHtml(r) {
  const u = r.ulasma;
  if (!u) return '';
  const enCok = Math.max(0, ...r.oyuncular.map((x) => x.kazanc));
  const govde = `<p><b>Hedef:</b> +${h(virg(u.hedefOrt))} CA (toplam +${u.hedefToplam}) · <b>Ulaşılan:</b> +${h(virg(u.ulasilanOrt))} CA (toplam +${u.ulasilanToplam}) · <b>Oyuncu başı sınır:</b> +${u.oyuncuSiniri} CA${u.paSerbest ? ` (PA artışı en çok +${u.paArtisSiniri}/oyuncu)` : ''} · <b>En çok pay:</b> ${enCok} CA${u.ulasilanToplam > 0 ? ` (toplamın %${Math.round((100 * enCok) / u.ulasilanToplam)}'i; sınır %${Math.round(u.paySiniri * 100)})` : ''} · CA = PA olan oyuncu: ${u.caPaDoluAdet}/${u.oyuncuSayisi}</p>`;
  return `<div class="uyari"><b>${u.tamam ? 'Hedefe ulaşıldı.' : 'HEDEFE ULAŞILAMADI.'}</b>${govde}${u.tamam ? '' : `<p>${h(ulasmaMetni(u))}</p>`}</div>`;
}

/** Kadro kapsamı bölümü (HTML): neden dışarıda kalanlar, kullanıcı kararıyla dahil edilenler, güncel katmandan gelenler. */
function kadroHtml(r) {
  const k = r.kadro;
  if (!k) return '';
  const satir = (x, etiket) => `<tr><td>${h(x.anahtar)}</td><td>${h(x.ad)}</td><td>${h(etiket)}</td><td>${h(x.tarih ?? '—')}</td><td>${h(x.tur ?? '—')}</td><td>${h(x.guven ?? '—')}${x.kaynak ? ` (${h(x.kaynak)})` : ''}</td><td>${h((x.celiskiler ?? []).join(', ') || '—')}</td></tr>`;
  const liste = [...k.ayrilacak.map((x) => satir(x, 'yakinda-ayrilacak')), ...k.dogrulanmadi.map((x) => satir(x, 'ayrilis-dogrulanmadi')), ...k.yokSayilan.map((x) => satir(x, 'ayrilisi-yok-sayildi (dahil)')), ...k.gelen.map((x) => satir({ ...x, tarih: null }, 'gelen (güncel katman)')), ...k.gelisDogrulanmadi.map((x) => satir(x, 'gelis-dogrulanmadi'))].join('');
  return `<h2>Kadro kapsamı: güncel ve KALICI kadro</h2><p>${k.guncelKatman ? 'Güncel katmana göre (gelenler dahil, başka kulübe yazılanlar düşer).' : `1 Temmuz başlangıç kadrosu (${h(k.baslangicGunu)}) eksi tarihli ayrılanlar.`} <b>yakinda-ayrilacak</b>: kaynağı doğrulanmış tarihli ayrılış, güçlendirilmedi. <b>ayrilis-dogrulanmadi</b>: tek-kaynak/çelişkili/eski-tarihli ayrılış; ayrılmış SAYILMADI ama güçlendirilmedi (dahil etmek için <code>--ayrilisi-yok-say &lt;anahtar&gt;</code>).</p>${liste ? `<table><thead><tr><th>Anahtar</th><th>Oyuncu</th><th>Durum</th><th>Tarih</th><th>Tür</th><th>Güven</th><th>Çelişki</th></tr></thead><tbody>${liste}</tbody></table>` : '<p>Tarihli ayrılışı olan aday yok.</p>'}`;
}

/** Kadro kapsamı CSV'si (yalnız ilk 11 dışı kalan ya da özel durumlu oyuncular). */
export function kadroCsvMetni(r) {
  const k = r.kadro;
  const satir = [['anahtar', 'oyuncu', 'durum', 'tarih', 'tur', 'guven', 'kaynak', 'celiskiler', 'kurgusal_ad']];
  if (k) {
    for (const [etiket, liste] of [['yakinda-ayrilacak', k.ayrilacak], ['ayrilis-dogrulanmadi', k.dogrulanmadi], ['ayrilisi-yok-sayildi', k.yokSayilan], ['gelis-dogrulanmadi', k.gelisDogrulanmadi], ['gelen-guncel-katman', k.gelen]]) {
      for (const x of liste) satir.push([x.anahtar, x.ad, etiket, x.tarih ?? '', x.tur ?? '', x.guven ?? '', x.kaynak ?? '', (x.celiskiler ?? []).join(' '), x.kurgusalAd ?? '']);
    }
  }
  return `\ufeff${satir.map((q) => q.map(csvAlan).join(';')).join('\r\n')}\r\n`;
}

export function htmlMetni(r) {
  const t = r.takim;
  const satir = r.oyuncular.map((x) => `<tr><td>${h(x.yuva)}</td><td>${h(x.ad)}</td><td>${h(x.mevki)}</td><td class="n">${x.caOnce} → ${x.caSonra} (+${x.kazanc})</td><td class="n">${t.paArtir ? `${Math.round(x.paOnce)} → ${Math.round(x.paSonra)}${x.paArtis > 0 ? ` (PA da +${x.paArtis} yükseltildi)` : ''}` : `${Math.round(x.paOnce)}`}</td><td>${h(x.ozellikler.map((a) => `${a.ad} ${ekran(a.once)}→${ekran(a.sonra)}`).join(', ') || '—')}</td><td class="n">${h(para(x.degerOnce))} → ${h(para(x.degerSonra))}</td><td class="n">${x.ucretKaynakli ? 'kaynaklı, değişmez' : `${h(ucret(x.ucretOncekiTahmin))} → ${h(ucret(x.ucretSonra))}`}</td><td>${h(x.engel ? engelAdi(x.engel) : '')}</td></tr>`).join('');
  const lig = r.ligSirali.map((x, i) => `<tr${x.biz ?? x.ad === r.kulup.ad ? ' class="biz"' : ''}><td class="n">${i + 1}</td><td>${h(x.ad)}</td><td class="n">${h(virg(x.ort))}</td></tr>`).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Editör kulüp ayarı</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;margin:16px;color:#1b1f24}table{border-collapse:collapse;width:100%;margin:8px 0}th,td{border-bottom:1px solid #d0d7de;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f3f5f7}.n{text-align:right;white-space:nowrap}.uyari{border:2px solid #9a6700;border-radius:6px;padding:8px 12px;margin:10px 0}tr.biz{background:#fff8c5}@media(prefers-color-scheme:dark){body{background:#0f1419;color:#e6edf3}th{background:#18202a}th,td{border-color:#2d3640}tr.biz{background:#3b3000}}</style></head><body>
<h1>Editör kulüp ayarı: ${h(r.kulup.ad)}</h1>
<p>Bu ayar API performans kalibrasyonundan AYRIDIR (kaynak: ${AYAR_KAYNAK}); yalnız bu kulübün ilk 11 oyuncusunun birkaç özelliğini küçük miktarda artırır. Maç motoru, hakem, sonuç, finans, itibar ve moral değişmez; gizli avantaj yoktur. Geri almak için kulup-ayari.json dosyasını silin (ya da <code>kulup-ayari --kaldir</code>).</p>
<div class="uyari"><b>İlk 11 ortalama CA:</b> ${h(virg(t.onbirOrtOnce))} → ${h(virg(t.onbirOrtSonra))} (+${h(virg(t.onbirFark))}; hedef +${h(virg(r.hedef))}). ${t.paArtir ? `PA ARTIŞI (isteğe bağlı seçenek): ${t.paYukselenOyuncu} oyuncuda toplam +${t.paArtisToplam} yükseltildi (yalnız gereken kadar).` : 'PA (potansiyel) DEĞİŞMEDİ (varsayılan).'} Kadro ortalaması (güçlendirmeye uygun ${t.kadroAdayAdet} aday): ${h(virg(t.kadroOrtOnce))} → ${h(virg(t.kadroOrtSonra))}. Ligdeki sıra (ilk 11 ortalamasına göre): <b>${t.ligSiraOnce}. → ${t.ligSiraSonra}.</b></div>
${ulasmaHtml(r)}
${kadroHtml(r)}
<h2>Oyuncu bazında</h2><table><thead><tr><th>Yuva</th><th>Oyuncu</th><th>Mevki</th><th class="n">CA</th><th class="n">${t.paArtir ? 'PA (isteğe bağlı artış)' : 'PA (değişmez)'}</th><th>Değişen özellikler (ekran ölçeği)</th><th class="n">Piyasa değeri (ızgara)</th><th class="n">Ücret</th><th>Sınır</th></tr></thead><tbody>${satir}</tbody></table>
<p>İlk 11 değer toplamı: ${h(para(t.degerToplamOnce))} → ${h(para(t.degerToplamSonra))}. Tahmini ücret toplamı: ${h(ucret(t.ucretTahminiToplamOnce))} → ${h(ucret(t.ucretTahminiToplamSonra))}; kaynaklı ücretli ${t.kaynakliUcretSayisi} oyuncunun ücreti değişmez. Değer ve tahmini ücret oyunda CA'dan türer; oyun kurulurken yeniden hesaplanır.</p>
<h2>Lig: ilk 11 CA ortalaması (aynı kural, ${t.ligKulupSayisi} kulüp; bu kulüp ayardan ÖNCEKİ değerle)</h2><table><thead><tr><th class="n">#</th><th>Kulüp</th><th class="n">Ortalama CA</th></tr></thead><tbody>${lig}</tbody></table>
<p class="uyari">Sportif etki (puan/sıralama beklentisi) ÖLÇÜLMEDİ: araç maç simülasyonu çalıştırmaz. Yukarıdaki sıra yalnız ilk 11 CA ortalamasından gelir.</p>
<p>${h(r.isimDurumu?.metin ?? '')}</p>
${r.uyarilar.length ? `<h2>Uyarılar</h2><ul>${r.uyarilar.map((u) => `<li>${h(u)}</li>`).join('')}</ul>` : ''}
</body></html>
`;
}

// ---- kalibrasyon katmanı: gerçek mi? ----------------------------------------------------------------------------------------------------

const KATMAN_NEDEN = {
  yok: 'yerel kalibrasyon katmanı dosyası yok',
  okunamadi: 'katman dosyası okunamadı ya da bozuk',
  tur: 'dosya bir kalibrasyon katmanı değil (tür/sürüm/kip uyuşmuyor)',
  kaynak: 'katmanın kaynağı gerçek API toplaması değil (sentetik/test ya da elle üretilmiş olabilir)',
  'sentetik-isaret': 'katman sentetik/test olarak işaretli',
  bos: 'katmanda hiç oyuncu kaydı yok (boş)',
  'ozet-uyusmuyor': 'katmanın özeti ile oyuncu kayıtları tutarsız (elle düzenlenmiş ya da yarım yazılmış olabilir)',
};

/**
 * Katmanın GERÇEK API toplamasından gelip gelmediği. Gerçek sayılması için hepsi gerekir: tür `kalibrasyon-katmani`, sürüm 1, kip dosyanın kipiyle uyumlu,
 * `kaynak` = `api-football (yerel toplama)` (içe aktarma `katmanUret` yazar), `kimlikKipi` sha256-16, `uretim` tarihi, `ozet.katmandakiOyuncu` > 0 ve
 * oyuncu kayıt sayısına eşit, ve sentetik/test işareti (`sentetik`/`test`/`ornek` alanı ya da kaynak adında bu sözcükler) yok.
 * Döner: { gercek, neden: null | anahtar, aciklama, oyuncuSayisi }.
 */
export function kalibrasyonDurumu(katman, kip = KIP_TEMMUZ) {
  const sonuc = (neden, oyuncuSayisi = 0) => ({ gercek: neden === null, neden, aciklama: neden === null ? 'gerçek API kalibrasyon katmanı' : KATMAN_NEDEN[neden], oyuncuSayisi });
  if (katman === null || katman === undefined) return sonuc('yok');
  if (typeof katman !== 'object' || Array.isArray(katman)) return sonuc('okunamadi');
  const oyuncular = katman.oyuncular && typeof katman.oyuncular === 'object' ? Object.keys(katman.oyuncular).length : 0;
  if (katman.tur !== 'kalibrasyon-katmani' || katman.surum !== KATMAN_SURUM || (katman.kip ?? KIP_TEMMUZ) !== kip) return sonuc('tur', oyuncular);
  const kaynak = String(katman.kaynak ?? '');
  if (katman.sentetik === true || katman.test === true || katman.ornek === true || /sentetik|test|ornek|örnek|uydurma/i.test(kaynak)) return sonuc('sentetik-isaret', oyuncular);
  if (kaynak !== KATMAN_KAYNAK || katman.kimlikKipi !== 'sha256-16' || typeof katman.uretim !== 'string' || katman.uretim === '') return sonuc('kaynak', oyuncular);
  if (oyuncular === 0) return sonuc('bos', 0);
  if (katman.ozet?.katmandakiOyuncu !== oyuncular) return sonuc('ozet-uyusmuyor', oyuncular);
  return sonuc(null, oyuncular);
}

/** Diskteki katman dosyasını (yalnız OKUR) değerlendirir; yazma ya da hesap yapmaz. */
export function kalibrasyonDurumuOku(env = process.env, kip = KIP_TEMMUZ) {
  const p = yol(yerelKlasoru(env), KATMAN_DOSYALARI[kip]);
  if (!existsSync(p)) return { ...kalibrasyonDurumu(null, kip), dosya: p };
  let k;
  try { k = JSON.parse(readFileSync(p, 'utf8')); } catch { return { ...kalibrasyonDurumu(undefined, kip), gercek: false, neden: 'okunamadi', aciklama: KATMAN_NEDEN.okunamadi, dosya: p }; }
  return { ...kalibrasyonDurumu(k, kip), dosya: p };
}

/** Uyarı metni (hesap ve yazımdan ÖNCE gösterilir). */
export function kalibrasyonUyariMetni(d, kip = KIP_TEMMUZ) {
  return [
    'UYARI: GERÇEK API KALİBRASYONU YOK.',
    `Katman (${kip}): ${d.aciklama}${d.dosya ? ` — ${d.dosya}` : ''}.`,
    'Kulüp ayarı, kalibre EDİLMEMİŞ oyun paketi değerlerinin üstüne hesaplanır; kalibrasyonu sonradan yaparsanız bu ayarı yeniden üretmeniz gerekir (menü 7 → 9 sonrası menü 14).',
    'Önerilen sıra: menü 7 (eşleştir + reytingle) ve menü 9 (paket + katman), sonra menü 14.',
  ].join('\n');
}

// ---- komut --------------------------------------------------------------------------------------------------------------------------------

const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));
/** Hedefe ulaşılamadığında üç yollu soru: D/E = ulaşılan kadarla devam (a), P = isteğe bağlı --pa-artir (c), diğer her yanıt = iptal (b; güvenli varsayılan). */
const secimAyir = (c) => (/^\s*[DdEeYy]/.test(String(c ?? '')) ? 'devam' : /^\s*[Pp]/.test(String(c ?? '')) ? 'pa-artir' : 'iptal');

/**
 * `kulup-ayari` komutu. `kaldir`: kulüp verilirse yalnız o kulübün kayıtları, verilmezse dosyanın tamamı silinir. `soru`: E/H sorusu (yoksa ve `evet` değilse yazmaz).
 * `kalibrasyonsuzOnay`: gerçek API katmanı olmadan devam etmek için ETKİLEŞİMSİZ onay (`--evet` bu soruyu GEÇMEZ). `kip`: KIP_TEMMUZ (başlangıç kadrosu) ya da KIP_GUNCEL (güncel kadro).
 * @returns {Promise<{durum:string, metin:string, yol?:string, sonuc?:object}>}
 */
export async function kulupAyari({ env = process.env, secici = null, hedef = HEDEF_VARSAYILAN, kaldir = false, evet = false, soru = null, kip = KIP_TEMMUZ, adimSiniri = ADIM_SINIRI, paArtir = false, paDokunma = false, yokSay = [], kalibrasyonsuzOnay = false, isimModu = undefined, isim: isimDis = null, takmaAd = null } = {}) {
  const isim = isimDis ?? isimCozucu({ env, mod: isimModu });
  const hedefYol = yol(yerelKlasoru(env), AYAR_DOSYASI);
  const mevcut = existsSync(hedefYol) ? jsonOku(hedefYol, null) : null;
  if (kaldir) {
    if (!existsSync(hedefYol)) return { durum: 'yok', metin: `Ayar dosyası yok (${hedefYol}); geri alınacak bir şey yok.` };
    let kalan = null;
    let ad = 'bütün kulüpler';
    if (secici) {
      const dok = jsonOku(yol(veriKlasoru(env), 'oyun-paketi.json'), null);
      if (!dok) throw new Error('oyun-paketi.json yok: kulüp adı çözülemedi (önce `api:paket`). Dosyanın tamamını kaldırmak için --kulup vermeyin.');
      const k = await kulupSecAsync(dok, secici, { isim, soru });
      ad = isim.kulup(k.ulke, k.kulup.name);
      if (!mevcut?.kulupler?.[k.anahtar]) return { durum: 'yok', metin: `${ad} için kayıtlı ayar yok.` };
      kalan = dosyadanCikar(mevcut, k.anahtar);
    }
    if (!evet) {
      if (!soru) throw new Error('Onay istenemedi; --evet verin.');
      if (!evetMi(await soru(`${ad} için editör ayarı kaldırılsın mı (E/H)? `))) return { durum: 'iptal', metin: 'İptal edildi; hiçbir şey değişmedi.' };
    }
    if (kalan) atomikYaz(hedefYol, JSON.stringify(kalan));
    else rmSync(hedefYol, { force: true });
    return { durum: 'kaldirildi', metin: `Kaldırıldı: ${ad}. ${kalan ? 'Diğer kulüplerin ayarı duruyor.' : 'Ayar dosyası silindi; oyun yeniden API kalibrasyonuyla (ayarsız) kurulur.'}`, yol: hedefYol };
  }
  if (!secici) throw new Error('Kulüp belirtilmedi: --kulup "<paket kulüp adı>".');
  // 0) KALİBRASYON UYARISI: hiçbir paket okuması, hesap ya da dosya yazımından ÖNCE. `--evet` bu soruyu geçmez; hayırsa hiçbir şey yazılmaz.
  const kal = kalibrasyonDurumuOku(env, kip);
  let kalibrasyonNotu = '';
  if (!kal.gercek) {
    const uyari = kalibrasyonUyariMetni(kal, kip);
    console.log(uyari);
    if (kalibrasyonsuzOnay) kalibrasyonNotu = '\nNot: gerçek API kalibrasyonu OLMADAN devam edildi (--kalibrasyonsuz-evet).';
    else if (!soru) throw new Error('Gerçek API kalibrasyonu yok ve onay istenemedi: etkileşimsiz çalıştırmada bu uyarıyı bilerek geçmek için --kalibrasyonsuz-evet verin (--evet bu uyarıyı GEÇMEZ).');
    else if (!evetMi(await soru('Gerçek API kalibrasyonu OLMADAN yine de devam edilsin mi (E/H)? '))) return { durum: 'iptal', metin: 'İptal edildi; hesap yapılmadı, hiçbir dosya yazılmadı.' };
    else kalibrasyonNotu = '\nNot: gerçek API kalibrasyonu OLMADAN devam edildi (kullanıcı onayıyla).';
  }
  const dok = jsonOku(yol(veriKlasoru(env), 'oyun-paketi.json'), null);
  if (!dok) throw new Error('oyun-paketi.json yok: önce `npm run api:paket` (menü 9 ya da paket komutu).');
  const katmanYolu = yol(yerelKlasoru(env), KATMAN_DOSYALARI[kip]);
  const katman = existsSync(katmanYolu) ? jsonOku(katmanYolu, null) : null;
  const denetim = jsonOku(yol(veriKlasoru(env), 'rapor', 'ayrilis-denetim.json'), null); // menü 16 (sorgusuz); yoksa yalnız paketin kendi tarihi
  // Kulüp seçimi (merkezi arama): belirsizse numaralı seçim; seçilen kulüp anahtarıyla hesap yapılır (başka kulüp sessizce seçilmez).
  const hedefKulupSecilen = await kulupSecAsync(dok, secici, { isim, soru });
  let takmaNotu = '';
  if (takmaAd) {
    const t = takmaAdKaydet(isim.klasor, takmaAd, hedefKulupSecilen.ulke, hedefKulupSecilen.kulup.name);
    takmaNotu = t.durum === 'yazildi' ? `\nTakma ad kaydedildi: "${String(takmaAd).trim()}" → ${isim.kulup(hedefKulupSecilen.ulke, hedefKulupSecilen.kulup.name)} (yerel dosya; Git dışı).` : t.durum === 'zaten' ? '\nTakma ad zaten kayıtlı.' : t.durum === 'cakisma' ? `\nUYARI: "${String(takmaAd).trim()}" takma adı başka bir kulübe bağlı; değiştirilmedi.` : '\nUYARI: takma ad geçersiz (1-40 karakter olmalı); kaydedilmedi.';
  }
  let paIste = paArtir;
  let r = ayarHesapla({ dok, katman, secici, hedef, adimSiniri, paArtir: paIste, paDokunma, kip, denetim, yokSay, isim, hedefKulupSecilen });
  const klasorRapor = yol(veriKlasoru(env), 'rapor');
  const metinYap = (sonuc) => {
    let m = ozetMetni(sonuc);
    if (paDokunma) m += '\nNot: --pa-dokunma artık varsayılan davranıştır (PA hiç değişmez); bayrak gereksiz.';
    // Eski sürümün ayar dosyasında `pa` (varsayılan PA artışı) alanı olabilir: artık UYGULANMAZ; sessizce bırakılmaz, kullanıcı uyarılır.
    const eskiPa = Object.values(mevcut?.oyuncular ?? {}).filter((x) => x && x.pa > 0).length;
    if (eskiPa > 0) m += `\nUYARI: Mevcut ayar dosyası ${eskiPa} oyuncu için ESKİ biçimde PA artışı (\`pa\`) içeriyor. Oyun artık bunu UYGULAMAZ (varsayılan: potansiyel korunur); o oyuncuların CA artışı PA'da durur. PA artışını istiyorsanız ilgili kulübü --pa-artir ile yeniden hesaplayın; istemiyorsanız yeniden hesaplamak (ya da dosyayı silmek) eski kayıtları temizler.`;
    m += katman ? `\nTaban: API kalibrasyon katmanı (${kip}) üzerine hesaplandı.` : `\nTaban: API kalibrasyon katmanı BULUNAMADI; döküm (paket) değerleri üzerine hesaplandı. Kalibrasyonu sonradan değiştirirseniz bu komutu yeniden çalıştırın.`;
    m += `\n${isim.durumMetni()}.`;
    m += `\nKadro kipi: ${kip === KIP_GUNCEL ? 'GÜNCEL kadro (bugünkü kadro; tarihli ayrılış/gelişler uygulanmış)' : 'BAŞLANGIÇ kadrosu (1 Temmuz başlangıç kariyeri)'}.`;
    return m + kalibrasyonNotu;
  };
  let metin = metinYap(r) + takmaNotu;
  const eski = mevcut?.tabanOzeti;
  const yeniOzet = katmanOzeti(env, kip);
  const eskiNot = mevcut?.kulupler && eski && eski !== yeniOzet ? '\nUYARI: Diğer kulüplerin ayarı farklı bir kalibrasyon durumunda hesaplanmıştı; onları da yeniden çalıştırın.' : '';
  metin += eskiNot;
  if (!evet) {
    if (!soru) throw new Error('Onay istenemedi; --evet verin.');
    console.log(metin);
    // Hedefe ulaşılamadıysa: (a) ulaşılan kadarla devam, (b) iptal, (c) isteğe bağlı --pa-artir (oyuncu başına PA sınırıyla; varsayılan HAYIR) → yeniden hesap.
    for (let tur = 0; !r.ulasma.tamam && tur < 2; tur++) {
      const sec = secimAyir(await soru(`Hedefe ulaşılamadı (ulaşılan +${virg(r.ulasma.ulasilanOrt)} / hedef +${virg(r.ulasma.hedefOrt)} CA). D = ulaşılan kadarla devam, İ = iptal${paIste ? '' : `, P = PA da artırılsın (oyuncu başına en çok +${r.ulasma.paArtisSiniri} PA)`} [D/İ${paIste ? '' : '/P'}; varsayılan İ]: `));
      if (sec === 'iptal') return { durum: 'iptal', metin: 'İptal edildi; hiçbir dosya yazılmadı.', sonuc: r };
      if (sec === 'devam' || paIste) break;
      paIste = true;
      r = ayarHesapla({ dok, katman, secici, hedef, adimSiniri, paArtir: true, paDokunma, kip, denetim, yokSay, isim, hedefKulupSecilen });
      metin = metinYap(r) + takmaNotu + eskiNot;
      console.log(metin);
    }
    if (!evetMi(await soru('Ayar dosyası yazılsın mı (E/H)? '))) return { durum: 'iptal', metin: 'İptal edildi; hiçbir dosya yazılmadı.', sonuc: r };
    metin = '';
  } else metin += !r.ulasma.tamam ? '\nNot: --evet ile hedefe ULAŞILAMAYAN sonuç (a: ulaşılan kadarla devam) kabul edildi; ayrıntı yukarıdaki UYARI satırında ve HTML raporunda.' : '';
  const yeni = dosyayaIsle(mevcut, r.ayar, { tabanOzeti: yeniOzet });
  atomikYaz(hedefYol, JSON.stringify(yeni));
  atomikYaz(yol(klasorRapor, 'kulup-ayari.html'), htmlMetni(r));
  atomikYaz(yol(klasorRapor, 'kulup-ayari.csv'), csvMetni(r));
  atomikYaz(yol(klasorRapor, 'kulup-ayari-kadro.csv'), kadroCsvMetni(r));
  return { durum: 'yazildi', metin: `${metin}${metin ? '\n' : ''}Yazıldı: ${hedefYol}\nRapor: ${yol(klasorRapor, 'kulup-ayari.html')}, kulup-ayari.csv ve kulup-ayari-kadro.csv\nOyunda: yerel katman açıkken (VITE_YEREL_KATMAN=1, npm run dev) YENİ bir oyun kurun. Geri almak: kulup-ayari --kaldir.`, yol: hedefYol, sonuc: r };
}

// ---- doğrudan komut satırı (Windows menüsü bunu kullanır; `cli.mjs kulup-ayari` de aynı işlevi çağırır) -------------------------------------

function bayrakAyir(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const sonraki = argv[i + 1];
    if (sonraki !== undefined && !sonraki.startsWith('--')) { o[a.slice(2)] = sonraki; i++; } else o[a.slice(2)] = true;
  }
  return o;
}

/** `--kip`: başlangıç | temmuz (1 Temmuz başlangıç kadrosu) ya da guncel (bugünkü kadro). Bilinmeyen değer hata verir (sessizce varsayılana düşmez). */
export { kipCoz }; // ortak çözücü katman-oku.mjs içindedir (cli.mjs ve raporlar da kullanır)

export async function komutSatiri(argv, env = process.env) {
  const o = bayrakAyir(argv);
  const kip = kipCoz(o.kip);
  // `--kalibrasyon-denetle`: yalnız OKUR; durumu yazar. Çıkış kodu 0 = gerçek katman, 10 = yok/boş/sentetik (menü bunu E/H sormak için kullanır).
  if (o['kalibrasyon-denetle'] === true) {
    const d = kalibrasyonDurumuOku(env, kip);
    console.log(d.gercek ? `Kalibrasyon katmanı (${kip}): gerçek, ${d.oyuncuSayisi} oyuncu.` : kalibrasyonUyariMetni(d, kip));
    return d.gercek ? 0 : 10;
  }
  const kos = await import('./kosu.mjs');
  const hedef = typeof o.hedef === 'string' ? Number(o.hedef.replace(',', '.')) : undefined;
  const yokSay = typeof o['ayrilisi-yok-say'] === 'string' ? o['ayrilisi-yok-say'].split(/[,\s]+/).filter(Boolean) : [];
  const r = await kulupAyari({ env, secici: typeof o.kulup === 'string' ? o.kulup : null, hedef, kaldir: o.kaldir === true, paArtir: o['pa-artir'] === true, paDokunma: o['pa-dokunma'] === true, yokSay, evet: o.evet === true, kalibrasyonsuzOnay: o['kalibrasyonsuz-evet'] === true, soru: kos.terminalSoru(), kip, isimModu: typeof o.isim === 'string' ? o.isim : undefined, takmaAd: typeof o['takma-ad-kaydet'] === 'string' ? o['takma-ad-kaydet'] : null });
  console.log(r.metin);
  return ['yazildi', 'kaldirildi', 'yok', 'iptal'].includes(r.durum) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolvePath(process.argv[1])).href) {
  komutSatiri(process.argv.slice(2)).then((k) => { process.exitCode = k; }, (e) => { console.error(`Hata: ${e.message}`); process.exitCode = 1; });
}
