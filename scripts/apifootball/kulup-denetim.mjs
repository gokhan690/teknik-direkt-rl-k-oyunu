// V8.3 (B): KULÜP EŞLEŞME DENETİMİ (bütün kimlik tablosu, SORGUSUZ) ve ONAYLI DÜZELTME (`kulup-duzelt`, menü 23).
//
// NEDEN: kimlik tablosu kulübü ad benzerliğiyle (ortak bir şehir sözcüğü yüzünden) yanlış bir API takımına bağlamış olabilir; kulüp "doğrulandı" sayıldığı için bugüne kadar hiçbir yerde
// sorgulanmıyordu. Belirti: kulübün paket oyuncularının çoğu bağlı takımda değil BAŞKA bir takımda görünür. Bu modül her kulüp için şu sorunun sayısını verir:
// "doğum tarihi TAM olan paket oyuncularının (aynı doğum tarihli, soyadı benzeyen) API adayları hangi takımlarda oynuyor?"
//   - Her paket oyuncusu bir takıma EN FAZLA 1 oy verir (adayın `takimlar` kümesindeki her takım için; aynı oyuncunun birden çok adayı olsa bile).
//   - `bagliOy`: bağlı takımın oyu. `enIyiAlternatif`: bağlı takım dışında en çok oyu alan takım (eşitlikte aynı ülkeden olan, sonra küçük kimlik; ülkesi BİLİNEN başka bir ülkeye ait
//     takım ve milli takım alternatif olamaz; ülkesi bilinmeyen takım alternatif olabilir ama `alternatifUlkeBilinmiyor` işaretlenir).
//   - Sınıf `supheli` ⇔ alternatif oy ≥ 8 VE alternatif oy / doğum-tam paket oyuncusu ≥ 0,4 VE alternatif oy ≥ 2 × max(1, bağlı oy). İlk iki sayı `KADRO_KESIN_ESIK`'tir (8 / 0,4; isim-kulup.mjs
//     ile aynı, kopyalanmadı); eşik GEVŞETİLMEZ. Soyad ölçütü: `max(adSkoru(g,a).soyad, adSkoru(g,{name}).soyad) ≥ ESIK.adSoyad` (eslestir.mjs).
//   - Ek bilgi sınıfı `dusuk-eslesme`: esleme.json'da bu kulübün eşleşen / paket oyuncusu oranı < 0,5 (şüpheli değilse).
//   - `veri-az`: doğum-tam oyuncu sayısı alternatif eşiğinin (8) altında; alternatif bu kadar oy alamayacağı için karar verilemez (sınıf yok sayılır, düzeltme önerilmez).
//   basitleştirildi: payda "doğum-tam paket oyuncusu" = doğum yılı + gün-ay'ı olan bütün paket oyuncuları (aday bulunamayanlar dahil); yalnız adayı olanlar değil. Bu oranı düşürür (temkinli).
// KİMLİK TABLOSU yalnız (a) kullanıcının yazılı onayıyla (`DUZELT <takım kimliği>`) ya da (b) V8.3 BETA "kanıtlı otomatik düzeltme" (`kulupOtoDuzelt`, aşağıda; çok sıkı koşulların HEPSİ sağlanırsa) değişir.
// Denetim hiçbir dosyaya yazmaz; sorgu atmaz.

import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Depo } from './depo.mjs';
import { ESIK, adSkoru, apiYukle } from './eslestir.mjs';
import { KADRO_KESIN_ESIK, kullaniciOnayliMi } from './isim-kulup.mjs';
import { kulupAnahtari } from './isim-paketi.mjs';
import { ELLE_DOSYA } from './kulup-inceleme.mjs';
import { elleAtamalar, korpusKur, paketKulupleri, tabloYolu } from './kimlik.mjs';
import { adTemizle, csvYaz, jsonOkuBom } from './metin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { ULKE_ADI, ulkeSade } from './ulkeler.mjs';

/** Denetim eşikleri: ilk ikisi KADRO_KESIN_ESIK'ten (kopya değil), 2 katı kuralı ve düşük eşleşme sınırı bu modüle ait. */
export const DENETIM_ESIK = { altOy: KADRO_KESIN_ESIK.eslesen, altOran: KADRO_KESIN_ESIK.oran, kat: 2, dusukEslesme: 0.5 };
export const DENETIM_CSV = 'org/kulup-denetim.csv';

const oran = (a, b) => (b > 0 ? Number((a / b).toFixed(3)) : null);

/** API takımlarının {ad, ulke, ulusal} dizini: `api.takimlar` + (varsa) kimlik korpusu (teams / squads kayıtları). */
export function takimBilgiKur(api, korpus = null) {
  const m = new Map();
  for (const t of api?.takimlar ?? []) if (!m.has(t.takimId)) m.set(t.takimId, { ad: t.ad ?? '', ulke: t.ulke ?? null, ulusal: false });
  if (korpus) {
    for (const [id, t] of korpus.takimlar ?? []) {
      const o = m.get(id) ?? { ad: '', ulke: null, ulusal: false };
      m.set(id, { ad: o.ad || t.ad || '', ulke: t.ulke ?? o.ulke, ulusal: t.ulusal === true || o.ulusal });
    }
    for (const [id, k] of korpus.kadrolar ?? []) if (!m.has(id)) m.set(id, { ad: k.ad ?? '', ulke: null, ulusal: false });
  }
  return m;
}

const soyadPuani = (g, a) => Math.max(adSkoru(g, a).soyad, adSkoru(g, { name: a.name }).soyad);

/**
 * Saf denetim.
 * @param kulupler `kimlik.mjs paketKulupleri` çıktısı ({ anahtar, kod, ulkeAdi, kademe, ad, oyuncular })
 * @param tablo kimlik tablosu ({ kulupler: { anahtar: kayıt } })
 * @param api `eslestir.mjs apiYukle` çıktısı
 * @param eslesme esleme.json içeriği ({ oyuncular: [{ oyunKimlik }] }) ya da null
 * @param takimBilgi `takimBilgiKur` sonucu (verilmezse `api.takimlar`'dan kurulur)
 * @returns { satirlar: [...], ozet: { incelenen, supheli, dusukEslesme, veriAz, bagliDegil } } (satırlar kulüp sırasında; `oylar` Map(takım → oy) düzeltme kanıtı içindir)
 */
export function kulupDenetimi({ kulupler, tablo, api, eslesme = null, takimBilgi = null }) {
  const bilgi = takimBilgi ?? takimBilgiKur(api);
  const havuz = new Map(); // doğum tarihi → API oyuncuları
  for (const a of api?.oyuncular ?? []) if (a.birthDate) { if (!havuz.has(a.birthDate)) havuz.set(a.birthDate, []); havuz.get(a.birthDate).push(a); }
  const eslesenKimlik = eslesme && Array.isArray(eslesme.oyuncular) ? new Set(eslesme.oyuncular.map((o) => o.oyunKimlik)) : null;
  const satirlar = [];
  const ozet = { incelenen: 0, supheli: 0, dusukEslesme: 0, veriAz: 0, bagliDegil: 0 };
  for (const k of kulupler) {
    const kayit = tablo?.kulupler?.[k.anahtar] ?? null;
    const ulkeAdi = k.ulkeAdi ?? ULKE_ADI[k.kod] ?? '';
    const bagli = kayit?.durum === 'dogrulandi' && Number.isInteger(kayit?.apiTakimId) ? kayit.apiTakimId : null;
    const oyuncular = k.oyuncular ?? [];
    const eslesen = eslesenKimlik ? oyuncular.filter((g) => eslesenKimlik.has(g.key)).length : null;
    const satir = {
      anahtar: k.anahtar, ozet: kulupAnahtari(k.kod, k.ad), ulke: k.kod, kademe: k.kademe, ad: k.ad,
      bagliTakimId: bagli, bagliTakimAd: bagli === null ? '' : (bilgi.get(bagli)?.ad || kayit?.apiAd || ''), kaynak: kayit?.kaynak ?? '', kilitli: kayit?.kilitli === true,
      paketOyuncu: oyuncular.length, dogumTamOyuncu: 0, eslesen, eslesmeOrani: eslesen === null ? null : oran(eslesen, oyuncular.length),
      bagliOy: 0, alternatifTakimId: null, alternatifTakimAd: '', alternatifOy: 0, alternatifUlkeBilinmiyor: false, sinif: 'tamam', oneri: '', oylar: new Map(),
    };
    satirlar.push(satir);
    if (bagli === null) { satir.sinif = 'bagli-degil'; ozet.bagliDegil += 1; continue; }
    ozet.incelenen += 1;
    const oy = satir.oylar;
    for (const g of oyuncular) {
      if (!g.born || !g.bd) continue;
      satir.dogumTamOyuncu += 1;
      const takimlar = new Set();
      for (const a of havuz.get(`${g.born}-${g.bd}`) ?? []) {
        if (!(soyadPuani(g, a) >= ESIK.adSoyad)) continue;
        for (const t of a.takimlar ?? []) takimlar.add(t);
      }
      for (const t of takimlar) oy.set(t, (oy.get(t) ?? 0) + 1);
    }
    satir.bagliOy = oy.get(bagli) ?? 0;
    // En iyi alternatif: en çok oy; eşitlikte aynı ülkeden olan; sonra küçük kimlik.
    const aday = [];
    for (const [id, say] of oy) {
      if (id === bagli) continue;
      const b = bilgi.get(id);
      if (b?.ulusal) continue;
      const ayniUlke = Boolean(b?.ulke) && ulkeSade(b.ulke) === ulkeSade(ulkeAdi);
      if (b?.ulke && !ayniUlke) continue; // ülkesi BİLİNEN başka ülke: bu kulübün takımı olamaz
      aday.push({ id, say, ayniUlke, bilinmiyor: !b?.ulke });
    }
    aday.sort((x, y) => y.say - x.say || Number(y.ayniUlke) - Number(x.ayniUlke) || x.id - y.id);
    const en = aday[0] ?? null;
    if (en) Object.assign(satir, { alternatifTakimId: en.id, alternatifTakimAd: bilgi.get(en.id)?.ad ?? '', alternatifOy: en.say, alternatifUlkeBilinmiyor: en.bilinmiyor });
    const dusuk = satir.eslesmeOrani !== null && satir.eslesmeOrani < DENETIM_ESIK.dusukEslesme;
    const supheli = en !== null && en.say >= DENETIM_ESIK.altOy && en.say / Math.max(1, satir.dogumTamOyuncu) >= DENETIM_ESIK.altOran && en.say >= DENETIM_ESIK.kat * Math.max(1, satir.bagliOy);
    if (supheli) {
      satir.sinif = 'supheli';
      satir.oneri = `menü 23 ya da: kulup-duzelt "${k.anahtar}" ${en.id}${en.bilinmiyor ? ' (önerilen takımın ülkesi bilinmiyor; önce kontrol edin)' : ''}`;
      ozet.supheli += 1;
    } else if (dusuk) satir.sinif = 'dusuk-eslesme';
    else if (satir.dogumTamOyuncu < DENETIM_ESIK.altOy) { satir.sinif = 'veri-az'; ozet.veriAz += 1; }
    if (dusuk) ozet.dusukEslesme += 1;
  }
  return { satirlar, ozet };
}

const SINIF_SIRA = { supheli: 0, 'dusuk-eslesme': 1, tamam: 2, 'veri-az': 3, 'bagli-degil': 4 };

/** Şüpheliler üstte (alternatif oyu çok olan önce), sonra düşük eşleşme, sonra kalanlar (anahtar sırası). */
export function denetimSirala(satirlar) {
  return [...satirlar].sort((a, b) => (SINIF_SIRA[a.sinif] ?? 9) - (SINIF_SIRA[b.sinif] ?? 9) || b.alternatifOy - a.alternatifOy || (a.anahtar < b.anahtar ? -1 : a.anahtar > b.anahtar ? 1 : 0));
}

export const DENETIM_BASLIK = ['kulup_dokum_anahtari', 'kulup_ozeti', 'ulke', 'kademe', 'kurgusal_ad', 'bagli_takim_id', 'bagli_takim_adi', 'eslesme_kaynagi', 'kilitli', 'paket_oyuncusu', 'dogum_tam_oyuncu', 'eslesen_oyuncu', 'eslesme_orani', 'bagli_oy', 'alternatif_takim_id', 'alternatif_takim_adi', 'alternatif_oy', 'alternatif_ulke_bilinmiyor', 'sinif', 'oneri'];

/** `org/kulup-denetim.csv` içeriği (GERÇEK API takım adı içerir). */
export function denetimCsv(satirlar) {
  const E = (b) => (b ? 'evet' : 'hayir');
  return csvYaz([DENETIM_BASLIK, ...denetimSirala(satirlar).map((s) => [s.anahtar, s.ozet, s.ulke, s.kademe, s.ad, s.bagliTakimId ?? '', s.bagliTakimAd, s.kaynak, E(s.kilitli), s.paketOyuncu, s.dogumTamOyuncu, s.eslesen ?? '', s.eslesmeOrani ?? '', s.bagliOy, s.alternatifTakimId ?? '', s.alternatifTakimAd, s.alternatifOy, E(s.alternatifUlkeBilinmiyor), s.sinif, s.oneri])]);
}

/** `org-ozet.md` için bölüm satırları. */
export function denetimOzetSatirlari(o) {
  const L = ['', '## Kulüp eşleşme denetimi (bütün kimlik tablosu; sorgusuz, hiçbir kayıt değişmedi)'];
  L.push(`- incelenen kulüp: ${o.incelenen}; ŞÜPHELİ (kadro başka bir takımda görünüyor): ${o.supheli}; düşük eşleşme oranı (< ${DENETIM_ESIK.dusukEslesme}): ${o.dusukEslesme}; veri az (karar verilemedi): ${o.veriAz}; bağlı takımı olmayan: ${o.bagliDegil}.`);
  L.push(`- kural: alternatif takım oyu ≥ ${DENETIM_ESIK.altOy}, ≥ %${DENETIM_ESIK.altOran * 100} doğum-tam oyuncu ve bağlı takımın ${DENETIM_ESIK.kat} katı (eşik değişmedi). Ayrıntı: org/kulup-denetim.csv; düzeltme yalnız yazılı onayla: menü 23 (kulup-duzelt).`);
  return L;
}

// ---------------- girdileri yükle (yazmaz) ----------------

/** Denetim ve düzeltme girdilerini diskten yükler. Paket / tablo / veri yoksa hata fırlatır (Türkçe). */
export function denetimGirdisiYukle({ env = process.env } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok) throw new Error('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı).');
  const tablo = jsonOku(tabloYolu(klasor), null);
  if (!tablo?.kulupler) throw new Error('kimlik-tablosu.json bulunamadı (önce menü 2 ya da 7).');
  const depo = new Depo(klasor);
  const api = apiYukle(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
  const korpus = korpusKur(depo, depo.ligler());
  const kulupler = paketKulupleri(dok, null);
  const eslesme = jsonOku(yol(klasor, 'esleme.json'), null);
  const takimBilgi = takimBilgiKur(api, korpus);
  return { env, klasor, dok, tablo, depo, api, korpus, kulupler, eslesme, takimBilgi, denetim: kulupDenetimi({ kulupler, tablo, api, eslesme, takimBilgi }) };
}

// ---------------- onaylı düzeltme ----------------

const pad = (n) => String(n).padStart(2, '0');
/** Yedek dosya adı eki: YYYYMMDD-HHMMSS (yerel saat). */
export function zamanEki(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/** Takımın en yeni sezondaki ligi (kimlik.mjs `sonLig` ile aynı mantık; o iç işlev dışa aktarılmadığı için burada yeniden yazıldı). */
function sonLigKimligi(t, ulkeAdi) {
  const uygun = (t?.uyelik ?? []).filter((u) => !u.ulke || ulkeSade(u.ulke) === ulkeSade(ulkeAdi));
  uygun.sort((a, b) => b.sezon - a.sezon);
  return uygun[0]?.lig ?? null;
}

/**
 * Düzeltme isteğini doğrular (yazmaz).
 * @returns { hata: string } ya da { kulup, kayit, eski:{apiTakimId, apiAd}, yeni:{apiTakimId, apiAd, ulke}, satir, uyarilar: string[], kanit: { bagliOy, alternatifOy, dogumTamOyuncu } }
 */
export function kulupDuzeltDogrula(girdi, anahtar, takimIdHam) {
  const { tablo, kulupler, api, korpus, takimBilgi, denetim, klasor } = girdi;
  const kulup = kulupler.find((k) => k.anahtar === anahtar);
  if (!kulup) return { hata: `anahtar paket kulüpleri arasında yok: ${anahtar}` };
  if (!/^\d+$/.test(String(takimIdHam).trim()) || Number(takimIdHam) <= 0) return { hata: `takım kimliği geçersiz: "${takimIdHam}" (pozitif tam sayı olmalı)` };
  const id = Number(takimIdHam);
  const kayit = tablo.kulupler[anahtar];
  if (!kayit) return { hata: 'kulüp kimlik tablosunda yok (önce menü 2 ya da 7)' };
  if (kayit.apiTakimId === id && kayit.durum === 'dogrulandi') return { hata: `#${id} zaten bu kulübün bağlı takımı (yeni kimlik eskisinden farklı olmalı)` };
  const b = takimBilgi.get(id);
  const oyuncudaVar = (api?.oyuncular ?? []).some((a) => (a.takimlar ?? []).includes(id));
  const yerelde = Boolean(b) || Boolean(korpus?.takimlar?.has(id)) || Boolean(korpus?.kadrolar?.has(id)) || oyuncudaVar;
  if (!yerelde) return { hata: `#${id} yerel veride yok (teams / squads / oyuncu istatistiği); önce veri indirilmeli (bu komut sorgu atmaz)` };
  if (b?.ulusal) return { hata: `#${id} bir milli takım` };
  const ulkeAdi = kulup.ulkeAdi ?? ULKE_ADI[kulup.kod] ?? '';
  if (b?.ulke && ulkeSade(b.ulke) !== ulkeSade(ulkeAdi)) return { hata: `#${id} takımının ülkesi (${b.ulke}) kulüp ülkesiyle (${ulkeAdi}) çelişiyor` };
  for (const [a, k] of Object.entries(tablo.kulupler)) {
    if (a !== anahtar && k.durum === 'dogrulandi' && k.apiTakimId === id) return { hata: `#${id} zaten başka bir kulübe ait (${kulupAnahtari(k.ulkeKodu ?? a.split('|')[0], k.paketKulup ?? a)})` };
  }
  const elle = jsonOkuBom(yol(klasor, ELLE_DOSYA), {}) ?? {};
  for (const [a, v] of Object.entries(elle)) {
    if (v === id && a !== anahtar && a !== kulup.ad) return { hata: `#${id} ${ELLE_DOSYA} içinde başka bir kulübe verilmiş (${a})` };
  }
  // eslesmeyen-kulupler.csv içindeki `elle_takim_id`, elle JSON'unun ÜSTÜNE yazar (kimlik.mjs elleAtamalar): bu kulüp için başka bir değer varsa düzeltme sessizce geri alınırdı.
  const birlesik = elleAtamalar(klasor).get(anahtar) ?? elleAtamalar(klasor).get(kulup.ad);
  const jsonDeger = Number.isInteger(elle[anahtar]) ? elle[anahtar] : (Number.isInteger(elle[kulup.ad]) ? elle[kulup.ad] : undefined);
  if (birlesik !== undefined && birlesik !== jsonDeger && birlesik !== id) return { hata: `eslesmeyen-kulupler.csv içinde bu kulüp için elle_takim_id=${birlesik} var ve ${ELLE_DOSYA} dosyasının üstüne yazar; önce o satırı boşaltın` };
  const satir = denetim.satirlar.find((s) => s.anahtar === anahtar) ?? null;
  const uyarilar = [];
  if (!satir || satir.sinif !== 'supheli') uyarilar.push('denetimde şüpheli değil: bu kulüp için kadro denetimi yanlış bağlantı göstermiyor; yalnız kendi kanıtınıza güvenerek devam edin');
  else if (satir.alternatifTakimId !== id) uyarilar.push(`denetimin önerdiği takım #${satir.alternatifTakimId}; siz #${id} seçtiniz`);
  if (!b?.ulke) uyarilar.push(`#${id} takımının ülkesi yerel veride bilinmiyor (ülke çelişkisi denetlenemedi)`);
  const yeniAd = b?.ad ? (adTemizle(b.ad) ?? b.ad) : '';
  return {
    kulup, kayit, satir, uyarilar,
    eski: { apiTakimId: kayit.apiTakimId ?? null, apiAd: kayit.apiAd ?? null },
    yeni: { apiTakimId: id, apiAd: yeniAd || null, ulke: b?.ulke ?? null },
    kanit: { bagliOy: satir?.bagliOy ?? 0, alternatifOy: satir?.oylar?.get(id) ?? 0, dogumTamOyuncu: satir?.dogumTamOyuncu ?? 0 },
  };
}

/** Kullanıcıya gösterilen kanıt özeti (yazmaz). */
export function kanitOzeti(d) {
  const s = d.satir;
  const L = [`Kulüp: ${d.kulup.ad} [${d.kulup.anahtar}]`];
  L.push(`  şimdiki bağlantı : ${d.eski.apiTakimId === null ? '(yok)' : `#${d.eski.apiTakimId} ${d.eski.apiAd ?? ''}`.trim()}${s ? ` — kadro oyu ${s.bagliOy}` : ''}`);
  L.push(`  yeni bağlantı    : #${d.yeni.apiTakimId} ${d.yeni.apiAd ?? '(ad yok)'}${d.yeni.ulke ? ` (${d.yeni.ulke})` : ''} — kadro oyu ${d.kanit.alternatifOy}`);
  if (s) L.push(`  paket oyuncusu ${s.paketOyuncu}, doğum tarihi tam ${s.dogumTamOyuncu}, eşleşen ${s.eslesen ?? '?'}${s.eslesmeOrani === null ? '' : ` (%${Math.round(s.eslesmeOrani * 100)})`}`);
  for (const u of d.uyarilar) L.push(`  UYARI: ${u}`);
  return L.join('\n');
}

const girintiBul = (metin) => { const m = /^\uFEFF?\{\r?\n( +)/.exec(metin); return m ? m[1].length : 0; };

/** Kimlik tablosunu biçimiyle (BOM, girinti, son satır sonu) okur: yazarken aynı biçim korunur. */
function tabloBicimliOku(tYol) {
  const ham = readFileSync(tYol, 'utf8');
  const bom = ham.charCodeAt(0) === 0xfeff ? '\uFEFF' : '';
  const metin = bom ? ham.slice(1) : ham;
  return { tablo: JSON.parse(metin), bom, girinti: girintiBul(metin), sonSatir: /\n$/.test(metin) ? '\n' : '' };
}
function tabloBicimliYaz(tYol, { tablo, bom, girinti, sonSatir }) {
  atomikYaz(tYol, `${bom}${girinti > 0 ? JSON.stringify(tablo, null, girinti) : JSON.stringify(tablo)}${sonSatir}`);
}

/**
 * ONAYLANMIŞ düzeltmeyi yazar. Sıra: yedekler → kulupler-elle.json → kimlik tablosu (ikisi de atomik). Yalnız bu kulübün kaydı değişir; tablodaki diğer kayıtlar
 * (ve dosya biçimi: girinti, BOM, son satır sonu) aynen korunur.
 * @returns { elleYedek: string|null, tabloYedek: string, kayit }
 */
export function kulupDuzeltYaz(girdi, d, { simdi = Date.now } = {}) {
  const { klasor, korpus } = girdi;
  const elleYol = yol(klasor, ELLE_DOSYA);
  const tYol = tabloYolu(klasor);
  const tabloYedek = `kimlik-tablosu.onceki-${zamanEki(simdi())}.json`;
  copyFileSync(tYol, yol(klasor, tabloYedek));
  let elleYedek = null;
  if (existsSync(elleYol)) { copyFileSync(elleYol, yol(klasor, 'kulupler-elle.onceki.json')); elleYedek = 'kulupler-elle.onceki.json'; }
  const elle = { ...(jsonOkuBom(elleYol, {}) ?? {}), [d.kulup.anahtar]: d.yeni.apiTakimId };
  atomikYaz(elleYol, `${JSON.stringify(elle, null, 2)}\n`);
  const bicim = tabloBicimliOku(tYol);
  const { tablo } = bicim;
  const kayit = tablo.kulupler[d.kulup.anahtar];
  const t = korpus?.takimlar?.get(d.yeni.apiTakimId) ?? null;
  const yeni = {
    ...kayit,
    apiTakimId: d.yeni.apiTakimId, apiAd: d.yeni.apiAd, ligId: sonLigKimligi(t, d.kulup.ulkeAdi ?? ULKE_ADI[d.kulup.kod]) ?? null,
    durum: 'dogrulandi', kaynak: 'elle', kilitli: true, neden: 'elle-duzeltme', toplam: 1, adaylar: [], onaylar: [],
    onceki: { apiTakimId: d.eski.apiTakimId, apiAd: d.eski.apiAd },
    kanit: { elle: true, denetim: { ...d.kanit } },
  };
  tablo.kulupler[d.kulup.anahtar] = yeni;
  tabloBicimliYaz(tYol, bicim);
  return { elleYedek, tabloYedek, kayit: yeni };
}

export const SONRAKI_ADIM = 'Sonraki adım: menü 7 (eşleştirme), menü 9 (katman + isim), menü 21 (TANI). Sorgu gönderilmedi.';

/** Şüphelileri numaralı gösterir. */
export function supheliListesiMetni(satirlar) {
  const L = [`Denetimde ŞÜPHELİ çıkan kulüp: ${satirlar.length}`];
  satirlar.forEach((s, i) => {
    L.push(`${i + 1}) ${s.ad} [${s.anahtar}]`);
    L.push(`     bağlı takım: #${s.bagliTakimId} ${s.bagliTakimAd} — kadro oyu ${s.bagliOy}/${s.dogumTamOyuncu}`);
    L.push(`     önerilen   : #${s.alternatifTakimId} ${s.alternatifTakimAd || '(ad yok)'} — kadro oyu ${s.alternatifOy}/${s.dogumTamOyuncu}${s.alternatifUlkeBilinmiyor ? ' (ülkesi bilinmiyor)' : ''}; eşleşme ${s.eslesmeOrani === null ? '?' : `%${Math.round(s.eslesmeOrani * 100)}`}`);
  });
  return L.join('\n');
}

/**
 * `kulup-duzelt` komutu.
 * @param girdi `denetimGirdisiYukle` sonucu (testler hazır verir; verilmezse diskten yüklenir)
 * @param anahtar,takimId ikisi de verilirse doğrudan düzeltme; verilmezse şüpheli listesi + numara sorusu
 * @param evet true ise yazılı onay sorusu sorulmaz (komut satırında kullanıcı kendisi yazdı)
 * @param soru (metin) → Promise<string>; yoksa onay istenemez ve HİÇBİR dosya yazılmaz
 * @returns { durum: 'yazildi' | 'iptal' | 'bos' | 'red' | 'etkilesimsiz', ... }
 */
export async function kulupDuzeltKomutu({ env = process.env, girdi = null, anahtar = null, takimId = null, evet = false, soru = null, log = () => {}, simdi = Date.now } = {}) {
  const g = girdi ?? denetimGirdisiYukle({ env });
  let secilenAnahtar = anahtar;
  let secilenId = takimId;
  if (secilenAnahtar === null || secilenAnahtar === undefined || secilenId === null || secilenId === undefined) {
    const supheli = denetimSirala(g.denetim.satirlar).filter((s) => s.sinif === 'supheli');
    if (supheli.length === 0) {
      log('Denetimde şüpheli kulüp yok; hiçbir dosya değiştirilmedi. (Elle düzeltmek için: kulup-duzelt "<kulüp anahtarı>" <takım kimliği>)');
      return { durum: 'bos', supheli: 0 };
    }
    log(supheliListesiMetni(supheli));
    if (!soru) { log('Onay istenemedi (etkileşimsiz); hiçbir dosya yazılmadı.'); return { durum: 'etkilesimsiz', supheli: supheli.length }; }
    const cevap = String(await soru('\nDüzeltilecek kulübün numarası (boş = çık): ')).trim();
    if (cevap === '') { log('Çıkıldı; hiçbir dosya değiştirilmedi.'); return { durum: 'iptal' }; }
    const s = /^\d+$/.test(cevap) ? supheli[Number(cevap) - 1] : undefined;
    if (!s) { log(`Geçersiz numara "${cevap}"; hiçbir dosya değiştirilmedi.`); return { durum: 'iptal' }; }
    secilenAnahtar = s.anahtar;
    secilenId = s.alternatifTakimId;
  }
  const d = kulupDuzeltDogrula(g, secilenAnahtar, secilenId);
  if (d.hata) { log(`RED: ${d.hata}. Hiçbir dosya değiştirilmedi.`); return { durum: 'red', neden: d.hata }; }
  log(kanitOzeti(d));
  if (!evet) {
    if (!soru) { log('Onay istenemedi (etkileşimsiz); hiçbir dosya yazılmadı.'); return { durum: 'etkilesimsiz', ...d }; }
    const beklenen = `DUZELT ${d.yeni.apiTakimId}`;
    const cevap = String(await soru(`\nOnaylamak için TAM OLARAK "${beklenen}" yazın (başka her girdi iptal eder): `)).trim();
    if (cevap !== beklenen) { log('Onay metni eşleşmedi; iptal edildi, hiçbir dosya değiştirilmedi.'); return { durum: 'iptal', ...d }; }
  }
  const y = kulupDuzeltYaz(g, d, { simdi });
  log(`Kulüp düzeltildi: ${d.kulup.ad} → #${d.yeni.apiTakimId} ${d.yeni.apiAd ?? ''}`.trim());
  log(`Yedekler: ${y.elleYedek ?? '(elle dosyası yoktu)'} ve ${y.tabloYedek} (veri klasöründe). Diğer kulüp kayıtları değişmedi.`);
  log(SONRAKI_ADIM);
  return { durum: 'yazildi', ...d, ...y };
}

// ---------------- V8.3 BETA: kanıtlı OTOMATİK düzeltme (sorgusuz) ----------------
//
// Yalnız aşağıdaki koşulların HEPSİ sağlanırsa (yanlış eşleştirme yapılmaz; şüphede yalnız raporlanır):
//   sınıf `supheli`; alternatif oy ≥ 8; alternatif oy ≥ kulübün doğum-tarihi-tam paket oyuncularının 0,5'i; alternatif oy ≥ 3 × max(1, bağlı takım oyu);
//   alternatif takımın ülkesi BİLİNİYOR ve kulübün ülkesiyle AYNI; milli takım değil; alternatif takım kimliği tabloda BAŞKA hiçbir kulübe bağlı değil (ve aynı çalıştırmada başka bir
//   kulübe verilmedi); kulübün mevcut kaydı `elle` / `kilitli` / kullanıcı onaylı DEĞİL ve elle dosyalarında (kulupler-elle.json, eslesmeyen-kulupler.csv) kulübe atama YOK;
//   bu oy eşiklerini geçen TEK alternatif var (birden çok güçlü aday = belirsiz → uygulanmaz); `kulupDuzeltDogrula` (elle yolun doğrulaması) da geçer.
// Kayıt `kilitli` olur: `kaynak: 'oto-denetim'`, `neden: 'oto-denetim'`, `onceki` korunur. `kimlik.mjs degerlendir` kilitli + doğrulanmış kaydı değiştirmez; GUNCELLE/menü 2/7 geri çevirmez.
// kulupler-elle.json'a YAZILMAZ (o dosya kullanıcının kararıdır; oto kaydı elle kayıt gibi görünmesin). Tablo yedeği (`kimlik-tablosu.onceki-<zaman>.json`) çalıştırma başına BİR kez, ilk değişiklikten önce alınır.

export const OTO_ESIK = { altOy: 8, altOran: 0.5, kat: 3 };
export const OTO_NEDEN = 'oto-denetim';
export const OTO_RAPOR_ADI = 'kulup-oto-duzeltme';

/** Raporların yazıldığı yerel klasör: <veri-yerel>/raporlar (katman klasörünün kardeşi; varsayılan veri-yerel/raporlar). */
export const otoRaporKlasoru = (env = process.env) => yol(dirname(yerelKlasoru(env)), 'raporlar');

/**
 * Tek şüpheli kulüp için otomatik düzeltme kararı (saf; yazmaz).
 * @returns { uygun: { takimId, oy, ad, ulke } | null, nedenler: string[] } nedenler: uygulanmama kodları (uygunsa boş)
 */
export function otoKarar(girdi, satir, { kullanilan = new Set() } = {}) {
  const { tablo, takimBilgi, kulupler, klasor } = girdi;
  const nedenler = [];
  const kulup = kulupler.find((k) => k.anahtar === satir.anahtar);
  const kayit = tablo.kulupler?.[satir.anahtar] ?? null;
  if (satir.sinif !== 'supheli') return { uygun: null, nedenler: [`sinif-${satir.sinif}`] };
  if (!kulup || !kayit) return { uygun: null, nedenler: ['kayit-yok'] };
  // Kullanıcı kararı asla ezilmez.
  if (kayit.kaynak === 'elle') nedenler.push('kayit-elle');
  if (kayit.kilitli === true) nedenler.push('kayit-kilitli');
  if (kullaniciOnayliMi(kayit)) nedenler.push('kayit-kullanici-onayli');
  const elleler = elleAtamalar(klasor);
  if (elleler.has(satir.anahtar) || elleler.has(kulup.ad)) nedenler.push('elle-dosyasinda-atama-var');
  const ulkeAdi = kulup.ulkeAdi ?? ULKE_ADI[kulup.kod] ?? '';
  // Oy eşiklerini geçen bütün adaylar (milli takım ve BİLİNEN başka ülke hariç: denetimle aynı elemeler).
  const gecen = [];
  let enIyi = null;
  for (const [id, oy] of satir.oylar) {
    if (id === satir.bagliTakimId) continue;
    const b = takimBilgi.get(id);
    if (b?.ulusal) continue;
    if (b?.ulke && ulkeSade(b.ulke) !== ulkeSade(ulkeAdi)) continue;
    if (!enIyi || oy > enIyi.oy || (oy === enIyi.oy && id < enIyi.id)) enIyi = { id, oy };
    if (oy >= OTO_ESIK.altOy && oy >= OTO_ESIK.altOran * satir.dogumTamOyuncu && oy >= OTO_ESIK.kat * Math.max(1, satir.bagliOy)) gecen.push({ id, oy, ulke: b?.ulke ?? null, ad: b?.ad ?? '' });
  }
  if (gecen.length === 0) {
    if (!enIyi) nedenler.push('alternatif-yok');
    else {
      if (enIyi.oy < OTO_ESIK.altOy) nedenler.push('alternatif-oy-az');
      if (enIyi.oy < OTO_ESIK.altOran * satir.dogumTamOyuncu) nedenler.push('alternatif-oran-dusuk');
      if (enIyi.oy < OTO_ESIK.kat * Math.max(1, satir.bagliOy)) nedenler.push('alternatif-kat-yetersiz');
      if (!takimBilgi.get(enIyi.id)?.ulke) nedenler.push('alternatif-ulke-bilinmiyor');
    }
    return { uygun: null, nedenler };
  }
  if (gecen.length > 1) { nedenler.push('birden-fazla-alternatif'); return { uygun: null, nedenler }; }
  const [a] = gecen;
  if (!a.ulke) nedenler.push('alternatif-ulke-bilinmiyor');
  const baskasi = Object.entries(tablo.kulupler).some(([an, k]) => an !== satir.anahtar && Number.isInteger(k.apiTakimId) && k.apiTakimId === a.id);
  if (baskasi) nedenler.push('alternatif-baska-kulupte');
  if (kullanilan.has(a.id)) nedenler.push('alternatif-bu-calistirmada-baska-kulube-verildi');
  if (nedenler.length > 0) return { uygun: null, nedenler };
  // Elle yolun doğrulaması da geçmeli (milli takım, ülke çelişkisi, elle dosyası çakışması, yerel veride varlık).
  const d = kulupDuzeltDogrula(girdi, satir.anahtar, a.id);
  if (d.hata) return { uygun: null, nedenler: ['dogrulama-red'], dogrulamaHatasi: d.hata };
  return { uygun: { takimId: a.id, oy: a.oy, ad: a.ad, ulke: a.ulke, dogrulama: d }, nedenler: [] };
}

/** Otomatik düzeltmeleri kimlik tablosuna YAZAR (tek yedek, tek atomik yazım; biçim korunur; kulupler-elle.json'a dokunulmaz). @returns { tabloYedek } */
export function kulupOtoYaz(girdi, uygulanacaklar, { simdi = Date.now } = {}) {
  const { klasor, korpus } = girdi;
  const tYol = tabloYolu(klasor);
  const ek = zamanEki(simdi());
  let tabloYedek = `kimlik-tablosu.onceki-${ek}.json`;
  for (let i = 2; existsSync(yol(klasor, tabloYedek)); i++) tabloYedek = `kimlik-tablosu.onceki-${ek}-${i}.json`; // var olan yedek ASLA ezilmez
  copyFileSync(tYol, yol(klasor, tabloYedek));
  const bicim = tabloBicimliOku(tYol);
  for (const d of uygulanacaklar) {
    const kayit = bicim.tablo.kulupler[d.kulup.anahtar];
    const t = korpus?.takimlar?.get(d.yeni.apiTakimId) ?? null;
    bicim.tablo.kulupler[d.kulup.anahtar] = {
      ...kayit,
      apiTakimId: d.yeni.apiTakimId, apiAd: d.yeni.apiAd, ligId: sonLigKimligi(t, d.kulup.ulkeAdi ?? ULKE_ADI[d.kulup.kod]) ?? null,
      durum: 'dogrulandi', kaynak: OTO_NEDEN, kilitli: true, neden: OTO_NEDEN, toplam: 1, adaylar: [], onaylar: [],
      onceki: { apiTakimId: d.eski.apiTakimId, apiAd: d.eski.apiAd },
      kanit: { otoDenetim: true, denetim: { ...d.kanit } },
    };
  }
  tabloBicimliYaz(tYol, bicim);
  return { tabloYedek };
}

const SINIF_ACIKLAMA = { supheli: 'şüpheli (kadro başka takımda görünüyor)', 'dusuk-eslesme': 'düşük eşleşme oranı (kadro başka bir takımı göstermiyor; yalnız rapor)' };
const NEDEN_ACIKLAMA = {
  'alternatif-yok': 'kadroyu taşıyan başka uygun takım yok', 'alternatif-oy-az': `alternatif oy < ${OTO_ESIK.altOy}`, 'alternatif-oran-dusuk': `alternatif oy < doğum-tam oyuncuların ${OTO_ESIK.altOran} katı`,
  'alternatif-kat-yetersiz': `alternatif oy < bağlı takım oyunun ${OTO_ESIK.kat} katı`, 'alternatif-ulke-bilinmiyor': 'alternatif takımın ülkesi yerel veride bilinmiyor', 'birden-fazla-alternatif': 'eşikleri geçen birden çok alternatif var (belirsiz)',
  'alternatif-baska-kulupte': 'alternatif takım zaten başka bir kulübe bağlı', 'alternatif-bu-calistirmada-baska-kulube-verildi': 'alternatif takım bu çalıştırmada başka bir kulübe verildi',
  'kayit-elle': 'kayıt elle (kullanıcı) kaynaklı', 'kayit-kilitli': 'kayıt kilitli', 'kayit-kullanici-onayli': 'kayıt kullanıcı onaylı', 'elle-dosyasinda-atama-var': 'elle dosyasında bu kulüp için atama var',
  'dogrulama-red': 'elle yolun doğrulaması reddetti', 'kayit-yok': 'kimlik tablosunda kayıt yok',
};

function otoRaporMd(r) {
  const L = ['# Kulüp eşleşmesi — otomatik düzeltme raporu (V8.3 beta, sorgusuz)', '', `Zaman: ${r.zaman}`, '', 'Bu dosya GERÇEK takım adları içerebilir; yalnız kendi bilgisayarınızda tutun, paylaşmayın.', ''];
  L.push(`Uygulanan: ${r.ozet.uygulanan}; atlanan (şüpheli ya da düşük eşleşmeli): ${r.ozet.atlanan}; incelenen kulüp: ${r.ozet.incelenen}.`);
  if (r.yedek) L.push(`Kimlik tablosu yedeği (veri klasöründe): ${r.yedek}`);
  L.push('', '## Uygulananlar (önceki → yeni takım)');
  if (r.uygulananlar.length === 0) L.push('(yok)');
  for (const u of r.uygulananlar) L.push(`- ${u.kurgusalAd} [${u.anahtar}]: #${u.onceki.apiTakimId ?? '-'} ${u.onceki.apiAd ?? ''} → #${u.yeni.apiTakimId} ${u.yeni.apiAd ?? ''} — kadro oyu: yeni ${u.kanit.alternatifOy}, eski ${u.kanit.bagliOy}, doğum-tam oyuncu ${u.kanit.dogumTamOyuncu}, eşleşme oranı (eski kayıt) ${u.eslesmeOrani ?? '?'}`);
  L.push('', '## Uygulanmayanlar (yalnız raporlandı; "Yanlış eşleştirme yapma" ilkesi)');
  if (r.atlananlar.length === 0) L.push('(yok)');
  for (const a of r.atlananlar) L.push(`- ${a.kurgusalAd} [${a.anahtar}] — ${SINIF_ACIKLAMA[a.sinif] ?? a.sinif}: bağlı #${a.bagliTakimId ?? '-'} ${a.bagliTakimAd ?? ''} (oy ${a.bagliOy}/${a.dogumTamOyuncu}); en iyi alternatif #${a.alternatifTakimId ?? '-'} ${a.alternatifTakimAd ?? ''} (oy ${a.alternatifOy}); eşleşme oranı ${a.eslesmeOrani ?? '?'}; nedenler: ${a.nedenler.map((n) => `${n} (${NEDEN_ACIKLAMA[n] ?? n})`).join(', ') || '—'}${a.dogrulamaHatasi ? `; doğrulama: ${a.dogrulamaHatasi}` : ''}`);
  L.push('', 'Sonraki adım: eşleştirme (menü 7) ve isim paketi (menü 9) yeniden üretilmelidir; uygulananlar için eski eşleşme dosyaları bayat kalır. Elle düzeltmek için: menü 23 (kulup-duzelt).');
  return `${L.join('\n')}\n`;
}

/**
 * V8.3 BETA otomatik kulüp düzeltmesi (SORGUSUZ; etkileşimsiz). Koşullar yukarıdaki yorumda. Hiçbir şey uygulanmasa da hata değildir.
 * @param girdi `denetimGirdisiYukle` sonucu (testler hazır verebilir; verilmezse diskten yüklenir)
 * @returns { durum: 'tamam' | 'girdi-yok', uygulanan, atlanan, incelenen, uygulananlar, atlananlar, yedek, rapor: { json, md } | null }
 */
export function kulupOtoDuzelt({ env = process.env, girdi = null, log = () => {}, simdi = Date.now } = {}) {
  let g = girdi;
  if (!g) {
    try { g = denetimGirdisiYukle({ env }); } catch (e) {
      log(`Otomatik kulüp düzeltmesi atlandı (girdi yok): ${e.message}`);
      return { durum: 'girdi-yok', neden: String(e.message), uygulanan: 0, atlanan: 0, incelenen: 0, uygulananlar: [], atlananlar: [], yedek: null, rapor: null };
    }
  }
  const supheliSirali = denetimSirala(g.denetim.satirlar).filter((s) => s.sinif === 'supheli' || s.sinif === 'dusuk-eslesme');
  const kullanilan = new Set();
  const uygulanacak = [];
  const uygulananlar = [];
  const atlananlar = [];
  for (const s of supheliSirali) {
    if (s.sinif === 'dusuk-eslesme') { atlananlar.push({ s, nedenler: ['sinif-dusuk-eslesme'] }); continue; }
    const k = otoKarar(g, s, { kullanilan });
    if (!k.uygun) { atlananlar.push({ s, nedenler: k.nedenler, dogrulamaHatasi: k.dogrulamaHatasi }); continue; }
    kullanilan.add(k.uygun.takimId);
    uygulanacak.push(k.uygun.dogrulama);
    uygulananlar.push({
      anahtar: s.anahtar, ozet: s.ozet, kurgusalAd: s.ad, ulke: s.ulke, kademe: s.kademe,
      onceki: { apiTakimId: k.uygun.dogrulama.eski.apiTakimId, apiAd: k.uygun.dogrulama.eski.apiAd }, yeni: { apiTakimId: k.uygun.takimId, apiAd: k.uygun.dogrulama.yeni.apiAd },
      kanit: { bagliOy: s.bagliOy, alternatifOy: k.uygun.oy, dogumTamOyuncu: s.dogumTamOyuncu }, eslesmeOrani: s.eslesmeOrani,
    });
  }
  let yedek = null;
  if (uygulanacak.length > 0) ({ tabloYedek: yedek } = kulupOtoYaz(g, uygulanacak, { simdi }));
  const atlanan = atlananlar.map(({ s, nedenler, dogrulamaHatasi }) => ({
    anahtar: s.anahtar, ozet: s.ozet, kurgusalAd: s.ad, ulke: s.ulke, kademe: s.kademe, sinif: s.sinif, bagliTakimId: s.bagliTakimId, bagliTakimAd: s.bagliTakimAd, bagliOy: s.bagliOy,
    alternatifTakimId: s.alternatifTakimId, alternatifTakimAd: s.alternatifTakimAd, alternatifOy: s.alternatifOy, dogumTamOyuncu: s.dogumTamOyuncu, eslesmeOrani: s.eslesmeOrani, nedenler, ...(dogrulamaHatasi ? { dogrulamaHatasi } : {}),
  }));
  const ozet = { incelenen: g.denetim.ozet.incelenen, supheli: g.denetim.ozet.supheli, dusukEslesme: g.denetim.ozet.dusukEslesme, uygulanan: uygulananlar.length, atlanan: atlanan.length };
  const rapor = { surum: 1, tur: 'kulup-oto-duzeltme', zaman: new Date(simdi()).toISOString(), sorgusuz: true, esik: { ...OTO_ESIK }, ozet, yedek, uygulananlar, atlananlar: atlanan };
  const klasor = otoRaporKlasoru(env);
  let raporYol = { json: yol(klasor, `${OTO_RAPOR_ADI}.json`), md: yol(klasor, `${OTO_RAPOR_ADI}.md`) };
  try {
    atomikYaz(raporYol.json, `${JSON.stringify(rapor, null, 2)}\n`);
    atomikYaz(raporYol.md, otoRaporMd(rapor));
  } catch (e) { log(`Uyarı: otomatik düzeltme raporu yazılamadı: ${e.message}`); raporYol = null; }
  log(`Kulüp otomatik düzeltmesi (sorgusuz): ${ozet.incelenen} kulüp incelendi; şüpheli ${ozet.supheli}; UYGULANAN ${ozet.uygulanan}; uygulanmayıp raporlanan ${ozet.atlanan}.${yedek ? ` Yedek: ${yedek}.` : ''}${raporYol ? ` Rapor: ${raporYol.md}` : ''}`);
  if (uygulananlar.length > 0) log('Sonraki adım: menü 7 (eşleştirme) ve menü 9 (katman + isim) yeniden üretilmelidir.');
  return { durum: 'tamam', ...ozet, uygulananlar, atlananlar: atlanan, yedek, rapor: raporYol };
}
