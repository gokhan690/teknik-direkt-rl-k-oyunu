// V8.2 MALİYET PLANI: bütün tanı modüllerinin `sorgular[]` listelerini (+ mevcut planlayıcının isim/kimlik sorgularını) TEK plana birleştirir.
// HİÇBİR SORGU ÇALIŞTIRILMAZ: plan yalnız bir ÖNERİDİR; çalıştırma yalnız plan-calistir.mjs ile ve kullanıcının terminalde yazdığı onay ifadesiyle olur.
//
// SORGU SÖZLEŞMESİ (V8.2 aşama 2): her `sorgular[]` elemanı TEK somut istektir:
//   { kategori, neden, ucNokta: 'players', parametre: { id: 12345, season: 2025 }, adet: 1, kapsam, asama: 0|1|2, fayda: { tur, hedef, kesinlik? } }
// `parametre` NESNEDİR, değerleri somuttur (`<…>` ve `,` yok); `adet` her zaman 1'dir (çokluk = çok eleman). Sayfa sayısı bilinmeyen toplu istek yalnız
// `sablon: true, ustSinir: N` ile gelir; somutlarla birleşmez, ayrı raporlanır ve çalıştırılmaz. `sorguDogrula` sözleşmeyi zorlar: uyan olmayan kalem plana ALINMAZ,
// "Geçersiz (plana alınmadı)" bölümünde sayılır. (Eski hata: 'id,season' metni boş parametre sayılıp binlerce sorgu tek `players` satırına inmişti.)
// Tekilleştirme anahtarı = uç nokta + sıralı kanonik parametre. Anahtar, ham yanıt ve gerçek ad hiçbir çıktıya girmez; kapsam/hedef yalnız özet anahtarıdır.

import { createHash } from 'node:crypto';
import { Depo, istekAnahtari } from './depo.mjs';
import { isimPaketiKur } from './isim-paketi.mjs';
import { degerlendir, elleAtamalar, elleYok, gocEt, korpusKur, paketKulupleri, sonrakiAsama, sorulduMu, tabloHizala, tabloOku } from './kimlik.mjs';
import { csvYaz } from './metin.mjs';
import { KOTA_KULLAN, SERT_DAKIKA, SERT_GUNLUK, jsonOku, kotaSiniri, payYuzdeOku, ucretliPlan, utcGun, veriKlasoru, yol } from './ortak.mjs';

const VARSAYILAN_SEZON = 2025;
/** Aşama 0 (isabet ölçümü) örneğinin en çok satırı. */
export const ORNEK_BOYUT = 100;
export const FAYDA_TURLERI = ['reyting', 'isim', 'kulup', 'hoca', 'lig', 'kupa', 'mukerrer'];
const ASAMALAR = [0, 1, 2];

/**
 * Uç nokta başına zorunlu parametre kümeleri (en az biri tam sağlanmalı). Ek anahtarlar (page vb.) serbesttir.
 * Sözleşme listesine ek: teams?country ve teams?search (planlayıcının kendi somut kimlik istekleri); status parametresizdir.
 */
const ZORUNLU = {
  players: [['id', 'season'], ['team', 'season'], ['league', 'season']],
  transfers: [['player'], ['team']],
  teams: [['id'], ['league', 'season'], ['country'], ['search']],
  coachs: [['team'], ['id']],
  leagues: [['id'], ['country']],
  'players/squads': [['team'], ['player']],
  injuries: [['league', 'season'], ['team', 'season'], ['player']],
  status: [[]],
};

const metinMi = (v) => typeof v === 'string';
const taslakMi = (v) => /[<>]/.test(String(v));

/** "a=1&b=2" ya da { a: 1, b: 2 } → { params (sıralı nesne), kanonik (metin), somut, bos, eslesmez }. Eşittirsiz parça `eslesmez` sayılır (eski 'id,season' biçimi). */
export function parametreCoz(p) {
  const nesne = {};
  let eslesmez = false;
  if (p && typeof p === 'object' && !Array.isArray(p)) { for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null) nesne[k] = String(v); }
  else if (typeof p === 'string' && p.trim() !== '') {
    for (const parca of p.split('&')) { const i = parca.indexOf('='); if (i > 0) nesne[parca.slice(0, i)] = parca.slice(i + 1); else eslesmez = true; }
  }
  const anahtarlar = Object.keys(nesne).sort();
  const sirali = Object.fromEntries(anahtarlar.map((k) => [k, nesne[k]]));
  const kanonik = anahtarlar.map((k) => `${k}=${nesne[k]}`).join('&');
  return { params: sirali, kanonik, somut: !/[<>]/.test(kanonik), bos: anahtarlar.length === 0, eslesmez };
}

/**
 * Sorgu sözleşmesi doğrulayıcısı. Geçerliyse `{ gecerli: true, ucNokta, params, kanonik, sablon, ustSinir, asama, fayda, kategori, neden, kapsam }`,
 * değilse `{ gecerli: false, neden: '<kod>', ... }`. Neden kodları: uc-nokta-yok | parametre-yok | parametre-metin-esittirsiz | parametre-bos | parametre-metin-bicimi |
 * deger-bos | deger-liste | deger-sablon-isaretsiz | deger-gecersiz | zorunlu-parametre-eksik | bilinmeyen-uc-nokta | adet-1-degil | ust-sinir-yok | asama-gecersiz.
 */
export function sorguDogrula(s) {
  const kategori = s && typeof s === 'object' && s.kategori ? String(s.kategori) : 'kategorisiz';
  const bildirilen = Number.isFinite(Number(s?.adet)) && Number(s?.adet) > 0 ? Math.floor(Number(s.adet)) : 1;
  const hata = (neden, ek = {}) => ({ gecerli: false, neden, kategori, ucNokta: typeof s?.ucNokta === 'string' ? s.ucNokta : '', bildirilenAdet: bildirilen, ...ek });
  if (!s || typeof s !== 'object' || typeof s.ucNokta !== 'string' || s.ucNokta.trim() === '') return hata('uc-nokta-yok');
  const ucNokta = s.ucNokta.trim();
  const sablon = s.sablon === true;
  const ham = s.parametre;
  if (ham === undefined || ham === null) return hata('parametre-yok');
  if (metinMi(ham) && !sablon) {
    // Eski biçim yalnız tam 'a=1&b=2' ise ve somutsa kabul edilir; eşittirsiz metin ('id,season', 'player') HER ZAMAN geçersizdir.
    if (ham.trim() === '') return hata('parametre-bos');
    if (!ham.includes('=') || ham.split('&').some((x) => x.indexOf('=') <= 0)) return hata('parametre-metin-esittirsiz');
  } else if (metinMi(ham)) {
    if (ham.trim() === '' ) return hata('parametre-bos');
  } else if (typeof ham !== 'object' || Array.isArray(ham)) return hata('parametre-metin-bicimi');
  if (ZORUNLU[ucNokta] === undefined) return hata('bilinmeyen-uc-nokta');
  // sıralı nesne: metin biçimi (şablon dahil) ya da nesne
  const pc = parametreCoz(ham);
  if (pc.bos && !(ZORUNLU[ucNokta].some((k) => k.length === 0))) return hata('parametre-bos');
  if (!(typeof ham === 'object')) for (const parca of String(ham).split('&')) if (parca !== '' && parca.indexOf('=') <= 0) return hata('parametre-metin-esittirsiz');
  for (const [k, v] of Object.entries(typeof ham === 'object' ? ham : pc.params)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') return hata('deger-gecersiz');
    if (typeof v === 'number' && !Number.isFinite(v)) return hata('deger-gecersiz');
    const t = String(v).trim();
    if (t === '') return hata('deger-bos');
    if (!sablon && taslakMi(t)) return hata('deger-sablon-isaretsiz');
    if (!sablon && t.includes(',')) return hata('deger-liste');
    if (k === '') return hata('deger-gecersiz');
  }
  if (!ZORUNLU[ucNokta].some((kume) => kume.every((k) => pc.params[k] !== undefined && pc.params[k] !== ''))) return hata('zorunlu-parametre-eksik');
  let ustSinir = null;
  if (sablon) {
    ustSinir = Number(s.ustSinir);
    if (!Number.isInteger(ustSinir) || ustSinir < 1) return hata('ust-sinir-yok');
  } else if (s.adet !== undefined && s.adet !== null && Number(s.adet) !== 1) return hata('adet-1-degil');
  let asama = 1;
  if (s.asama !== undefined && s.asama !== null) {
    if (!ASAMALAR.includes(Number(s.asama))) return hata('asama-gecersiz');
    asama = Number(s.asama);
  }
  const f = s.fayda && typeof s.fayda === 'object' ? s.fayda : null;
  const fayda = f
    ? { tur: FAYDA_TURLERI.includes(String(f.tur)) ? String(f.tur) : 'diger', hedef: f.hedef !== undefined && f.hedef !== null && String(f.hedef) !== '' ? String(f.hedef) : null, kesinlik: f.kesinlik === 'kesin' || f.kesinlik === 'olasi' ? f.kesinlik : null }
    : null;
  return { gecerli: true, ucNokta, params: pc.params, kanonik: pc.kanonik, sablon, ustSinir, asama, fayda, kategori, neden: s.neden ? String(s.neden) : '', kapsam: s.kapsam ? String(s.kapsam) : '' };
}

/** "kesin" ile "olası" ayrımı: açık `fayda.kesinlik` yoksa yalnız kimliği bilinen kısaltmalı ad (isim + kısaltma nedeni) kesine yakın sayılır; kalan her şey olası. Oran uydurulmaz. */
function kesinlikCoz(v) {
  if (v.fayda?.kesinlik) return v.fayda.kesinlik;
  if (v.fayda?.tur === 'isim' && /kisaltma/.test(`${v.kategori} ${v.neden}`)) return 'kesin';
  return 'olasi';
}

const kapsamHedefi = (k) => (/^[a-z-]+:[A-Za-z0-9_-]+$/.test(k) ? k : null);

/**
 * Mevcut planlayıcının (cli `plan --isim` ve `plan --kimlik`) SORGU LİSTESİ: yalnız SOMUT istekler (şablonlu lig/kupa kalemleri tanı modüllerinden gelir; çifte sayılmasın).
 * Sözleşmeye uyar: adet 1, asama 1, fayda. Hiçbir şey çalıştırılmaz, yazılmaz.
 */
export function planlayiciSorgulari({ env = process.env, klasor = veriKlasoru(env), isimPaketi = null } = {}) {
  const uyarilar = [];
  const sorgular = [];
  const envK = { ...env, API_FOOTBALL_DIR: klasor };
  const ekle = (kategori, neden, ucNokta, params, kapsam, fayda) => sorgular.push({ kategori, neden, ucNokta, parametre: params, adet: 1, kapsam, asama: 1, fayda: { hedef: kapsam, ...fayda } });
  // 1) isim planı (isimPlani kalemleri: kulüp kodu/stadyum, hoca, oyuncu adı, lig adı).
  let kur = isimPaketi;
  if (!kur) { try { kur = isimPaketiKur({ env: envK }); } catch (e) { uyarilar.push(`planlayıcı isim sorguları üretilemedi: ${String(e?.message ?? e).slice(0, 100)}`); } }
  if (kur) {
    for (const id of new Set(kur.envanter.takimKaydiYok)) ekle('planlayici-isim-kulup', 'takim-kaydi-diskte-yok', 'teams', { id }, `takim:${id}`, { tur: 'kulup' });
    for (const x of kur.tani.hoca) if (x.neden === 'hoca-indirilmedi' && x.takimId) ekle('planlayici-isim-hoca', 'hoca-indirilmedi', 'coachs', { team: x.takimId }, `takim:${x.takimId}`, { tur: 'hoca' });
    for (const s of kur.satirlar) if (s.tur === 'oyuncu' && s.neden === 'ad-diskte-yok') ekle('planlayici-isim-oyuncu', 'ad-diskte-yok', 'players', { id: s.apiId, season: VARSAYILAN_SEZON }, `oyuncu:${s.anahtar}`, { tur: 'isim', kesinlik: 'kesin' });
    for (const x of kur.tani.ligKupa) if (x.durum === 'yazilmadi' && x.neden === 'ad-yok' && x.apiId !== '') ekle('planlayici-isim-lig', 'ad-yok', 'leagues', { id: x.apiId }, `${x.tur}:${x.anahtar}`, { tur: x.tur === 'kupa' ? 'kupa' : 'lig' });
  }
  // 2) kimlik planı: sıradaki aşama (sonraki aşamalar bu aşamanın sonucuna bağlıdır).
  try {
    const paket = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
    if (paket) {
      const depo = new Depo(klasor);
      const tum = paketKulupleri(paket, null);
      const tablo = tabloOku(klasor) ?? gocEt(klasor, tum);
      tabloHizala(tablo, tum);
      const korpus = korpusKur(depo, depo.ligler());
      degerlendir({ tablo, kulupler: tum, korpus, elle: elleAtamalar(klasor), yok: elleYok(klasor) });
      const as = sonrakiAsama({ depo, tablo, kulupler: tum, korpus });
      if (as) for (const i of as.istekler) ekle(`planlayici-kimlik-asama${as.no}`, as.ad, i.endpoint, i.params, `kimlik-asama-${as.no}`, { tur: 'kulup' });
    } else uyarilar.push('planlayıcı kimlik sorguları: oyun-paketi.json yok');
  } catch (e) { uyarilar.push(`planlayıcı kimlik sorguları üretilemedi: ${String(e?.message ?? e).slice(0, 100)}`); }
  return { sorgular, uyarilar };
}

const dk = (n) => (n < 60 ? `${Math.ceil(n)} dk` : `${(n / 60).toFixed(1)} saat`);
const nm = (m) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}: ${v}`).join(', ') || 'yok';

/** Plan özeti: somut satırların (uç nokta, kanonik parametre, aşama) sıralı SHA-256'sı. Onay ifadesi bunun ilk 8 karakterini içerir. */
export function planOzetiHesapla(satirlar) {
  const h = createHash('sha256');
  const liste = satirlar.filter((x) => x.somut !== false && x.sablon !== true).map((x) => `${x.ucNokta}?${typeof x.parametre === 'string' ? x.parametre : kanonikNesne(x.parametre)}|${x.asama}`).sort();
  h.update(liste.join('\n'));
  return h.digest('hex');
}

const kanonikNesne = (p) => Object.keys(p ?? {}).sort().map((k) => `${k}=${p[k]}`).join('&');

/**
 * @param sorgular  tanı modüllerinin `sorgular[]` listelerinin birleşimi (SÖZLEŞME: yukarıda). Geçersizler plana alınmaz, sayılır ve raporlanır.
 * @param planlayici true ise mevcut planlayıcının somut isim/kimlik sorguları da eklenir
 * @returns { dosyalar, ozet, uyarilar, plan }
 */
export function maliyetPlani({ sorgular = [], env = process.env, klasor = veriKlasoru(env), simdi = () => Date.now(), planlayici = true, isimPaketi = null } = {}) {
  const uyarilar = [];
  const depo = new Depo(klasor);
  let girdi = [...sorgular];
  const kaynakSayisi = { tani: sorgular.length, planlayici: 0 };
  if (planlayici) {
    const p = planlayiciSorgulari({ env, klasor, isimPaketi });
    girdi = [...girdi, ...p.sorgular];
    kaynakSayisi.planlayici = p.sorgular.length;
    uyarilar.push(...p.uyarilar);
  }
  // doğrula + birleştir
  const grup = new Map();
  const gecersizGrup = new Map(); // kategori|neden → { kategori, neden, girdiSatiri, bildirilenAdet, ucNoktalar }
  let gecersiz = 0;
  let gecersizAdet = 0;
  for (const s of girdi) {
    const v = sorguDogrula(s);
    if (!v.gecerli) {
      gecersiz += 1;
      gecersizAdet += v.bildirilenAdet;
      const gk = `${v.kategori}|${v.neden}`;
      const gg = gecersizGrup.get(gk) ?? { kategori: v.kategori, neden: v.neden, girdiSatiri: 0, bildirilenAdet: 0, ucNoktalar: new Set() };
      gg.girdiSatiri += 1; gg.bildirilenAdet += v.bildirilenAdet; if (v.ucNokta) gg.ucNoktalar.add(v.ucNokta);
      gecersizGrup.set(gk, gg);
      continue;
    }
    const anahtar = v.sablon ? `sablon:${v.ucNokta}?${v.kanonik}` : `${v.ucNokta}?${v.kanonik}`;
    let g = grup.get(anahtar);
    if (!g) { g = { anahtar, ucNokta: v.ucNokta, params: v.params, kanonik: v.kanonik, somut: !v.sablon, sablon: v.sablon, asama: v.asama, ust: new Map(), kategoriler: new Set(), nedenler: new Set(), kapsamlar: new Set(), fayda: [], kaynak: 0 }; grup.set(anahtar, g); }
    g.kaynak += 1;
    g.asama = Math.min(g.asama, v.asama); // aynı istek birden çok aşamadaysa en erken aşamada bir kez sorulur
    if (v.sablon) g.ust.set(`${v.kategori}|${v.kapsam}`, v.ustSinir);
    g.kategoriler.add(v.kategori);
    if (v.neden) g.nedenler.add(v.neden);
    if (v.kapsam) g.kapsamlar.add(v.kapsam);
    const hedef = v.fayda?.hedef ?? kapsamHedefi(v.kapsam);
    g.fayda.push({ kategori: v.kategori, tur: v.fayda?.tur ?? 'belirsiz', hedef, kesinlik: kesinlikCoz({ fayda: v.fayda, kategori: v.kategori, neden: v.neden }) });
  }
  // diskte olanları ayıkla (yalnız somut)
  const dislanan = { diskte: 0, erisilemez: 0, bekleyen: 0 };
  const kuyruk = jsonOku(yol(klasor, 'kuyruk.json'), { istekler: {} })?.istekler ?? {};
  const kalan = [];
  for (const g of [...grup.values()].sort((a, b) => a.anahtar.localeCompare(b.anahtar))) {
    if (g.somut) {
      const d = sorulduMu(depo, g.ucNokta, g.params, kuyruk);
      if (d === 'ham') { dislanan.diskte += 1; continue; }
      if (d === 'erisilemez') { dislanan.erisilemez += 1; continue; }
      if (d === 'bekleyen') { dislanan.bekleyen += 1; continue; }
    }
    kalan.push(g);
  }
  let satirlar = kalan.map((g) => ({
    kategori: [...g.kategoriler].sort().join('+'), neden: [...g.nedenler].sort().slice(0, 3).join(' | '), ucNokta: g.ucNokta,
    parametre: g.kanonik, params: g.params, adet: g.somut ? 1 : [...g.ust.values()].reduce((t, n) => t + n, 0),
    sorgu: g.somut ? istekAnahtari(g.ucNokta, g.params) : g.anahtar, somut: g.somut, sablon: g.sablon, asama: g.asama, orneklem: false,
    kapsam: `${[...g.kapsamlar].sort().slice(0, 2).join(' ; ')}${g.kapsamlar.size > 2 ? ` (+${g.kapsamlar.size - 2})` : ''}`, kaynakSayisi: g.kaynak, fayda: g.fayda,
  }));
  // aşama 0 yoksa: aşama 1 kalibrasyon satırlarından DETERMİNİSTİK örnek (kararlı özet sırası; rastgelelik yok). Aynı sorguların alt kümesidir.
  const asama0Var = satirlar.some((x) => x.somut && x.asama === 0);
  let ornekNotu = asama0Var ? 'aşama 0 üreticiden geldi' : 'aşama 0 yok';
  if (!asama0Var) {
    const aday = satirlar.filter((x) => x.somut && x.asama === 1 && x.kategori.split('+').some((k) => k.startsWith('kalibrasyon')))
      .map((x) => ({ x, h: createHash('sha256').update(x.sorgu).digest('hex') })).sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : a.x.sorgu < b.x.sorgu ? -1 : 1));
    for (const { x } of aday.slice(0, ORNEK_BOYUT)) { x.asama = 0; x.orneklem = true; }
    ornekNotu = aday.length > 0 ? `aşama 1 kalibrasyon satırlarından ${Math.min(ORNEK_BOYUT, aday.length)} satırlık deterministik örnek (yeni sorgu değil)` : 'aşama 0 yok ve örneklenecek aşama 1 kalibrasyon satırı yok';
  }
  // sıralama: aşama, uç nokta, sorgu (kararlı)
  satirlar.sort((a, b) => a.asama - b.asama || a.sorgu.localeCompare(b.sorgu));
  satirlar.forEach((x, i) => { x.sira = i + 1; });

  const somutSatir = satirlar.filter((x) => x.somut);
  const sablonSatir = satirlar.filter((x) => x.sablon);
  const somutAdet = somutSatir.length;
  const sablonAdet = sablonSatir.reduce((t, x) => t + x.adet, 0);
  const toplam = somutAdet + sablonAdet;
  const kategoriSay = {};
  for (const x of satirlar) for (const k of x.kategori.split('+')) kategoriSay[k] = (kategoriSay[k] ?? 0) + x.adet;
  const ucSay = {};
  for (const x of satirlar) ucSay[x.ucNokta] = (ucSay[x.ucNokta] ?? 0) + x.adet;

  // süre ve kota
  const pk = depo.paket();
  const limitGun = typeof pk?.limitGun === 'number' && pk.limitGun > 0 ? pk.limitGun : null;
  const payYuzde = payYuzdeOku(env);
  const gunlukPay = kotaSiniri(SERT_GUNLUK, payYuzde).kullan;
  const kotaDosya = jsonOku(yol(klasor, 'kota.json'), null);
  const bugun = utcGun(simdi());
  const kullanilan = kotaDosya && kotaDosya.gun === bugun && Number.isFinite(kotaDosya.kullanilan) ? kotaDosya.kullanilan : 0;
  const kullanSinir = limitGun ? kotaSiniri(limitGun, payYuzde).kullan : KOTA_KULLAN;
  const bugunKalan = Math.max(0, kullanSinir - kullanilan);
  const gunlukEtkin = Math.max(1, Math.min(kullanSinir, SERT_GUNLUK));
  const dakikaSure = toplam / SERT_DAKIKA;
  const gercekciSure = toplam / (SERT_DAKIKA * 0.8);
  const sinirlar = {
    dakikada: SERT_DAKIKA, gunde: SERT_GUNLUK, gundePayDusulmus: gunlukPay,
    sureDakika: Math.ceil(dakikaSure), sureDakikaGercekci: Math.ceil(gercekciSure),
    gun7000: Math.ceil(toplam / SERT_GUNLUK), gunPayDusulmus: gunlukPay > 0 ? Math.ceil(toplam / gunlukPay) : null,
  };
  const kota = { plan: pk?.plan ?? null, limitGun, bugunSiniri: kullanSinir, bugunKullanilan: kullanilan, bugunKalan, kotaDefteriVar: kotaDosya !== null, apiKalanBaslik: typeof kotaDosya?.apiKalan === 'number' ? kotaDosya.apiKalan : null, ucretli: ucretliPlan(pk) };
  const bugunBiter = toplam <= bugunKalan;
  if (!pk) uyarilar.push('bilgi: paket.json yok (plan/limit bilinmiyor; bugünkü kalan 95 sorgu varsayımıyla hesaplandı)');
  // aşama başına (yalnız somut; şablon çalıştırılmaz): tek başına ve kümülatif
  const kotaHesap = (n) => ({
    sorgu: n, sureDakika: Math.ceil(n / SERT_DAKIKA), sureDakikaGercekci: Math.ceil(n / (SERT_DAKIKA * 0.8)),
    bugunSiger: n <= bugunKalan,
    gunSayisi: n <= 0 ? 0 : n <= bugunKalan ? 1 : (bugunKalan > 0 ? 1 : 0) + Math.ceil((n - bugunKalan) / gunlukEtkin),
  });
  const asamaToplam = {};
  let kumul = 0;
  for (const a of ASAMALAR) {
    const n = somutSatir.filter((x) => x.asama === a).length;
    kumul += n;
    asamaToplam[a] = { ...kotaHesap(n), kumulatif: kumul, kumulatifGun: kotaHesap(kumul).gunSayisi, kumulatifSureDakika: Math.ceil(kumul / SERT_DAKIKA), sablonUstSinir: sablonSatir.filter((x) => x.asama === a).reduce((t, x) => t + x.adet, 0) };
  }

  // beklenen fayda: kategori ve fayda.tur başına tekil hedef sayısı (kesin / olası). Oran yok.
  const faydaHesap = (anahtarFn) => {
    const m = new Map(); // anahtar → { hedefler: Map(hedef → kesin?), hedefsizSorgu }
    for (const x of satirlar) for (const f of x.fayda) {
      const a = anahtarFn(f);
      const kayit = m.get(a) ?? { hedefler: new Map(), hedefsizSorgu: 0 };
      if (f.hedef === null) kayit.hedefsizSorgu += 1;
      else kayit.hedefler.set(`${f.tur}:${f.hedef}`, (kayit.hedefler.get(`${f.tur}:${f.hedef}`) ?? false) || f.kesinlik === 'kesin');
      m.set(a, kayit);
    }
    return Object.fromEntries([...m.entries()].sort(([p], [q]) => p.localeCompare(q)).map(([a, k]) => {
      const kesin = [...k.hedefler.values()].filter(Boolean).length;
      return [a, { enCokHedef: k.hedefler.size, kesin, olasi: k.hedefler.size - kesin, hedefsizSorgu: k.hedefsizSorgu }];
    }));
  };
  const faydaKategori = faydaHesap((f) => f.kategori);
  const faydaTur = faydaHesap((f) => f.tur);
  const tumHedef = new Map();
  for (const x of satirlar) for (const f of x.fayda) if (f.hedef !== null) tumHedef.set(`${f.tur}:${f.hedef}`, (tumHedef.get(`${f.tur}:${f.hedef}`) ?? false) || f.kesinlik === 'kesin');
  const faydaToplam = { enCokHedef: tumHedef.size, kesin: [...tumHedef.values()].filter(Boolean).length, olasi: [...tumHedef.values()].filter((b) => !b).length };

  const gecersizListe = [...gecersizGrup.values()].map((g) => ({ kategori: g.kategori, neden: g.neden, girdiSatiri: g.girdiSatiri, bildirilenAdet: g.bildirilenAdet, ucNoktalar: [...g.ucNoktalar].sort() }))
    .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.neden.localeCompare(b.neden));
  if (gecersiz > 0) uyarilar.push(`GEÇERSİZ: ${gecersiz} sorgu kalemi (bildirilen adet ${gecersizAdet}) sorgu sözleşmesine uymadığı için plana ALINMADI; ayrıntı plan.md "Geçersiz (plana alınmadı)". Üretici modülün somut {ucNokta, parametre:{…}, adet:1} üretmesi gerekir.`);
  const planOzeti = planOzetiHesapla(satirlar);

  const plan = {
    surum: 2, tur: 'maliyet-plani', uretim: new Date(simdi()).toISOString(), planOzeti, onayKodu: planOzeti.slice(0, 8),
    onay: { durum: 'bekliyor', calistirildi: false, aciklama: 'Hiçbir sorgu çalıştırılmadı. Bu plan açık kullanıcı onayı olmadan çalıştırılmaz (plan-calistir.mjs: terminalde onay ifadesi).' },
    toplamSorgu: toplam, somutSorgu: somutAdet, sablonSorgu: sablonAdet,
    dislanan, kaynakSayisi, gecersizGirdi: gecersiz, gecersizAdet, gecersiz: gecersizListe, sinirlar, kota, asamalar: asamaToplam, ornek: { boyut: asamaToplam[0].sorgu, aciklama: ornekNotu },
    kategoriSayilari: kategoriSay, ucNoktaSayilari: ucSay, fayda: { toplam: faydaToplam, kategori: faydaKategori, tur: faydaTur },
    sorgular: satirlar.map((x) => ({
      sira: x.sira, kategori: x.kategori.split('+'), neden: x.neden, ucNokta: x.ucNokta, parametre: x.somut ? x.params : x.parametre, somut: x.somut, sablon: x.sablon, adet: x.adet,
      ...(x.sablon ? { ustSinir: x.adet } : {}), asama: x.asama, orneklem: x.orneklem, kapsam: x.kapsam,
      fayda: [...new Map(x.fayda.map((f) => [`${f.tur}|${f.hedef}|${f.kesinlik}`, { tur: f.tur, hedef: f.hedef, kesinlik: f.kesinlik }])).values()],
    })),
  };

  const csv = csvYaz([['kategori', 'neden', 'uc_nokta', 'parametre', 'adet', 'sorgu', 'kapsam', 'somut', 'asama', 'ornek', 'fayda_tur', 'kesinlik'],
    ...satirlar.map((x) => [x.kategori, x.neden, x.ucNokta, x.parametre, x.adet, x.sorgu, x.kapsam, x.somut ? 'evet' : 'hayir', x.asama, x.orneklem ? 'evet' : 'hayir',
      [...new Set(x.fayda.map((f) => f.tur))].sort().join('+'), [...new Set(x.fayda.map((f) => f.kesinlik))].sort().join('+')])]);
  const a0 = asamaToplam[0];
  const asamaSatir = (a, ad) => `- **Aşama ${a}** (${ad}): ${asamaToplam[a].sorgu} sorgu${asamaToplam[a].sablonUstSinir ? ` (+ şablon üst sınırı ${asamaToplam[a].sablonUstSinir}, çalıştırılmaz)` : ''}; ${dk(asamaToplam[a].sureDakika)} (gerçekçi ${dk(asamaToplam[a].sureDakikaGercekci)}); ${asamaToplam[a].gunSayisi} gün${asamaToplam[a].bugunSiger ? ' (bugünkü kalana sığar)' : ''}; kümülatif ${asamaToplam[a].kumulatif} sorgu / ${asamaToplam[a].kumulatifGun} gün`;
  const faydaMd = (m) => Object.entries(m).map(([k, v]) => `  - ${k}: en çok ${v.enCokHedef} hedef (kesin ${v.kesin}, olası ${v.olasi}${v.hedefsizSorgu ? `, hedefi bildirilmeyen ${v.hedefsizSorgu} sorgu` : ''})`).join('\n') || '  - yok';
  const md = [
    '# Maliyet planı (tanı sonrası eksik veri tamamlama)', '',
    '**Hiçbiri çalıştırılmadı. Bu plan açık kullanıcı onayı bekler.** Çalıştırmak için: `plan-calistir` (menü 22): önce kuru çalışma, sonra terminalde onay ifadesi.', '',
    `- **Plan özeti (onay kodu): ${planOzeti.slice(0, 8)}** (tam SHA-256: ${planOzeti})`,
    `- **Toplam sorgu: ${toplam}** (somut ${somutAdet}, şablonlu üst sınır tahmini ${sablonAdet}; şablonlu kalemler çalıştırılmaz)`,
    `- Birleştirme: ${girdi.length} girdi satırı → ${satirlar.length} tekil sorgu satırı (tanı modülleri ${kaynakSayisi.tani}, planlayıcı ${kaynakSayisi.planlayici}${gecersiz ? `, GEÇERSİZ ${gecersiz}` : ''})`,
    `- Sayılmayan: diskte ham yanıtı zaten var ${dislanan.diskte}, erişilemez işaretli ${dislanan.erisilemez}, park edilmiş ${dislanan.bekleyen}`,
    `- Kategori: ${nm(kategoriSay)}`, `- Uç nokta: ${nm(ucSay)}`, '',
    '## Aşamalar',
    asamaSatir(0, `örnek/ölçüm — ${ornekNotu}`), asamaSatir(1, 'önerilen'), asamaSatir(2, 'aşama 1 sonucuna bağlı üst sınır'),
    `- **Önerilen ilk adım:** ${a0.sorgu > 0 ? `aşama 0 örneği (${a0.sorgu} sorgu, ${dk(a0.sureDakika)}); amaç isabet oranını ölçmektir. Sonuca göre aşama 1.` : 'aşama 0 yok; ilk adım aşama 1.'}`, '',
    '## Beklenen fayda (tekil hedef sayısı; oran uydurulmaz)',
    `- Toplam: en çok ${faydaToplam.enCokHedef} tekil hedef (kesin ${faydaToplam.kesin}, olası ${faydaToplam.olasi}). "Kesin": kimliği bilinen kısaltmalı ad gibi yanıtın hedefi doğrudan çözeceği durumlar; "olası": eksik sezonda satır dönmesi gibi yanıta bağlı durumlar.`,
    '- Kategori başına:', faydaMd(faydaKategori), '- Fayda türü başına:', faydaMd(faydaTur), '',
    '## Süre ve sınırlar (tümü)',
    `- Dakikada ${SERT_DAKIKA} sorgu sert sınırında: en az ${dk(dakikaSure)} (gerçekçi %80 hızla ${dk(gercekciSure)})`,
    `- Günde ${SERT_GUNLUK} sert sınırında: ${sinirlar.gun7000} gün (günlük kullanılabilir ${gunlukEtkin} ile ${Math.ceil(toplam / gunlukEtkin)} gün; güvenlik payı düşülmüş ${gunlukPay}: ${sinirlar.gunPayDusulmus} gün)`, '',
    '## Bugünkü kota',
    `- Plan: ${kota.plan ?? 'bilinmiyor'}; günlük sınır: ${limitGun ?? 'bilinmiyor'}; bugün kullanılabilir üst sınır: ${kullanSinir}`,
    `- Defterde bugün kullanılan: ${kullanilan}; **bugün kalan: ${bugunKalan}**${kota.kotaDefteriVar ? '' : ' (kota defteri yok)'}`,
    `- Plan bugünkü kalana ${bugunBiter ? 'SIĞAR' : 'SIĞMAZ'}${bugunBiter ? '' : ` (${Math.max(0, toplam - bugunKalan)} sorgu ertesi güne kalır)`}`, '',
    '## Geçersiz (plana alınmadı)',
    gecersiz === 0 ? '- yok' : `- Toplam ${gecersiz} kalem (bildirilen adet ${gecersizAdet}). Sorgu sözleşmesine uymayan kalem plana ALINMAZ; üretici somut {ucNokta, parametre:{…}, adet:1} üretmelidir.`,
    ...gecersizListe.map((g) => `  - ${g.kategori} · ${g.neden} · ${g.ucNoktalar.join('/') || '-'} · ${g.girdiSatiri} kalem · bildirilen adet ${g.bildirilenAdet}`), '',
    '## Notlar',
    '- Şablonlu (`sablon: true`) kalemler gerçek sayıyı yanıtlara göre belirler; üst sınırdır, ayrı raporlanır ve çalıştırılmaz.',
    '- Kimlik planı yalnız SIRADAKİ aşamayı içerir; sonraki aşamalar bu aşamanın sonucuna bağlıdır.',
    '- Aynı istek birden çok kategoriden gelirse tek satırdır (en erken aşama); fayda ve kategoriler birleşir.',
    '- Anahtar ve ham yanıt hiçbir dosyada yoktur. Çalıştırmak için ayrıca açık onay gerekir.',
  ].join('\n') + '\n';

  const dosyalar = [
    { ad: 'maliyet/plan.csv', icerik: csv, adIcerir: false },
    { ad: 'maliyet/plan.md', icerik: md, adIcerir: false },
    { ad: 'maliyet/plan.json', icerik: JSON.stringify(plan, null, 1), adIcerir: false },
  ];
  const ozet = {
    toplamSorgu: toplam, somut: somutAdet, sablon: sablonAdet, tekilSatir: satirlar.length, girdiSatiri: girdi.length, gecersiz, gecersizAdet, dislanan, kategoriSayilari: kategoriSay,
    asama0: asamaToplam[0].sorgu, asama1: asamaToplam[1].sorgu, asama2: asamaToplam[2].sorgu, planOzeti: planOzeti.slice(0, 8), enCokHedef: faydaToplam.enCokHedef,
    gun7000: sinirlar.gun7000, sureDakika: sinirlar.sureDakika, bugunKalan, calistirildi: false,
  };
  return { dosyalar, ozet, uyarilar, plan };
}
