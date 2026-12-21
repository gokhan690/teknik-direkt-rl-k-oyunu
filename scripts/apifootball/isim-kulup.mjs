// `isim` için kulüp kabul ölçütü ve "zayıf kanıt" incelemesi. SORGU ATMAZ, dosya okumaz (saf işlevler); ad benzerliği işlevi çağıran tarafından verilir.
//
// NEDEN İKİ ÖLÇÜT VAR: eşleştirme aşamasının "doğrulandı" kararı iki farklı yolla verilir:
//   (1) eski lig doğrulaması (`dogrula.mjs`, kaynak `ligler.json`): ad benzerliği ≥ 0,80 (ya da şehir + açık fark) VE kulüp, doğrulanmış ligin takım listesinde;
//   (2) kimlik tablosu (`kimlik.mjs`): ad ≥ 0,80 + en az bir BAĞIMSIZ onay (şehir, kuruluş yılı, kadro örtüşmesi, ≥ 2 sezon lig geçmişi).
// Eski doğrulamadan taşınan bir kayıtta bağımsız onay hiç hesaplanmamış ya da diskteki veriyle bulunamamış olabilir: kayıt "doğrulandı" ama onay listesi boştur.
// Gerçek isim, kullanıcıya görünen bir iddiadır; bu yüzden onaysız kayıt KENDİLİĞİNDEN kabul edilmez. Ek kanıt yalnız aşağıdaki YAPISAL ölçütlerin HEPSİ sağlanırsa
// ("lig-baglami" onayı) kabul edilir: doğrulanmış ve yüksek örtüşmeli lig, kulübün o ligin takım listesinde olması, ülke/kademe uyumu, ad ≥ 0,80, açık fark ve ÇELİŞKİ yok.
// Hiçbiri yanlış eşleşmeyle başarı oranını yükseltmek için gevşetilmez; sağlanamayan her ölçüt kapalı bir kodla raporlanır.
//
// V8.2 (O) YENİ BAĞIMSIZ KANIT SINIFI 'kadro-kanitli': kimlik tablosundaki `kanit.kadro` (squads verisi) boşken bile, YEREL oyuncu havuzundan (eşleştirmenin kullandığı oyuncu ↔ takım ilişkisi)
// kulübün kadro örtüşmesi hesaplanır (`kadroOrtusmesiSay`; eslestir.mjs'in kulüp örtüşmesiyle aynı ölçüt: soyad ≥ 0,7, kesin tarih çelişkisi yok, skor ≥ 0,7). Yalnız DOĞUM KANITLI
// (kesin tarih ya da doğum yılı tam uyumlu) çiftler sayılır ve bir API oyuncusu en çok bir oyun oyuncusuna sayılır. Kabul eşiği kimlik.mjs `KIMLIK_ESIK.kadroKesin` ile AYNIDIR
// (eşleşen ≥ 8, oran ≥ 0,4, ad ≥ 0,3; yeni/düşük eşik YOKTUR). Ülke uyumu şarttır; ülke/kuruluş/kadro çelişkisi kesin ret kalır; şehir çelişkisi YALNIZ şehir eşdeğerliği
// (sehir-esdeger.mjs) 'farkli' çıkarsa çelişkidir (exonim / il ⊃ ilçe çelişki değildir). Sınıf: 'kadro-kanitli'.
//   basitleştirildi: kimlik.mjs `kadroKesin.rakipOrani` (rakip takımın kadro oranı ≤ yarısı) burada hesaplanmaz; yerine "bir API takımı tek kulübe" kuralı (isim-paketi.mjs takimSahibi) geçerlidir.

import { sehirCelisiyorMu, sehirKarar } from './sehir-esdeger.mjs';

/** Eksik/çelişen kanıt kodları (kapalı küme; belgelenir). */
export const KULUP_AYRINTI_KODLARI = [
  // eksik bağımsız kanıt (bilgi) ve kabul kodu
  'lig-baglami', 'kadro-kanitli',
  'sehir-verisi-yok', 'sehir-dusuk', 'kurulus-verisi-yok', 'kadro-verisi-yok', 'kadro-ortusmesi-az', 'kadro-kesin-esik-alti', 'kadro-ulke-dogrulanamadi', 'gecmis-lig-verisi-yok', 'gecmis-lig-yetersiz', 'kanit-hesaplanmamis',
  // lig bağlamı ölçütleri (herhangi biri sağlanmazsa kulüp YAZILMAZ)
  'lig-kimligi-yok', 'lig-kaydi-yok', 'lig-dogrulanmadi', 'lig-orani-dusuk', 'kademe-uyumsuz', 'ulke-uyumsuz', 'lig-listesinde-yok', 'takim-kaydi-yok', 'ad-dusuk', 'fark-yetersiz',
  // çelişki (kesin ret)
  'ulke-celiski', 'sehir-celiski', 'kurulus-celiski', 'kadro-celiski',
];

const SEHIR_CELISKI = 0.5; // iki şehir adı bundan da az benziyorsa çelişki (şehir verisi iki tarafta da varken)
const AD_ESIGI = 0.8; // kimlik tablosu ve lig doğrulamasındaki `adGuclu` / `kulupKabul` ile aynı
const FARK_ESIGI = 0.15; // lig doğrulamasındaki `ESIK.fark` ile aynı
const LIG_ORAN = 0.75; // lig doğrulamasındaki `ESIK.ligDogrulandi` ile aynı

/** Kayıtta saklı kanıt özetinden eksik bağımsız kanıt kodları (yalnız bilgi amaçlı; karar yapısal ölçütlerle verilir). */
export function eksikKanitKodlari(kanit) {
  const k = kanit ?? null;
  if (!k || typeof k !== 'object' || (k.ad === undefined && k.sehir === undefined && k.kadro === undefined)) return ['kanit-hesaplanmamis'];
  const o = [];
  if (k.sehir === null || k.sehir === undefined) o.push('sehir-verisi-yok');
  else if (k.sehir < 0.85) o.push('sehir-dusuk');
  if (k.kurulus === null || k.kurulus === undefined) o.push('kurulus-verisi-yok');
  if (k.kadro === null || k.kadro === undefined) o.push('kadro-verisi-yok');
  else if (k.kadro.eslesen < 5 || k.kadro.oran < 0.25) o.push('kadro-ortusmesi-az');
  if (k.gecmisLig === null || k.gecmisLig === undefined) o.push('gecmis-lig-verisi-yok');
  else if (k.gecmisLig.sezon < 2 || k.gecmisLig.kademeUyumu !== true) o.push('gecmis-lig-yetersiz');
  return o;
}

/**
 * 'kadro-kanitli' kabul eşiği: kimlik.mjs `KIMLIK_ESIK.kadroKesin` (eşleşen ≥ 8, oran ≥ 0,4, ad ≥ 0,3) ile AYNI değerler (testte eşitlik doğrulanır; yeni/düşük eşik YOK).
 * Burada kopyalanmasının nedeni: kimlik.mjs → eslestir.mjs → isim-paketi.mjs → bu modül içe aktarma döngüsünü önlemek.
 */
export const KADRO_KESIN_ESIK = { eslesen: 8, oran: 0.4, enAzAd: 0.3 };
/** Yerel havuz örtüşmesinde bir çiftin sayılması için en az soyad ve toplam skor (eslestir.mjs kulüp örtüşmesiyle aynı). */
export const KADRO_CIFT_ESIK = { soyad: 0.7, skor: 0.7, dogum: 0.9 };

/**
 * Kulübün kadro örtüşmesini YEREL oyuncu havuzundan sayar (SAF; oyuncu skoru dışarıdan verilir: eslestir.mjs `oyuncuSkoru`).
 * Sayılan çift: soyad ≥ 0,7, kesin tarih çelişkisi YOK, skor ≥ 0,7 VE doğum kanıtı (kesin tarih uyumu ya da yıl tam uyumu: `parca.dogum` ≥ 0,9; yalnız yaştan türetilen yaklaşık yıl SAYILMAZ).
 * Bir API oyuncusu en çok bir oyun oyuncusuna sayılır (en iyi skorlu çiftten başlanır).
 * @param oyuncular oyun kulübünün oyuncuları (dökümdeki `players`)
 * @param havuz API takımının yerel oyuncu havuzu
 * @param skorla (oyuncu, apiOyuncu) → eslestir.mjs `oyuncuSkoru` sonucu { skor, soyad, parca:{dogum}, kesinTarihCeliski }
 * @returns {{ eslesen:number, oran:number, paketOyuncu:number, apiOyuncu:number, dogumKanitliEslesen:number }|null} havuz ya da oyuncu yoksa null (kanıt YOK)
 */
export function kadroOrtusmesiSay(oyuncular, havuz, skorla) {
  if (!Array.isArray(oyuncular) || oyuncular.length === 0 || !Array.isArray(havuz) || havuz.length === 0) return null;
  const ciftler = [];
  oyuncular.forEach((g, gi) => {
    for (const a of havuz) {
      const o = skorla(g, a);
      if (!(o.soyad >= KADRO_CIFT_ESIK.soyad) || o.kesinTarihCeliski || !(o.skor >= KADRO_CIFT_ESIK.skor)) continue;
      if (!(typeof o.parca?.dogum === 'number' && o.parca.dogum >= KADRO_CIFT_ESIK.dogum)) continue;
      ciftler.push({ gi, id: a.id, skor: o.skor });
    }
  });
  ciftler.sort((x, y) => y.skor - x.skor || x.gi - y.gi || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const gKullanilan = new Set();
  const aKullanilan = new Set();
  for (const c of ciftler) {
    if (gKullanilan.has(c.gi) || aKullanilan.has(c.id)) continue;
    gKullanilan.add(c.gi);
    aKullanilan.add(c.id);
  }
  const eslesen = gKullanilan.size;
  return { eslesen, oran: Number((eslesen / oyuncular.length).toFixed(3)), paketOyuncu: oyuncular.length, apiOyuncu: havuz.length, dogumKanitliEslesen: eslesen };
}

/**
 * Bir kulübün isim paketine KABUL ölçütü.
 * @param girdi { kayit: kimlik tablosu kaydı, kod: oyun ülke kodu, kademe, paketAd, ligKayit: ligler.json'daki ilgili lig | null, takim: {ad}|null, ligTakimlari: Map(sezon → Set(takım)) | null,
 *                takimAdi: (takım kimliği) → API takım adı | null, benzerlik: (paketAd, apiAd) → 0..1,
 *                kadro: kadroOrtusmesiSay sonucu | null (yerel havuz; yoksa 'kadro-kanitli' yolu kapalı),
 *                ulkeUyumu: true | false | null (API takımının ülkesi / doğrulanmış lig ülkesi oyun ülkesiyle uyuyor mu; false ya da null → 'kadro-kanitli' yolu kapalı),
 *                sehirBilgi: { paket, api } | null (şehir eşdeğerliği; verilmezse eski kural: kayıttaki ham benzerlik < 0,5 çelişkidir) }
 * @returns { kabul: boolean, sinif: 'onayli' | 'kadro-kanitli' | 'lig-baglami' | 'zayif', ayrinti: string[] (rapor), ret: string[] (kabulü engelleyen kodlar), eksik: string[] (eksik bağımsız kanıt kodları),
 *            sehir: şehir kararı | null, kadro: kullanılan kadro kanıtı | null }
 */
export function kulupKabulOlcutu({ kayit, kod, kademe, paketAd, ligKayit, takim, ligTakimlari, takimAdi, benzerlik, kadro = null, ulkeUyumu = null, sehirBilgi = null }) {
  const onay = kayit.onaylar ?? [];
  if (kayit.kaynak !== 'ligler.json' || onay.length > 0) return { kabul: true, sinif: 'onayli', ayrinti: [], ret: [], eksik: [], sehir: null, kadro: null };
  const k = kayit.kanit ?? {};
  let ayrinti = eksikKanitKodlari(kayit.kanit);
  // Yerel havuzdan kadro örtüşmesi VARSA "kadro verisi yok" yanlış rapordur: kod kaldırılır, gerçek durum yazılır.
  if (kadro) {
    ayrinti = ayrinti.filter((x) => x !== 'kadro-verisi-yok' && x !== 'kadro-ortusmesi-az' && x !== 'kanit-hesaplanmamis');
    const esikAlti = kadro.eslesen < KADRO_KESIN_ESIK.eslesen || kadro.oran < KADRO_KESIN_ESIK.oran;
    if (kadro.eslesen < 5 || kadro.oran < 0.25) ayrinti.push('kadro-ortusmesi-az');
    else if (esikAlti) ayrinti.push('kadro-kesin-esik-alti');
    if (eksikKanitKodlari(kayit.kanit).includes('kanit-hesaplanmamis')) ayrinti.push('kanit-hesaplanmamis');
  }
  const eksik = [...ayrinti];
  const ret = [];
  const celiski = [];
  // Çelişki: kayıtta saklı bağımsız kanıt açıkça ters ise kesin ret.
  if (k.ulke === 0) celiski.push('ulke-celiski'); // (ülke uyumsuzluğu yalnız 'kadro-kanitli' yolunu kapatır; lig bağlamı kuralı değişmez: Galler takımı İngiliz liginde olabilir)
  const sehirK = sehirBilgi ? sehirKarar(sehirBilgi.paket, sehirBilgi.api, kod) : null;
  if (sehirK) { if (sehirCelisiyorMu(sehirK, typeof k.sehir === 'number' ? k.sehir : null)) celiski.push('sehir-celiski'); }
  else if (typeof k.sehir === 'number' && k.sehir < SEHIR_CELISKI) celiski.push('sehir-celiski');
  if (k.kurulus === 0) celiski.push('kurulus-celiski');
  if (k.kadro && k.kadro.paketOyuncu >= 8 && k.kadro.apiOyuncu >= 15 && k.kadro.eslesen === 0) celiski.push('kadro-celiski');
  // (yerel havuz örtüşmesi 0 olması ÇELİŞKİ SAYILMAZ: doğum kanıtı olmayan oyuncular sayılmadığından bu, eskiden kabul edilmiş kulübü yeni bir ret nedeniyle düşürürdü)
  ret.push(...[...new Set(celiski)]);
  const adDegeri = typeof k.ad === 'number' ? k.ad : (takim ? benzerlik(paketAd, takim.ad ?? '') : null);

  // --- Yol 1: lig bağlamı ---
  if (!kayit.ligId) ret.push('lig-kimligi-yok');
  else if (!ligKayit) ret.push('lig-kaydi-yok');
  else {
    if (ligKayit.durum !== 'dogrulandi') ret.push('lig-dogrulanmadi');
    else if (!(typeof ligKayit.oran === 'number' && ligKayit.oran >= LIG_ORAN)) ret.push('lig-orani-dusuk');
    if (Number(ligKayit.kademe) !== Number(kademe)) ret.push('kademe-uyumsuz');
    if (ligKayit.kod !== kod) ret.push('ulke-uyumsuz');
  }
  if (!takim) ret.push('takim-kaydi-yok');
  else {
    if (!ligTakimlari || ![...ligTakimlari.values()].some((s) => s.has(kayit.apiTakimId))) ret.push('lig-listesinde-yok');
    const ad = typeof k.ad === 'number' ? k.ad : benzerlik(paketAd, takim.ad ?? '');
    if (!(ad >= AD_ESIGI)) ret.push('ad-dusuk');
    // Açık fark: takımın bulunduğu lig listelerindeki en yakın BAŞKA takım, seçilen takımdan en az FARK kadar uzak olmalı.
    if (ligTakimlari && takimAdi) {
      let en = 0;
      for (const set of ligTakimlari.values()) {
        if (!set.has(kayit.apiTakimId)) continue;
        for (const id of set) if (id !== kayit.apiTakimId) en = Math.max(en, benzerlik(paketAd, takimAdi(id) ?? ''));
      }
      if (ad - en < FARK_ESIGI) ret.push('fark-yetersiz');
    }
  }
  if (ret.length === 0) return { kabul: true, sinif: 'lig-baglami', ayrinti: ['lig-baglami', ...ayrinti], ret: [], eksik, sehir: sehirK, kadro };
  // --- Yol 2: 'kadro-kanitli' (bağımsız kadro örtüşmesi; lig doğrulamasından BAĞIMSIZ; önceden lig bağlamıyla kabul edilen kulübün sınıfı değişmez, bu yol yalnız onun kabul EDEMEDİKLERİ içindir) ---
  let kadroYolu = false;
  if (kadro && celiski.length === 0) {
    const yeter = kadro.eslesen >= KADRO_KESIN_ESIK.eslesen && kadro.oran >= KADRO_KESIN_ESIK.oran;
    if (yeter && ulkeUyumu === true && typeof adDegeri === 'number' && adDegeri >= KADRO_KESIN_ESIK.enAzAd) kadroYolu = true;
    else if (yeter && ulkeUyumu !== true) ayrinti.push(ulkeUyumu === false ? 'ulke-uyumsuz' : 'kadro-ulke-dogrulanamadi');
  }
  if (kadroYolu) return { kabul: true, sinif: 'kadro-kanitli', ayrinti: ['kadro-kanitli', ...ayrinti], ret: [], eksik, sehir: sehirK, kadro };
  return { kabul: false, sinif: 'zayif', ayrinti: [...ret, ...ayrinti], ret, eksik, sehir: sehirK, kadro };
}

// --- tanı (yerel CSV; SORGU YOK): kulübün neden pakete girmediği ve çözmek için gerekenler ---

/**
 * Kullanıcı onayı kanıtı yükseltir mi: kimlik tablosunda `kaynak: 'elle'` + `kilitli` kayıt (kulupler-elle.json ya da menü 12/13 ile kullanıcının KENDİ verdiği takım kimliği)
 * bağımsız onay yerine geçer ve `kulupKabulOlcutu` onu AYNEN kabul eder (`sinif: 'onayli'`). Otomatik eşleştirmenin ya da eski lig doğrulamasının önerisi ONAY SAYILMAZ;
 * o kayıtlar yalnız bağımsız onayla ya da yukarıdaki yapısal lig bağlamıyla kabul edilir.
 */
export const kullaniciOnayliMi = (kayit) => kayit?.kaynak === 'elle' && kayit?.kilitli === true && kayit?.durum === 'dogrulandi' && Number.isInteger(kayit?.apiTakimId);

const ELLE_YOL = 'elle onay: menü 12 (inceleme dosyası) → kulüp adayını kontrol edip menü 13 (içe aktar); sorgu gerekmez, yanlış eşleşme riskini kullanıcı üstlenir';

/** Kulübün neden kodundan (birincil neden + ayrıntı kodları) çözüm yolu ve TAHMİNİ ek sorgu sayısı. @returns { gereken: string[], sorgu: number, sorguUc: string[], sorgusuz: string } */
export function kulupCozumPlani({ neden, ret = [], eksik = [], apiTakimId = null, ligId = null, takimKaydiVar = true }) {
  const gereken = [];
  const uc = [];
  let sorgu = 0;
  const ekle = (metin, n, nokta) => { if (uc.includes(nokta)) return; gereken.push(metin); uc.push(nokta); sorgu += n; }; // aynı uç nokta bir kez sayılır
  let sorgusuz = ELLE_YOL;
  if (neden === 'zayif-kanit') {
    if (ret.includes('takim-kaydi-yok') || !takimKaydiVar) ekle('takım kaydı (ad) diskte yok', 1, `teams?id=${apiTakimId ?? '<takım>'}`);
    if (ret.includes('lig-listesinde-yok')) ekle('takım, doğrulanmış ligin diskteki takım listesinde görünmüyor', 1, `teams?league=${ligId ?? '<lig>'}&season=<yıl>`);
    if (ret.includes('lig-kimligi-yok') || ret.includes('lig-kaydi-yok')) { gereken.push('lig kaydı yok: menü 2/7 ile kimlik tablosunu sorgusuz yenileyin'); uc.push('(sorgu yok)'); }
    if (ret.includes('lig-dogrulanmadi') || ret.includes('lig-orani-dusuk')) { gereken.push('lig doğrulaması yetersiz: menü 2 (lig doğrulama), gerekirse elle onay'); uc.push('(sorgu yok)'); }
    for (const k of ['kademe-uyumsuz', 'ulke-uyumsuz', 'ad-dusuk', 'fark-yetersiz']) if (ret.includes(k)) { gereken.push(`${k}: ad/kademe/ülke kanıtı yetmiyor; yalnız kullanıcı onayı çözer`); uc.push('(sorgu yok)'); }
    for (const k of ['ulke-celiski', 'sehir-celiski', 'kurulus-celiski', 'kadro-celiski']) if (ret.includes(k)) { gereken.push(`${k}: bağımsız kanıt eşleşmeyi çürütüyor; yeniden eşleştirme/elle inceleme`); uc.push('(sorgu yok)'); sorgusuz = 'çelişki var: elle onay önerilmez; önce menü 12 ile adayı ve çelişen kanıtı inceleyin'; }
    // Bağımsız onay tamamlama (kanıtı güçlendirir; sonra menü 2/7 kanıtı yeniden hesaplar ve kulüp otomatik "onaylı" olur).
    if (eksik.includes('kadro-verisi-yok')) ekle('kadro kanıtı: takımın oyuncu listesi diskte yok', 1, `players/squads?team=${apiTakimId ?? '<takım>'}`);
    if (eksik.includes('sehir-verisi-yok') || eksik.includes('kurulus-verisi-yok')) ekle('şehir/kuruluş kanıtı: takım kaydı (şehir, kuruluş yılı) diskte yok', 1, `teams?id=${apiTakimId ?? '<takım>'}`);
  } else if (neden === 'ad-yok') ekle('takım adı diskte yok', 1, `teams?id=${apiTakimId ?? '<takım>'}`);
  else if (neden === 'ad-gecersiz-ya-da-uzun') { gereken.push('API adı geçersiz ya da motor sınırını (60) aşıyor; sorguyla çözülmez (ad kırpılmaz)'); uc.push('(sorgu yok)'); sorgusuz = 'çözüm yok (ad kırpılmaz); kulüp kurgusal adıyla kalır'; }
  else if (neden === 'kimlik-tablosunda-yok') { gereken.push('kulüp kimlik tablosunda yok: menü 2/7 ile tabloyu sorgusuz yenileyin'); uc.push('(sorgu yok)'); sorgusuz = 'menü 2 (tabloyu yeniler)'; }
  else if (neden === 'ayni-takim-birden-cok-kulupte' || neden === 'anahtar-cakismasi') { gereken.push('iki kulüp aynı API takımına/aynı ad anahtarına düşüyor; elle ayırın'); uc.push('(sorgu yok)'); }
  else if (neden === 'supheli' || neden === 'eslesmedi') { gereken.push('eşleşme doğrulanmadı: menü 12/13 ile elle ya da yeni sorgu planı (menü 2)'); uc.push('(sorgu yok)'); }
  else if (neden === 'sinir-asildi') { gereken.push('paket kulüp sınırı aşıldı'); uc.push('(sorgu yok)'); sorgusuz = 'çözüm yok (motor sınırı)'; }
  if (gereken.length === 0) { gereken.push('bilinmeyen neden'); uc.push('(sorgu yok)'); }
  return { gereken, sorgu, sorguUc: uc, sorgusuz };
}
