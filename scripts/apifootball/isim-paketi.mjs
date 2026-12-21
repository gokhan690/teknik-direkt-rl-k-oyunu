// `isim`: indirilmiş YEREL verilerden "gerçek isim paketi" üretir (veri-yerel/isimler/gercek-isimler.json; Git dışı).
// Bu modül SORGU ATMAZ (ağ, istemci ve kota kodunu içe almaz); yalnız diskteki ham veriyi, eşleme çıktısını ve kimlik tablosunu okur.
// Paket yalnız GÖSTERİM katmanıdır: oyun durumu, kayıt ve durum özeti değişmez. Dosya gerçek adlar içerir; depoya, ZIP'e,
// kalibrasyon katmanlarına ve hiçbir dağıtım dosyasına girmez (`veri-yerel/` Git dışıdır, zip-yap.mjs onu almaz).
//
// Şema (motor tarafı: src/engine/names/namePack.ts, validateNamePack; sözleşme "İSİM ŞEMASI KESİN"):
//   oyuncular "h"+sha256(paket oyuncu kimliği)[0..16] · kulupler "k"+sha256("<ülke kodu>|<paket kulüp adı>")[0..16] (ad, kod, stadyum)
//   hocalar: kulüp anahtarı · ligler "<ülke kodu>|<kademe>" · kupalar "<tür>|<ülke kodu ya da ->" (2/3/4 kıta; 0/1/5 ulusal)
// İLKE: şüpheli ya da eşleşmeyen HİÇBİR kayıt yazılmaz (oyunda kurgusal adıyla kalır); ad TAHMİN edilmez; uzun ad KIRPILMAZ, kayıt atlanır
// (motor da uzun kaydı reddeder).
// V8 eklemeleri: (1) "zayıf kanıt" kulüpler yapısal lig bağlamıyla (isim-kulup.mjs) kabul/ret edilir, ret kodlanır; (2) hoca tarih/kimlik kuralları genişletildi, nedenler ayrıntılı;
//   (3) lig ve ulusal/süper kupa KİMLİĞİ ham diskten kanıtla kurulur (isim-kimlik.mjs; belirsizse yazılmaz); (4) oyuncu hunisi CSV'si (isim-huni.mjs). Hepsi yerel ve sorgusuzdur.

import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { Depo } from './depo.mjs';
import { apiYukle, ESIK, kulupBenzerlik, oyuncuSkoru } from './eslestir.mjs';
import { huniOzetMetni, huniYaz } from './isim-huni.mjs';
import { diskToplayici, kupaKimligiKur, kupaTaniSatiri, ligKimligiKur, ligTaniSatiri } from './isim-kimlik.mjs';
import { kadroOrtusmesiSay, kulupCozumPlani, kulupKabulOlcutu, kullaniciOnayliMi } from './isim-kulup.mjs';
import { sehirCelisiyorMu, sehirKarar } from './sehir-esdeger.mjs';
import { adTemizle, csvYaz, jsonOkuBom } from './metin.mjs';
import { atomikYaz, jsonOku, normalize, veriKlasoru, yol } from './ortak.mjs';
import { ULKE_ADI, ulkeSade } from './ulkeler.mjs';

export const ISIM_DOSYASI = 'gercek-isimler.json';
export const ISIM_RAPORU = 'isim-raporu.csv';
/** Lig ve kupa KİMLİK tablosu (yerel; API yarışma kimlikleri, kanıt ve güven; adlar içerir). Dosya adı dağıtım taramasının yasak ad kalıbına (`gercek-isimler`) uyar. */
export const KIMLIK_DOSYASI = 'gercek-isimler-lig-kimligi.json';
/** Yerel tanı CSV'leri (V8.1; gerçek ad içerir, Git dışı; ad kalıbı dağıtım taramasının yasak ad listesindedir): hoca, kulüp, lig+kupa. */
export const HOCA_TANI_DOSYASI = 'gercek-isimler-hoca-tani.csv';
export const KULUP_TANI_DOSYASI = 'gercek-isimler-kulup-tani.csv';
export const LIG_KUPA_TANI_DOSYASI = 'gercek-isimler-lig-kupa-tani.csv';
/** Yerel elle düzeltme dosyası (veri klasöründe; DAĞITILMAZ): { "<paket oyuncu kimliği>" | "api:<API oyuncu kimliği>": "Ad Soyad" | {"ad":"…","soyad":"…"} }. */
export const ELLE_ISIM_DOSYASI = 'isimler-elle.json';
export const ISIM_SURUM = 1;
/** Hoca kipine göre iki ayrı paket (V8.2): başlangıç (oyunun başlangıç tarihinde görevde) ve güncel (coachs yanıtının alındığı günde görevde). `gercek-isimler.json` = kullanıcının TERCİH ettiği kipin kopyası (oyun ve diğer araçlar bu adı okur). */
export const ISIM_DOSYASI_BASLANGIC = 'gercek-isimler-baslangic.json';
export const ISIM_DOSYASI_GUNCEL = 'gercek-isimler-guncel.json';
/** Kullanıcının hoca kipi tercihi (yerel; kalıcı): { surum: 1, hocaKipi: 'baslangic' | 'guncel' }. Yalnız menü 9 seçimi yazar; güncelleme (`guncelle.mjs`) DOKUNMAZ. */
export const TERCIH_DOSYASI = 'tercih.json';
export const HOCA_KIPLERI = ['baslangic', 'guncel'];
/** Motorun dosya boyutu sınırı (namePack.ts NAME_PACK_MAX_BYTES ile aynı). */
export const ISIM_BOYUT_SINIRI = 24 * 1024 * 1024;
const SINIR = { oyuncu: 200_000, kulup: 5_000, hoca: 5_000, lig: 1_000, kupa: 1_000 };
const UZ_AD = 60;
/** V8.3 şüpheli kulüp koruması: paket oyuncusu bu sayıdan çoksa (≥) ve eşleşen oran bu sınırın altındaysa kulübün gerçek adı/stadyumu/hocası YAZILMAZ (daha az ad yazar; eşik gevşetmesi değildir). */
export const SUPHELI_KULUP = { enAzOyuncu: 15, enAzOran: 0.5, neden: 'kulup-eslesmesi-supheli' };
/** Resmi tam ad (`tam`) üst sınırı: motorun LEN_FULL değeriyle aynı. */
const TAM_UZ = 100;
const KUPA_TURU = { KA: 2, KB: 3, KC: 4 };
const ULUSAL_KUPA_TURLERI = [0, 1, 5];
/** Bir sorgunun getireceği tahmini oyuncu sayısı (takım sayfası 20 oyuncu); yalnız plan alt sınırı için. */
const SAYFA_OYUNCU = 20;

/** Yerel isim klasörü (Git dışı). Yalnız test için `API_FOOTBALL_ISIM` ile değişir. */
export function isimKlasoru(env = process.env) {
  return resolve(env.API_FOOTBALL_ISIM && env.API_FOOTBALL_ISIM.trim() !== '' ? env.API_FOOTBALL_ISIM : 'veri-yerel/isimler');
}

export const oyuncuAnahtari = (paketKimligi) => `h${createHash('sha256').update(String(paketKimligi), 'utf8').digest('hex').slice(0, 16)}`;
export const kulupAnahtari = (ulkeKodu, kulupAdi) => `k${createHash('sha256').update(`${ulkeKodu}|${kulupAdi}`, 'utf8').digest('hex').slice(0, 16)}`;

/**
 * Motorun `cleanText` kuralı + karakter onarımı: HTML varlıkları çözülür ("&apos;" → '), UTF-8 → Latin-1 bozulması onarılır ("Ã§" → ç), NFC'ye çevrilir,
 * denetim/yön karakterleri silinir; geçersizse (metin değil, boş, uzun, yerine konmuş bozuk karakter, çeviri söz dizimi) null. Kırpma YOK.
 */
export function metinTemizle(deger, enCok) {
  const t = adTemizle(deger);
  if (t === null || t.length > enCok) return null;
  if (t.includes('{{') || t.includes('}}') || t.includes('$t(')) return null;
  return t;
}

const BAS_HARF = /^\p{L}\.?$/u;
const basHarfMi = (t) => BAS_HARF.test(t);
/** Soyad parçacıkları (dil bağımsız dilbilgisi sözcükleri; özel ad değil): soyadın öncesinde bulunabilir ("van Dijk" gibi). */
const PARCACIK = new Set(['de', 'da', 'do', 'dos', 'das', 'del', 'della', 'di', 'du', 'van', 'von', 'der', 'den', 'ten', 'ter', 'el', 'al', 'bin', 'ibn', 'le', 'la', 'los', 'las', 'af', 'av', 'zu', 'y', 'e']);
const jetonlar = (m) => String(m ?? '').split(' ').filter(Boolean);
const jn = (t) => normalize(t).replace(/ /g, '');

/** İki sözcük aynı mı: aksan/noktalama farkı yok sayılır; tireli bileşiğin bir parçası da eşleşir ("Ab-Cd" ↔ "Ab"). */
const sozcukEs = (a, b) => {
  if (jn(a) === '' || jn(b) === '') return false;
  if (jn(a) === jn(b)) return true;
  const parca = (t) => t.split('-').map(jn).filter(Boolean);
  return parca(a).includes(jn(b)) || parca(b).includes(jn(a));
};

/** Bir sözcük dizisinde (ardışık) hedef sözcüklerin bulunduğu aralık; yoksa null. Soyad öncesindeki parçacıklar aralığa katılır. */
function aralikBul(kaynak, hedef) {
  for (let i = 0; i + hedef.length <= kaynak.length; i++) {
    if (hedef.every((x, j) => sozcukEs(kaynak[i + j], x))) {
      let bas = i;
      while (bas > 0 && PARCACIK.has(jn(kaynak[bas - 1]))) bas -= 1;
      return [bas, i + hedef.length];
    }
  }
  return null;
}

/**
 * API adı → { ad, soyad } ya da { neden } ("bilinen ad" kuralı: kullanılan görünür ad, uzun resmî ad zinciri değil).
 *  1) Kısaltmalı `name` ("V. Soyad"): ad = firstname içinde baş harfi uyan İLK verilen ad; soyad = lastname içinde `name`de geçen soyad parçası (öncesindeki parçacıklarla).
 *     Örnek: name "A. Bcd", firstname "Xavi Ader", lastname "Bcd Efg" → "Ader Bcd". firstname/lastname yoksa YAZILMAZ (ad uydurulmaz).
 *  2) `name` zaten tam (≥ 2 sözcük, kısaltmasız): aynen korunur (soyad sınırı lastname'e göre; yoksa son sözcük).
 *  3) `name` tek sözcük: lastname'in bir parçasıysa "ilk ad + o soyad"; aksi halde TEK SÖZCÜKLÜ AD (takma ad / yaygın ad): { ad: '', soyad: <sözcük>, tek: true }.
 *     Şema (namePack.ts) boş `ad` + dolu `soyad` kaydını tek sözcüklü ad olarak kabul eder; görünen ad ara boşluksuz "Sözcük" olur.
 *  4) `name` yok, firstname ve lastname var: ikisi olduğu gibi.
 */
export function adSoyad({ first, last, name }) {
  const f = adTemizle(first) ?? '';
  const l = adTemizle(last) ?? '';
  const n = adTemizle(name) ?? '';
  if ((typeof first === 'string' && first.trim() !== '' && f === '') || (typeof last === 'string' && last.trim() !== '' && l === '') || (typeof name === 'string' && name.trim() !== '' && n === '')) return { neden: 'bozuk-karakter' };
  const F = jetonlar(f);
  const L = jetonlar(l);
  const N = jetonlar(n);
  if (N.length === 0 && (F.length === 0 || L.length === 0)) return { neden: 'ad-yok' };
  let ad;
  let soyad;
  let bagdasmaz = false;
  if (N.length === 0) {
    if (F.some(basHarfMi) || L.some(basHarfMi)) return { neden: 'kisaltmali' };
    ad = f;
    soyad = l;
  } else {
    let basla = 0;
    while (basla < N.length && basHarfMi(N[basla]) && N.length - basla > 1) basla += 1;
    const kisaltmali = basla > 0 || (N.length === 1 && basHarfMi(N[0]));
    const govde = N.slice(basla); // baş harflerden sonraki sözcükler
    if (kisaltmali) {
      if (F.length === 0 || L.length === 0 || govde.length === 0 || basHarfMi(govde[0]) && govde.length === 1) return { neden: 'kisaltmali' };
      if (F.every(basHarfMi) || L.every(basHarfMi)) return { neden: 'kisaltmali' };
      const bas = jn(N[0])[0];
      const verilen = F.find((t) => !basHarfMi(t) && jn(t)[0] === bas);
      const ar = verilen ? aralikBul(L, govde.filter((t) => !PARCACIK.has(jn(t)) || govde.length === 1)) : null;
      if (verilen && ar) {
        ad = verilen;
        soyad = L.slice(ar[0], ar[1]).join(' ');
      } else {
        // Kısaltma ad/soyad alanlarıyla bağdaşmıyor (takma ad, yazım farkı): "bilinen ad" belirlenemez; API'nin kendi resmî ad+soyad alanları aynen kullanılır (uydurma yok).
        ad = f;
        soyad = l;
        bagdasmaz = true;
      }
    } else if (N.length >= 2) {
      // Tam ad: korunur; soyad sınırı lastname'den, yoksa son sözcük.
      const ar = L.length > 0 ? aralikBul(N, L.filter((t) => !PARCACIK.has(jn(t))).length > 0 ? L.filter((t) => !PARCACIK.has(jn(t))) : L) : null;
      if (ar && ar[1] === N.length && ar[0] > 0) { ad = N.slice(0, ar[0]).join(' '); soyad = N.slice(ar[0]).join(' '); }
      else { ad = N.slice(0, -1).join(' '); soyad = N[N.length - 1]; }
    } else {
      // Tek sözcük
      const ar = L.length > 0 && F.length > 0 ? aralikBul(L, N) : null;
      const verilen = F.find((t) => !basHarfMi(t));
      if (!ar || !verilen || F.some((t) => jn(t) === jn(N[0]))) {
        // Tek sözcüklü ad (takma ad ya da yaygın ad): uydurma yok, API'nin `name` alanı aynen; boş `ad` + dolu `soyad`.
        if (jetonlar(N[0]).some(basHarfMi)) return { neden: 'kisaltmali' };
        const tek = metinTemizle(N[0], UZ_AD);
        return tek === null ? { neden: 'gecersiz-ya-da-uzun' } : { ad: '', soyad: tek, tek: true };
      }
      ad = verilen;
      soyad = L.slice(ar[0], ar[1]).join(' ');
    }
  }
  if (jetonlar(ad).some(basHarfMi) || jetonlar(soyad).some(basHarfMi)) return { neden: 'kisaltmali' };
  const a = metinTemizle(ad, UZ_AD);
  const s = metinTemizle(soyad, UZ_AD);
  if (a === null || s === null) return { neden: 'gecersiz-ya-da-uzun' };
  return bagdasmaz ? { ad: a, soyad: s, resmi: true } : { ad: a, soyad: s };
}

/**
 * `gecersiz-ya-da-uzun` nedeninin ayrıntısı (yalnız rapor/huni için; `adSoyad` dönüşü değişmez): isim-uzun | isim-sozdizimi | isim-gecersiz.
 * Sınır, motorun kural sınırıyla aynıdır (UZ_AD karakter; kırpma yok).
 */
export function isimGecersizAyrinti(b) {
  const parcalar = [b?.first, b?.last, b?.name].map((x) => adTemizle(x)).filter((x) => x !== null);
  if (parcalar.some((t) => t.includes('{{') || t.includes('}}') || t.includes('$t('))) return 'isim-sozdizimi';
  if (parcalar.some((t) => t.length > UZ_AD)) return 'isim-uzun';
  return 'isim-gecersiz';
}

/** Pakete yazılacak kişi kaydı: tek sözcüklü adda (boş ad) `ad` alanı HİÇ yazılmaz (motor: ad yok = tek sözcüklü ad; açık boş `ad` geçersizdir). */
export const kisiKaydi = (r) => ({ ...(r.ad === '' ? {} : { ad: r.ad }), soyad: r.soyad, ...(r.tam ? { tam: r.tam } : {}) });

/** Ad ve soyaddan görünen tam ad: boş `ad` (tek sözcüklü ad) başında boşluk bırakmaz. */
export const tamAd = (r) => [r.ad, r.soyad].filter((x) => typeof x === 'string' && x !== '').join(' ');

/** Görünür tam ad ("Ad Soyad", tek sözcüklü adda "Sözcük") ya da null: raporlar bunu kullanır (V. Soyad yerine). */
export function gorunenAd(b) {
  const r = adSoyad(b);
  return r.neden ? null : tamAd(r);
}

// --- tarih (hoca görev aralığı) ---

/** "YYYY", "YYYY-MM" ya da "YYYY-MM-DD[...]" → { y, mo (null = yalnız yıl), d (null = gün yok) }; başka biçim null. */
const tarihAyir = (s) => {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?!\d)/.exec(String(s ?? ''));
  return m ? { y: Number(m[1]), mo: m[2] ? Number(m[2]) : null, d: m[3] ? Number(m[3]) : null } : null;
};
const gunSayisi = (t) => t.y * 10000 + (t.mo ?? 1) * 100 + (t.d ?? 1);

/**
 * Kariyer satırı paket tarihinde görevde mi: true | false | null (tarih kullanılamıyor ya da belirsiz).
 * Başlangıç: paket gününden SONRA başlıyorsa false; yalnız yıl verilmişse paket yılıyla aynı yıl belirsizdir (null).
 * Bitiş: boş = sürüyor (true); ay duyarlıklı bitiş paket ayından SONRAKİ ay değilse görevde sayılmaz; yalnız yıl: aynı yıl belirsiz (null).
 */
export function gorevde(satir, paket) {
  const b = tarihAyir(satir?.start);
  if (!b) return null;
  const paketSayi = paket.y * 10000 + paket.mo * 100 + paket.d;
  let basladi = true;
  if (b.mo === null) basladi = b.y < paket.y ? true : b.y > paket.y ? false : null;
  else if (gunSayisi(b) > paketSayi) basladi = false;
  if (basladi === false) return false;
  let surer;
  if (satir.end === null || satir.end === undefined || satir.end === '') surer = true;
  else {
    const e = tarihAyir(satir.end);
    if (!e) return null;
    if (e.mo === null) surer = e.y > paket.y ? true : e.y < paket.y ? false : null;
    else if (e.d === null) surer = e.y * 100 + e.mo > paket.y * 100 + paket.mo;
    else surer = gunSayisi(e) > paketSayi;
  }
  if (surer === false) return false;
  return basladi === null || surer === null ? null : true;
}

const bosBitis = (s) => s?.end === null || s?.end === undefined || s?.end === '';

/**
 * Açık uçlu (bitişi yazılmamış) bir satır için ETKİN bitiş: aynı kişinin kariyerinde bu satırdan SONRA başlayan başka bir takım satırı varsa kişi o tarihte
 * bu görevden ayrılmıştır (iki işi birden tutamaz); bitiş o başlangıç sayılır. Yoksa satır olduğu gibi kalır. Bu, eski/yarım kariyer kaydındaki unutulmuş açık uçlar
 * yüzünden bütün kulüplerin "belirsiz" kalmasını önler; tarih bilgisi YOKSA ya da sonraki satır aynı gün başlıyorsa uygulanmaz.
 */
const etkinSatir = (satir, tum) => {
  if (!bosBitis(satir)) return satir;
  const b = tarihAyir(satir.start);
  if (!b) return satir;
  let en = null;
  for (const o of tum) {
    if (o === satir) continue;
    const t = tarihAyir(o?.start);
    if (!t || gunSayisi(t) <= gunSayisi(b)) continue;
    if (en === null || gunSayisi(t) < gunSayisi(tarihAyir(en))) en = o.start;
  }
  return en === null ? satir : { ...satir, end: en };
};

const ayniTakim = (s, takimId) => Number(s?.team?.id) === Number(takimId);

/** Duyarlık bilen "b, a'dan AÇIKÇA sonra": yıl-ay-gün hangisi ortaksa onunla karşılaştırılır; eşit duyarlıkta eşitlik "açıkça sonra" DEĞİLDİR. */
const acikcaSonra = (a, b) => {
  if (a.mo === null || b.mo === null) return b.y > a.y;
  if (a.d === null || b.d === null) return b.y * 100 + b.mo > a.y * 100 + a.mo;
  return gunSayisi(b) > gunSayisi(a);
};
/** Başlangıç, paket gününden KESİNLİKLE önce ya da o gün mü (belirsizlik varsa false: yalnız yıl/ay aynıysa sayılmaz). */
const kesinceBasladi = (t, paket) => {
  if (t.mo === null) return t.y < paket.y;
  if (t.d === null) return t.y * 100 + t.mo < paket.y * 100 + paket.mo;
  return gunSayisi(t) <= paket.y * 10000 + paket.mo * 100 + paket.d;
};

/** Aynı kişinin farklı kimlikli kayıtlarını birleştirme anahtarı: ad + soyad + doğum günü HEPSİ varsa ad bazlı; yoksa API kimliği (ad benzerliğiyle birleştirme YOK). */
const kisiAnahtari = (c) => {
  const f = normalize(c?.firstname);
  const l = normalize(c?.lastname);
  const d = String(c?.birth?.date ?? '').slice(0, 10);
  if (f && l && /^\d{4}-\d{2}-\d{2}$/.test(d)) return `ad:${f}|${l}|${d}`;
  return `id:${c?.id ?? `${c?.firstname}|${c?.lastname}|${c?.name}`}`;
};

/**
 * Bir takımın koçları için bütün değerlendirme (karar + tanı). `secenek.takimKapanisi=false` ve `kisiBirlestir=false` ESKİ (V8) davranışıdır: yalnız kendi kariyerinden
 * kapanış. Yeni kural (V8.1): bir kişinin ACIK UÇLU (bitişi yazılmamış) satırı, aynı takımda BAŞKA bir kişinin açıkça daha geç başlayan ve paket gününde ya da öncesinde başlamış
 * satırı varsa o başlangıçta biter ("iki başantrenör birden olmaz"; API'de işsiz kalan eski hocanın bitişi çoğu kez hiç yazılmaz). Daha geç başlayan satırın kendisi
 * paket gününden SONRA biten AÇIK BİTİŞ TARİHLİ ise (gerçek çakışma) kapanış UYGULANMAZ; aynı gün/aynı duyarlıkta eşitlik de uygulanmaz → belirsiz kalır.
 */
function hocaDegerlendir(kayitlar, takimId, paket, { takimKapanisi = true, kisiBirlestir = true } = {}) {
  const kisiler = new Map();
  for (const k of kayitlar) {
    for (const c of k.response ?? []) {
      const anahtar = kisiBirlestir ? kisiAnahtari(c) : `id:${c.id ?? `${c.firstname}|${c.lastname}|${c.name}`}`;
      let o = kisiler.get(anahtar);
      if (!o) { o = { anahtar, c, kariyer: [], idler: new Set() }; kisiler.set(anahtar, o); }
      if (c.id !== undefined && c.id !== null) o.idler.add(c.id);
      for (const s of c.career ?? []) if (!o.kariyer.some((x) => x.team?.id === s.team?.id && x.start === s.start && x.end === s.end)) o.kariyer.push(s);
    }
  }
  const paketSayi = paket.y * 10000 + paket.mo * 100 + paket.d;
  // Satırlar: her kişi için bu takımın satırları (kendi kariyerinden etkin bitişle).
  const satirlar = [];
  for (const o of kisiler.values()) {
    for (const ham of o.kariyer.filter((s) => ayniTakim(s, takimId))) satirlar.push({ o, ham, etkin: etkinSatir(ham, o.kariyer), kapanis: null });
  }
  if (takimKapanisi) {
    for (const r of satirlar) {
      if (!bosBitis(r.etkin)) continue;
      const rb = tarihAyir(r.ham.start);
      if (!rb) continue;
      let en = null;
      for (const s of satirlar) {
        if (s.o === r.o) continue;
        const sb = tarihAyir(s.ham.start);
        if (!sb || !acikcaSonra(rb, sb) || !kesinceBasladi(sb, paket)) continue;
        // Daha geç başlayan satır gerçekten çakışıyorsa (paket gününden sonra biten açık tarihli bitiş ya da belirsiz tarih) kapanış uygulanmaz.
        if (!bosBitis(s.ham) && gorevde(s.etkin, paket) !== false) continue;
        if (en === null || gunSayisi(sb) < gunSayisi(en)) en = sb;
      }
      if (en !== null) { r.kapanis = `${String(en.y).padStart(4, '0')}${en.mo === null ? '' : `-${String(en.mo).padStart(2, '0')}`}${en.d === null ? '' : `-${String(en.d).padStart(2, '0')}`}`; r.etkin = { ...r.etkin, end: r.kapanis }; }
    }
  }
  const adaylar = new Map();
  let tarihYok = false;
  let gordu = false;
  let sonra = false;
  let once = false;
  let kariyerVar = false;
  for (const o of kisiler.values()) if (o.kariyer.length > 0) kariyerVar = true;
  for (const o of kisiler.values()) {
    const bunlar = satirlar.filter((r) => r.o === o);
    if (bunlar.length === 0) continue;
    gordu = true;
    for (const r of bunlar) r.gorevde = gorevde(r.etkin, paket);
    const sonuc = bunlar.map((r) => r.gorevde);
    if (sonuc.includes(true)) adaylar.set(o.anahtar, o.c);
    else if (sonuc.includes(null)) tarihYok = true;
    else for (const r of bunlar) {
      const b = tarihAyir(r.ham.start);
      if (b && gunSayisi(b) > paketSayi) sonra = true;
      else once = true;
    }
  }
  return { adaylar, tarihYok, gordu, sonra, once, kariyerVar, satirlar, kisiSayisi: kisiler.size };
}

/**
 * Bir takımın paket tarihindeki başantrenörü: tek aday → { ad, soyad }; yoksa { neden[, ayrinti] }. Belirsiz (birden çok aday, tarih yok) YAZILMAZ.
 * Neden kodları: hoca-indirilmedi, tarih-yok, hoca-kariyerinde-takim-yok, o-tarihte-gorevde-degil (ayrinti: sonra-basladi | once-bitti | ikisi), hoca-belirsiz, hoca-<ad nedeni>.
 * `paket`: { y, mo, d } (paket tarihi). Takım kimliği sayı ya da metin olabilir (karşılaştırma sayısaldır).
 * Kök neden (V8.1): API'de eski hocanın bitişi çoğu kez yazılmaz; eski kural yalnız AYNI kişinin sonraki işine bakıyordu, aynı takıma sonradan başlayan BAŞKA hocayı hiç dikkate almıyordu;
 * her takımda "eski hoca + güncel hoca" iki aday görünüp hepsi `hoca-belirsiz` kalıyordu. Şimdi bkz. `hocaDegerlendir`.
 */
export function hocaSec(kayitlar, takimId, paket) {
  if (kayitlar.length === 0) return { neden: 'hoca-indirilmedi' };
  const d = hocaDegerlendir(kayitlar, takimId, paket);
  if (d.adaylar.size > 1) return { neden: 'hoca-belirsiz' };
  if (d.adaylar.size === 0) {
    // Kariyer satırları var ama hiçbiri bu takıma ait değil: takım kimliği uyuşmuyor (ya da yanıt başka takımın kayıtlarını getirmiş); tarih sorunu değildir.
    if (!d.gordu) return { neden: d.kariyerVar ? 'hoca-kariyerinde-takim-yok' : 'tarih-yok' };
    if (d.tarihYok) return { neden: 'tarih-yok' };
    return { neden: 'o-tarihte-gorevde-degil', ayrinti: d.sonra && d.once ? 'ikisi' : d.sonra ? 'sonra-basladi' : 'once-bitti' };
  }
  const [c] = d.adaylar.values();
  const r = adSoyad({ first: c.firstname, last: c.lastname, name: c.name });
  if (r.neden) return { neden: `hoca-${r.neden}` };
  const tam = tamResmiAd({ first: c.firstname, last: c.lastname }, r);
  return tam ? { ...r, tam } : r;
}

/**
 * Hoca tanısı (yerel CSV için; SORGU YOK): kararın yanında eski kuralla (V8) ve yeni kuralla aday sayıları ve her kariyer satırının ayrıntısı.
 * @returns { karar, eskiAday, yeniAday, sinif, satirlar: [{ hocaId, ad, baslangic, bitis, etkinBitis, takimKapanisi, gorevde, eskiGorevde }] }
 */
export function hocaTani(kayitlar, takimId, paket) {
  const karar = hocaSec(kayitlar, takimId, paket);
  if (kayitlar.length === 0) return { karar, eskiAday: 0, yeniAday: 0, sinif: 'hoca-indirilmedi', satirlar: [] };
  const yeni = hocaDegerlendir(kayitlar, takimId, paket);
  const eski = hocaDegerlendir(kayitlar, takimId, paket, { takimKapanisi: false, kisiBirlestir: false });
  const eskiGorev = new Map(eski.satirlar.map((r) => [`${r.ham.team?.id}|${r.ham.start}|${r.ham.end}|${r.o.c.id}`, r.gorevde]));
  const satirlar = yeni.satirlar.map((r) => ({
    hocaId: [...r.o.idler].join('+'), ad: [r.o.c.firstname, r.o.c.lastname].filter(Boolean).join(' ') || String(r.o.c.name ?? ''),
    baslangic: r.ham.start ?? '', bitis: r.ham.end ?? '', etkinBitis: r.etkin.end ?? '', takimKapanisi: r.kapanis ?? '',
    gorevde: r.gorevde === true ? 'evet' : r.gorevde === false ? 'hayir' : 'belirsiz',
    eskiGorevde: (() => { const g = eskiGorev.get(`${r.ham.team?.id}|${r.ham.start}|${r.ham.end}|${r.o.c.id}`); return g === true ? 'evet' : g === false ? 'hayir' : 'belirsiz'; })(),
  }));
  const eskiAday = eski.adaylar.size;
  const yeniAday = yeni.adaylar.size;
  let sinif;
  if (yeniAday === 1) sinif = eskiAday > 1 ? 'acik-uc-cozuldu' : 'tek-aday';
  else if (yeniAday > 1) sinif = 'gercek-cakisma';
  else sinif = karar.neden ?? 'aday-yok';
  return { karar, eskiAday, yeniAday, sinif, satirlar };
}

/** `tam`: API firstname + lastname'den RESMİ tam ad; yalnız gösterim adından FARKLIYSA, kısaltma içermiyorsa ve ≤ 100 karakterse (aksi halde null). */
export function tamResmiAd({ first, last }, gosterim) {
  const f = adTemizle(first);
  const l = adTemizle(last);
  if (!f || !l) return null;
  if (jetonlar(f).some(basHarfMi) || jetonlar(l).some(basHarfMi)) return null;
  const t = metinTemizle(`${f} ${l}`, TAM_UZ);
  if (t === null) return null;
  return t === tamAd(gosterim) ? null : t;
}

// --- veri okuma ---

/** Kısaltmalı mı: ilk sözcük baş harf ("V. Soyad"). */
const kisaltmaliMi = (t) => { const j = jetonlar(String(t ?? '').trim()); return j.length > 0 && basHarfMi(j[0]) && (j.length > 1 || basHarfMi(j[0])); };

/** Aynı oyuncunun farklı kayıtlarında ad değişirse kısaltmalı olmayanı tercih eder (ilk dolu değer korunur). */
const tercih = (onceki, yeni) => {
  const y = typeof yeni === 'string' ? yeni.trim() : '';
  if (!onceki) return y || null;
  if (y !== '' && kisaltmaliMi(onceki) && !kisaltmaliMi(y)) return y;
  return onceki;
};

export function isimKaynakOku(klasor) { return kaynakOku(klasor); }

function kaynakOku(klasor) {
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  if (!dok || !Array.isArray(dok.nations)) throw new Error('oyun-paketi.json yok ya da geçersiz (önce: npm run api:paket; ZIP ile de gelir).');
  const depo = new Depo(klasor);
  const toplayici = diskToplayici(); // lig/kupa kimliği için yarışma bilgisi (aynı okuma geçişlerinde toplanır; ek okuma yok)
  const takimlar = new Map();
  const takim = (id) => { if (!takimlar.has(id)) takimlar.set(id, { ad: null, kod: null, stadyum: null, sehir: null, ulke: null, teams: false }); return takimlar.get(id); };
  for (const kay of depo.hamHepsi('teams')) {
    toplayici.takimListesi(kay);
    for (const x of kay.response ?? []) {
      if (!x?.team?.id) continue;
      const b = takim(x.team.id);
      b.ad ||= x.team.name ?? null;
      b.kod ||= x.team.code ?? null;
      b.stadyum ||= x.venue?.name ?? null;
      b.sehir ||= x.venue?.city ?? null;
      b.ulke ||= x.team.country ?? null;
      b.teams = true;
    }
  }
  const oyuncular = new Map();
  const oy = (id) => { if (!oyuncular.has(id)) oyuncular.set(id, { first: null, last: null, name: null }); return oyuncular.get(id); };
  for (const kay of depo.hamHepsi('players/squads')) {
    for (const e of kay.response ?? []) {
      if (e?.team?.id) takim(e.team.id).ad ||= e.team.name ?? null;
      for (const p of e.players ?? []) if (p?.id) { const o = oy(p.id); o.name = tercih(o.name, p.name); }
    }
  }
  for (const kay of depo.hamHepsi('players')) {
    for (const x of kay.response ?? []) {
      toplayici.oyuncuKaydi(x, { tamKapsam: kay.istek?.params?.id != null || kay.istek?.params?.team != null });
      const pl = x?.player;
      if (!pl?.id) continue;
      const o = oy(pl.id);
      o.first = tercih(o.first, pl.firstname);
      o.last = tercih(o.last, pl.lastname);
      o.name = tercih(o.name, pl.name);
    }
  }
  const hocalar = new Map(); // takım kimliği → coachs kayıtları (yalnız o takımın KENDİ isteğinden gelenler; başka takımın yanıtı bu takımın hocası sayılmaz)
  let hocaKayitSayisi = 0;
  let hocaAnahtarsiz = 0; // istek parametresinde takım kimliği okunamayan coachs kaydı (tanı için)
  for (const kay of depo.hamHepsi('coachs')) {
    hocaKayitSayisi += 1;
    const t = Number(kay.istek?.params?.team);
    if (!Number.isInteger(t)) { hocaAnahtarsiz += 1; continue; }
    if (!hocalar.has(t)) hocalar.set(t, []);
    hocalar.get(t).push(kay);
  }
  const ligIndeks = new Map(); // lig kimliği → { ad, tur }
  const ulkeKupalari = new Map(); // ülke kodu → [{ id, ad }]
  const kodOfUlke = new Map(Object.entries(ULKE_ADI).map(([k, v]) => [v, k]));
  const ligKayitlari = depo.hamHepsi('leagues');
  for (const kay of ligKayitlari) {
    toplayici.ligKaydi(kay);
    for (const x of kay.response ?? []) {
      if (!x?.league?.id) continue;
      ligIndeks.set(x.league.id, { ad: x.league.name ?? null, tur: x.league.type ?? null });
      const kod = kodOfUlke.get(kay.istek?.params?.country);
      if (kod && x.league.type === 'Cup' && x.league.name) {
        const l = ulkeKupalari.get(kod) ?? [];
        if (!l.some((y) => y.id === x.league.id)) l.push({ id: x.league.id, ad: x.league.name });
        ulkeKupalari.set(kod, l);
      }
    }
  }
  // Yerel oyuncu havuzu (takım kimliği → API oyuncuları): YALNIZ kadro kanıtı gereken kulüpler için, bir kez, tembel kurulur (eslestir.mjs `apiYukle` ile aynı oyuncu ↔ takım ilişkisi). Kurulamazsa null.
  let havuz;
  const kadroHavuzu = () => {
    if (havuz !== undefined) return havuz;
    try {
      const api = apiYukle(depo, jsonOku(yol(klasor, 'ligler-elle.json'), {}));
      const m = new Map();
      for (const o of api.oyuncular) for (const t of o.takimlar) { if (!m.has(t)) m.set(t, []); m.get(t).push(o); }
      havuz = m;
    } catch { havuz = null; }
    return havuz;
  };
  return {
    kadroHavuzu, dok, depo, takimlar, oyuncular, hocalar, hocaKayitSayisi, hocaAnahtarsiz, ligIndeks, ulkeKupalari, disk: toplayici.sonuc(),
    ulkeListesiVar: new Set(ligKayitlari.map((k) => kodOfUlke.get(k.istek?.params?.country)).filter(Boolean)),
    esleme: jsonOku(yol(klasor, 'esleme.json'), null),
    tablo: jsonOku(yol(klasor, 'kimlik-tablosu.json'), null),
    ligler: depo.ligler(),
    kitaElle: jsonOku(yol(klasor, 'kita-ligleri.json'), {}),
    kupaElle: jsonOku(yol(klasor, 'kupalar-elle.json'), {}),
    isimElle: jsonOkuBom(yol(klasor, ELLE_ISIM_DOSYASI), {}) ?? {},
  };
}

/** Hocanın görevde sayılacağı gün: başlangıç kipinde paket tarihi; güncel kipte o takımın coachs yanıtlarının en yeni alınma günü (yoksa paket tarihi). */
function hocaTarihi(k, takimId, paketTarih, kip) {
  if (kip !== 'guncel') return paketTarih;
  let en = null;
  for (const kay of k.hocalar.get(takimId) ?? []) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(kay.alindi ?? ''));
    if (!m) continue;
    const t = { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) };
    if (en === null || t.y * 10000 + t.mo * 100 + t.d > en.y * 10000 + en.mo * 100 + en.d) en = t;
  }
  return en ?? paketTarih;
}

const sayac = () => ({ yazilan: 0, nedenler: {} });
const say = (s, neden) => { s.nedenler[neden] = (s.nedenler[neden] ?? 0) + 1; };

/** `isimler-elle.json` değeri → { ad, soyad } | { neden } | null. Dize: son sözcük (ve öncesindeki parçacıklar) soyad; tek sözcük = tek sözcüklü ad (boş `ad`). Nesnede `ad` yoksa/boşsa da tek sözcüklü ad. */
export function elleAd(deger) {
  if (deger === undefined || deger === null) return null;
  let ad;
  let soyad;
  if (typeof deger === 'string') {
    const t = jetonlar(adTemizle(deger) ?? '');
    if (t.length === 0) return { neden: 'elle-ad-gecersiz' };
    if (t.length === 1) {
      const tek = metinTemizle(t[0], UZ_AD);
      return tek === null ? { neden: 'elle-ad-gecersiz' } : { ad: '', soyad: tek, tek: true };
    }
    let k = t.length - 1;
    while (k > 1 && PARCACIK.has(jn(t[k - 1]))) k -= 1;
    ad = t.slice(0, k).join(' ');
    soyad = t.slice(k).join(' ');
  } else if (typeof deger === 'object') ({ ad, soyad } = deger);
  else return { neden: 'elle-ad-gecersiz' };
  const bosAd = ad === undefined || ad === null || (typeof ad === 'string' && ad.trim() === '');
  const a = bosAd ? '' : metinTemizle(ad, UZ_AD);
  const s = metinTemizle(soyad, UZ_AD);
  return a === null || s === null ? { neden: 'elle-ad-gecersiz' } : { ad: a, soyad: s };
}

/** Kip metni → 'baslangic' | 'guncel' | null (tanınmayan/boş değer YOK sayılır; yanlış kip sessizce seçilmez). */
export function hocaKipiCoz(deger) {
  const t = String(deger ?? '').trim().toLocaleLowerCase('tr').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ü/g, 'u').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ö/g, 'o');
  if (t === 'guncel') return 'guncel';
  if (t === 'baslangic' || t === 'temmuz') return 'baslangic';
  return null;
}

/**
 * Hoca kipi önceliği: (1) AÇIK ortam değişkeni `API_FOOTBALL_HOCA_KIPI` (menü 9 seçimi; `isimUret` bunu tercih dosyasına YAZAR) > (2) `tercih.json` >
 * (3) üretimden ÖNCE var olan `gercek-isimler.json`'un `hocaKipi` üst verisi > (4) 'baslangic'. Dosya yazmaz.
 * @returns {{ kip: 'baslangic'|'guncel', kaynak: 'ortam'|'tercih'|'paket'|'varsayilan', ortamKip: 'baslangic'|'guncel'|null }}
 */
export function hocaKipiTercihi({ env = process.env, klasor = null } = {}) {
  const dizin = klasor ?? isimKlasoru(env);
  const ortamKip = hocaKipiCoz(env.API_FOOTBALL_HOCA_KIPI);
  if (ortamKip) return { kip: ortamKip, kaynak: 'ortam', ortamKip };
  const tercih = hocaKipiCoz(jsonOkuBom(yol(dizin, TERCIH_DOSYASI), null)?.hocaKipi);
  if (tercih) return { kip: tercih, kaynak: 'tercih', ortamKip: null };
  const eskiPaket = hocaKipiCoz(jsonOkuBom(yol(dizin, ISIM_DOSYASI), null)?.hocaKipi);
  if (eskiPaket) return { kip: eskiPaket, kaynak: 'paket', ortamKip: null };
  return { kip: 'baslangic', kaynak: 'varsayilan', ortamKip: null };
}

/** Tercihi kalıcı yazar (yalnız menü 9 / `isimUret` açık seçimi çağırır). */
export function hocaKipiTercihiYaz(kip, klasor) {
  if (!HOCA_KIPLERI.includes(kip)) throw new Error(`Geçersiz hoca kipi: ${String(kip)}`);
  atomikYaz(yol(klasor, TERCIH_DOSYASI), `${JSON.stringify({ surum: 1, hocaKipi: kip }, null, 1)}\n`);
}

/**
 * Paketi kurar (dosya yazmaz). @returns { paket, satirlar, ozet, envanter }
 * `satirlar`: adlı rapor satırları (yalnız yerel CSV'ye gider); `ozet` ve `envanter`: AD İÇERMEYEN sayılar.
 */
export function isimPaketiKur({ env = process.env, simdi = () => Date.now(), zayifKanitDahil = false, hocaKipi: hocaKipiIstek = null, kaynak = null } = {}) {
  const klasor = veriKlasoru(env);
  const k = kaynak ?? kaynakOku(klasor);
  const bas = k.dok.startDay ?? { year: 2026, month: 7, day: 1 };
  const paketTarih = { y: bas.year, mo: bas.month, d: bas.day };
  // Hoca kipi: 'baslangic' = oyunun başlangıç tarihinde görevde olan; 'guncel' = coachs yanıtının ALINDIĞI günde görevde olan. `hocaKipi` verilmezse öncelik: açık ortam > tercih.json > önceki paket > başlangıç (hocaKipiTercihi).
  const hocaKipi = hocaKipiCoz(hocaKipiIstek) ?? hocaKipiTercihi({ env }).kip;
  const satirlar = [];
  const paket = { surum: ISIM_SURUM, tur: 'isim-paketi', kimlikKipi: 'sha256-16', hocaKipi, uretim: new Date(simdi()).toISOString().slice(0, 10), uyari: 'Bu dosya gerçek adlar içerir; yalnız kendi cihazınızda kullanın, paylaşmayın, depoya eklemeyin.', oyuncular: {}, kulupler: {}, hocalar: {}, ligler: {}, kupalar: {} };
  const ozet = { oyuncu: sayac(), kulup: sayac(), stadyum: { yazilan: 0 }, kod: { yazilan: 0 }, hoca: sayac(), lig: sayac(), kitaKupa: sayac(), ulusalKupa: sayac() };
  const tani = { hoca: [], kulup: [], ligKupa: [], kadro: [], sehir: [] }; // yerel tanı CSV'leri (ad içerir; yalnız veri-yerel/isimler)
  const envanter = { kulupDogrulanan: 0, takimKaydiYok: [], takimKaydiYokLig: new Set(), hocaKaydiYok: 0, profilEksikOyuncu: 0, ligAdiYok: 0, kupaDiskteYok: 0, ulkeListesiYok: [], ulkeListesiYokAna: 0, kulupsuzUlke: 0 };

  // ---- kulüpler (+ stadyum, kod) ve hocalar ----
  const kulupAnahtarlari = new Map(); // tablo anahtarı → kulüp anahtarı (yazılanlar)
  let oyuncuToplam = 0;
  const takimSahibi = new Map();
  const adaylar = [];
  for (const n of k.dok.nations) {
    for (const l of n.leagues ?? []) {
      for (const c of l.clubs ?? []) {
        oyuncuToplam += (c.players ?? []).length;
        const tabloAnahtari = String(c.key ?? `${n.code}|${l.tier}|${c.name}`);
        adaylar.push({ n, l, c, tabloAnahtari, kayit: k.tablo?.kulupler?.[tabloAnahtari] ?? null });
      }
    }
  }
  for (const a of adaylar) if (a.kayit?.durum === 'dogrulandi' && a.kayit.apiTakimId) takimSahibi.set(a.kayit.apiTakimId, (takimSahibi.get(a.kayit.apiTakimId) ?? 0) + 1);
  const kulupAnahtarSayisi = new Map();
  for (const a of adaylar) { const ka = kulupAnahtari(a.n.code, a.c.name); kulupAnahtarSayisi.set(ka, (kulupAnahtarSayisi.get(ka) ?? 0) + 1); }
  // Lig bağlamı (zayıf kanıt incelemesi): eski lig doğrulaması kaydı, ligin diskteki takım listeleri ve takım adları.
  const ligKayitlari = k.ligler?.ligler ?? [];
  const ligKaydiBul = (kayit, kod, kademe) => {
    const aday = ligKayitlari.filter((x) => x.apiId && x.apiId === kayit.ligId);
    return aday.find((x) => x.kod === kod && Number(x.kademe) === Number(kademe)) ?? aday[0] ?? null;
  };
  const takimAdi = (id) => k.takimlar.get(id)?.ad ?? null;
  const kulupSinifi = new Map(); // tablo anahtarı → 'onayli' | 'lig-baglami' | 'zayif-dahil' (kabul edilen kulüpler; ad kontrolünden önce)
  // V8.3: şüpheli kulüp koruması için kulüp başına eşleşen oyuncu oranı (esleme.json: yazılacak kadar güvenli bireysel eşleşmeler ÷ döküm oyuncusu). esleme.json yoksa oran bilinmez, koruma uygulanmaz.
  const eslesenKimlik = k.esleme && Array.isArray(k.esleme.oyuncular) ? new Set(k.esleme.oyuncular.filter((o) => typeof o.guven !== 'number' || o.guven >= ESIK.kabul).map((o) => String(o.oyunKimlik))) : null;
  const kulupSupheli = { adet: 0, digerAdet: 0, kullaniciOnayli: 0, liste: [] };
  for (const { n, l, c, tabloAnahtari, kayit } of adaylar) {
    const ka = kulupAnahtari(n.code, c.name);
    const rapor = (durum, neden, ad = '', ayrinti = '') => satirlar.push({ tur: 'kulup', anahtar: ka, durum, neden, ad, paketAd: c.name, ulke: n.code, kademe: l.tier, ayrinti });
    let neden = null;
    let ayrinti = '';
    let olSonuc = null;
    if (!kayit) neden = 'kimlik-tablosunda-yok';
    else if (kayit.durum !== 'dogrulandi' || !kayit.apiTakimId) neden = kayit.durum === 'supheli' ? 'supheli' : 'eslesmedi';
    else {
      // Kabul ölçütü: bağımsız onaylı kayıt aynen; eski lig doğrulamasından taşınıp onayı olmayan kayıt YALNIZ yapısal "lig bağlamı" ölçütlerinin hepsi sağlanırsa (isim-kulup.mjs).
      const t = k.takimlar.get(kayit.apiTakimId);
      const ligKayit = kayit.ligId ? ligKaydiBul(kayit, n.code, l.tier) : null;
      // Bağımsız kanıt girdileri (yalnız bağımsız onaysız, eski lig doğrulamasından taşınan kayıtlar için gerekir): yerel havuzdan kadro örtüşmesi, ülke uyumu, şehir eşdeğerliği.
      let kadro = null;
      let ulkeUyumu = null;
      let sehirBilgi = null;
      if (kayit.kaynak === 'ligler.json' && (kayit.onaylar ?? []).length === 0) {
        const havuz = k.kadroHavuzu()?.get(kayit.apiTakimId) ?? null;
        kadro = kadroOrtusmesiSay(c.players ?? [], havuz, (g, a) => oyuncuSkoru(g, a, a.guncel === kayit.apiTakimId));
        const tUlke = t?.ulke ? ulkeSade(t.ulke) === ulkeSade(ULKE_ADI[n.code]) : null;
        ulkeUyumu = tUlke === true || ligKayit?.kod === n.code || kayit.kanit?.ulke === 1 ? true : (tUlke === false ? false : null);
        if (c.city && t?.sehir) sehirBilgi = { paket: c.city, api: t.sehir };
      }
      const ol = kulupKabulOlcutu({
        kayit, kod: n.code, kademe: l.tier, paketAd: c.name, ligKayit, takim: t?.ad ? { ad: t.ad } : null,
        ligTakimlari: kayit.ligId ? (k.disk.ligTakim.get(kayit.ligId) ?? null) : null, takimAdi, benzerlik: kulupBenzerlik, kadro, ulkeUyumu, sehirBilgi,
      });
      olSonuc = ol;
      if (kadro || sehirBilgi) {
        // Yerel tanı (ad içerir; yalnız veri-yerel/isimler): kadro kanıt satırı + şehir araştırması.
        if (kadro) tani.kadro.push({ anahtar: ka, ulke: n.code, kademe: l.tier, paketAd: c.name, takimId: kayit.apiTakimId, takimAd: t?.ad ?? '', sinif: ol.sinif, kabul: ol.kabul ? 'evet' : 'hayir', eslesen: kadro.eslesen, paketOyuncu: kadro.paketOyuncu, apiOyuncu: kadro.apiOyuncu, oran: kadro.oran, ulkeUyumu: ulkeUyumu === null ? 'bilinmiyor' : ulkeUyumu ? 'evet' : 'hayir', sehirKarar: ol.sehir?.karar ?? '', engelleyen: ol.ret.join('+') });
      }
      if (c.city && t?.sehir) {
        const sk = ol.sehir ?? sehirKarar(c.city, t.sehir, n.code);
        const ham = typeof kayit.kanit?.sehir === 'number' ? kayit.kanit.sehir : sk.ham;
        if (sk.karar !== 'ayni' && sk.karar !== 'bilinmiyor' || (typeof ham === 'number' && ham < 0.85)) {
          const celiski = sehirCelisiyorMu(sk, typeof kayit.kanit?.sehir === 'number' ? kayit.kanit.sehir : null);
          tani.sehir.push({ anahtar: ka, ulke: n.code, kademe: l.tier, paketAd: c.name, paketSehir: c.city, apiSehir: t.sehir, stadyum: t.stadyum ?? '', ham, karar: sk.karar, neden: sk.neden, sonKarar: celiski ? 'celiski' : sk.karar === 'esdeger' || sk.karar === 'il-ilce' ? 'celiski-kalkti' : 'celiski-degil' });
        }
      }
      const oyuncuSay = (c.players ?? []).length;
      const eslesenSay = eslesenKimlik ? (c.players ?? []).filter((p) => eslesenKimlik.has(String(p.key))).length : null;
      const supheliOran = eslesenSay !== null && oyuncuSay >= SUPHELI_KULUP.enAzOyuncu && eslesenSay / oyuncuSay < SUPHELI_KULUP.enAzOran ? Number((eslesenSay / oyuncuSay).toFixed(3)) : null;
      // Kullanıcının elle onayladığı eşleşme (kaynak elle + kilitli + doğrulandı) bu korumayla EZİLMEZ: kullanıcı kararıdır; yalnız sayılır.
      const kullaniciOnayli = kayit.kaynak === 'elle' && kayit.kilitli === true && kayit.durum === 'dogrulandi';
      if (supheliOran !== null && kullaniciOnayli) kulupSupheli.kullaniciOnayli = kulupSupheli.kullaniciOnayli + 1;
      if (supheliOran !== null && !kullaniciOnayli && (ol.kabul || zayifKanitDahil)) {
        // Kulübün oyuncularının çoğu bağlı takımda görünmüyor: kimlik tablosundaki takım büyük olasılıkla yanlış; ad, stadyum ve hoca YAZILMAZ (oyuncuların bireysel eşleşmeleri etkilenmez).
        neden = SUPHELI_KULUP.neden;
        ayrinti = `eslesen=${eslesenSay}/${oyuncuSay}+oran=${supheliOran}+takim=${kayit.apiTakimId}`;
        kulupSupheli.adet += 1;
        kulupSupheli.liste.push({ anahtar: ka, ulke: n.code, kademe: l.tier, paketAd: c.name, paketOyuncu: oyuncuSay, eslesen: eslesenSay, oran: supheliOran, apiTakimId: kayit.apiTakimId });
      } else if (supheliOran !== null && !kullaniciOnayli) kulupSupheli.digerAdet += 1;
      if (neden === SUPHELI_KULUP.neden) { /* yukarıda reddedildi */ }
      else if (ol.kabul) {
        kulupSinifi.set(tabloAnahtari, ol.sinif);
        ayrinti = ol.sinif === 'lig-baglami' || ol.sinif === 'kadro-kanitli' ? ol.ayrinti.join('+') : '';
        if (ol.sinif === 'lig-baglami') ozet.kulup.ligBaglami = (ozet.kulup.ligBaglami ?? 0) + 1;
        if (ol.sinif === 'kadro-kanitli') { ozet.kulup.kadroKanitli = (ozet.kulup.kadroKanitli ?? 0) + 1; ayrinti += `+eslesen=${ol.kadro.eslesen}/${ol.kadro.paketOyuncu}`; }
      }
      else if (zayifKanitDahil) { kulupSinifi.set(tabloAnahtari, 'zayif-dahil'); ayrinti = `zayif-dahil:${ol.ayrinti.join('+')}`; }
      else {
        neden = 'zayif-kanit';
        ayrinti = ol.ayrinti.join('+');
        ozet.kulup.zayifAyrinti ??= {};
        for (const kod of ol.ret) ozet.kulup.zayifAyrinti[kod] = (ozet.kulup.zayifAyrinti[kod] ?? 0) + 1;
        for (const kod of ol.eksik) ozet.kulup.zayifEksik = { ...(ozet.kulup.zayifEksik ?? {}), [kod]: ((ozet.kulup.zayifEksik ?? {})[kod] ?? 0) + 1 };
      }
    }
    if (neden === null && (takimSahibi.get(kayit.apiTakimId) ?? 0) > 1) neden = 'ayni-takim-birden-cok-kulupte';
    else if (neden === null && (kulupAnahtarSayisi.get(ka) ?? 0) > 1) neden = 'anahtar-cakismasi';
    if (neden === null) {
      const t = k.takimlar.get(kayit.apiTakimId) ?? { ad: null, kod: null, stadyum: null, teams: false };
      const ad = metinTemizle(t.ad ?? kayit.apiAd, UZ_AD);
      if (ad === null) neden = t.ad || kayit.apiAd ? 'ad-gecersiz-ya-da-uzun' : 'ad-yok';
      else if (Object.keys(paket.kulupler).length >= SINIR.kulup) neden = 'sinir-asildi';
      else {
        const kayitYeni = { ad };
        const kodT = metinTemizle(t.kod, 3);
        if (kodT !== null && /^[\p{L}\p{N}]{3}$/u.test(kodT)) { kayitYeni.kod = kodT.toLocaleUpperCase('tr'); ozet.kod.yazilan += 1; }
        const stad = metinTemizle(t.stadyum, UZ_AD);
        if (stad !== null) { kayitYeni.stadyum = stad; ozet.stadyum.yazilan += 1; }
        paket.kulupler[ka] = kayitYeni;
        kulupAnahtarlari.set(tabloAnahtari, ka);
        ozet.kulup.yazilan += 1;
        envanter.kulupDogrulanan += 1;
        if (!t.teams) { envanter.takimKaydiYok.push(kayit.apiTakimId); if (kayit.ligId) envanter.takimKaydiYokLig.add(kayit.ligId); }
        rapor('yazildi', kayitYeni.stadyum ? 'stadyumlu' : 'stadyumsuz', ad, ayrinti);
        // hoca
        const hocaTarih = hocaTarihi(k, kayit.apiTakimId, paketTarih, hocaKipi);
        const hocaT = hocaTani(k.hocalar.get(kayit.apiTakimId) ?? [], kayit.apiTakimId, hocaTarih);
        const h = hocaT.karar;
        ozet.hoca.sinif ??= {};
        ozet.hoca.sinif[hocaT.sinif] = (ozet.hoca.sinif[hocaT.sinif] ?? 0) + 1;
        if (hocaT.eskiAday > 1) ozet.hoca.eskiBelirsiz = (ozet.hoca.eskiBelirsiz ?? 0) + 1;
        if (hocaT.yeniAday > 1) ozet.hoca.yeniBelirsiz = (ozet.hoca.yeniBelirsiz ?? 0) + 1;
        const hocaTaniBilgi = { anahtar: ka, ulke: n.code, kademe: l.tier, paketAd: c.name, takimId: kayit.apiTakimId, takimAd: ad, karar: h.neden ? 'atlandi' : 'yazildi', neden: h.neden ?? '', ayrinti: h.ayrinti ?? '', sinif: hocaT.sinif, eskiAday: hocaT.eskiAday, yeniAday: hocaT.yeniAday, kayitSayisi: (k.hocalar.get(kayit.apiTakimId) ?? []).length, kip: hocaKipi, paketTarihi: `${hocaTarih.y}-${String(hocaTarih.mo).padStart(2, '0')}-${String(hocaTarih.d).padStart(2, '0')}`, secilen: h.neden ? '' : tamAd(h) };
        if (hocaT.satirlar.length === 0) tani.hoca.push({ ...hocaTaniBilgi, satir: null });
        for (const sr of hocaT.satirlar) tani.hoca.push({ ...hocaTaniBilgi, satir: sr });
        const hocaSatir = (durum, neden2, ad2 = '', ayr = '') => satirlar.push({ tur: 'hoca', anahtar: ka, durum, neden: neden2, ad: ad2, paketAd: c.name, ulke: n.code, kademe: l.tier, ayrinti: ayr });
        if (h.neden) {
          say(ozet.hoca, h.neden);
          if (h.ayrinti) { ozet.hoca.ayrinti ??= {}; ozet.hoca.ayrinti[h.ayrinti] = (ozet.hoca.ayrinti[h.ayrinti] ?? 0) + 1; }
          if (h.neden === 'hoca-indirilmedi') envanter.hocaKaydiYok += 1;
          hocaSatir('atlandi', h.neden, '', h.ayrinti ?? '');
        } else if (Object.keys(paket.hocalar).length >= SINIR.hoca) say(ozet.hoca, 'sinir-asildi');
        else {
          paket.hocalar[ka] = kisiKaydi(h);
          ozet.hoca.yazilan += 1;
          hocaSatir('yazildi', '', tamAd(h), hocaKipi === 'guncel' ? 'guncel-kip' : '');
        }
        continue;
      }
    }
    say(ozet.kulup, neden);
    rapor('atlandi', neden, '', ayrinti);
    {
      const apiId = kayit?.apiTakimId ?? null;
      const t = apiId ? k.takimlar.get(apiId) : null;
      const plan = neden === SUPHELI_KULUP.neden
        ? { gereken: ['kulübün paket oyuncularının çoğu bağlı takımda görünmüyor; bağlı takım yanlış olabilir'], sorgu: 0, sorguUc: ['(sorgu yok)'], sorgusuz: 'menü 23 (kulup-duzelt: kanıtlıysa otomatik, değilse yazılı onayla) ya da elle onay; sonra menü 7 ve 9' }
        : kulupCozumPlani({ neden, ret: olSonuc?.ret ?? [], eksik: olSonuc?.eksik ?? [], apiTakimId: apiId, ligId: kayit?.ligId ?? null, takimKaydiVar: Boolean(t?.teams) });
      tani.kulup.push({
        anahtar: ka, tabloAnahtari, ulke: n.code, kademe: l.tier, paketAd: c.name, apiTakimId: apiId ?? '', apiAd: t?.ad ?? kayit?.apiAd ?? '', durum: kayit?.durum ?? '', kaynak: kayit?.kaynak ?? '', kilitli: kayit?.kilitli === true ? 'evet' : 'hayir',
        onaySayisi: (kayit?.onaylar ?? []).length, kullaniciOnayli: kayit && kullaniciOnayliMi(kayit) ? 'evet' : 'hayir', neden, ayrinti, ret: (olSonuc?.ret ?? []).join('+'), eksikKanit: (olSonuc?.eksik ?? []).join('+'),
        gereken: plan.gereken.join(' | '), uc: plan.sorguUc.join(' | '), sorgu: plan.sorgu, sorgusuz: plan.sorgusuz,
      });
    }
    // Kulüp yazılmadıysa hocası da yazılamaz: bu görünür olsun (eskiden bu satır hiç yoktu; "hoca aktarılmadı" tanısı için).
    say(ozet.hoca, 'kulup-yazilmadi');
    satirlar.push({ tur: 'hoca', anahtar: ka, durum: 'atlandi', neden: 'kulup-yazilmadi', ad: '', paketAd: c.name, ulke: n.code, kademe: l.tier, ayrinti: neden });
    tani.hoca.push({ anahtar: ka, ulke: n.code, kademe: l.tier, paketAd: c.name, takimId: kayit?.apiTakimId ?? '', takimAd: '', karar: 'atlandi', neden: 'kulup-yazilmadi', ayrinti: neden, sinif: 'kulup-yazilmadi', eskiAday: '', yeniAday: '', kayitSayisi: kayit?.apiTakimId ? (k.hocalar.get(kayit.apiTakimId) ?? []).length : '', kip: hocaKipi, paketTarihi: '', secilen: '', satir: null });
  }

  // ---- oyuncular ----
  const pakettekiler = new Set();
  for (const n of k.dok.nations) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const p of c.players ?? []) pakettekiler.add(String(p.key));
  const esleme = k.esleme?.oyuncular ?? [];
  const apiSayisi = new Map();
  for (const o of esleme) apiSayisi.set(o.apiId, (apiSayisi.get(o.apiId) ?? 0) + 1);
  const eslemeSayisi = new Set(esleme.map((o) => o.oyunKimlik)).size;
  for (const o of esleme) {
    const anahtar = oyuncuAnahtari(o.oyunKimlik);
    let ayr = '';
    const rapor = (durum, neden, ad = '') => satirlar.push({ tur: 'oyuncu', anahtar, durum, neden, ad, paketAd: '', ulke: '', kademe: '', ayrinti: ayr, oyunKimlik: o.oyunKimlik, apiId: o.apiId });
    let neden = null;
    let ad = null;
    if (!pakettekiler.has(String(o.oyunKimlik))) neden = 'dokumde-yok';
    else if (!(o.guven >= ESIK.kabul)) neden = 'guven-dusuk';
    else if ((apiSayisi.get(o.apiId) ?? 0) > 1) neden = 'ayni-api-kimligi-birden-cok-oyuncuda';
    else if (paket.oyuncular[anahtar]) neden = 'anahtar-cakismasi';
    else {
      const b = k.oyuncular.get(o.apiId);
      const elle = elleAd(k.isimElle?.[String(o.oyunKimlik)] ?? k.isimElle?.[`api:${o.apiId}`]);
      if (elle?.neden) neden = elle.neden;
      else if (elle) { ad = elle; ozet.oyuncu.elle = (ozet.oyuncu.elle ?? 0) + 1; }
      else if (!b) { neden = 'ad-diskte-yok'; envanter.profilEksikOyuncu += 1; }
      else {
        const r = adSoyad(b);
        if (r.neden) {
          neden = r.neden;
          if (r.neden === 'gecersiz-ya-da-uzun') ayr = isimGecersizAyrinti(b);
          if (!b.first && !b.last) envanter.profilEksikOyuncu += 1;
        } else { const tam = tamResmiAd({ first: b.first, last: b.last }, r); ad = tam ? { ...r, tam } : r; if (tam) ozet.oyuncu.tam = (ozet.oyuncu.tam ?? 0) + 1; }
      }
    }
    if (neden === null && Object.keys(paket.oyuncular).length >= SINIR.oyuncu) neden = 'sinir-asildi';
    if (neden === null) {
      paket.oyuncular[anahtar] = kisiKaydi(ad);
      ozet.oyuncu.yazilan += 1;
      if (ad.tek === true) ozet.oyuncu.tekSozcuk = (ozet.oyuncu.tekSozcuk ?? 0) + 1;
      rapor('yazildi', '', tamAd(ad));
    } else {
      say(ozet.oyuncu, neden);
      rapor('atlandi', neden);
    }
  }
  ozet.oyuncu.toplam = oyuncuToplam;
  ozet.oyuncu.eslesmeyen = Math.max(0, oyuncuToplam - eslemeSayisi);
  ozet.oyuncu.eslesipYazilmayan = Math.max(0, eslemeSayisi - ozet.oyuncu.yazilan);
  ozet.oyuncu.kurgusal = oyuncuToplam - ozet.oyuncu.yazilan;

  // ---- ligler ----
  // Kaynak 1: eski lig doğrulaması (ligler.json, durum 'dogrulandi'). Kaynak 2: KİMLİK EŞLEŞTİRME (isim-kimlik.mjs): oyundaki kademenin bağımsız onaylı kulüplerinin
  // API ligin takım listesinde örtüşmesi + ülke + tür + sezon kapsamı. İkisi çelişirse yazılmaz; yalnız biri doğruluyorsa o kullanılır. Ad her zaman API'nin kendi kaydından.
  const dokLigleri = new Set();
  for (const n of k.dok.nations) for (const l of n.leagues ?? []) dokLigleri.add(`${n.code}|${l.tier}`);
  const oyunLigleri = [];
  for (const n of k.dok.nations) {
    for (const l of n.leagues ?? []) {
      if ((l.clubs ?? []).length === 0) continue;
      oyunLigleri.push({
        anahtar: `${n.code}|${l.tier}`, kod: n.code, kademe: l.tier,
        kulupler: l.clubs.map((c) => {
          const ta = String(c.key ?? `${n.code}|${l.tier}|${c.name}`);
          const kay = k.tablo?.kulupler?.[ta];
          const id = kay?.durum === 'dogrulandi' && kay.apiTakimId ? kay.apiTakimId : null;
          return { apiTakimId: id, guclu: id !== null && (kulupSinifi.get(ta) === 'onayli' || kulupSinifi.get(ta) === 'kadro-kanitli') && (takimSahibi.get(id) ?? 0) === 1 };
        }),
      });
    }
  }
  const kimlikLig = ligKimligiKur({ oyunLigleri, disk: k.disk });
  const kimlikHarita = new Map(kimlikLig.map((r) => [r.anahtar, r]));
  ozet.lig.kimlik = { dogrulandi: kimlikLig.filter((r) => r.durum === 'dogrulandi').length, toplam: kimlikLig.length, nedenler: {} };
  for (const r of kimlikLig) if (r.durum !== 'dogrulandi') say(ozet.lig.kimlik, r.neden);
  for (const r of kimlikLig) satirlar.push({ tur: 'lig-kimlik', anahtar: r.anahtar, durum: r.durum === 'dogrulandi' ? 'kabul' : 'atlandi', neden: r.neden ?? '', ad: r.ad ?? '', paketAd: '', ulke: r.kod, kademe: r.kademe, ayrinti: `guven=${r.guven ?? ''};puan=${r.puan ?? ''};oran=${r.kanit.oran ?? ''};eslesen=${r.kanit.eslesen ?? ''};guclu=${r.kanit.gucluKulup};toplam=${r.kanit.toplamKulup ?? ''};fark=${r.kanit.fark ?? ''}` });
  const eskiLigler = new Map();
  for (const l of k.ligler?.ligler ?? []) eskiLigler.set(`${l.kod}|${l.kademe}`, l);
  const ligKimlikSatirlari = [];
  for (const anahtar of [...new Set([...eskiLigler.keys(), ...kimlikHarita.keys()])].sort()) {
    const l = eskiLigler.get(anahtar) ?? null;
    const kr = kimlikHarita.get(anahtar) ?? null;
    const [ulkeKod, kademeMetni] = anahtar.split('|');
    let ayrinti = '';
    const rapor = (durum, neden, ad = '') => satirlar.push({ tur: 'lig', anahtar, durum, neden, ad, paketAd: '', ulke: ulkeKod, kademe: kademeMetni, ayrinti });
    const eskiTamam = l !== null && l.durum === 'dogrulandi' && Boolean(l.apiId);
    const yeniTamam = kr?.durum === 'dogrulandi';
    let neden = null;
    let ad = null;
    let kaynak = null;
    if (eskiTamam && yeniTamam && l.apiId !== kr.apiId) { neden = 'kimlik-celiski'; ayrinti = 'eski-kayit-ile-kimlik-farkli'; }
    else if (!eskiTamam && !yeniTamam) { neden = l ? 'dogrulanmadi' : `kimlik-${kr?.neden ?? 'yok'}`; ayrinti = kr?.neden ? `kimlik:${kr.neden}` : ''; }
    else if (!/^[A-Z0-9]{2,5}\|\d{1,2}$/.test(anahtar) || !dokLigleri.has(anahtar)) neden = 'dokumde-yok';
    else {
      const id = yeniTamam ? kr.apiId : l.apiId;
      kaynak = yeniTamam ? (eskiTamam ? 'ligler.json+kimlik' : 'kimlik') : 'ligler.json';
      const hamAd = yeniTamam ? (kr.ad ?? k.ligIndeks.get(id)?.ad ?? l?.apiAd) : (l.apiAd ?? k.ligIndeks.get(id)?.ad);
      ad = metinTemizle(hamAd, UZ_AD);
      if (ad === null) { neden = hamAd ? 'ad-gecersiz-ya-da-uzun' : 'ad-yok'; if (neden === 'ad-yok') envanter.ligAdiYok += 1; }
      else ayrinti = `kaynak=${kaynak}`;
    }
    if (neden === null && Object.keys(paket.ligler).length >= SINIR.lig) neden = 'sinir-asildi';
    const ligTani = (durumT, nedenT) => tani.ligKupa.push(ligTaniSatiri({ anahtar, kod: ulkeKod, kademe: kademeMetni, r: kr, eski: l, durum: durumT, neden: nedenT, kaynak, ad, disk: k.disk, ulkeListesiVar: k.ulkeListesiVar }));
    if (neden === null) {
      ligTani('yazildi', null);
      paket.ligler[anahtar] = { ad };
      ozet.lig.yazilan += 1;
      ozet.lig.kaynak ??= {};
      ozet.lig.kaynak[kaynak] = (ozet.lig.kaynak[kaynak] ?? 0) + 1;
      rapor('yazildi', '', ad);
      ligKimlikSatirlari.push({ anahtar, apiId: yeniTamam ? kr.apiId : l.apiId, kaynak, ad, guven: yeniTamam ? kr.guven : 'eski-dogrulama', puan: yeniTamam ? kr.puan : null, kanit: yeniTamam ? kr.kanit : { eskiDogrulama: { oran: l.oran ?? null, eslesen: l.eslesen ?? null, toplam: l.toplam ?? null } } });
    } else { ligTani('yazilmadi', neden); say(ozet.lig, neden); rapor('atlandi', neden); }
  }

  // ---- kıta kupaları (tür 2/3/4): doğrulanmış ve sınıfı kanıtlı olanlar ----
  const avr = k.ligler?.avrupaKupalari ?? null;
  const kupaYaz = (anahtar, ad, ozetKume, rapor) => {
    if (Object.keys(paket.kupalar).length >= SINIR.kupa) { say(ozetKume, 'sinir-asildi'); return; }
    paket.kupalar[anahtar] = { ad };
    ozetKume.yazilan += 1;
    rapor('yazildi', '', ad);
  };
  if (!avr || avr.durum !== 'dogrulandi') say(ozet.kitaKupa, 'kupalar-dogrulanmadi');
  else {
    const siniflar = [];
    for (const c of avr.kupalar ?? []) {
      const id = c.id ?? c.apiId;
      const elle = k.kitaElle?.[String(id)];
      const sinif = KUPA_TURU[elle] ? elle : avr.sinifDurum === 'dogrulandi' && KUPA_TURU[c.sinif] ? c.sinif : null;
      siniflar.push({ c, id, sinif });
    }
    const kullanilan = new Map();
    for (const s of siniflar) if (s.sinif) kullanilan.set(s.sinif, (kullanilan.get(s.sinif) ?? 0) + 1);
    for (const { c, id, sinif } of siniflar) {
      const anahtar = sinif ? `${KUPA_TURU[sinif]}|-` : `?|${id}`;
      const rapor = (durum, neden, ad = '') => satirlar.push({ tur: 'kita-kupasi', anahtar, durum, neden, ad, paketAd: '', ulke: '', kademe: '' });
      if (!sinif) { say(ozet.kitaKupa, 'sinif-supheli'); rapor('atlandi', 'sinif-supheli'); continue; }
      if (kullanilan.get(sinif) > 1) { say(ozet.kitaKupa, 'sinif-cakismasi'); rapor('atlandi', 'sinif-cakismasi'); continue; }
      const ad = metinTemizle(c.ad ?? k.ligIndeks.get(id)?.ad, UZ_AD);
      if (ad === null) { say(ozet.kitaKupa, 'ad-yok-ya-da-uzun'); rapor('atlandi', 'ad-yok-ya-da-uzun'); continue; }
      kupaYaz(anahtar, ad, ozet.kitaKupa, rapor);
    }
  }

  // ---- ulusal kupa / süper kupa / play-off: yalnız KULLANICI SEÇİMİYLE (kupalar-elle.json: {"0|KOD": <API lig kimliği>}) ve diskte türü "Cup" doğrulanmışsa ----
  const ulkeKodlari = new Set(k.dok.nations.map((n) => n.code));
  for (const [anahtar, id] of Object.entries(k.kupaElle ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    const rapor = (durum, neden, ad = '') => satirlar.push({ tur: 'ulusal-kupa', anahtar, durum, neden, ad, paketAd: '', ulke: anahtar.split('|')[1] ?? '', kademe: '' });
    const m = /^([015])\|([A-Z0-9]{2,5})$/.exec(anahtar);
    if (!m || !ulkeKodlari.has(m[2]) || !ULUSAL_KUPA_TURLERI.includes(Number(m[1]))) { say(ozet.ulusalKupa, 'anahtar-gecersiz'); rapor('atlandi', 'anahtar-gecersiz'); continue; }
    const kayit = k.ligIndeks.get(Number(id));
    if (!kayit) { say(ozet.ulusalKupa, 'kupa-diskte-yok'); envanter.kupaDiskteYok += 1; rapor('atlandi', 'kupa-diskte-yok'); continue; }
    if (kayit.tur !== 'Cup') { say(ozet.ulusalKupa, 'tur-kupa-degil'); rapor('atlandi', 'tur-kupa-degil'); continue; }
    const ad = metinTemizle(kayit.ad, UZ_AD);
    if (ad === null) { say(ozet.ulusalKupa, 'ad-yok-ya-da-uzun'); rapor('atlandi', 'ad-yok-ya-da-uzun'); continue; }
    kupaYaz(anahtar, ad, ozet.ulusalKupa, rapor);
  }
  // Otomatik kimlik (isim-kimlik.mjs): kullanıcının kupalar-elle.json seçimi ÖNCELİKLİDİR; seçilmemiş anahtarlar için ülke + tür (Cup) + katılım örtüşmesi + süre yapısıyla bulunan,
  // güveni yüksek ve tek adaylı yarışma yazılır. Yükselme play-off'u ("5|…") hiçbir zaman otomatik yazılmaz.
  const kupaUlkeleri = [];
  for (const n of k.dok.nations) {
    const takimlar = new Set();
    for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) {
      const kay = k.tablo?.kulupler?.[String(c.key ?? `${n.code}|${l.tier}|${c.name}`)];
      const sinif = kulupSinifi.get(String(c.key ?? `${n.code}|${l.tier}|${c.name}`));
      if (kay?.durum === 'dogrulandi' && kay.apiTakimId && (sinif === 'onayli' || sinif === 'lig-baglami' || sinif === 'kadro-kanitli') && (takimSahibi.get(kay.apiTakimId) ?? 0) === 1) takimlar.add(kay.apiTakimId);
    }
    if ((n.leagues ?? []).some((l) => (l.clubs ?? []).length > 0)) kupaUlkeleri.push({ kod: n.code, takimlar });
  }
  const kupaKimlik = kupaKimligiKur({ ulkeler: kupaUlkeleri, disk: k.disk });
  ozet.ulusalKupa.kimlik = { dogrulandi: kupaKimlik.filter((r) => r.durum === 'dogrulandi').length, toplam: kupaKimlik.length, nedenler: {} };
  const kupaKimlikSatirlari = [];
  for (const r of kupaKimlik) {
    const rapor = (durum, neden, ad = '') => satirlar.push({ tur: 'ulusal-kupa', anahtar: r.anahtar, durum, neden, ad, paketAd: '', ulke: r.kod, kademe: '', ayrinti: `kimlik;guven=${r.guven ?? ''};puan=${r.puan ?? ''}` });
    if (r.durum !== 'dogrulandi') { say(ozet.ulusalKupa.kimlik, r.neden); continue; }
    if (Object.prototype.hasOwnProperty.call(k.kupaElle ?? {}, r.anahtar)) { rapor('atlandi', 'kullanici-secimi-oncelikli'); continue; }
    const ad = metinTemizle(r.ad, UZ_AD);
    if (ad === null) { say(ozet.ulusalKupa, 'ad-yok-ya-da-uzun'); rapor('atlandi', 'ad-yok-ya-da-uzun'); continue; }
    const once = ozet.ulusalKupa.yazilan;
    kupaYaz(r.anahtar, ad, ozet.ulusalKupa, rapor);
    if (ozet.ulusalKupa.yazilan > once) { ozet.ulusalKupa.otomatik = (ozet.ulusalKupa.otomatik ?? 0) + 1; kupaKimlikSatirlari.push({ anahtar: r.anahtar, apiId: r.apiId, ad, guven: r.guven, puan: r.puan, kanit: r.kanit }); }
  }
  for (const r of kupaKimlik) {
    const elle = Object.prototype.hasOwnProperty.call(k.kupaElle ?? {}, r.anahtar) && Boolean(paket.kupalar[r.anahtar]);
    const otomatik = !elle && r.durum === 'dogrulandi' && Boolean(paket.kupalar[r.anahtar]);
    tani.ligKupa.push(kupaTaniSatiri({ r, disk: k.disk, yazildi: elle || otomatik, kaynak: elle ? 'elle' : otomatik ? 'otomatik' : '', ulkeListesiVar: k.ulkeListesiVar }));
  }
  for (const r of kupaKimlik) if (r.durum !== 'dogrulandi') satirlar.push({ tur: 'kupa-kimlik', anahtar: r.anahtar, durum: 'atlandi', neden: r.neden ?? '', ad: '', paketAd: '', ulke: r.kod, kademe: '', ayrinti: '' });
  let clubUlke = 0;
  // Aday listesi (yalnız yerel CSV): kullanıcı kupalar-elle.json için kimlik seçebilsin. Hiçbiri otomatik yazılmaz.
  for (const n of k.dok.nations) {
    for (const a of k.ulkeKupalari.get(n.code) ?? []) satirlar.push({ tur: 'kupa-adayi', anahtar: `${n.code}|${a.id}`, durum: 'aday', neden: 'otomatik-yazilmaz', ad: a.ad, paketAd: '', ulke: n.code, kademe: '' });
    // Yalnız KULÜBÜ olan ülkeler sayılır (kulübü olmayan "hafif" kıta ülkelerinin ulusal kupa adı oyunda görünmez).
    if (!(n.leagues ?? []).some((l) => (l.clubs ?? []).length > 0)) { envanter.kulupsuzUlke += 1; continue; }
    clubUlke += 1;
    if (!k.ulkeListesiVar.has(n.code)) { envanter.ulkeListesiYok.push(n.code); if ((n.leagues ?? []).some((l) => l.tier >= 1)) envanter.ulkeListesiYokAna += 1; }
  }
  const beklenenUlusal = clubUlke * 2; // ulusal kupa + süper kupa (yükselme play-off'u ülkeye göre değişir; sayılmaz)
  ozet.ulusalKupa.beklenen = beklenenUlusal;
  // API'de ülke için kısa yarışma (süper kupa) hiç yoksa bu "eksik veri" değildir: beklenen sayısı aynı kalır, ayrıca raporlanır.
  ozet.ulusalKupa.apideYok = kupaKimlik.filter((r) => r.neden === 'kisa-yarisma-yok' && r.durum !== 'dogrulandi' && !paket.kupalar[r.anahtar]).length;
  ozet.ulusalKupa.eksik = Math.max(0, beklenenUlusal - ozet.ulusalKupa.yazilan);
  ozet.ulusalKupa.eksikGercek = Math.max(0, ozet.ulusalKupa.eksik - ozet.ulusalKupa.apideYok);
  envanter.ulkeSayisi = k.dok.nations.length;
  envanter.hocaKipi = hocaKipi;
  ozet.hocaKipi = hocaKipi;
  ozet.kulupSupheli = kulupSupheli;
  envanter.hocaKayitSayisi = k.hocaKayitSayisi;
  envanter.hocaAnahtarsiz = k.hocaAnahtarsiz;
  envanter.ligKimlikEksik = kimlikLig.filter((r) => r.durum !== 'dogrulandi' && !paket.ligler[r.anahtar]).map((r) => ({ anahtar: r.anahtar, neden: r.neden }));
  envanter.kupaKimlikEksik = kupaKimlik.filter((r) => r.durum !== 'dogrulandi' && !paket.kupalar[r.anahtar]).map((r) => ({ anahtar: r.anahtar, neden: r.neden }));
  // Ek sorgu özeti (SORGU YOK; onay bekler): kayıt sayısı + tahmini sorgu aralığı.
  const kulupEk = tani.kulup.filter((x) => x.sorgu > 0);
  const ligKupaEk = tani.ligKupa.filter((x) => x.sorguUst > 0);
  ozet.ekSorgu = {
    kulupKayit: kulupEk.length, kulupSorgu: kulupEk.reduce((t, x) => t + x.sorgu, 0),
    ligKayit: ligKupaEk.filter((x) => x.tur === 'lig').length, kupaKayit: ligKupaEk.filter((x) => x.tur !== 'lig').length,
    ligKupaAlt: ligKupaEk.reduce((t, x) => t + x.sorguAlt, 0), ligKupaUst: ligKupaEk.reduce((t, x) => t + x.sorguUst, 0),
    hocaKayit: envanter.hocaKaydiYok, hocaSorgu: envanter.hocaKaydiYok,
  };
  ozet.ekSorgu.kayit = ozet.ekSorgu.kulupKayit + ozet.ekSorgu.ligKayit + ozet.ekSorgu.kupaKayit + ozet.ekSorgu.hocaKayit;
  ozet.ekSorgu.alt = ozet.ekSorgu.kulupSorgu + ozet.ekSorgu.ligKupaAlt + ozet.ekSorgu.hocaSorgu;
  ozet.ekSorgu.ust = ozet.ekSorgu.kulupSorgu + ozet.ekSorgu.ligKupaUst + ozet.ekSorgu.hocaSorgu;
  const kimlik = { ligler: ligKimlikSatirlari, ulusalKupalar: kupaKimlikSatirlari, ligAdaylari: kimlikLig, kupaAdaylari: kupaKimlik };
  return { paket, satirlar, ozet, envanter, kimlik, oyunLigleri, tani };
}

/** Adlı yerel rapor (yalnız veri-yerel/isimler/isim-raporu.csv). */
export function raporCsv(satirlar) {
  const baslik = ['tur', 'anahtar', 'durum', 'neden', 'ad', 'paket_adi', 'ulke', 'kademe', 'ayrinti'];
  return csvYaz([baslik, ...satirlar.map((s) => [s.tur, s.anahtar, s.durum, s.neden, s.ad, s.paketAd, s.ulke, s.kademe, s.ayrinti ?? ''])]);
}

/** Hoca tanı CSV'si (yerel; ad içerir): her kulüp için hoca adayları, kariyer satırları, eski/yeni kural ve karar. Satır başına bir kariyer satırı (satırsız kulüp tek satır). */
export function hocaTaniCsv(tani) {
  const baslik = ['kulup_anahtari', 'ulke', 'kademe', 'paket_kulup_adi', 'api_takim_id', 'api_takim_adi', 'karar', 'neden', 'ayrinti', 'sinif', 'eski_kural_aday', 'yeni_kural_aday', 'hoca_kayit_sayisi', 'secilen_hoca', 'tarih_kipi', 'paket_tarihi', 'hoca_id', 'hoca_ad', 'satir_baslangic', 'satir_bitis', 'satir_etkin_bitis', 'takim_kapanisi', 'satirda_gorevde', 'eski_kuralda_gorevde'];
  return csvYaz([baslik, ...tani.map((x) => [x.anahtar, x.ulke, x.kademe, x.paketAd, x.takimId, x.takimAd, x.karar, x.neden, x.ayrinti, x.sinif, x.eskiAday, x.yeniAday, x.kayitSayisi, x.secilen, x.kip, x.paketTarihi, x.satir?.hocaId ?? '', x.satir?.ad ?? '', x.satir?.baslangic ?? '', x.satir?.bitis ?? '', x.satir?.etkinBitis ?? '', x.satir?.takimKapanisi ?? '', x.satir?.gorevde ?? '', x.satir?.eskiGorevde ?? ''])]);
}

/** Kulüp tanı CSV'si (yerel): pakete GİRMEYEN her kulüp için neden, kanıt durumu ve çözüm için gerekenler (tahmini sorgu sayısı). */
export function kulupTaniCsv(tani) {
  const baslik = ['kulup_anahtari', 'tablo_anahtari', 'ulke', 'kademe', 'kurgusal_ad', 'api_takim_id', 'api_takim_adi', 'eslesme_durumu', 'eslesme_kaynagi', 'kilitli', 'onay_sayisi', 'kullanici_onayli', 'neden', 'ayrinti', 'engelleyen_kodlar', 'eksik_bagimsiz_kanit', 'cozum_icin_gereken', 'uc_nokta', 'tahmini_sorgu', 'sorgusuz_yol'];
  return csvYaz([baslik, ...tani.map((x) => [x.anahtar, x.tabloAnahtari, x.ulke, x.kademe, x.paketAd, x.apiTakimId, x.apiAd, x.durum, x.kaynak, x.kilitli, x.onaySayisi, x.kullaniciOnayli, x.neden, x.ayrinti, x.ret, x.eksikKanit, x.gereken, x.uc, x.sorgu, x.sorgusuz])]);
}

/** Lig + ulusal kupa + süper kupa tanı CSV'si (yerel): her kayıt için neden, aranan/bulunan kanıt, gereken sorgu ve tahmini sayı (onay bekler; kendiliğinden çalışmaz). */
export function ligKupaTaniCsv(tani) {
  const baslik = ['tur', 'anahtar', 'ulke', 'durum', 'kaynak', 'neden', 'kimlik_nedeni', 'api_kimligi', 'api_adi', 'aranan_ham_kayit', 'bulunan_kanit', 'gereken_sorgu', 'uc_nokta', 'tahmini_sorgu_alt', 'tahmini_sorgu_ust', 'yapisal_aday_yazilmaz'];
  return csvYaz([baslik, ...tani.map((x) => [x.tur, x.anahtar, x.ulke, x.durum, x.kaynak, x.neden, x.kimlikNedeni, x.apiId, x.apiAd, x.aranan, x.bulunan, x.gereken, x.uc, x.sorguAlt, x.sorguUst, x.yapisalAday])]);
}

const nedenMetni = (n) => Object.entries(n).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';

/** Hoca atlanma neden kodlarının okunur açıklaması (kod her zaman yanında yazılır; bilinmeyen kod olduğu gibi kalır). */
export const HOCA_NEDEN_ACIKLAMA = {
  'hoca-indirilmedi': 'bu takımın hoca kaydı diskte yok',
  'tarih-yok': 'hoca kaydında tarih yok, görev dönemi saptanamadı',
  'hoca-kariyerinde-takim-yok': 'hocaların kariyerinde bu takım hiç geçmiyor (takım kimliği uyuşmazlığı olabilir)',
  'o-tarihte-gorevde-degil': 'seçilen tarihte görevde olan hoca yok',
  'hoca-belirsiz': 'aynı tarihte birden çok aday var, biri seçilemedi',
  'kulup-yazilmadi': 'kulüp adı pakete yazılmadığı için hoca da yazılmadı',
};
export const HOCA_TERCIH_KAYNAGI = { ortam: 'bu çalıştırmada seçildi ve tercih dosyasına yazıldı', tercih: 'kayıtlı tercih (tercih.json)', paket: 'önceki paketin üst verisi', varsayilan: 'varsayılan' };
export const HOCA_AYRINTI_ACIKLAMA = { 'sonra-basladi': 'görev seçilen tarihten sonra başlamış', 'once-bitti': 'görev seçilen tarihten önce bitmiş', ikisi: 'hem sonra başlayan hem önce biten kayıt var' };
const aciklamali = (n, harita) => Object.entries(n).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}${harita[k] ? ` (${harita[k]})` : ''}: ${v}`).join(', ') || 'yok';

/** AD İÇERMEYEN özet (konsol). */
export function isimOzetMetni(ozet, { dosya = null, boyut = null } = {}) {
  const o = ozet;
  const L = ['Gerçek isim paketi özeti (sayılar; ad içermez):'];
  L.push(`  Oyuncu: ${o.oyuncu.yazilan} yazıldı / dökümde ${o.oyuncu.toplam}; kurgusal kalan ${o.oyuncu.kurgusal} (eşleşmeyen ya da incelemede ${o.oyuncu.eslesmeyen}, eşleşip yazılamayan ${o.oyuncu.eslesipYazilmayan}); tek sözcüklü ad olarak yazılan ${o.oyuncu.tekSozcuk ?? 0}; resmi tam ad taşıyan ${o.oyuncu.tam ?? 0}. Atlanma nedenleri: ${nedenMetni(o.oyuncu.nedenler)}`);
  L.push(`  Kulüp: ${o.kulup.yazilan} yazıldı (stadyumlu ${o.stadyum.yazilan}, kodlu ${o.kod.yazilan}; bunun ${o.kulup.ligBaglami ?? 0} tanesi "lig bağlamı", ${o.kulup.kadroKanitli ?? 0} tanesi "kadro kanıtı" ek kanıtıyla); atlanan nedenleri: ${nedenMetni(o.kulup.nedenler)}`);
  if (o.kulupSupheli?.adet > 0) L.push(`  ŞÜPHELİ KULÜP KORUMASI: ${o.kulupSupheli.adet} kulübün gerçek adı/stadyumu/hocası yazılmadı (kulüp eşleşmesi şüpheli: paket oyuncusu ≥ ${SUPHELI_KULUP.enAzOyuncu} ve eşleşen oran < ${SUPHELI_KULUP.enAzOran}); kurgusal kaldı. Menü 23 ile kontrol edin; ayrıntı isim-raporu.csv ("${SUPHELI_KULUP.neden}").`);
  if (o.kulup.nedenler['zayif-kanit']) L.push(`    Zayıf kanıt (${o.kulup.nedenler['zayif-kanit']} kulüp) — kabulü engelleyen kodlar: ${nedenMetni(o.kulup.zayifAyrinti ?? {})}; eksik bağımsız kanıt: ${nedenMetni(o.kulup.zayifEksik ?? {})}`);
  if (o.hocaKipleri) {
    const h = o.hocaKipleri;
    L.push(`  Hoca kipleri: başlangıç ${h.baslangic.yazilan} hoca · güncel ${h.guncel.yazilan} hoca; ETKİN (tercih) kip: ${h.etkin === 'guncel' ? 'güncel' : 'başlangıç'} (kaynak: ${HOCA_TERCIH_KAYNAGI[h.kaynak] ?? h.kaynak}); iki paket ayrı yazıldı, gercek-isimler.json etkin kipin kopyasıdır.`);
  }
  L.push(`  Hoca: ${o.hoca.yazilan} yazıldı; atlanan nedenleri: ${aciklamali(o.hoca.nedenler, HOCA_NEDEN_ACIKLAMA)}${o.hoca.ayrinti ? `; "görevde değil" ayrıntısı: ${aciklamali(o.hoca.ayrinti, HOCA_AYRINTI_ACIKLAMA)}` : ''}`);
  if (o.hoca.sinif) L.push(`    Hoca kök neden tanısı (kulüp sayısı): ${nedenMetni(o.hoca.sinif)}; eski kuralda birden çok aday görünen ${o.hoca.eskiBelirsiz ?? 0} kulüp, yeni kuralda ${o.hoca.yeniBelirsiz ?? 0} (açık uç çözüldü = eski hocanın bitişsiz satırı sonradan başlayan hocayla kapandı; gerçek çakışma ayrıdır)`);
  L.push(`  Lig: ${o.lig.yazilan} yazıldı${o.lig.kaynak ? ` (kaynak: ${nedenMetni(o.lig.kaynak)})` : ''}; atlanan nedenleri: ${nedenMetni(o.lig.nedenler)}${o.lig.kimlik ? `; kimlik eşleştirme: ${o.lig.kimlik.dogrulandi}/${o.lig.kimlik.toplam} doğrulandı, belirsiz nedenleri: ${nedenMetni(o.lig.kimlik.nedenler)}` : ''}`);
  L.push(`  Kıta kupası: ${o.kitaKupa.yazilan}/3 yazıldı; atlanan nedenleri: ${nedenMetni(o.kitaKupa.nedenler)}`);
  L.push(`  Ulusal kupa ve süper kupa: ${o.ulusalKupa.yazilan} yazıldı (otomatik kimlikle ${o.ulusalKupa.otomatik ?? 0}), eksik ${o.ulusalKupa.eksik} (üst sınır ${o.ulusalKupa.beklenen}${o.ulusalKupa.apideYok ? `; bunun ${o.ulusalKupa.apideYok} tanesi API'de süper kupası olmayan ülke, eksik sayılmaz` : ''}); kullanıcı seçimi (kupalar-elle.json) önceliklidir.${o.ulusalKupa.kimlik ? ` Kimlik eşleştirme: ${o.ulusalKupa.kimlik.dogrulandi}/${o.ulusalKupa.kimlik.toplam} doğrulandı; belirsiz nedenleri: ${nedenMetni(o.ulusalKupa.kimlik.nedenler)}` : ''}`);
  if (o.ekSorgu) {
    const e = o.ekSorgu;
    L.push(`  Ek sorgu gerekenler: ${e.kayit} kayıt (onay bekler; hiçbiri çalıştırılmadı): kulüp ${e.kulupKayit} (~${e.kulupSorgu} sorgu), lig ${e.ligKayit} + kupa ${e.kupaKayit} (~${e.ligKupaAlt}–${e.ligKupaUst} sorgu), hoca kaydı olmayan ${e.hocaKayit} (~${e.hocaSorgu} sorgu); toplam ~${e.alt}–${e.ust} sorgu (günlük ≤7000, dakikada ≤180, paralel yok)`);
  }
  if (o.taniDosyalari) L.push(`  Tanı CSV'leri (gerçek ad içerir, yalnız yerelde): hoca ${o.taniDosyalari.hoca} · kulüp ${o.taniDosyalari.kulup} · lig/kupa ${o.taniDosyalari.ligKupa}`);
  if (dosya) L.push(`  Dosya: ${dosya}${boyut !== null ? ` (${(boyut / 1024).toFixed(0)} KB)` : ''}`);
  if (o.kimlikDosyasi) L.push(`  Lig/kupa kimlik tablosu (kanıt ve güven; gerçek ad içerir, yalnız yerelde): ${o.kimlikDosyasi}`);
  if (o.huniMetni) L.push(o.huniMetni);
  return L.join('\n');
}

/**
 * İki hoca kipinde paketi kurar (dosya yazmaz): başlangıç ve güncel; ağır kaynak okuması BİR kez yapılır. `secilen` = kullanıcının tercih ettiği kipin sonucu.
 * @returns {{ tercih: ReturnType<typeof hocaKipiTercihi>, baslangic: object, guncel: object, secilen: object }}
 */
export function isimPaketleriKur({ env = process.env, simdi = () => Date.now(), zayifKanitDahil = false } = {}) {
  const kaynak = kaynakOku(veriKlasoru(env));
  const tercih = hocaKipiTercihi({ env });
  const baslangic = isimPaketiKur({ env, simdi, zayifKanitDahil, hocaKipi: 'baslangic', kaynak });
  const guncel = isimPaketiKur({ env, simdi, zayifKanitDahil, hocaKipi: 'guncel', kaynak });
  const secilen = tercih.kip === 'guncel' ? guncel : baslangic;
  const hocaKipleri = { baslangic: { yazilan: baslangic.ozet.hoca.yazilan, nedenler: baslangic.ozet.hoca.nedenler }, guncel: { yazilan: guncel.ozet.hoca.yazilan, nedenler: guncel.ozet.hoca.nedenler }, etkin: tercih.kip, kaynak: tercih.kaynak };
  for (const r of [baslangic, guncel]) r.ozet.hocaKipleri = hocaKipleri;
  return { tercih, baslangic, guncel, secilen };
}

/** Üretir ve yerel klasöre yazar (yalnız veri-yerel/isimler/). İki paket: gercek-isimler-baslangic.json + gercek-isimler-guncel.json; gercek-isimler.json = tercih edilen kipin kopyası. */
export function isimUret({ env = process.env, simdi = () => Date.now(), zayifKanitDahil = false } = {}) {
  const hedef = isimKlasoru(env);
  const { tercih, baslangic, guncel, secilen: r } = isimPaketleriKur({ env, simdi, zayifKanitDahil });
  const bos = Object.keys(r.paket.oyuncular).length + Object.keys(r.paket.kulupler).length + Object.keys(r.paket.hocalar).length + Object.keys(r.paket.ligler).length + Object.keys(r.paket.kupalar).length === 0;
  if (bos) throw new Error('İsim paketi boş: doğrulanmış kulüp, eşleşmiş oyuncu ya da lig bulunamadı (önce menü 2, 3/4 ve 7). Dosya yazılmadı.');
  const metinler = { baslangic: JSON.stringify(baslangic.paket), guncel: JSON.stringify(guncel.paket) };
  for (const m of Object.values(metinler)) if (Buffer.byteLength(m, 'utf8') > ISIM_BOYUT_SINIRI) throw new Error(`İsim paketi ${ISIM_BOYUT_SINIRI} bayt sınırını aşıyor; dosya yazılmadı.`);
  const metin = tercih.kip === 'guncel' ? metinler.guncel : metinler.baslangic;
  // Açık seçim (menü 9) tercih dosyasına KALICI yazılır; ortam değişkeni yoksa tercih olduğu gibi kalır (güncelleme hiç yazmaz).
  if (tercih.kaynak === 'ortam') hocaKipiTercihiYaz(tercih.kip, hedef);
  atomikYaz(yol(hedef, ISIM_DOSYASI_BASLANGIC), metinler.baslangic);
  atomikYaz(yol(hedef, ISIM_DOSYASI_GUNCEL), metinler.guncel);
  const dosya = yol(hedef, ISIM_DOSYASI);
  atomikYaz(dosya, metin);
  atomikYaz(yol(hedef, ISIM_RAPORU), raporCsv(r.satirlar));
  // Lig/kupa kimlik tablosu: her eşleşmenin kanıtı ve güveni saklanır; belirsiz olanlar nedeniyle birlikte listelenir (yazılmayanlar pakete girmez).
  const kimlikDosyasi = yol(hedef, KIMLIK_DOSYASI);
  atomikYaz(kimlikDosyasi, JSON.stringify({
    surum: 1, tur: 'lig-kimlik-tablosu', uyari: 'Gerçek yarışma adları içerir; yalnız kendi cihazınızda kullanın, paylaşmayın, depoya eklemeyin.', uretim: new Date(simdi()).toISOString().slice(0, 10),
    yazilanLigler: r.kimlik.ligler, yazilanUlusalKupalar: r.kimlik.ulusalKupalar, ligDegerlendirmeleri: r.kimlik.ligAdaylari, kupaDegerlendirmeleri: r.kimlik.kupaAdaylari,
  }, null, 1));
  // V8.1 tanı CSV'leri (yerel; ad içerir): hoca kök neden teyidi, pakete girmeyen kulüpler, lig/kupa eksikleri. Sorgu yok. Hoca tanısı etkin kipindir.
  const taniDosyalari = { hoca: yol(hedef, HOCA_TANI_DOSYASI), kulup: yol(hedef, KULUP_TANI_DOSYASI), ligKupa: yol(hedef, LIG_KUPA_TANI_DOSYASI) };
  atomikYaz(taniDosyalari.hoca, hocaTaniCsv(r.tani.hoca));
  atomikYaz(taniDosyalari.kulup, kulupTaniCsv(r.tani.kulup));
  atomikYaz(taniDosyalari.ligKupa, ligKupaTaniCsv(r.tani.ligKupa));
  r.ozet.taniDosyalari = taniDosyalari;
  // Oyuncu hunisi (oyuncu bazında; sorgusuz). Başarısız olursa paket yine yazılır, hata raporlanır.
  let huni = null;
  let huniHata = null;
  try { huni = huniYaz({ env, isimSatirlari: r.satirlar, hedef }); } catch (e) { huniHata = String(e?.message ?? e); }
  r.ozet.huniMetni = huni ? huniOzetMetni(huni.ozet, { dosya: huni.dosya }) : `Oyuncu hunisi yazılamadı: ${huniHata}`;
  r.ozet.kimlikDosyasi = kimlikDosyasi;
  r.ozet.paketDosyalari = { baslangic: yol(hedef, ISIM_DOSYASI_BASLANGIC), guncel: yol(hedef, ISIM_DOSYASI_GUNCEL), etkin: dosya };
  return { ...r, dosya, boyut: statSync(dosya).size, rapor: yol(hedef, ISIM_RAPORU), kimlikDosyasi, huni, huniHata, tercih };
}

// --- plan: sorgusuz maliyet ---

/**
 * Eksikleri kapatmanın TAHMİNİ sorgu maliyeti (SORGU GÖNDERMEZ). Alt sınır: toplu uç noktalar (lig takım listesi, takım oyuncu sayfası);
 * üst sınır: kayıt başına bir sorgu. Gerçek sayılar yanıtlara göre değişir; hepsi tahmindir.
 */
export function isimPlani({ env = process.env, zayifKanitDahil = false } = {}) {
  const r = isimPaketiKur({ env, zayifKanitDahil });
  const e = r.envanter;
  const o = r.ozet;
  const kalemler = [];
  const ekle = (ad, adet, alt, ust, uc, istege = false) => kalemler.push({ ad, adet, alt, ust, uc, istege });
  ekle('Kulüp kodu ve stadyum (takım kaydı diskte olmayan kulüpler)', e.takimKaydiYok.length, e.takimKaydiYokLig.size > 0 ? e.takimKaydiYokLig.size : (e.takimKaydiYok.length > 0 ? 1 : 0), e.takimKaydiYok.length, 'teams?league&season (alt) / teams?id (üst)');
  ekle('Hoca (coachs kaydı diskte olmayan doğrulanmış kulüpler)', e.hocaKaydiYok, e.hocaKaydiYok, e.hocaKaydiYok, 'coachs?team (kulüp başına 1)');
  ekle('Oyuncu adı (eşleşmiş ama ad/soyadı diskte olmayan)', e.profilEksikOyuncu, Math.ceil(e.profilEksikOyuncu / SAYFA_OYUNCU), e.profilEksikOyuncu, 'players?team&season&page (alt) / players?id&season (üst)');
  ekle('Lig adı (doğrulanmış ama adı olmayan lig)', e.ligAdiYok, e.ligAdiYok, e.ligAdiYok, 'leagues?id (lig başına 1)');
  ekle('Kullanıcının seçtiği kupa kimliği diskte olmayan', e.kupaDiskteYok, e.kupaDiskteYok, e.kupaDiskteYok, 'leagues?id (kupa başına 1)');
  // İSTEĞE BAĞLI: ulusal kupa/süper kupa adı. `isim` komutunun kendisi sorgu atmaz; bu kalem yalnız kupa ADI da istenirse (kupalar-elle.json ile seçilir) gerekir ve toplama KATILMAZ.
  ekle('İSTEĞE BAĞLI — ulusal kupa/süper kupa adayları (leagues?country listesi diskte olmayan ülkeler)', e.ulkeListesiYok.length, e.ulkeListesiYokAna, e.ulkeListesiYok.length, `leagues?country (ülke başına 1; alt sınır = yalnız ligi olan ${e.ulkeListesiYokAna} ana ülke, üst sınır = kulübü olan ${e.ulkeListesiYok.length} ülke; kulübü olmayan ${e.kulupsuzUlke} ülke sayılmadı); adayı yine elle seçersiniz`, true);
  const gerekli = kalemler.filter((x) => !x.istege);
  const alt = gerekli.reduce((s, x) => s + x.alt, 0);
  const ust = gerekli.reduce((s, x) => s + x.ust, 0);
  const istegeAlt = kalemler.filter((x) => x.istege).reduce((s, x) => s + x.alt, 0);
  const istegeUst = kalemler.filter((x) => x.istege).reduce((s, x) => s + x.ust, 0);
  // V8: sorgusuz çözülemeyen lig/kupa kimlikleri (neden kodu → adet). Kodlar isim-kimlik.mjs'in kapalı kümelerindendir; sayılar tahmin DEĞİL, sayımdır.
  const sayim = (liste) => { const m = {}; for (const x of liste ?? []) m[x.neden ?? 'bilinmiyor'] = (m[x.neden ?? 'bilinmiyor'] ?? 0) + 1; return m; };
  const kimlikEksik = { lig: sayim(e.ligKimlikEksik), kupa: sayim(e.kupaKimlikEksik) };
  return { ozet: o, envanter: e, kalemler, alt, ust, istegeAlt, istegeUst, kimlikEksik };
}

export function isimPlanMetni(p) {
  const o = p.ozet;
  const L = ['İsim paketi planı (SORGU GÖNDERMEZ; yalnız diskteki veriyle neyin üretilebildiği ve eksiklerin tahmini maliyeti):', ''];
  L.push('Bugün diskteki veriyle üretilebilen:');
  L.push(`  oyuncu ${o.oyuncu.yazilan}/${o.oyuncu.toplam}, kulüp ${o.kulup.yazilan} (stadyum ${o.stadyum.yazilan}, kod ${o.kod.yazilan}), hoca ${o.hoca.yazilan}, lig ${o.lig.yazilan}, kıta kupası ${o.kitaKupa.yazilan}/3, ulusal kupa+süper kupa ${o.ulusalKupa.yazilan}/${o.ulusalKupa.beklenen}`);
  L.push('', 'Eksik kalan ve kapatma maliyeti (tahmini sorgu; alt = toplu uç nokta, üst = kayıt başına):');
  const yaz = (x) => `  - ${x.ad}: ${x.adet} kayıt → ${x.alt === x.ust ? x.ust : `${x.alt}–${x.ust}`} sorgu [${x.uc}]`;
  for (const x of p.kalemler.filter((y) => !y.istege)) L.push(yaz(x));
  L.push(`  Toplam: ${p.alt}–${p.ust} sorgu (yalnız gerekli kalemler; Pro: günde 7000 hak, bu iş tek günde biter).`);
  L.push('', 'İsteğe bağlı (isim paketi bunlar OLMADAN da üretilir; toplama katılmaz):');
  for (const x of p.kalemler.filter((y) => y.istege)) L.push(yaz(x));
  L.push(`  İsteğe bağlı toplam: ${p.istegeAlt}–${p.istegeUst} sorgu; yalnız ulusal kupa adı da isterseniz. İsim paketi komutunun (isim) kendisi hiçbir sorgu atmaz.`);
  L.push('', 'Not: eşleşmeyen/şüpheli kulüp ve oyuncular sorguyla değil, eşleştirmenin iyileşmesiyle (menü 2, 7) kapanır; onlar bu maliyete dahil değildir.');
  const nm = (m) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';
  if (p.kimlikEksik) {
    L.push('', 'Lig/kupa kimliği: diskteki veriyle (sorgusuz) çözülemeyenler ve nedenleri (adet):');
    L.push(`  lig: ${nm(p.kimlikEksik.lig)}`);
    L.push(`  kupa (ulusal+süper): ${nm(p.kimlikEksik.kupa)}`);
    L.push('  Eksik veri → gereken uç nokta: aday-yok / aday-meta-diskte-yok → teams?league&season (ligi olan ülkeler için) ve leagues?country (ülke başına 1);');
    L.push('  tur-diskte-yok / sure-diskte-yok → leagues?country (ülke başına 1); katilim-kaniti-yok → kulüp başına players?team&season (takım bazlı strateji; ham veri henüz yok).');
    L.push('  Bunlar isteğe bağlıdır: kimlik belirsizse ad YAZILMAZ ve oyun kurgusal adıyla kalır; sorgu kendiliğinden atılmaz.');
  }
  L.push('Not: ulusal kupa ve süper kupa adı yalnız diskteki ham veri kimliği kanıtlıyorsa (ülke + tür + süre + katılım) otomatik yazılır; kullanıcının kupalar-elle.json seçimi her zaman önce gelir. Belirsizler isim-raporu.csv içinde nedenle listelenir.');
  L.push('Not: bu bir plandır; hiçbir sorgu atılmadı.');
  return L.join('\n');
}
