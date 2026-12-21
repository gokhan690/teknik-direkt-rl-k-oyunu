// Kulüp adının AYIRT EDİCİ govdesi: ortak kulüp sözcükleri ("spor", "fc", "club", "united", "city"…) ve yapışık "-spor" eki atılır.
// Neden: "Xspor" adlı bir kulüp, adı yalnız "spor" ekini paylaşan alakasız kulüplere (Yspor, Zspor) benzer görünmesin.
// Liste yalnız ORTAK İSİMLERDEN oluşur (özel ad yok, dil bağımsız: kısaltmalar, "kulüp/futbol/spor" karşılıkları, kurum/yer türleri).
// Bu bir ad-benzerliği süzgecidir; tek başına kimlik KANITI değildir (kanıt: şehir, kadro, lig üyeliği).

import { normalize } from './ortak.mjs';

export const GENEL_SOZCUK = new Set([
  // kısaltmalar ve kurum önekleri
  'fc', 'fk', 'sk', 'ac', 'as', 'sc', 'cf', 'afc', 'fsv', 'tsv', 'sv', 'vfb', 'vfl', 'rc', 'ud', 'cd', 'sd', 'us', 'ss', 'ssc', 'og', 'ogc', 'bsc', 'jk', 'gks', 'mks', 'nk', 'hnk', 'gnk', 'ks', 'bk', 'if', 'ik', 'spvgg', 'spv', 'cp',
  // "kulüp", "spor", "futbol" karşılıkları
  'club', 'clube', 'klub', 'kulubu', 'kulup', 'dernegi', 'spor', 'sports', 'sport', 'sporting', 'sportif', 'sportivo', 'deportivo', 'futbol', 'football', 'fotball', 'fodbold', 'futebol', 'voetbal', 'fussball', 'calcio', 'verein',
  // yer/kurum türleri ve sıfatlar
  'united', 'city', 'town', 'county', 'borough', 'athletic', 'athletics', 'atletico', 'rovers', 'wanderers', 'royal', 'real', 'racing', 'olympique', 'dynamo', 'dinamo', 'union', 'unione', 'belediye', 'belediyesi', 'buyuksehir',
  // yazım edatları ve belirteçler
  'the', 'de', 'del', 'di', 'da', 'la', 'le', 'el', 'los',
]);

/** Yapışık ekler: sondaki "spor"/"sport" (en çok 1 harf bozulmuş olabilir; benzetilmiş ad) ve kalan govde ≥ 3 harf. */
const YAPISIK = ['spor', 'sport'];

function ekDuzenleme(a, b) {
  // a ve b aynı uzunlukta ya da 1 fark; küçük Levenshtein (≤1 yeterli): basit karşılaştırma
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;
  if (a.length === b.length) { let f = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) f += 1; return f; }
  const [k, u] = a.length < b.length ? [a, b] : [b, a];
  for (let i = 0; i < u.length; i++) if (u.slice(0, i) + u.slice(i + 1) === k) return 1;
  return 2;
}

/** "ammedspor" → "ammed"; "ammedsper" (benzetilmiş ek) → "ammed"; kısa govde (<3) ya da ek yoksa aynen. */
export function yapisikEkiAt(jeton) {
  for (const ek of YAPISIK) {
    for (const n of [ek.length, ek.length - 1, ek.length + 1]) {
      if (jeton.length - n < 3) continue;
      const son = jeton.slice(-n);
      if (ekDuzenleme(son, ek) <= 1 && son[0] === 's') return jeton.slice(0, jeton.length - n);
    }
  }
  return jeton;
}

/**
 * Ad → ayırt edici govde jetonları. Hepsi ortak sözcükse (örn. "Sporting Club") tüm jetonlar döner (boş kalmasın); `jenerik` işareti `ayirtediciDetay`'da.
 */
export function ayirtediciDetay(ad) {
  const hepsi = normalize(ad).split(' ').filter(Boolean);
  const govde = hepsi.filter((t) => !GENEL_SOZCUK.has(t) && !/^\d+$/.test(t)).map(yapisikEkiAt).filter((t) => t && !GENEL_SOZCUK.has(t));
  return govde.length > 0 ? { jetonlar: govde, jenerik: false } : { jetonlar: hepsi, jenerik: true };
}

export const ayirtedici = (ad) => ayirtediciDetay(ad).jetonlar;
