// Kulüp kimlik tablosu: oyun paketindeki (benzetilmiş adlı) kulüp ↔ gerçek API takım kimliği. KALICI tablo: `kimlik-tablosu.json` (Git dışı veri klasörü).
//
// İlke: bir eşleşme yalnız ad benzerliğiyle KABUL EDİLMEZ. `dogrulandi` için ya
//   (A) güçlü ad benzerliği + en az bir BAĞIMSIZ onay (şehir, kuruluş yılı, kadro örtüşmesi, geçmiş sezon lig üyeliği), ya da
//   (B) kesin kadro kanıtı (çok sayıda benzer soyad + yaş uyumu) gerekir;
// ayrıca ikinci adaydan açık fark, ülke çelişkisi olmaması, yedek/kadın/genç takım olmaması ve bir API takımının yalnız bir paket kulübüne gitmesi (küresel atama).
// Eşikler yalnız KIMLIK_ESIK'tedir; başarı oranını yükseltmek için ASLA gevşetilmez. `dogrulandi` ya da elle verilmiş kayıt bir daha otomatik değiştirilmez ve yeniden sorgulanmaz.
//
// Arama en ucuzdan pahalıya: (0) diskteki bütün ham veri (sorgusuz) → (1) `teams?country=` (ülke başına 1 sorgu) → (2) başka lig/sezon takım listeleri
// → (3) en iyi 1-2 aday için `players/squads?team=` (kadro kanıtı). Her aşamanın tahmini sorgusu gösterilir ve onay istenir; her çalıştırmada üst sınır vardır.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { baglamKur, ilkDurum } from './calistir.mjs';
import { Depo, istekAnahtari } from './depo.mjs';
import { adSkoru } from './eslestir.mjs';
import { ayirtedici } from './kulup-ad.mjs';
import { csvOku, csvYaz, jsonOkuBom } from './metin.mjs';
import { ligAdaylari } from './planlayici.mjs';
import { atomikYaz, benzerlik, jsonOku, normalize, veriKlasoru, yol } from './ortak.mjs';
import { ULKE_ADI, ulkeSade } from './ulkeler.mjs';
import { DOGRULAMA_SEZONU, DogrulamaDurdu, getir, kapsamPuani, kulupKimlik } from './dogrula.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, kulupGoster } from './gosterim-ad.mjs';

export const KIMLIK_ESIK = {
  adGuclu: 0.8, // güçlü ad benzerliği (benzetme 1-2 harf; 10 harfli adda 2 harf farkı = 0,80)
  adAday: 0.45, // altı: aday sayılmaz (kadro kanıtı aranmaz)
  adSupheli: 0.62, // şüpheli listesine girmek için en düşük ad
  sehir: 0.85,
  kadroOnay: { eslesen: 5, oran: 0.25 }, // bağımsız onay sayılan kadro örtüşmesi
  kadroKesin: { eslesen: 8, oran: 0.4, rakipOrani: 0.5, enAzAd: 0.3 }, // tek başına karar verdiren kadro kanıtı
  fark: 0.1, // en iyi ↔ ikinci aday toplam puan farkı
  gecmisSezon: 2, // geçmiş lig onayı: ülkenin lig piramidinde en az bu kadar sezon
  yas: 1, // kadro yaş toleransı (yıl)
  soyad: 0.8, // kadro eşleşmesi: soyad benzerliği
  agirlik: { ad: 0.45, kadro: 0.3, sehir: 0.1, gecmisLig: 0.1, kurulus: 0.05 },
  ekSorguUstSinir: 150, // bir çalıştırmada en çok ek sorgu
  ulkeBasinaListe: 8, // aşama 2: ülke başına en çok takım listesi sorgusu
};

const YEDEK = new Set(['ii', 'iii', 'b', 'c', 'u17', 'u18', 'u19', 'u20', 'u21', 'u23', 'reserves', 'reserve', 'youth', 'juniors', 'junior', 'women', 'womens', 'w', 'ladies', 'feminin', 'femenino', 'femminile', 'frauen', 'kadin', 'kadinlar', 'genc', 'yedek', 'academy', 'amateur', 'sub23', 'castilla']);

/** Paket kulübünün kalıcı anahtarı: paketteki `key`; yoksa ülke|kademe|ad. */
export const tabloAnahtari = (kod, kademe, c) => String(c.key ?? `${kod}|${kademe}|${c.name}`);
const ozet = (s) => createHash('sha256').update(String(s)).digest('hex').slice(0, 10);

/** Ayırt edici gövde jetonları (ortak kulüp sözcükleri ve yapışık "-spor" eki atılmış; bkz. kulup-ad.mjs). */
export const adJetonlari = (ad) => ayirtedici(ad);
const yedekMi = (ad) => normalize(ad).split(' ').some((t) => YEDEK.has(t));

/** İki jeton kümesi arasında çift yönlü ortalama en iyi jeton benzerliği (gövde jetonları üzerinde). */
function jetonBenzerlik(a, b) {
  const yon = (x, y) => x.reduce((t, u) => t + Math.max(...y.map((v) => benzerlik(u, v))), 0) / x.length;
  return ((yon(a, b) + yon(b, a)) / 2) * 0.95;
}

/**
 * Paket adı ↔ API adı (ve kısa kodu). YALNIZ ayırt edici gövde karşılaştırılır: ortak sözcükler ("spor", "fc", "united"…) ve yapışık "-spor" eki
 * sayılmaz; böylece adı yalnız ortak ekle benzeşen alakasız kulüpler ("Xspor" ↔ "Yspor") benzer görünmez. Benzetilmiş ad 1-2 harf, bazen daha fazla farklı olabilir.
 */
export function adPuani(paketAd, apiAd, apiKod = null) {
  const a = adJetonlari(paketAd);
  const b = adJetonlari(apiAd);
  if (a.length === 0 || b.length === 0) return 0;
  const tam = benzerlik(a.join(' '), b.join(' '));
  const jeton = jetonBenzerlik(a, b);
  // Kapsama: kısa ad uzun adın jetonlarının hepsini (bulanık) içeriyorsa ("şehir adı" biçimi).
  const kisa = a.length <= b.length ? a : b;
  const uzun = a.length <= b.length ? b : a;
  const eslesen = kisa.map((x) => Math.max(...uzun.map((y) => benzerlik(x, y))));
  const ort = eslesen.reduce((s, x) => s + x, 0) / eslesen.length;
  const kapsama = eslesen.every((s) => s >= 0.8) && kisa.join('').length >= 4 ? (0.8 + 0.1 * (kisa.length / uzun.length)) * ort : 0;
  const kod = apiKod ? normalize(apiKod).replace(/ /g, '') : '';
  const kodPuani = kod.length >= 3 && a.length === 1 && a[0].length <= 4 && a[0] === kod ? 0.7 : 0;
  return Math.min(1, Math.max(tam, jeton, kapsama, kodPuani));
}

// --- API tarafı: diskteki bütün ham veriden takım havuzu ---

/** Diskte inmiş `teams`, `leagues`, `players/squads` kayıtlarından takım havuzu kurar (sorgusuz). */
export function korpusKur(depo, ligKayit) {
  const ligUlke = new Map();
  for (const kay of depo.hamHepsi('leagues')) for (const x of kay.response ?? []) if (x?.league?.id) ligUlke.set(x.league.id, { ulke: x.country?.name ?? null, ad: x.league.name, tur: x.league.type });
  const kademeOf = new Map();
  for (const l of ligKayit?.ligler ?? []) if (l.apiId && l.durum === 'dogrulandi') kademeOf.set(l.apiId, l.kademe === 0 ? 1 : l.kademe);
  const takimlar = new Map();
  const ulkeListesi = new Set();
  const ligListesi = new Set(); // `${lig}|${sezon}` listesi inmiş
  for (const kay of depo.hamHepsi('teams')) {
    const p = kay.istek?.params ?? {};
    if (p.country) ulkeListesi.add(ulkeSade(p.country));
    if (p.league && p.season) ligListesi.add(`${p.league}|${p.season}`);
    for (const x of kay.response ?? []) {
      const t = x.team;
      if (!t?.id) continue;
      const k = takimlar.get(t.id) ?? { id: t.id, ad: t.name ?? '', kod: t.code ?? null, ulke: t.country ?? null, sehir: x.venue?.city ?? null, kurulus: t.founded ?? null, ulusal: t.national === true, uyelik: [] };
      if (!k.sehir && x.venue?.city) k.sehir = x.venue.city;
      if (p.league && p.season) k.uyelik.push({ lig: p.league, sezon: p.season, ulke: ligUlke.get(p.league)?.ulke ?? t.country ?? null, kademe: kademeOf.get(p.league) ?? null });
      takimlar.set(t.id, k);
    }
  }
  const kadrolar = new Map();
  for (const kay of depo.hamHepsi('players/squads')) {
    const yil = Number(String(kay.alindi ?? '').slice(0, 4)) || null;
    for (const e of kay.response ?? []) if (e?.team?.id) kadrolar.set(e.team.id, { yil, oyuncular: e.players ?? [], ad: e.team.name ?? null });
  }
  const ulkeIndeks = new Map();
  for (const t of takimlar.values()) {
    if (t.ulusal) continue;
    const k = ulkeSade(t.ulke);
    if (!ulkeIndeks.has(k)) ulkeIndeks.set(k, []);
    ulkeIndeks.get(k).push(t);
  }
  return { takimlar, kadrolar, ulkeIndeks, ulkeListesi, ligListesi, ligUlke, kademeOf };
}

/** Paket kulübünün oyuncuları ↔ API kadrosu: benzer soyad + doğum yılı/yaş uyumu. `ciftler`: eşleşen (paket oyuncusu, API oyuncusu) çiftleri (inceleme dosyası için). */
export function kadroKanitiDetay(oyuncular, kadro) {
  if (!kadro || !(oyuncular?.length > 0) || !(kadro.oyuncular?.length > 0)) return null;
  const kullanilan = new Set();
  const ciftler = [];
  for (const g of oyuncular) {
    let en = null;
    let enSkor = 0;
    for (const a of kadro.oyuncular) {
      if (kullanilan.has(a.id)) continue;
      if (g.born && typeof a.age === 'number' && kadro.yil) {
        const beklenen = kadro.yil - g.born;
        if (Math.abs(a.age - beklenen) > KIMLIK_ESIK.yas) continue;
      }
      const s = adSkoru(g, { name: a.name ?? '', first: null, last: null });
      if (s.soyad >= KIMLIK_ESIK.soyad && s.soyad > enSkor) { en = a; enSkor = s.soyad; }
    }
    if (en) { kullanilan.add(en.id); ciftler.push({ paket: `${g.first ?? ''} ${g.last ?? ''}`.trim(), api: en.name ?? '' }); }
  }
  const eslesen = ciftler.length;
  return { eslesen, oran: Number((eslesen / oyuncular.length).toFixed(3)), paketOyuncu: oyuncular.length, apiOyuncu: kadro.oyuncular.length, ciftler };
}

export function kadroKaniti(oyuncular, kadro) {
  const d = kadroKanitiDetay(oyuncular, kadro);
  if (!d) return null;
  const { ciftler: _c, ...sade } = d;
  return sade;
}

/** Bir aday takım için bütün kanıtlar (null = o kanıt için veri yok; 0 = veri var ve uymuyor). */
export function kanitHesapla(k, t, korpus) {
  const ad = adPuani(k.ad, t.ad, t.kod);
  const sehirAdi = k.sehir ? normalize(k.sehir) : '';
  const sehir = k.sehir && t.sehir ? Math.min(1, Math.max(benzerlik(sehirAdi, normalize(t.sehir)), sehirAdi.length >= 4 && normalize(t.ad).includes(sehirAdi) ? 0.9 : 0)) : null;
  const ulke = t.ulke ? (ulkeSade(t.ulke) === ulkeSade(k.ulkeAdi) ? 1 : 0) : null;
  const kurulus = k.kurulus && t.kurulus ? (k.kurulus === t.kurulus ? 1 : Math.abs(k.kurulus - t.kurulus) <= 1 ? 0.6 : 0) : null;
  const kadro = kadroKaniti(k.oyuncular, korpus.kadrolar.get(t.id));
  const yillar = new Set();
  let kademeUyumu = false;
  for (const u of t.uyelik) {
    if (u.ulke && ulkeSade(u.ulke) !== ulkeSade(k.ulkeAdi)) continue;
    yillar.add(u.sezon);
    const kd = k.kademe === 0 ? 1 : k.kademe;
    if (u.kademe !== null && Math.abs(u.kademe - kd) <= 1) kademeUyumu = true;
  }
  const gecmisLig = t.uyelik.length === 0 ? null : { sezon: yillar.size, kademeUyumu, puan: yillar.size === 0 ? 0 : Math.min(1, yillar.size / 3) * (kademeUyumu ? 1 : 0.6) };
  return { ad: Number(ad.toFixed(3)), sehir: sehir === null ? null : Number(sehir.toFixed(3)), ulke, kurulus, kadro, gecmisLig };
}

export function toplamPuan(kanit) {
  const w = KIMLIK_ESIK.agirlik;
  const parca = { ad: kanit.ad, kadro: kanit.kadro ? Math.min(1, kanit.kadro.oran * 1.5) : null, sehir: kanit.sehir, gecmisLig: kanit.gecmisLig?.puan ?? null, kurulus: kanit.kurulus };
  let top = 0;
  let agirlik = 0;
  for (const [a, v] of Object.entries(parca)) if (v !== null && v !== undefined) { top += w[a] * v; agirlik += w[a]; }
  return agirlik === 0 ? 0 : Number((top / agirlik).toFixed(3));
}

/** Bağımsız onaylar (ad dışı): hangileri sağlandı. */
export function onaylar(kanit) {
  const o = [];
  if (kanit.sehir !== null && kanit.sehir >= KIMLIK_ESIK.sehir) o.push('sehir');
  if (kanit.kurulus !== null && kanit.kurulus >= 0.9) o.push('kurulus');
  if (kanit.kadro && kanit.kadro.eslesen >= KIMLIK_ESIK.kadroOnay.eslesen && kanit.kadro.oran >= KIMLIK_ESIK.kadroOnay.oran) o.push('kadro');
  if (kanit.gecmisLig && kanit.gecmisLig.sezon >= KIMLIK_ESIK.gecmisSezon && kanit.gecmisLig.kademeUyumu) o.push('gecmisLig');
  return o;
}

/**
 * Bir kulüp için sıralı aday listesi (karar vermez). Aday: aynı ülkenin ulusal olmayan takımları; paket adında olmayıp API adında olan yedek/kadın/genç
 * belirteci taşıyanlar elenir. Ayırt edici gövde benzerliği düşük VE bağımsız kanıtı (güçlü kadro örtüşmesi ya da şehir) olmayan takım ADAY SAYILMAZ.
 */
export function adayTopla(k, korpus, yasak = new Set()) {
  const havuz = korpus.ulkeIndeks.get(ulkeSade(k.ulkeAdi)) ?? [];
  const paketYedek = yedekMi(k.ad);
  const adaylar = [];
  for (const t of havuz) {
    if (yasak.has(t.id)) continue;
    if (!paketYedek && yedekMi(t.ad)) continue;
    const kanit = kanitHesapla(k, t, korpus);
    const kadroGuclu = kanit.kadro && kanit.kadro.eslesen >= KIMLIK_ESIK.kadroOnay.eslesen;
    if (kanit.ad < KIMLIK_ESIK.adAday && !kadroGuclu && !(kanit.sehir !== null && kanit.sehir >= KIMLIK_ESIK.sehir && kanit.ad >= 0.35)) continue;
    adaylar.push({ id: t.id, ad: t.ad, sehir: t.sehir, kanit, toplam: toplamPuan(kanit) });
  }
  adaylar.sort((x, y) => y.toplam - x.toplam || y.kanit.ad - x.kanit.ad || x.id - y.id);
  return adaylar;
}

/** Bir kulüp için aday sıralaması ve KARAR (küresel atama öncesi). */
export function kulupKarar(k, korpus, yasak = new Set()) {
  const adaylar = adayTopla(k, korpus, yasak);
  const en = adaylar[0];
  if (!en) return { durum: 'bulunamadi', apiTakimId: null, neden: 'aday-yok', kanit: null, toplam: 0, adaylar: [], onaylar: [] };
  const ikinci = adaylar[1];
  const fark = en.toplam - (ikinci?.toplam ?? 0);
  const on = onaylar(en.kanit);
  const sonuc = (durum, neden) => ({ durum, apiTakimId: durum === 'dogrulandi' ? en.id : null, neden, kanit: en.kanit, toplam: en.toplam, adaylar: adaylar.slice(0, 3), fark: Number(fark.toFixed(3)), onaylar: on });
  // (A) güçlü ad + en az bir bağımsız onay + açık fark
  if (en.kanit.ad >= KIMLIK_ESIK.adGuclu && on.length >= 1) {
    if (fark >= KIMLIK_ESIK.fark || !ikinci) return sonuc('dogrulandi', `ad+${on.join('+')}`);
    return sonuc('supheli', 'fark-yetersiz');
  }
  // (B) kesin kadro kanıtı: çok sayıda benzer soyad + yaş uyumu, rakipten belirgin üstün
  const kd = en.kanit.kadro;
  if (kd && kd.eslesen >= KIMLIK_ESIK.kadroKesin.eslesen && kd.oran >= KIMLIK_ESIK.kadroKesin.oran && en.kanit.ad >= KIMLIK_ESIK.kadroKesin.enAzAd) {
    const rakipKadro = ikinci?.kanit.kadro?.oran ?? 0;
    if (rakipKadro <= kd.oran * KIMLIK_ESIK.kadroKesin.rakipOrani) return sonuc('dogrulandi', 'kadro');
    return sonuc('supheli', 'fark-yetersiz');
  }
  if (en.kanit.ad >= KIMLIK_ESIK.adGuclu) return sonuc('supheli', 'ikinci-kanit-yok');
  if (en.kanit.ad >= KIMLIK_ESIK.adSupheli || (kd && kd.eslesen >= KIMLIK_ESIK.kadroOnay.eslesen)) return sonuc('supheli', kd ? 'kadro-yetersiz' : 'ad-orta');
  return sonuc('bulunamadi', 'ad-zayif');
}

// --- paket kulüpleri ve tablo ---

/** Paket dökümünden bütün kulüpler (kademe 0-2). kapsam: { kodlar: ['TUR'], kademe: 1 } ile daraltılabilir. */
export function paketKulupleri(dok, kapsam = null) {
  const cikti = [];
  for (const n of dok?.nations ?? []) {
    if (kapsam?.kodlar && !kapsam.kodlar.includes(n.code)) continue;
    for (const l of n.leagues ?? []) {
      if (l.tier < 0 || l.tier > 2) continue;
      if (kapsam?.kademe !== undefined && kapsam.kademe !== null && l.tier !== kapsam.kademe) continue;
      for (const c of l.clubs ?? []) {
        cikti.push({ anahtar: tabloAnahtari(n.code, l.tier, c), kod: n.code, ulkeAdi: ULKE_ADI[n.code] ?? n.name, kademe: l.tier, ad: c.name, sehir: c.city ?? null, kurulus: c.founded ?? null, rep: c.rep ?? null, oyuncular: c.players ?? [], kimlik: kulupKimlik(c) });
      }
    }
  }
  return cikti;
}

export const tabloYolu = (klasor) => yol(klasor, 'kimlik-tablosu.json');
export const tabloOku = (klasor) => jsonOku(tabloYolu(klasor), null);

const bosKayit = (k) => ({ anahtar: k.anahtar, ulkeKodu: k.kod, kademe: k.kademe, paketKulup: k.ad, sehir: k.sehir, apiTakimId: null, apiAd: null, ligId: null, durum: 'bulunamadi', kaynak: 'oto', kilitli: false, toplam: 0, kanit: null, adaylar: [], neden: 'degerlendirilmedi' });

/**
 * Tabloyu güncel paketle hizalar: pakette artık bulunmayan kulüp anahtarları (paket yenilenip ad değiştiyse) SİLİNMEZ,
 * `tablo.eski` altına taşınır; yeni kulüpler boş kayıtla eklenir. @returns taşınan eski kayıt sayısı
 */
export function tabloHizala(tablo, kulupler) {
  for (const k of kulupler) tablo.kulupler[k.anahtar] ??= bosKayit(k);
  const gecerli = new Set(kulupler.map((k) => k.anahtar));
  let tasinan = 0;
  for (const a of Object.keys(tablo.kulupler)) {
    if (gecerli.has(a)) continue;
    (tablo.eski ??= {})[a] = tablo.kulupler[a];
    delete tablo.kulupler[a];
    tasinan += 1;
  }
  return tasinan;
}

/** İlk çalıştırma göçü: ligler.json'daki `dogrulandi` kulüp eşleşmeleri korunur; kalanlar yeniden değerlendirilir. */
export function gocEt(klasor, kulupler) {
  const eski = jsonOku(yol(klasor, 'ligler.json'), null);
  const tablo = { surum: 1, tarih: new Date().toISOString(), kulupler: {} };
  const eskiEs = new Map();
  for (const l of eski?.ligler ?? []) for (const e of l.kulupler ?? []) eskiEs.set(`${l.anahtar}|${e.paketKimlik ?? e.paketKulup}`, { e, l });
  let tasinan = 0;
  for (const k of kulupler) {
    const bul = eskiEs.get(`${k.kod}-${k.kademe}|${k.kimlik}`) ?? eskiEs.get(`${k.kod}-${k.kademe}|${k.ad}`);
    const kayit = bosKayit(k);
    if (bul && bul.e.durum === 'dogrulandi' && bul.e.apiTakimId) {
      Object.assign(kayit, { apiTakimId: bul.e.apiTakimId, apiAd: bul.e.apiAd ?? null, ligId: bul.l.apiId ?? null, durum: 'dogrulandi', kaynak: bul.e.elle ? 'elle' : 'ligler.json', kilitli: bul.e.elle === true, toplam: bul.e.skor ?? 0, kanit: { eskiSkor: bul.e.skor ?? null }, neden: bul.e.elle ? 'elle' : 'eski-ligler.json' });
      tasinan += 1;
    }
    tablo.kulupler[k.anahtar] = kayit;
  }
  tablo.goc = { tasinan, toplam: kulupler.length };
  return tablo;
}

// --- elle girdiler ---

/** Elle atamalar: kulupler-elle.json ({"<paket kulüp adı ya da anahtarı>": takımKimliği}) ve eslesmeyen-kulupler.csv içindeki `elle_takim_id` sütunu. BOM ve `;` ayırıcı (Excel) tanınır. */
export function elleAtamalar(klasor) {
  const atamalar = new Map();
  const j = jsonOkuBom(yol(klasor, 'kulupler-elle.json'), {});
  for (const [ad, id] of Object.entries(j ?? {})) if (Number.isInteger(id) && id > 0) atamalar.set(ad, id);
  const csvYol = yol(klasor, 'eslesmeyen-kulupler.csv');
  if (existsSync(csvYol)) {
    const { baslik: bas, satirlar: govde } = csvOku(readFileSync(csvYol, 'utf8'));
    const iA = bas.indexOf('anahtar');
    const iE = bas.indexOf('elle_takim_id');
    if (iA >= 0 && iE >= 0) for (const r of govde) if (/^\d+$/.test(String(r[iE] ?? '').trim())) atamalar.set(r[iA], Number(r[iE].trim()));
  }
  return atamalar;
}

/** Kullanıcının "karşılığı yok" dediği kulüp anahtarları (kulupler-elle.json içinde değer "yok"). Bu kulüpler için ek sorgu planlanmaz. */
export function elleYok(klasor) {
  const yok = new Set();
  for (const [ad, v] of Object.entries(jsonOkuBom(yol(klasor, 'kulupler-elle.json'), {}) ?? {})) if (typeof v === 'string' && v.trim().toLowerCase() === 'yok') yok.add(ad);
  return yok;
}

// --- değerlendirme ---

/** Takımın bu kulüp için en yeni sezondaki ligi (ülkesinin lig piramidinde). */
function sonLig(t, k) {
  if (!t) return null;
  const uygun = t.uyelik.filter((u) => !u.ulke || ulkeSade(u.ulke) === ulkeSade(k.ulkeAdi));
  uygun.sort((a, b) => b.sezon - a.sezon);
  return uygun[0]?.lig ?? null;
}

/**
 * Bütün kulüpleri diskteki veriyle değerlendirir; tabloyu GÜNCELLER (dogrulandi/elle kayıtlar dokunulmaz) ve küresel atamayı uygular. Sorgu yapmaz.
 */
export function degerlendir({ tablo, kulupler, korpus, elle, yok = new Set() }) {
  const takimSahibi = new Map(); // takım kimliği → kulüp anahtarı
  for (const k of kulupler) {
    const kayit = tablo.kulupler[k.anahtar];
    const e = elle.get(k.anahtar) ?? elle.get(k.ad) ?? null;
    if (e) {
      const t = korpus.takimlar.get(e);
      Object.assign(kayit, { apiTakimId: e, apiAd: t?.ad ?? kayit.apiAd ?? null, ligId: sonLig(t, k) ?? kayit.ligId ?? null, durum: 'dogrulandi', kaynak: 'elle', kilitli: true, neden: 'elle', toplam: 1, kanit: { elle: true }, adaylar: [], onaylar: [] });
    }
    if (!e && kayit.durum !== 'dogrulandi' && (yok.has(k.anahtar) || yok.has(k.ad))) {
      // Kullanıcı "karşılığı yok" dedi: eşleşmez, ek sorgu planlanmaz, yeniden değerlendirilmez.
      Object.assign(kayit, { apiTakimId: null, apiAd: null, durum: 'bulunamadi', kaynak: 'elle', kilitli: true, neden: 'elle-yok', toplam: 0, kanit: null, adaylar: [], onaylar: [] });
    }
    if (kayit.durum === 'dogrulandi' && kayit.apiTakimId) takimSahibi.set(kayit.apiTakimId, k.anahtar);
  }
  const kararlar = [];
  for (const k of kulupler) {
    const kayit = tablo.kulupler[k.anahtar];
    if (kayit.neden === 'elle-yok' && (yok.has(k.anahtar) || yok.has(k.ad))) continue;
    if (kayit.durum === 'dogrulandi' && kayit.apiTakimId) {
      // Doğrulanmışların kararı değişmez; yalnız kanıt özeti yenilenir (zayıf kanıt bayrağı tanıda görünür).
      const t = korpus.takimlar.get(kayit.apiTakimId);
      if (t && !kayit.kilitli) {
        const kn = kanitHesapla(k, t, korpus);
        kayit.kanit = { ...kn, ...(kayit.kanit?.eskiSkor !== undefined ? { eskiSkor: kayit.kanit.eskiSkor } : {}) };
        kayit.onaylar = onaylar(kn);
        kayit.ligId = sonLig(t, k) ?? kayit.ligId;
        kayit.apiAd = kayit.apiAd ?? t.ad;
      }
      continue;
    }
    kararlar.push({ k, r: kulupKarar(k, korpus, new Set(takimSahibi.keys())) });
  }
  // Küresel atama: bir takımı birden çok kulüp istiyorsa, açık farkla en iyisi alır; aksi halde hepsi şüpheli.
  const talep = new Map();
  for (const x of kararlar) if (x.r.durum === 'dogrulandi') {
    if (!talep.has(x.r.apiTakimId)) talep.set(x.r.apiTakimId, []);
    talep.get(x.r.apiTakimId).push(x);
  }
  for (const liste of talep.values()) {
    if (liste.length < 2) continue;
    liste.sort((a, b) => b.r.toplam - a.r.toplam);
    const acik = liste[0].r.toplam - liste[1].r.toplam >= KIMLIK_ESIK.fark;
    for (const [i, x] of liste.entries()) if (!(acik && i === 0)) x.r = { ...x.r, durum: 'supheli', apiTakimId: null, neden: 'cakisma' };
  }
  for (const { k, r } of kararlar) {
    const kayit = tablo.kulupler[k.anahtar];
    const t = r.apiTakimId ? korpus.takimlar.get(r.apiTakimId) : null;
    Object.assign(kayit, {
      paketKulup: k.ad, sehir: k.sehir, ulkeKodu: k.kod, kademe: k.kademe,
      apiTakimId: r.apiTakimId, apiAd: t?.ad ?? null, ligId: sonLig(t, k) ?? null, durum: r.durum, kaynak: 'oto', kilitli: false,
      toplam: r.toplam, kanit: r.kanit, adaylar: (r.adaylar ?? []).map((a) => ({ apiTakimId: a.id, apiAd: a.ad, sehir: a.sehir, toplam: a.toplam, kanit: a.kanit })), neden: r.neden, onaylar: r.onaylar ?? [],
    });
  }
  tablo.tarih = new Date().toISOString();
  return tablo;
}

export function ozetSay(tablo) {
  const s = { dogrulandi: 0, supheli: 0, bulunamadi: 0, toplam: 0, elle: 0 };
  for (const k of Object.values(tablo.kulupler)) { s[k.durum] += 1; s.toplam += 1; if (k.kaynak === 'elle') s.elle += 1; }
  return s;
}

// --- aşamalar (ek sorgu planı) ---

/**
 * Bir sorgu daha önce SORULDU mu? Evet = ham yanıt dosyası var (boş yanıt dahil) YA DA kuyrukta "erisilemez" (plan/sezon sınırı: kalıcı olumsuz yanıt) ya da
 * "bekleyen" (3 başarısız deneme / beklenmedik hata: park edildi). Eskiden yalnız ham dosyaya bakılıyordu; "erisilemez" yanıtın ham dosyası yazılmadığı için
 * aynı sorgu her aşama turunda yeniden planlanıp yeniden gönderiliyordu (Aşama 2 tekrarının kök nedeni).
 * @returns 'ham' | 'erisilemez' | 'bekleyen' | null
 */
export function sorulduMu(depo, endpoint, params, kuyruk = null) {
  if (depo.hamVar(endpoint, params)) return 'ham';
  // Kuyruk dosyası DİSKTEN okunur: yanıtları işleyen yürütücünün Depo nesnesi başka bir örnektir ve bu örneğin bellek önbelleği bayatlayabilir
  // (aynı çalıştırmada az önce "erisilemez" yazılan sorgu planlayıcıya görünmüyordu: ikinci kök neden).
  const d = (kuyruk ?? kuyrukOku(depo))[istekAnahtari(endpoint, params)];
  return d?.s === 'erisilemez' || d?.s === 'bekleyen' ? d.s : null;
}

/** kuyruk.json içindeki istek durumları (taze, diskten). */
export const kuyrukOku = (depo) => jsonOku(yol(depo.klasor, 'kuyruk.json'), { istekler: {} })?.istekler ?? {};

/** Arama sözcüğü (teams?search=): kulübün ilk ayırt edici gövde jetonunun başı; benzetilmiş harfe takılmamak için gövdenin kısaltılmış öneki. Kısa (<4) gövde aranmaz. */
export function aramaSozcugu(ad) {
  const j = ayirtedici(ad)[0] ?? '';
  if (j.length < 4) return null;
  return j.slice(0, Math.max(3, Math.min(5, j.length - 2)));
}

/**
 * Çözülmemiş kulüpler için sıradaki ek-sorgu aşaması (diskte olmayanlar). null = yapılacak ek sorgu yok.
 * Aşama 1: ülke takım listesi · Aşama 2: başka lig/sezon takım listeleri (yükselen/düşen) · Aşama 3: aday kadroları · Aşama 4: hiç adayı olmayan kulüpler için ad araması.
 * Daha önce sorulmuş (yanıtlanmış, boş ya da erişilemez) hiçbir sorgu BİR DAHA planlanmaz; `atlanan` bunların sayısıdır (plan metninde gösterilir).
 */
export function sonrakiAsama({ depo, tablo, kulupler, korpus, ulkeKodlari = null, anahtarlar = null }) {
  const cozulmeyen = kulupler.filter((k) => tablo.kulupler[k.anahtar].durum !== 'dogrulandi' && tablo.kulupler[k.anahtar].neden !== 'elle-yok' && (!ulkeKodlari || ulkeKodlari.includes(k.kod)) && (!anahtarlar || anahtarlar.includes(k.anahtar)));
  if (cozulmeyen.length === 0) return null;
  const atlanan = { ham: 0, erisilemez: 0, bekleyen: 0 };
  const kuyruk = kuyrukOku(depo);
  const ekle = (liste, i, goruldu) => {
    const d = sorulduMu(depo, i.endpoint, i.params, kuyruk);
    if (d) { atlanan[d] += 1; return; }
    const an = istekAnahtari(i.endpoint, i.params);
    if (goruldu.has(an)) return;
    goruldu.add(an);
    liste.push(i);
  };
  const goruldu = new Set();
  const kodlar = [...new Set(cozulmeyen.map((k) => k.kod))];
  const ulkeIst = [];
  for (const kod of kodlar) {
    const ad = ULKE_ADI[kod];
    if (ad && !korpus.ulkeListesi.has(ulkeSade(ad))) ekle(ulkeIst, { endpoint: 'teams', params: { country: ad }, tur: 'kimlik-ulke' }, goruldu);
  }
  if (ulkeIst.length) return { no: 1, ad: 'Ülke takım listeleri', aciklama: `${ulkeIst.length} ülke için tek sorguluk takım listesi (teams?country=): yükselen/düşen ve başka liglerdeki kulüpler bunlarla aranır`, istekler: ulkeIst, atlanan };
  const onaysiz = cozulmeyen.filter((k) => ['ikinci-kanit-yok', 'fark-yetersiz', 'kadro-yetersiz'].includes(tablo.kulupler[k.anahtar].neden));
  const liste = [];
  for (const kod of [...new Set(onaysiz.map((k) => k.kod))]) {
    const ad = ULKE_ADI[kod];
    const adaylar = ligAdaylari(depo.hamOku('leagues', { country: ad })).map((a) => ({ ...a, puan: kapsamPuani(a) })).sort((x, y) => y.puan - x.puan || x.id - y.id);
    let say = 0;
    for (const a of adaylar) {
      for (const y of [DOGRULAMA_SEZONU, DOGRULAMA_SEZONU - 1, DOGRULAMA_SEZONU + 1]) {
        if (say >= KIMLIK_ESIK.ulkeBasinaListe) break;
        if (!a.sezonlar.some((s) => s.yil === y)) continue;
        if (korpus.ligListesi.has(`${a.id}|${y}`)) continue;
        const onceki = liste.length;
        ekle(liste, { endpoint: 'teams', params: { league: a.id, season: y }, tur: 'kimlik-liste' }, goruldu);
        // Sayaç yalnız GERÇEKTEN planlanan sorguyu sayar (sorulmuş olanlar yer kaplamaz: sıradaki liglere geçilir).
        if (liste.length > onceki) say += 1;
      }
    }
  }
  if (liste.length) return { no: 2, ad: 'Başka lig ve sezon takım listeleri', aciklama: `${liste.length} takım listesi (teams?league=&season=): geçmiş sezon lig üyeliği kanıtı`, istekler: liste, atlanan };
  const kadroIst = [];
  for (const k of cozulmeyen) {
    for (const a of (tablo.kulupler[k.anahtar].adaylar ?? []).slice(0, 2)) {
      if ((a.kanit?.ad ?? 0) < KIMLIK_ESIK.adAday && !((a.kanit?.sehir ?? 0) >= KIMLIK_ESIK.sehir)) continue;
      if (korpus.kadrolar.has(a.apiTakimId)) { atlanan.ham += 1; continue; }
      ekle(kadroIst, { endpoint: 'players/squads', params: { team: a.apiTakimId }, tur: 'kimlik-kadro' }, goruldu);
    }
  }
  if (kadroIst.length) return { no: 3, ad: 'Aday kadroları', aciklama: `${kadroIst.length} aday takım için kadro (players/squads?team=): paket oyuncularıyla soyad+yaş karşılaştırması`, istekler: kadroIst, atlanan };
  // Aşama 4: diskteki hiçbir veride adayı olmayan kulüpler (ad değişmiş/kayıtlı olmayan takım): kulüp başına en çok 1 ad araması.
  const aramaIst = [];
  for (const k of cozulmeyen) {
    if ((tablo.kulupler[k.anahtar].adaylar ?? []).length > 0) continue;
    const q = aramaSozcugu(k.ad);
    if (q) ekle(aramaIst, { endpoint: 'teams', params: { search: q }, tur: 'kimlik-ara' }, goruldu);
  }
  if (aramaIst.length) return { no: 4, ad: 'Adayı olmayan kulüpler için ad araması', aciklama: `${aramaIst.length} ad araması (teams?search=; kulüp adının ayırt edici başı): sonuçlar yalnız aday havuzuna eklenir, kabul için yine bağımsız kanıt aranır. Benzetilmiş adda sonuç vermeyebilir`, istekler: aramaIst, atlanan };
  return null;
}

const atlananMetni = (a) => {
  const t = (a?.ham ?? 0) + (a?.erisilemez ?? 0) + (a?.bekleyen ?? 0);
  return t === 0 ? '' : ` Daha önce sorulmuş ${t} sorgu (yanıtlı ${a.ham}, erişilemez ${a.erisilemez}, park edilmiş ${a.bekleyen}) YENİDEN SORULMAZ.`;
};

/** Diskteki veriyle kimlik tablosunu sorgusuz günceller ve yazar (içe aktarmadan sonra; ek sorgu atmaz). */
export function sorgusuzGuncelle({ env = process.env, isim = null } = {}) {
  const kl = veriKlasoru(env);
  const paket = jsonOku(yol(kl, 'oyun-paketi.json'), null);
  if (!paket) throw new Error('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı; ZIP ile gelir).');
  const tum = paketKulupleri(paket, null);
  const depo = new Depo(kl);
  const tablo = tabloOku(kl) ?? gocEt(kl, tum);
  tabloHizala(tablo, tum);
  const korpus = korpusKur(depo, depo.ligler());
  degerlendir({ tablo, kulupler: tum, korpus, elle: elleAtamalar(kl), yok: elleYok(kl) });
  atomikYaz(tabloYolu(kl), tablo);
  eslesmeyenYaz(kl, tablo, cozucuAl(isim, env));
  taniYaz(kl, tablo, null);
  gorunumuGuncelle(depo, tablo);
  return ozetSay(tablo);
}

/** Sorgusuz plan metni: bugünkü durum ve sıradaki aşama (menü 2 ve `plan --kimlik`). */
export function kimlikPlaniMetni({ env = process.env, kapsam = null } = {}) {
  const kl = veriKlasoru(env);
  const paket = jsonOku(yol(kl, 'oyun-paketi.json'), null);
  if (!paket) return 'oyun-paketi.json yok: kimlik tablosu kurulamaz.';
  const depo = new Depo(kl);
  const tablo0 = tabloOku(kl);
  const tum = paketKulupleri(paket, null);
  const tablo = tablo0 ?? gocEt(kl, tum);
  tabloHizala(tablo, tum);
  const korpus = korpusKur(depo, depo.ligler());
  degerlendir({ tablo, kulupler: tum, korpus, elle: elleAtamalar(kl), yok: elleYok(kl) });
  const s = ozetSay(tablo);
  const L = [`Kulüp kimlik tablosu${tablo0 ? '' : ' (henüz kaydedilmedi; ligler.json eşleşmelerinden kurulacak)'}: ${s.dogrulandi}/${s.toplam} doğrulandı, ${s.supheli} şüpheli, ${s.bulunamadi} bulunamadı (diskteki verilerle, sorgusuz).`];
  const as = sonrakiAsama({ depo, tablo, kulupler: tum, korpus, ulkeKodlari: kapsam?.kodlar ?? null });
  if (!as) {
    const hepsi = sonrakiAsama({ depo, tablo, kulupler: tum, korpus, ulkeKodlari: null });
    L.push(s.dogrulandi === s.toplam ? 'Ek sorgu gerekmiyor: bütün kulüpler çözülmüş.' : `Planlanacak YENİ sorgu: 0. Daha önce sorulmamış, sonuç verebilecek sorgu kalmadı${hepsi ? '' : ' (ya da hepsi zaten soruldu)'}; kalanlar elle çözülür: önce "kulup-inceleme" (sorgusuz inceleme dosyası), sonra "kulup-ice-aktar".`);
  } else L.push(`Sıradaki aşama ${as.no}: ${as.ad} — ${as.aciklama}. Tahmini ek sorgu: ${as.istekler.length}.${atlananMetni(as.atlanan)} (Sonraki aşamalar bu aşamanın sonucuna göre hesaplanır; her aşamada onay istenir.)`);
  return L.join('\n');
}

// --- çıktılar ---

/** Elle çözüm CSV'si (yerel; adlı). `elle_takim_id` sütununa takım kimliği yazılıp menü 2 yeniden çalıştırılır. */
export function eslesmeyenYaz(klasor, tablo, isim = KURGUSAL_COZUCU) {
  const sorunlu = Object.values(tablo.kulupler).filter((k) => k.durum !== 'dogrulandi');
  const baslik = ['anahtar', 'ulke', 'kademe', 'sehir', 'paket_kulup', 'durum', 'neden', 'aday1_id', 'aday1_ad', 'aday1_skor', 'aday2_id', 'aday2_ad', 'aday2_skor', 'aday3_id', 'aday3_ad', 'aday3_skor', 'kurgusal_kulup', 'elle_takim_id']; // gösterim (V8.1): paket_kulup = gösterim adı (doğrulanmış gerçek kayıt varsa), paket adı `kurgusal_kulup` sütununda (elle_takim_id son sütun kalır: kullanıcı onu doldurur); elle çözüm `anahtar` ile yapılır
  const satirlar = sorunlu.map((k) => [k.anahtar, k.ulkeKodu, k.kademe, k.sehir, kulupGoster(isim, k.ulkeKodu, k.paketKulup), k.durum, k.neden, ...[0, 1, 2].flatMap((i) => { const a = k.adaylar?.[i]; return a ? [a.apiTakimId, a.apiAd, a.toplam] : ['', '', '']; }), k.paketKulup, '']);
  atomikYaz(yol(klasor, 'eslesmeyen-kulupler.csv'), csvYaz([baslik, ...satirlar])); // Excel: UTF-8 BOM, ";" ayırıcı, CRLF
  return sorunlu;
}

/** AD İÇERMEYEN tanı dosyası: kulüp anahtarı özetlenmiş; yalnız ülke kodu, kademe, durum, kanıt puanları ve neden kodu. Kullanıcı gönderebilir. */
export function taniYaz(klasor, tablo, harcama = null) {
  const kulupler = Object.values(tablo.kulupler).map((k) => ({
    kulup: ozet(k.anahtar), ulke: k.ulkeKodu, kademe: k.kademe, durum: k.durum, kaynak: k.kaynak, neden: k.neden,
    toplam: k.toplam ?? 0, adaySayisi: (k.adaylar ?? []).length,
    kanit: k.kanit ? { ad: k.kanit.ad ?? null, sehir: k.kanit.sehir ?? null, ulke: k.kanit.ulke ?? null, kurulus: k.kanit.kurulus ?? null, kadro: k.kanit.kadro ? { eslesen: k.kanit.kadro.eslesen, oran: k.kanit.kadro.oran } : null, gecmisLig: k.kanit.gecmisLig ? { sezon: k.kanit.gecmisLig.sezon, kademeUyumu: k.kanit.gecmisLig.kademeUyumu } : null } : null,
    onaySayisi: (k.onaylar ?? []).length,
    ...(k.durum !== 'dogrulandi' && k.adaylar?.[0] ? { enIyiAd: k.adaylar[0].kanit?.ad ?? null, enIyiSehir: k.adaylar[0].kanit?.sehir ?? null, ikinciAd: k.adaylar[1]?.kanit?.ad ?? null } : {}),
    ...(k.durum === 'dogrulandi' && k.kaynak === 'ligler.json' && (k.onaylar ?? []).length === 0 ? { zayifKanit: true } : {}),
  })).sort((a, b) => a.ulke.localeCompare(b.ulke) || a.kademe - b.kademe || a.kulup.localeCompare(b.kulup));
  const nedenSay = {};
  for (const k of kulupler) if (k.durum !== 'dogrulandi') nedenSay[k.neden] = (nedenSay[k.neden] ?? 0) + 1;
  const tani = { surum: 1, tarih: new Date().toISOString(), not: 'Ad içermez: kulüp anahtarı özetlenmiştir; yalnız ülke kodu, kademe, durum, kanıt puanları ve neden kodu.', sayim: ozetSay(tablo), cozulmeyenNedenleri: nedenSay, harcama, kulupler };
  atomikYaz(yol(klasor, 'esleme-tani.json'), tani);
  return tani;
}

// --- ana akış ---

const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));

/**
 * ligler.json'daki kulüp listelerini tablodan türetir (planlayıcı/pilot uyumu). Lig `durum`u DEĞİŞMEZ: lig kimliği kulüp eşleşmesinden bağımsız doğrulanmıştır.
 */
export function gorunumuGuncelle(depo, tablo) {
  const kayit = depo.ligler();
  if (!kayit) return;
  for (const l of kayit.ligler ?? []) {
    const ayni = Object.values(tablo.kulupler).filter((k) => k.ulkeKodu === l.kod && k.kademe === l.kademe);
    if (ayni.length === 0) continue;
    l.kulupler = ayni.map((k) => ({ paketKulup: k.paketKulup, paketKimlik: k.anahtar.split('|').pop(), tabloAnahtari: k.anahtar, apiTakimId: k.apiTakimId, apiAd: k.apiAd, ligId: k.ligId ?? null, skor: k.toplam ?? 0, durum: k.durum, ...(k.kaynak === 'elle' ? { elle: true } : {}) }));
    l.eslesen = ayni.filter((k) => k.durum === 'dogrulandi').length;
    l.toplam = ayni.length;
  }
  depo.liglerYaz(kayit);
}

/**
 * Kimlik tablosunu günceller. `soru`: etkileşimli onay/seçim (yoksa ve evet değilse ek sorgu atılmaz).
 * kapsam: { kodlar:[...], kademe } ile daraltılır (pilot: TUR + 1).
 */
export async function kimlikCozumle({ env = process.env, isim: isimCozucusu = null, kapsam = null, soru = null, evet = false, secim = true, log = () => {}, enCok = KIMLIK_ESIK.ekSorguUstSinir, uyku, simdi, fetchImpl, bekleMs, payYuzde } = {}) {
  const kl = veriKlasoru(env);
  const paket = jsonOku(yol(kl, 'oyun-paketi.json'), null);
  if (!paket) throw new Error('oyun-paketi.json bulunamadı (veri-ham\\api-football\\ içinde olmalı; ZIP ile gelir).');
  const tum = paketKulupleri(paket, null);
  const depo = new Depo(kl, simdi);
  let tablo = tabloOku(kl);
  const yeniTablo = !tablo;
  if (!tablo) tablo = gocEt(kl, tum);
  const eskiTasinan = tabloHizala(tablo, tum);
  if (eskiTasinan > 0) log(`Uyarı: tablodaki ${eskiTasinan} kulüp kaydı güncel oyun paketinde yok (paket yenilenmiş olabilir); silinmedi, tablodaki "eski" bölümüne taşındı.`);
  const elle = elleAtamalar(kl);
  const kodlar = kapsam?.kodlar ?? null;
  const anahtarlar = kapsam?.anahtarlar ?? null; // verilirse yalnız bu kulüpler için ek sorgu planlanır/seçim sorulur (örn. pilot kulüpleri)
  const yok = elleYok(kl);
  const degerlendirTum = () => { const k = korpusKur(depo, depo.ligler()); degerlendir({ tablo, kulupler: tum, korpus: k, elle, yok }); return k; };
  let korpus = degerlendirTum();
  const sayi0 = ozetSay(tablo);
  if (yeniTablo) log(`Kimlik tablosu ilk kez kuruldu: ligler.json'dan ${tablo.goc.tasinan} doğrulanmış kulüp eşleşmesi taşındı (korundu); kalanlar yeniden değerlendiriliyor.`);
  log(`Diskteki verilerle (sorgusuz): ${sayi0.dogrulandi} doğrulandı, ${sayi0.supheli} şüpheli, ${sayi0.bulunamadi} bulunamadı (toplam ${sayi0.toplam}).`);
  atomikYaz(tabloYolu(kl), tablo);
  let harcanan = 0;
  let sebep = 'bitti';
  let ayrinti;
  const harcama = { asama1: 0, asama2: 0, asama3: 0, asama4: 0 };
  const sorulan = new Set(); // bu çalıştırmada gönderilen sorgular: aynı sorgu ikinci kez ASLA gönderilmez (yanıt ham dosya olarak yazılmasa bile)
  const imza = () => { const o = ozetSay(tablo); return `${o.dogrulandi}|${o.supheli}|${o.bulunamadi}|${Object.values(tablo.kulupler).map((x) => (x.adaylar ?? []).map((a) => a.apiTakimId).join(',')).join(';')}`; };
  let b = null;
  try {
    for (let tur = 0; tur < 12; tur++) {
      const as = sonrakiAsama({ depo, tablo, kulupler: tum, korpus, ulkeKodlari: kodlar, anahtarlar });
      if (!as) { if (tur > 0) log('\nBu aşamalardan sonra sorulabilecek YENİ sorgu kalmadı; kalan kulüpler elle çözülür (kulup-inceleme / kulup-ice-aktar).'); break; }
      const kalanHak = enCok - harcanan;
      if (kalanHak <= 0) { sebep = 'en-cok'; log(`Bu çalıştırmanın ek sorgu üst sınırına (${enCok}) ulaşıldı; kalanı ertesi çalıştırmada sürer.`); break; }
      const yeniIst = as.istekler.filter((i) => !sorulan.has(istekAnahtari(i.endpoint, i.params)));
      if (yeniIst.length === 0) { log(`\nAşama ${as.no}: planlanan sorguların hepsi bu çalıştırmada zaten soruldu; aynı sorgular tekrar gönderilmez. Bu aşamadan yeni bilgi çıkmadı.`); break; }
      const istekler = yeniIst.slice(0, kalanHak);
      log(`\nAşama ${as.no}: ${as.ad} — ${as.aciklama}.${atlananMetni(as.atlanan)}`);
      log(`  Tahmini ek sorgu: ${istekler.length}${istekler.length < yeniIst.length ? ` (toplam ${yeniIst.length}; üst sınır nedeniyle bu çalıştırmada ${istekler.length})` : ''}; tahmini süre ~${Math.max(1, Math.ceil(istekler.length * 0.5))} sn.`);
      if (!evet) {
        if (!soru) { log('  Onay istenemedi (etkileşimsiz); ek sorgu atılmadı.'); sebep = 'onay-yok'; break; }
        if (!evetMi(await soru('  Bu aşama çalıştırılsın mı? (E/H): '))) { log('  Aşama atlandı; ek sorgu atılmadı.'); sebep = 'iptal'; break; }
      }
      b ??= baglamKur({ env, uyku, simdi, fetchImpl, otoHiz: true, bekleMs, payYuzde, log: () => {} });
      const d = await ilkDurum(b, { log: () => {}, eskiyse: true });
      if (d) { sebep = d.sebep; ayrinti = d.ayrinti; break; }
      const once = imza();
      let cevapsiz = 0;
      for (const i of istekler) {
        sorulan.add(istekAnahtari(i.endpoint, i.params));
        const yanit = await getir(b, i.endpoint, i.params, i.tur);
        if (!yanit) cevapsiz += 1;
        harcanan += 1;
        harcama[`asama${as.no}`] += 1;
      }
      korpus = degerlendirTum();
      atomikYaz(tabloYolu(kl), tablo);
      const s = ozetSay(tablo);
      log(`  Aşama ${as.no} bitti: ${s.dogrulandi} doğrulandı, ${s.supheli} şüpheli, ${s.bulunamadi} bulunamadı.${cevapsiz > 0 ? ` ${cevapsiz} sorgu yanıt vermedi/erişilemez (plan ya da sezon sınırı); bunlar bir daha sorulmaz.` : ''}`);
      if (imza() === once) log(`  Aşama ${as.no}: bu aşamadan yeni bilgi çıkmadı (doğrulanan sayısı ve aday listeleri değişmedi); sonraki aşamaya geçiliyor.`);
    }
  } catch (e) {
    if (!(e instanceof DogrulamaDurdu)) throw e;
    sebep = e.neden;
    ayrinti = e.ileti;
  }
  atomikYaz(tabloYolu(kl), tablo);
  const kapsamda = (k) => (!kodlar || kodlar.includes(k.ulkeKodu)) && (!anahtarlar || anahtarlar.includes(k.anahtar));
  const isim = cozucuAl(isimCozucusu, env);
  let sorunlu = eslesmeyenYaz(kl, tablo, isim).filter(kapsamda);
  taniYaz(kl, tablo, { ekSorgu: harcanan, ...harcama });
  const s = ozetSay(tablo);
  log(`\nKimlik tablosu: ${s.dogrulandi}/${s.toplam} kulüp doğrulandı (${s.elle} elle), ${s.supheli} şüpheli, ${s.bulunamadi} bulunamadı. Bu işlemde ${harcanan} ek sorgu harcandı.`);
  if (secim && soru && sorunlu.length > 0 && sebep !== 'onay-yok') {
    const adayli = sorunlu.filter((k) => (k.adaylar ?? []).length > 0);
    if (adayli.length > 0) {
      log(`\nÇözülmemiş ${sorunlu.length} kulübün ${adayli.length} tanesinde aday var. Her biri için en iyi 3 aday gösterilir; numara yazın (1/2/3), 0 = geç, q = bitir.`);
      for (const k of adayli) {
        log(`\n${k.ulkeKodu}-${k.kademe}  ${kulupGoster(isim, k.ulkeKodu, k.paketKulup)}  (${k.sehir ?? 'şehir yok'}; ${k.neden})`);
        k.adaylar.slice(0, 3).forEach((a, i) => log(`  ${i + 1}) ${a.apiAd} — kimlik ${a.apiTakimId}, şehir ${a.sehir ?? '?'}, toplam ${a.toplam}, ad ${a.kanit?.ad ?? '-'}${a.kanit?.kadro ? `, kadro ${a.kanit.kadro.eslesen}/${a.kanit.kadro.paketOyuncu}` : ''}`));
        const c = String(await soru('  Seçiminiz (1/2/3, 0 geç, q bitir): ')).trim().toLowerCase();
        if (c === 'q') break;
        const n = Number(c);
        if (n >= 1 && n <= Math.min(3, k.adaylar.length)) {
          const a = k.adaylar[n - 1];
          Object.assign(tablo.kulupler[k.anahtar], { apiTakimId: a.apiTakimId, apiAd: a.apiAd, durum: 'dogrulandi', kaynak: 'elle', kilitli: true, neden: 'elle-secim', toplam: 1 });
          log('  Kaydedildi (elle; kilitli).');
        }
      }
      atomikYaz(tabloYolu(kl), tablo);
      sorunlu = eslesmeyenYaz(kl, tablo, isim).filter(kapsamda);
      taniYaz(kl, tablo, { ekSorgu: harcanan, ...harcama });
    }
  }
  gorunumuGuncelle(depo, tablo);
  const son = ozetSay(tablo);
  if (sorunlu.length > 0) {
    log(`\nÇözülmemiş ${sorunlu.length} kulüp indirmede ATLANIR. Elle çözüm: ${yol(kl, 'eslesmeyen-kulupler.csv')} dosyasındaki "elle_takim_id" sütununa takım kimliğini yazın (ya da kulupler-elle.json) ve menü 2'yi yeniden çalıştırın.`);
    log(`Ad içermeyen tanı dosyası (paylaşılabilir): ${yol(kl, 'esleme-tani.json')}`);
  }
  return { sebep, ayrinti, harcanan, sayim: son, sorunlu: sorunlu.length };
}

export function kimlikHaritasi(klasor) {
  const t = tabloOku(klasor);
  const h = new Map();
  for (const k of Object.values(t?.kulupler ?? {})) if (k.durum === 'dogrulandi' && k.apiTakimId) h.set(k.anahtar, k.apiTakimId);
  return h;
}
