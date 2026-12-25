// Adı eksik oyuncuların gerçek adını YEREL kaynak dökümünden tamamlar, uzun resmî adları kaynaktaki yaygın ada indirir.
//   node scripts/beta/ad-tamamla.mjs <adaylar.json> [isimler.json]
// Aday dökümü depoda DURMAZ (gerçek ad ve ham kaynak içerir). Biçimi:
//   { "<oyuncu özeti>": { ad, soyad, dogum, adaylar: [{ kaynak: 'dogrulanmis'|'vikipedi'|'vikiveri'|'tff'|'api'|'api-aday', ad, dogum?, kulup?, tc?, kisa?, elle?, adSayisi? }] } }
// (`ad`/`soyad`/`dogum` oyundaki kurgusal kayıttır.) Kural: ad UYDURULMAZ. Kaynak sırası Vikipedi sayfa kimliği → TFF → indirilmiş veri kaydı;
// oyundaki adla benzeşmeyen ya da birden çok kişiye uyan aday yazılmaz. Yalnız baş harf + soyad biliniyorsa "C. Soyad" yazılır.
// `dogrulanmis`: kişinin kimliği önceden kurulmuş (aynı kulüp + forma numarası ya da aynı doğum günü) yaygın adı; var olan adın da yerine geçer.
// `elle`: takma adla kayıtlı oyuncuda benzerlik aranmaz, kimlik tek tek denetlenmiştir. `adSayisi`: soyadından önceki sözcük sayısı (verilmezse eski soyadına bakılır).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Karşılaştırma için sade biçim: küçük harf, aksansız, sözcüklere ayrılmış. */
export const sade = (s) => s.replace(/[ıİ]/g, 'i').replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[đĐ]/g, 'd').replace(/[łŁ]/g, 'l').replace(/[æÆ]/g, 'ae')
  .replace(/[əƏ]/g, 'a').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/-/g, ' ').trim().split(/\s+/).filter(Boolean);

function uzaklik(a, b) {
  const d = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let onceki = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, onceki + (a[i - 1] === b[j - 1] ? 0 : 1));
      onceki = t;
    }
  }
  return d[b.length];
}
/** Oyundaki adlar gerçeğinin bir iki harfi değiştirilmişidir: kısa sözcükte 1, uzun sözcükte 2 harf fark kabul edilir. */
const yakin = (a, b) => {
  const u = uzaklik(a, b);
  return u <= (Math.min(a.length, b.length) > 5 ? 2 : 1) && u < Math.min(a.length, b.length) + (a.length === b.length && a.length <= 1 ? 1 : 0);
};

/** Oyundaki her sözcüğe gerçek adda ayrı bir karşılık bulur: karşılıkların sırası ya da null. */
function eslestir(oyun, gercek) {
  const kullanilan = new Set();
  const yer = [];
  for (const a of oyun) {
    let en = -1;
    for (let i = 0; i < gercek.length; i++) {
      if (kullanilan.has(i) || !yakin(a, gercek[i])) continue;
      if (en < 0 || uzaklik(a, gercek[i]) < uzaklik(a, gercek[en])) en = i;
    }
    if (en < 0) return null;
    kullanilan.add(en);
    yer.push(en);
  }
  return yer;
}

/** Türkçede olmayan harf taşıyan (yabancı kökenli) ad: "I" noktasız küçültülmez. */
const yabanci = (s) => /[^a-zçğıöşüâîû'’ .-]|[qwx]/u.test(s.normalize('NFC').toLocaleLowerCase('tr'));
/** BÜYÜK HARFLİ resmî yazımı ada çevirir; Türk vatandaşında Türkçe harf kuralı. */
const buyukHarften = (s, tc) => s.split(/\s+/).map((w) => w.split('-').map((p) => {
  const dil = tc ? 'tr' : 'en';
  return p.charAt(0).toLocaleUpperCase(dil) + p.slice(1).toLocaleLowerCase(dil);
}).join('-')).join(' ');

/** Kaynağın aksansız yazdığı sözcüğe oyundaki kaydın aynı yerdeki harflerini geri koyar ("Yilmaz" + "Yılmas" → "Yılmaz"); farklı tek harf belirsizse dokunmaz. */
function harfleriGeriKoy(kaynak, oyun) {
  if (!/^[a-z]+$/i.test(kaynak) || kaynak.length !== oyun.length) return kaynak;
  const son = [...kaynak];
  for (let i = 0; i < son.length; i++) {
    if (sade(son[i])[0] === sade(oyun[i])[0]) { if (i > 0) son[i] = oyun[i]; else if (oyun[i].toLocaleLowerCase('tr') !== oyun[i]) son[i] = oyun[i]; }
    else if (/[iouscg]/i.test(son[i])) return kaynak;
  }
  return son.join('');
}

const EK = /^(van|von|de|da|den|der|del|dos|das|do|di|du|le|la|el|al|ter|ten|bin|ben|mac|san|st|ould|abu|ibn)$/;
/** Tam adı `ad` + `soyad` alanlarına böler: oyundaki kaydın ad bölümündeki sözcük sayısı korunur, soyadı eki soyadında kalır. */
function bol(sozcukler, adSayisi) {
  if (sozcukler.length === 1 || sozcukler.slice(0, -1).every((w) => EK.test(sade(w)[0] ?? ''))) return { soyad: sozcukler.join(' ') };
  let n = Math.max(1, Math.min(adSayisi, sozcukler.length - 1));
  while (n > 1 && EK.test(sade(sozcukler[n - 1])[0] ?? '')) n--;
  return { ad: sozcukler.slice(0, n).join(' '), soyad: sozcukler.slice(n).join(' ') };
}

/** Tek biçimli Unicode; Türkçe "İ"nin küçültülmesinden kalan başıboş üst nokta atılır. */
const duz = (s) => s.normalize('NFC').replace(/i\u0307/g, 'i').trim();
const temizMi = (s) => /^[\p{L}\p{M}'’ʻ`.\- ]{2,60}$/u.test(s);
const yil = (d) => (d ? String(d).slice(0, 4) : null);

/** Soyadı, eski soyadına benzeyen ilk sözcükte başlar (ör. "Aldo Beno | Carnelli"); benzeyen yoksa son sözcüktür. Soyadı eki soyadında kalır. */
function bolSoyad(sozcukler, eskiSoyad) {
  if (sozcukler.length === 1) return { soyad: sozcukler[0] };
  const eski = sade(eskiSoyad).filter((w) => w.length > 1 && !EK.test(w));
  let i = sozcukler.findIndex((w, n) => n > 0 && sade(w).some((p) => eski.some((e) => yakin(e, p))));
  if (i < 0) i = sozcukler.length - 1;
  while (i > 1 && EK.test(sade(sozcukler[i - 1])[0] ?? '')) i--;
  return { ad: sozcukler.slice(0, i).join(' '), soyad: sozcukler.slice(i).join(' ') };
}

/** Kimliği önceden doğrulanmış ad: kayıt, ya da oyundaki/eski adla hiçbir sözcüğü benzeşmiyorsa null. `mevcut` = yazılı gerçek ad (varsa). */
export function dogrulanmisAd(kayit, mevcut) {
  const aday = kayit.adaylar.find((a) => a.kaynak === 'dogrulanmis');
  if (!aday) return null;
  const ad = duz(aday.ad);
  if (!temizMi(ad)) return null;
  const bilinen = [kayit.ad, kayit.soyad, mevcut?.ad ?? '', mevcut?.soyad ?? ''].flatMap(sade);
  if (aday.elle !== true && !sade(ad).some((w) => w.length > 1 && bilinen.some((b) => b.length > 1 && yakin(b, w)))) return null;
  const sozcukler = ad.split(/\s+/);
  const n = aday.adSayisi;
  if (Number.isInteger(n) && n > 0 && n < sozcukler.length) return { ad: sozcukler.slice(0, n).join(' '), soyad: sozcukler.slice(n).join(' ') };
  return bolSoyad(sozcukler, `${mevcut?.soyad ?? ''} ${kayit.soyad}`);
}

/** Tek oyuncu için ad kararı: `{ ad?, soyad }` ya da neden (`string`). */
export function adSec(kayit) {
  const oyunAd = sade(kayit.ad);
  const oyunSoyad = sade(kayit.soyad);
  const oyun = [...oyunAd, ...oyunSoyad];
  const adaylar = kayit.adaylar.map((a) => ({ ...a, ad: duz(a.ad) })).filter((a) => temizMi(a.ad));
  // 1. Sayfa kimliğiyle bağlı ansiklopedi başlığı.
  const viki = adaylar.filter((a) => a.kaynak === 'vikipedi');
  const vikiler = viki.length > 0 ? viki : adaylar.filter((a) => a.kaynak === 'vikiveri');
  if (vikiler.length > 0) {
    const farkli = new Set(vikiler.map((a) => sade(a.ad).join(' ')));
    if (farkli.size > 1) return 'celiski';
    const sozcukler = vikiler[0].ad.split(/\s+/);
    const gercek = sade(vikiler[0].ad);
    // Tek sözcüklü bilinen ad (ör. yalnız ilk ad) oyundaki kaydın bir sözcüğüne, çok sözcüklüsü en az iki sözcüğüne (ya da bütününe) benzemeli.
    // Sayfa kimliğiyle bağlı kayıtta uzun bir sözcüğün tutması yeter (kısa ad kullanan oyuncu: Cameron → Cam).
    const uyan = oyun.filter((a) => gercek.some((b) => yakin(a, b)));
    const yeter = viki.length > 0 && uyan.some((a) => a.length >= 4) ? 1 : Math.min(2, gercek.length);
    if (uyan.length >= yeter || uzaklik(oyun.join(''), gercek.join('')) <= 3) return bol(sozcukler, kayit.ad.split(/\s+/).length);
    return 'benzemiyor';
  }
  // 2. Federasyon kaydı: oyundaki adın her sözcüğü resmî adda bulunmalı; yalnız bulunan sözcükler, resmî sırayla yazılır.
  for (const a of adaylar.filter((x) => x.kaynak === 'tff')) {
    const sozcukler = a.ad.split(/\s+/);
    const yer = eslestir(oyun, sozcukler.map((w) => sade(w).join('')));
    if (!yer) continue;
    const ad = yer.slice(0, oyunAd.length).sort((x, y) => x - y).map((i) => sozcukler[i]);
    const soyad = yer.slice(oyunAd.length).sort((x, y) => x - y).map((i) => sozcukler[i]);
    const tc = a.tc === true && !yabanci(`${kayit.ad} ${kayit.soyad}`);
    return bol(buyukHarften([...ad, ...soyad].join(' '), tc).split(' '), ad.length);
  }
  // 3. İndirilmiş veri kaydı. Eşleşmesi kabul edilmiş kayıt; ya da aynı kulüpte ad + soyadı birlikte tutan, doğumu çelişmeyen TEK aday.
  const kabul = adaylar.filter((a) => a.kaynak === 'api');
  const havuz = kabul.length > 0 ? kabul : adaylar.filter((a) => a.kaynak === 'api-aday' && a.kulup === true && !a.not
    && (kayit.dogum === null || !a.dogum || yil(a.dogum) === yil(kayit.dogum)));
  const uyanlar = [];
  for (const a of havuz) {
    const sozcukler = a.ad.split(/\s+/);
    const harfli = sozcukler.filter((w) => /^\p{L}\.?$/u.test(w));
    if (harfli.length === 0) {
      const gercek = sozcukler.map((w) => sade(w).join(''));
      const yer = eslestir(oyun, gercek);
      if (!yer) continue;
      const al = (liste) => liste.sort((x, y) => x - y).map((i) => sozcukler[i]).join(' ');
      uyanlar.push({ ad: al(yer.slice(0, oyunAd.length)), soyad: al(yer.slice(oyunAd.length)) });
    } else if (kabul.length > 0) {
      // "C. Soyad": baş harf oyundaki adlardan birinin baş harfi, soyadı oyundaki soyadının karşılığı olmalı.
      const soyad = sozcukler.filter((w) => !harfli.includes(w));
      const bas = sade(harfli[0])[0];
      if (!bas || !oyunAd.some((w) => w.startsWith(bas[0]))) continue;
      if (soyad.length === 0 || !eslestir(oyunSoyad, soyad.map((w) => sade(w).join('')))) continue;
      const oyunSon = kayit.soyad.split(/\s+/);
      uyanlar.push({ ad: `${harfli[0].charAt(0).toLocaleUpperCase('tr')}.`, soyad: soyad.length === oyunSon.length ? soyad.map((w, i) => harfleriGeriKoy(w, oyunSon[i])).join(' ') : soyad.join(' ') });
    }
  }
  const tek = new Map(uyanlar.map((u) => [sade(`${u.ad} ${u.soyad}`).join(' '), u]));
  if (tek.size === 1) return [...tek.values()][0];
  return tek.size > 1 ? 'celiski' : adaylar.length > 0 ? 'benzemiyor' : 'kaynak-yok';
}

/** Var olan uzun ad → kaynaktaki yaygın ad (başlığın bütün sözcükleri uzun adda geçiyorsa); değişmeyecekse null. */
export function kisalt(mevcut, kayit) {
  const viki = kayit.adaylar.find((a) => a.kaynak === 'vikipedi' && temizMi(a.ad));
  if (!viki) return null;
  const eski = `${mevcut.ad ?? ''} ${mevcut.soyad}`.trim();
  if (viki.ad === eski) return null;
  const uzun = sade(eski);
  const kisa = sade(viki.ad);
  if (kisa.length === 0 || !kisa.every((w) => uzun.includes(w)) || kisa.length > uzun.length) return null;
  if (kisa.length === uzun.length) {
    // Aynı sözcükler: yalnız eksik aksan ya da büyük-küçük harf düzelir; aksan silinmez, Japonca uzatma çizgisi eklenmez.
    const aksan = (s) => (s.normalize('NFD').match(/\p{M}/gu) ?? []).length;
    const yalnizHarf = viki.ad.toLowerCase() === eski.toLowerCase();
    if (kisa.join(' ') !== uzun.join(' ') || /[āēīōū]/i.test(viki.ad) || !(yalnizHarf || aksan(viki.ad) > aksan(eski))) return null;
  }
  // Soyadı alanındaki bir sözcük başlıkta da geçmeli (yalnız ön ad kalan başlık, tek adla bilinen oyuncudur).
  return bol(viki.ad.split(/\s+/), Math.max(1, sade(mevcut.ad ?? '').filter((w) => kisa.includes(w)).length));
}

/** Bütün döküm: yeni ad tablosu ve sayım. Var olan adlar silinmez. */
export function tamamla(isimler, adaylar) {
  const oyuncular = { ...isimler.oyuncular };
  const sayim = { eklenen: 0, basHarfli: 0, kisaltilan: 0, dogrulanan: 0 };
  const neden = {};
  for (const id of Object.keys(adaylar).sort()) {
    const mevcut = oyuncular[id];
    const kesin = dogrulanmisAd(adaylar[id], mevcut);
    if (kesin) {
      oyuncular[id] = kesin;
      if (mevcut) sayim.dogrulanan++; else sayim.eklenen++;
      continue;
    }
    if (mevcut) {
      const yeni = kisalt(mevcut, adaylar[id]);
      if (yeni) { oyuncular[id] = yeni; sayim.kisaltilan++; }
      continue;
    }
    const karar = adSec(adaylar[id]);
    if (typeof karar === 'string') { neden[karar] = (neden[karar] ?? 0) + 1; continue; }
    oyuncular[id] = karar;
    sayim.eklenen++;
    if (/^\p{L}\.$/u.test(karar.ad ?? '')) sayim.basHarfli++;
  }
  const sirali = {};
  for (const id of Object.keys(oyuncular).sort()) sirali[id] = oyuncular[id];
  return { isimler: { ...isimler, oyuncular: sirali }, sayim, neden };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [adayYolu, isimYolu = resolve(fileURLToPath(import.meta.url), '..', '..', '..', 'src', 'worker', 'veri', 'isimler.json')] = process.argv.slice(2);
  if (!adayYolu) { console.error('Kullanım: node scripts/beta/ad-tamamla.mjs <adaylar.json> [isimler.json]'); process.exit(1); }
  const oku = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
  const s = tamamla(oku(isimYolu), oku(adayYolu));
  writeFileSync(isimYolu, `${JSON.stringify(s.isimler)}\n`);
  console.log(`eklenen ${s.sayim.eklenen} (baş harfli ${s.sayim.basHarfli}), kısaltılan ${s.sayim.kisaltilan}, doğrulanan ${s.sayim.dogrulanan}, toplam ${Object.keys(s.isimler.oyuncular).length}; yazılmayan ${JSON.stringify(s.neden)}`);
}
