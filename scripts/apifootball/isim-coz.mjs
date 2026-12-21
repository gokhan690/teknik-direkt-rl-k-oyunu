// Merkezi isim çözümleyici (YALNIZ geliştirici aracı; SIFIR sorgu): veri aracının kullanıcıya gösterdiği HER kişi/kulüp/lig/kupa adı buradan geçer.
// Kaynak: yerel gerçek isim paketi (`veri-yerel/isimler/gercek-isimler.json`; `isim-paketi.mjs` üretir; Git dışı, GERÇEK AD İÇERİR). Paket yalnız GÖSTERİM katmanıdır:
// oyun paketindeki kimlikler, anahtarlar, ayar/kalibrasyon dosyaları ve eşleştirme mantığı bu modülden etkilenmez.
//
// KULLANIM (ISIM81B ve diğer betikler):
//   const isim = isimCozucu({ env, mod: o.isim });            // mod: 'gercek' | 'kurgusal' | undefined (bayrak `--isim`)
//   isim.oyuncu(oyuncu.key, `${o.first} ${o.last}`)           // → gösterim adı (gerçek mod açık + doğrulanmış kayıt varsa gerçek ad; yoksa verilen kurgusal ad)
//   isim.oyuncuTam(oyuncu.key, kurgusalAd)                    // → resmi tam ad (paketteki `tam`; yoksa gösterim adı)
//   isim.kulup(ulkeKodu, paketKulupAdi)                       // → kulüp adı        isim.kulupKod(ulke, paketAd) → 3 harfli kod | null
//   isim.stadyum(ulke, paketKulupAdi, kurgusal)               // → stadyum adı      isim.hoca(ulke, paketKulupAdi, kurgusal) → teknik direktör adı
//   isim.lig(ulkeKodu, kademe, kurgusal)                      // → lig adı          isim.kupa(tur, ulkeKodu | '-', kurgusal) → kupa adı
//   isim.kulupBul(aramaMetni, kulupListesi)                   // → { durum: 'tek' | 'coklu' | 'yok', seviye, adaylar: [...] } (ayrıntı aşağıda)
//   isim.etkin / isim.paketVar / isim.mod / isim.modKaynagi / isim.durumMetni()
// "ulkeKodu" ve "paketKulupAdi" oyun paketi döküm değerleridir (`nations[].code`, `clubs[].name`); "paket oyuncu kimliği" dökümdeki oyuncu `key`'idir.
// Eşleşmeyen kayıt için ASLA gerçek ad uydurulmaz: paket kaydı yoksa çağıranın verdiği kurgusal ad aynen döner.
//
// MOD (V8.1): paket varsa varsayılan AÇIK. Öncelik: açık bayrak (`mod`) > ortam `API_FOOTBALL_ISIM_MODU` > yerel `veri-yerel/isimler/mod.json` > varsayılan.
// Paket yoksa ya da bozuksa araç kurgusal adla çalışır ve BİR KEZ uyarı basar (hata vermez).
//
// KULÜP ARAMA: gerçek ad, kurgusal (paket) ad, gerçek kısa ad (`kisa`, pakette varsa), API kodu (`kod`), yerel takma ad dosyası (`kulup-takma-adlari.json`, Git dışı) ve
// ÇOK SÖZCÜKLÜ adların baş harf kısaltması kabul edilir. Büyük/küçük harf ve aksan katlanır (ç/c, ş/s, ğ/g, ı/i, ö/o, ü/u). Sıra: tam eşleşme > kısaltma > önek > içerir;
// ilk dolu seviye kazanır. Tek sözcüklü adın kısaltması türetilmez (ör. birleşik sözcük ayrımı uydurulmaz): onlar için takma ad dosyası kullanılır.
// Takma ad dosyası: { "<takma ad>": "<ülke kodu>|<paket kulüp adı>" ya da "<gerçek ad>" }. Dosya yoksa sorun değil.
// ASLA sessizce yanlış kulüp seçilmez: birden çok aday 'coklu' döner (çağıran listeleyip seçtirir); 'icerir' seviyesindeki tek aday da onay ister (`onayGerek`).

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ISIM_DOSYASI, ISIM_SURUM, isimKlasoru, kulupAnahtari, oyuncuAnahtari } from './isim-paketi.mjs';
import { atomikYaz, normalize } from './ortak.mjs';

export const MOD_DOSYASI = 'mod.json';
export const TAKMA_AD_DOSYASI = 'kulup-takma-adlari.json';
export const MOD_ORTAM = 'API_FOOTBALL_ISIM_MODU';
export const SEVIYELER = ['anahtar', 'tam', 'kisaltma', 'onek', 'icerir'];

const varMi = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const metinMi = (v) => typeof v === 'string' && v.trim() !== '';
const sozluk = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null);
const uyarilanlar = new Set();

/** Mod değerini 'gercek' | 'kurgusal' yapar; tanınmayan değer null. */
export function modNormallestir(deger) {
  if (deger === undefined || deger === null || deger === false) return null;
  const t = normalize(String(deger));
  if (['gercek', 'acik', 'a', 'g', 'on', 'evet', 'true', '1'].includes(t)) return 'gercek';
  if (['kurgusal', 'kapali', 'k', 'off', 'hayir', 'false', '0'].includes(t)) return 'kurgusal';
  return null;
}

/** Yerel mod dosyasını okur: 'gercek' | 'kurgusal' | null (yok/bozuk). */
export function modDosyasiOku(klasor) {
  try {
    const p = resolve(klasor, MOD_DOSYASI);
    if (!existsSync(p)) return null;
    return modNormallestir(JSON.parse(readFileSync(p, 'utf8').replace(/^\ufeff/, ''))?.mod);
  } catch { return null; }
}

/** Kullanıcının seçtiği modu yerel dosyaya (yalnız `veri-yerel/isimler/mod.json`) yazar. */
export function modDosyasiYaz(klasor, mod) {
  const m = modNormallestir(mod);
  if (m === null) throw new Error(`Geçersiz isim modu: ${String(mod)} (gercek ya da kurgusal olmalı).`);
  atomikYaz(resolve(klasor, MOD_DOSYASI), `${JSON.stringify({ mod: m }, null, 2)}\n`);
  return m;
}

/** Paketi doğrular: kabul edilebilirse normalleştirilmiş nesne, değilse { hata }. Motorun tam doğrulaması değil; araç gösterimi için yeterli sağlamlık denetimi. */
function paketDogrula(ham) {
  if (!sozluk(ham)) return { hata: 'kök nesne değil' };
  if (ham.tur !== 'isim-paketi') return { hata: 'tür "isim-paketi" değil' };
  if (ham.surum !== ISIM_SURUM) return { hata: `sürüm ${String(ham.surum)} desteklenmiyor` };
  const al = (ad) => { const v = ham[ad] ?? {}; return sozluk(v); };
  const oyuncular = al('oyuncular');
  const kulupler = al('kulupler');
  if (!oyuncular || !kulupler) return { hata: 'oyuncular/kulupler bölümü geçersiz' };
  const hocalar = al('hocalar');
  const ligler = al('ligler');
  const kupalar = al('kupalar');
  if (!hocalar || !ligler || !kupalar) return { hata: 'hocalar/ligler/kupalar bölümü geçersiz' };
  return { oyuncular, kulupler, hocalar, ligler, kupalar };
}

const kisiAdi = (r) => {
  if (!sozluk(r) || !metinMi(r.soyad)) return null;
  return metinMi(r.ad) ? `${r.ad} ${r.soyad}` : r.soyad;
};
const adAlani = (r) => (sozluk(r) && metinMi(r.ad) ? r.ad : null);

/** Çok sözcüklü adın baş harf kısaltması (katlanmış, boşluksuz); tek sözcükte null. */
export function baslHarfKisaltma(ad) {
  const sozcukler = normalize(ad).split(' ').filter(Boolean);
  return sozcukler.length >= 2 ? sozcukler.map((s) => s[0]).join('') : null;
}

function takmaAdlariOku(klasor, uyar) {
  const p = resolve(klasor, TAKMA_AD_DOSYASI);
  if (!existsSync(p)) return {};
  try {
    const d = JSON.parse(readFileSync(p, 'utf8').replace(/^\ufeff/, ''));
    return sozluk(d) ?? {};
  } catch {
    uyar(`kulup-takma-adlari: ${TAKMA_AD_DOSYASI} okunamadı (bozuk JSON); takma adlar yok sayıldı.`);
    return {};
  }
}

/**
 * Yeni bir takma adı yerel dosyaya yazar ({ "<takma ad>": "<ülke>|<paket kulüp adı>" }). Aynı takma ad başka kulübe bağlıysa YAZMAZ (sessizce ezmez).
 * @returns {{ durum: 'yazildi' | 'zaten' | 'cakisma' | 'gecersiz', onceki?: string }}
 */
export function takmaAdKaydet(klasor, takmaAd, ulkeKodu, paketKulupAdi) {
  const ad = String(takmaAd ?? '').trim();
  if (ad === '' || ad.length > 40 || normalize(ad) === '') return { durum: 'gecersiz' };
  const p = resolve(klasor, TAKMA_AD_DOSYASI);
  let mevcut = {};
  if (existsSync(p)) { try { mevcut = sozluk(JSON.parse(readFileSync(p, 'utf8').replace(/^\ufeff/, ''))) ?? {}; } catch { return { durum: 'gecersiz' }; } }
  const hedef = `${ulkeKodu}|${paketKulupAdi}`;
  const n = normalize(ad);
  for (const [k, v] of Object.entries(mevcut)) {
    if (normalize(k) !== n) continue;
    if (v === hedef) return { durum: 'zaten' };
    return { durum: 'cakisma', onceki: String(v) };
  }
  atomikYaz(p, `${JSON.stringify({ ...mevcut, [ad]: hedef }, null, 2)}\n`);
  return { durum: 'yazildi' };
}

/**
 * @param {object} [o]
 * @param {string} [o.klasor]  isim klasörü (varsayılan `isimKlasoru(env)`).
 * @param {object} [o.env]
 * @param {string} [o.mod]     'gercek' | 'kurgusal' (açık bayrak; geçersizse hata).
 * @param {(m:string)=>void} [o.uyar]  uyarı çıkışı (varsayılan konsol; aynı ileti süreçte bir kez).
 * @param {object|null} [o.paket]      test için: diskten okumak yerine bu paket (null = paket yok).
 * @param {object} [o.takmaAdlar]      test için: diskten okumak yerine bu takma ad sözlüğü.
 */
export function isimCozucu({ klasor = null, env = process.env, mod = undefined, uyar = null, paket = undefined, takmaAdlar = undefined } = {}) {
  const dizin = klasor ?? isimKlasoru(env);
  const uyariYaz = uyar ?? ((m) => { if (!uyarilanlar.has(m)) { uyarilanlar.add(m); console.warn(m); } });
  // 1) Paket
  let veri = null;
  let paketDurumu = 'yok';
  if (paket !== undefined) {
    if (paket !== null) { const d = paketDogrula(paket); if (d.hata) paketDurumu = 'bozuk'; else { veri = d; paketDurumu = 'var'; } }
  } else {
    const yolu = resolve(dizin, ISIM_DOSYASI);
    if (existsSync(yolu)) {
      try {
        const d = paketDogrula(JSON.parse(readFileSync(yolu, 'utf8').replace(/^\ufeff/, '')));
        if (d.hata) { paketDurumu = 'bozuk'; uyariYaz(`Gerçek isim paketi geçersiz (${d.hata}); kurgusal adlar kullanılıyor. Menü 9 ile yeniden üretin.`); }
        else { veri = d; paketDurumu = 'var'; }
      } catch {
        paketDurumu = 'bozuk';
        uyariYaz('Gerçek isim paketi okunamadı (bozuk dosya); kurgusal adlar kullanılıyor. Menü 9 ile yeniden üretin.');
      }
    }
  }
  const paketVar = veri !== null;
  if (paketDurumu === 'yok') uyariYaz('Gerçek isim paketi yok (menü 9 ile üretin); kurgusal adlar kullanılıyor.');
  // 2) Mod: bayrak > ortam > yerel dosya > varsayılan (paket varsa açık)
  let istenen = null;
  let modKaynagi = 'varsayilan';
  if (mod !== undefined && mod !== null && mod !== '' && mod !== true) {
    istenen = modNormallestir(mod);
    if (istenen === null) throw new Error(`Geçersiz --isim değeri: ${String(mod)} (gercek ya da kurgusal olmalı).`);
    modKaynagi = 'bayrak';
  }
  if (istenen === null && metinMi(env?.[MOD_ORTAM])) {
    const e = modNormallestir(env[MOD_ORTAM]);
    if (e === null) uyariYaz(`${MOD_ORTAM} değeri tanınmadı (${env[MOD_ORTAM]}); yok sayıldı.`);
    else { istenen = e; modKaynagi = 'ortam'; }
  }
  if (istenen === null && paket === undefined) {
    const d = modDosyasiOku(dizin);
    if (d !== null) { istenen = d; modKaynagi = 'yerel-dosya'; }
  }
  const modSon = istenen ?? 'gercek';
  const etkin = paketVar && modSon === 'gercek';
  const takma = takmaAdlar !== undefined ? (sozluk(takmaAdlar) ?? {}) : (paket !== undefined ? {} : takmaAdlariOku(dizin, uyariYaz));

  const kayit = (bolum, anahtar) => (veri && varMi(veri[bolum], anahtar) ? veri[bolum][anahtar] : null);
  const oyuncuKaydi = (id) => kayit('oyuncular', oyuncuAnahtari(id));
  const kulupKaydi = (ulke, ad) => kayit('kulupler', kulupAnahtari(ulke, ad));

  const api = {
    etkin, paketVar, paketDurumu, mod: modSon, modKaynagi, klasor: dizin,
    /** Konsol/HTML için tek satır: "Gerçek isim modu: açık (paket var)". */
    durumMetni() { return `Gerçek isim modu: ${etkin ? 'açık' : 'kapalı'} (paket ${paketVar ? 'var' : paketDurumu === 'bozuk' ? 'bozuk' : 'yok'}${paketVar && !etkin ? '; kurgusal ad istendi' : ''})`; },
    oyuncu(id, kurgusal) { if (!etkin) return kurgusal; return kisiAdi(oyuncuKaydi(id)) ?? kurgusal; },
    oyuncuTam(id, kurgusal) { if (!etkin) return kurgusal; const r = oyuncuKaydi(id); return (metinMi(r?.tam) ? r.tam : null) ?? kisiAdi(r) ?? kurgusal; },
    /** Yalnız ad kısmı (tek sözcüklü adda null); bilgi amaçlı. */
    oyuncuAd(id) { return etkin ? adAlani(oyuncuKaydi(id)) : null; },
    /** { ad, tam, gercek } — denetim sütunları için: `gercek` = ad pakette doğrulanmış kayıttan geldi. */
    oyuncuBilgi(id, kurgusal) { const ad = this.oyuncu(id, kurgusal); return { ad, tam: this.oyuncuTam(id, kurgusal), gercek: etkin && kisiAdi(oyuncuKaydi(id)) !== null }; },
    kulup(ulke, paketAd) { if (!etkin) return paketAd; const r = kulupKaydi(ulke, paketAd); return metinMi(r?.ad) ? r.ad : paketAd; },
    kulupVarMi(ulke, paketAd) { return etkin && metinMi(kulupKaydi(ulke, paketAd)?.ad); },
    kulupKod(ulke, paketAd) { if (!etkin) return null; const r = kulupKaydi(ulke, paketAd); return metinMi(r?.kod) ? r.kod : null; },
    stadyum(ulke, paketAd, kurgusal) { if (!etkin) return kurgusal; const r = kulupKaydi(ulke, paketAd); return metinMi(r?.stadyum) ? r.stadyum : kurgusal; },
    hoca(ulke, paketAd, kurgusal) { if (!etkin) return kurgusal; return kisiAdi(kayit('hocalar', kulupAnahtari(ulke, paketAd))) ?? kurgusal; },
    lig(ulke, kademe, kurgusal) { if (!etkin) return kurgusal; const r = kayit('ligler', `${ulke}|${kademe}`); return metinMi(r?.ad) ? r.ad : kurgusal; },
    kupa(tur, ulke, kurgusal) { if (!etkin) return kurgusal; const r = kayit('kupalar', `${tur}|${ulke ?? '-'}`); return metinMi(r?.ad) ? r.ad : kurgusal; },
    /**
     * Kulüp araması. `kulupListesi`: `{ ulke, kademe, kulup: { name }, anahtar }` öğeleri (`kulup-ayari.mjs kuluplerListele`).
     * Arama, mod KAPALI olsa bile gerçek adı da kabul eder (paket varsa). Dönüş:
     *   { durum: 'yok' | 'tek' | 'coklu', seviye: 'anahtar'|'tam'|'kisaltma'|'onek'|'icerir'|null, onayGerek: boolean, adaylar: [{ ...öğe, gorunenAd, kurgusalAd, eslesme: { tur, deger } }] }
     * `onayGerek`: tek aday olsa da kullanıcıya sorulmalı (yalnız 'icerir' seviyesi).
     */
    kulupBul(aramaMetni, kulupListesi) {
      const ham = String(aramaMetni ?? '').trim();
      const q = normalize(ham);
      if (q === '') return { durum: 'yok', seviye: null, onayGerek: false, adaylar: [] };
      const liste = kulupListesi ?? [];
      // Takma ad → kulüp (öğe başına takma adlar)
      const takmaHedef = new Map(); // öğe → [takma ad]
      for (const [takmaAd, hedef] of Object.entries(takma)) {
        if (!metinMi(hedef)) continue;
        const h = String(hedef);
        const eslesen = liste.filter((x) => `${x.ulke}|${x.kulup.name}` === h);
        const bulunan = eslesen.length > 0 ? eslesen : liste.filter((x) => {
          const gercek = veri ? kulupKaydi(x.ulke, x.kulup.name)?.ad : null;
          return (metinMi(gercek) && normalize(gercek) === normalize(h)) || normalize(x.kulup.name) === normalize(h);
        });
        for (const x of bulunan) takmaHedef.set(x, [...(takmaHedef.get(x) ?? []), takmaAd]);
      }
      const adaylar = [];
      for (const x of liste) {
        const gercek = veri ? kulupKaydi(x.ulke, x.kulup.name) : null;
        const adlar = [];
        const ekle = (tur, deger) => { if (metinMi(deger)) adlar.push({ tur, deger: String(deger), n: normalize(deger) }); };
        ekle('gercek-ad', gercek?.ad);
        ekle('kurgusal-ad', x.kulup.name);
        ekle('kisa-ad', gercek?.kisa);
        ekle('kod', gercek?.kod);
        for (const t of takmaHedef.get(x) ?? []) ekle('takma-ad', t);
        let enIyi = null;
        const dene = (seviye, tur, deger) => { const s = SEVIYELER.indexOf(seviye); if (enIyi === null || s < SEVIYELER.indexOf(enIyi.seviye)) enIyi = { seviye, tur, deger }; };
        if (q === x.anahtar || ham === x.anahtar || ham === x.kulup.key || ham === `${x.ulke}|${x.kademe}|${x.kulup.name}`) dene('anahtar', 'anahtar', ham);
        for (const a of adlar) {
          if (a.n === q) dene('tam', a.tur, a.deger);
          else if (a.tur === 'gercek-ad' || a.tur === 'kurgusal-ad') {
            const k = baslHarfKisaltma(a.deger);
            if (k !== null && k === q.replace(/ /g, '') && q.length >= 2) dene('kisaltma', `${a.tur}-kisaltma`, a.deger);
          }
          if (a.n !== q && a.n.startsWith(q)) dene('onek', a.tur, a.deger);
          else if (a.n !== q && q.length >= 3 && a.n.includes(q)) dene('icerir', a.tur, a.deger);
        }
        if (enIyi) adaylar.push({ ...x, gorunenAd: etkin && metinMi(gercek?.ad) ? gercek.ad : x.kulup.name, kurgusalAd: x.kulup.name, seviyeAdi: enIyi.seviye, eslesme: { tur: enIyi.tur, deger: enIyi.deger } });
      }
      if (adaylar.length === 0) return { durum: 'yok', seviye: null, onayGerek: false, adaylar: [] };
      const en = Math.min(...adaylar.map((a) => SEVIYELER.indexOf(a.seviyeAdi)));
      const secilen = adaylar.filter((a) => SEVIYELER.indexOf(a.seviyeAdi) === en).sort((a, b) => (a.gorunenAd < b.gorunenAd ? -1 : a.gorunenAd > b.gorunenAd ? 1 : a.anahtar < b.anahtar ? -1 : 1));
      const seviye = SEVIYELER[en];
      return { durum: secilen.length === 1 ? 'tek' : 'coklu', seviye, onayGerek: secilen.length === 1 && seviye === 'icerir', adaylar: secilen };
    },
  };
  return api;
}

/** Çözümleyicisiz (kurgusal) varsayılan: paket okumaz, uyarı basmaz; her ad aynen döner. Eski çağıranlar ve birim testler için. */
export const KURGUSAL_COZUCU = isimCozucu({ paket: null, mod: 'kurgusal', uyar: () => {} });

/** Aday listesi metni (numaralı seçim için). */
export function adayListeMetni(adaylar) {
  return adaylar.map((a, i) => `  ${i + 1}) ${a.gorunenAd} (${a.ulke}, kademe ${a.kademe}) [eşleşme: ${a.eslesme.tur}]`).join('\n');
}
