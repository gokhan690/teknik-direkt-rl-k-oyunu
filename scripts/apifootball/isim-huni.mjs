// Oyuncu HUNİSİ: eşleşen her oyuncu için aşama aşama (eşleşti → isim yazıldı → reyting hesaplandı → kalibrasyona aktarıldı) evet/hayır ve DÜŞME NEDENİ KODU.
// SORGU ATMAZ (ağ, istemci ve kota kodunu içe almaz): yalnız diskteki eşleme, reyting sonucu ve kalibrasyon katmanı dosyalarını okur.
// Nedenler uydurulmaz: her kod, ilgili aşamanın GERÇEK koşulundan türetilir:
//   isim      → isim-paketi.mjs `isimPaketiKur` oyuncu bölümünün koşulları (güven eşiği ESIK.kabul, API kimliği tekliği, ad alanları, karakter/uzunluk kuralları);
//   reyting   → reyting.mjs `oyuncuReyting` (AYAR.minVeri ham dakika eşiği, sezon seçimi) ve cikti.mjs `reytingHesapla` (`game: null` = oyunda özellik verisi yok);
//   kalibrasyon → iceaktar.mjs `katmanUret` (durum 'tamam' değilse atlanır; özellik adayı da CA adayı da yoksa atlanır; aynı kimlik anahtarı çakışırsa sonraki öncekinin üstüne yazar)
//                 ve dosya çapraz kontrolü (katman dosyasında gerçekten var mı).
// Gerçek (API) adlar YALNIZ yerel CSV'dedir (veri-yerel/isimler/gercek-isimler-oyuncu-huni.csv; dosya adı dağıtım taramasının yasak ad kalıbına uyar).

import { csvYaz } from './metin.mjs';
import { KATMAN_DOSYALARI, KIP_GUNCEL, KIP_TEMMUZ, kimlikAnahtari } from './katman-oku.mjs';
import { AYAR } from './reyting.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { existsSync, readFileSync } from 'node:fs';

export const HUNI_DOSYASI = 'gercek-isimler-oyuncu-huni.csv';

/** Kapalı neden kümeleri (belgelenir; testler yalnız bu kodların üretildiğini doğrular). */
export const HUNI_KODLARI = {
  eslesme: ['dokumde-yok'],
  isim: [
    'dokumde-yok', 'guven-dusuk', 'ayni-api-kimligi-birden-cok-oyuncuda', 'anahtar-cakismasi', 'elle-ad-gecersiz', 'ad-diskte-yok', 'ad-yok', 'kisaltmali',
    'isim-bozuk-karakter', 'isim-uzun', 'isim-sozdizimi', 'isim-gecersiz', 'sinir-asildi', 'isim-satiri-yok',
  ],
  reyting: [
    'dokumde-yok', 'reyting-dosyasi-yok', 'reyting-satiri-yok', 'oyun-verisi-yok', 'api-satiri-yok', 'yalniz-hazirlik-ya-da-milli-takim', 'yalniz-kariyer-sonrasi-sezon',
    'suren-sezon-az-dakika', 'dakika-yetersiz', 'yetersiz-veri-bilinmeyen-neden',
  ],
  kalibrasyon: ['dokumde-yok', 'reyting-yok', 'aday-yok', 'anahtar-cakismasi', 'katmanda-yok-neden-bilinmiyor', 'katman-dosyasi-yok-hesaplanamadi'],
};

const ISIM_ESLEME = { 'bozuk-karakter': 'isim-bozuk-karakter' };

/** isim-paketi satırı → huni neden kodu (yazıldıysa ''). */
export function isimHuniKodu(satir) {
  if (!satir) return 'isim-satiri-yok';
  if (satir.durum === 'yazildi') return '';
  if (satir.neden === 'gecersiz-ya-da-uzun') return satir.ayrinti || 'isim-gecersiz';
  return ISIM_ESLEME[satir.neden] ?? satir.neden;
}

const YETERSIZ = { 'dakika-az': 'dakika-yetersiz' };

/** Bir reyting-sonuc satırı → { evet, neden }. */
export function reytingAsamasi(s) {
  if (!s) return { evet: false, neden: 'reyting-satiri-yok' };
  if (s.kategori === 'oyun-verisi-yok') return { evet: false, neden: 'oyun-verisi-yok' };
  if (s.reyting?.durum === 'tamam') return { evet: true, neden: '' };
  const n = s.reyting?.yetersizNeden;
  return { evet: false, neden: n ? (YETERSIZ[n] ?? n) : 'yetersiz-veri-bilinmeyen-neden' };
}

const kimlikSonuc = (s) => `${s.oyunKimlik}|${s.apiId}`;

/**
 * Kalibrasyon aşaması (katmanUret koşulları): reyting durumu 'tamam' + (özellik adayı ya da CA adayı var) + anahtar çakışması yok.
 * `katman`: yüklü katman dosyası ya da null; varsa sonuç dosyadaki gerçek varlıkla çapraz kontrol edilir.
 */
function kalibrasyonAsamalari(sonucSatirlari, katman) {
  const sonAnahtar = new Map(); // anahtar → son yazan satır kimliği (katmanUret: sonraki öncekinin üstüne yazar)
  for (const s of sonucSatirlari) if (s.reyting?.durum === 'tamam' && (Object.keys(s.reyting.adaylar ?? {}).length > 0 || s.reyting.ca)) sonAnahtar.set(kimlikAnahtari(s.oyunKimlik), kimlikSonuc(s));
  const harita = new Map();
  for (const s of sonucSatirlari) {
    const a = kimlikAnahtari(s.oyunKimlik);
    let evet;
    let neden = '';
    if (s.reyting?.durum !== 'tamam') { evet = false; neden = 'reyting-yok'; }
    else if (Object.keys(s.reyting.adaylar ?? {}).length === 0 && !s.reyting.ca) { evet = false; neden = 'aday-yok'; }
    else if (sonAnahtar.get(a) !== kimlikSonuc(s)) { evet = false; neden = 'anahtar-cakismasi'; }
    else evet = true;
    let dogrulama = 'katman-dosyasi-yok';
    if (katman) {
      const var_ = Boolean(katman.oyuncular?.[a]);
      dogrulama = var_ ? 'katmanda-var' : 'katmanda-yok';
      if (evet && !var_) { evet = false; neden = 'katmanda-yok-neden-bilinmiyor'; dogrulama = 'TUTARSIZ-beklenen-var-dosyada-yok'; }
      else if (!evet && var_) { evet = true; neden = ''; dogrulama = 'TUTARSIZ-beklenen-yok-dosyada-var'; }
    }
    harita.set(kimlikSonuc(s), { evet, neden, dogrulama });
  }
  return harita;
}

function katmanOku(env, kip) {
  const p = yol(yerelKlasoru(env), KATMAN_DOSYALARI[kip]);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

const say = (liste, f) => { const m = {}; for (const x of liste) { const k = f(x); if (k) m[k] = (m[k] ?? 0) + 1; } return m; };

/**
 * Hunileri kurar (dosya yazmaz).
 * @param isimSatirlari isimPaketiKur().satirlar (yalnız tur 'oyuncu' satırları kullanılır; esleme.json ile aynı sırada, kayıt başına bir satır)
 * @returns { satirlar: [...], ozet }
 */
export function oyuncuHunisiKur({ env = process.env, isimSatirlari }) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const esleme = jsonOku(yol(klasor, 'esleme.json'), null);
  if (!dok || !esleme) throw new Error('Oyuncu hunisi için oyun-paketi.json ve esleme.json gerekli.');
  const oyun = new Map();
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const p of c.players ?? []) oyun.set(String(p.key), { ad: `${p.first} ${p.last}`, kulup: c.name });
  const isimOyuncu = (isimSatirlari ?? []).filter((x) => x.tur === 'oyuncu');
  const eslemeSatirlari = esleme.oyuncular ?? [];
  const hizali = isimOyuncu.length === eslemeSatirlari.length;
  const isimSatiri = (o, i) => {
    if (hizali) return isimOyuncu[i];
    return isimOyuncu.find((x) => x.oyunKimlik === o.oyunKimlik && x.apiId === o.apiId) ?? null;
  };
  const kipler = [[KIP_TEMMUZ, 'reyting-sonuc.json'], [KIP_GUNCEL, 'reyting-sonuc-guncel.json']];
  const sonuclar = {};
  for (const [kip, dosya] of kipler) {
    const r = jsonOku(yol(klasor, dosya), null);
    const satirlar = r?.sonuc ?? null;
    const katman = katmanOku(env, kip);
    sonuclar[kip] = satirlar === null ? null : { harita: new Map(satirlar.map((s) => [kimlikSonuc(s), s])), kal: kalibrasyonAsamalari(satirlar, katman), katmanVar: katman !== null };
  }
  const asama = (kip, o) => {
    const k = sonuclar[kip];
    if (k === null) return { r: { evet: false, neden: 'reyting-dosyasi-yok' }, kal: { evet: false, neden: 'katman-dosyasi-yok-hesaplanamadi', dogrulama: '' }, s: null };
    const s = k.harita.get(`${o.oyunKimlik}|${o.apiId}`) ?? null;
    return { r: reytingAsamasi(s), kal: s ? k.kal.get(kimlikSonuc(s)) : { evet: false, neden: 'reyting-yok', dogrulama: '' }, s };
  };
  const satirlar = [];
  eslemeSatirlari.forEach((o, i) => {
    const g = oyun.get(String(o.oyunKimlik)) ?? null;
    const is = isimSatiri(o, i);
    const t = asama(KIP_TEMMUZ, o);
    const gn = asama(KIP_GUNCEL, o);
    const dokte = g !== null;
    const bos = (kod) => (dokte ? null : { evet: false, neden: kod });
    const isimNeden = dokte ? isimHuniKodu(is) : 'dokumde-yok';
    const rt = bos('dokumde-yok') ?? t.r;
    const kt = dokte ? t.kal : { evet: false, neden: 'dokumde-yok', dogrulama: '' };
    const rg = bos('dokumde-yok') ?? gn.r;
    const kg = dokte ? gn.kal : { evet: false, neden: 'dokumde-yok', dogrulama: '' };
    const dusus = [];
    if (!dokte) dusus.push('eslesme');
    if (isimNeden !== '') dusus.push('isim');
    if (!rt.evet) dusus.push('reyting');
    if (!kt.evet) dusus.push('kalibrasyon');
    satirlar.push({
      anahtar: kimlikAnahtari(o.oyunKimlik), oyunKimlik: o.oyunKimlik, oyunAd: g?.ad ?? '', kulup: g?.kulup ?? '', apiId: o.apiId,
      gercekAd: is?.durum === 'yazildi' ? is.ad : '', eslesti: dokte, eslesmeNeden: dokte ? '' : 'dokumde-yok',
      isim: isimNeden === '', isimNeden,
      reyting: rt.evet, reytingNeden: rt.neden, dakika: t.s?.reyting?.dakika ?? '', esikDakika: AYAR.minVeri, sezonlar: (t.s?.reyting?.sezonlar ?? []).join(','),
      kalibrasyon: kt.evet, kalibrasyonNeden: kt.neden, katmanDogrulama: kt.dogrulama ?? '',
      guncelReyting: rg.evet, guncelReytingNeden: rg.neden, guncelKalibrasyon: kg.evet, guncelKalibrasyonNeden: kg.neden, guncelKatmanDogrulama: kg.dogrulama ?? '',
      dusus: dusus.join('+'),
    });
  });
  const evet = (f) => satirlar.filter(f).length;
  const ozet = {
    toplam: satirlar.length,
    eslesti: evet((x) => x.eslesti),
    isimYazildi: evet((x) => x.isim),
    reytingHesaplandi: evet((x) => x.reyting),
    kalibrasyonaAktarildi: evet((x) => x.kalibrasyon),
    guncelReytingHesaplandi: evet((x) => x.guncelReyting),
    guncelKalibrasyonaAktarildi: evet((x) => x.guncelKalibrasyon),
    nedenler: {
      isim: say(satirlar, (x) => x.isimNeden),
      reyting: say(satirlar, (x) => (x.reyting ? '' : x.reytingNeden)),
      kalibrasyon: say(satirlar, (x) => (x.kalibrasyon ? '' : x.kalibrasyonNeden)),
      guncelReyting: say(satirlar, (x) => (x.guncelReyting ? '' : x.guncelReytingNeden)),
      guncelKalibrasyon: say(satirlar, (x) => (x.guncelKalibrasyon ? '' : x.guncelKalibrasyonNeden)),
    },
    tutarsiz: evet((x) => String(x.katmanDogrulama).startsWith('TUTARSIZ')) + evet((x) => String(x.guncelKatmanDogrulama).startsWith('TUTARSIZ')),
    reytingDosyasi: { temmuz: sonuclar[KIP_TEMMUZ] !== null, guncel: sonuclar[KIP_GUNCEL] !== null },
    katmanDosyasi: { temmuz: sonuclar[KIP_TEMMUZ]?.katmanVar ?? false, guncel: sonuclar[KIP_GUNCEL]?.katmanVar ?? false },
    hizali,
  };
  return { satirlar, ozet };
}

const E = (b) => (b ? 'evet' : 'hayir');

/** Yerel CSV (ad içerir). */
export function huniCsv(satirlar) {
  const baslik = ['oyuncu_anahtari', 'oyun_kimligi', 'oyun_adi', 'oyun_kulubu', 'api_id', 'gercek_ad', 'eslesti', 'eslesme_neden', 'isim_yazildi', 'isim_neden', 'reyting_hesaplandi', 'reyting_neden', 'ham_dakika', 'esik_dakika', 'sezonlar', 'kalibrasyona_aktarildi', 'kalibrasyon_neden', 'katman_dogrulama', 'guncel_reyting', 'guncel_reyting_neden', 'guncel_kalibrasyon', 'guncel_kalibrasyon_neden', 'guncel_katman_dogrulama', 'dusen_asamalar'];
  return csvYaz([baslik, ...satirlar.map((x) => [x.anahtar, x.oyunKimlik, x.oyunAd, x.kulup, x.apiId, x.gercekAd, E(x.eslesti), x.eslesmeNeden, E(x.isim), x.isimNeden, E(x.reyting), x.reytingNeden, x.dakika, x.esikDakika, x.sezonlar, E(x.kalibrasyon), x.kalibrasyonNeden, x.katmanDogrulama, E(x.guncelReyting), x.guncelReytingNeden, E(x.guncelKalibrasyon), x.guncelKalibrasyonNeden, x.guncelKatmanDogrulama, x.dusus])]);
}

const nm = (n) => Object.entries(n).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';

/** AD İÇERMEYEN konsol özeti. */
export function huniOzetMetni(o, { dosya = null } = {}) {
  const L = ['Oyuncu hunisi (sayılar; ad içermez):'];
  L.push(`  ${o.toplam} eşleşme satırı → eşleşti ${o.eslesti} → isim yazıldı ${o.isimYazildi} → reyting hesaplandı ${o.reytingHesaplandi} → kalibrasyona aktarıldı ${o.kalibrasyonaAktarildi}${o.reytingDosyasi.guncel ? ` (güncel kip: reyting ${o.guncelReytingHesaplandi}, kalibrasyon ${o.guncelKalibrasyonaAktarildi})` : ''}`);
  L.push(`  Eşleşen − isim yazılan = ${o.toplam - o.isimYazildi}: ${nm(o.nedenler.isim)}`);
  L.push(`  Eşleşen − reyting hesaplanan = ${o.toplam - o.reytingHesaplandi}: ${nm(o.nedenler.reyting)}`);
  L.push(`  Eşleşen − kalibrasyona aktarılan = ${o.toplam - o.kalibrasyonaAktarildi}: ${nm(o.nedenler.kalibrasyon)}`);
  if (!o.reytingDosyasi.temmuz) L.push('  UYARI: reyting-sonuc.json yok; reyting/kalibrasyon nedenleri hesaplanamadı (önce menü 9\'daki `import` adımı ya da `rate`).');
  if (o.reytingDosyasi.temmuz && !o.katmanDosyasi.temmuz) L.push('  UYARI: kalibrasyon katmanı dosyası yok; kalibrasyon aşaması reyting sonucundan türetildi, dosyayla çapraz kontrol edilemedi.');
  if (o.tutarsiz > 0) L.push(`  UYARI: ${o.tutarsiz} satırda beklenen ile katman dosyası ÇELİŞİYOR (katman eski olabilir: menü 9'u yeniden çalıştırın).`);
  if (dosya) L.push(`  Oyuncu bazında dosya (gerçek ad içerir; yalnız yerelde): ${dosya}`);
  return L.join('\n');
}

/** Dosyaya yazar (yalnız verilen yerel isim klasörüne). */
export function huniYaz({ env = process.env, isimSatirlari, hedef }) {
  const r = oyuncuHunisiKur({ env, isimSatirlari });
  const dosya = yol(hedef, HUNI_DOSYASI);
  atomikYaz(dosya, huniCsv(r.satirlar));
  return { ...r, dosya };
}
