// V8.1 TEK TIKLA GÜNCELLEME (GUNCELLE.cmd) ve GERİ ALMA (GERI-AL.cmd) çekirdeği. Yalnız Node yerleşikleri; SORGU ATMAZ, API anahtarına DOKUNMAZ.
//   node scripts/apifootball/cli.mjs guncelle [--yeni <klasör>] [--eski <klasör>] [--ara "<klasör;klasör>"] [--evet] [--ac | --acma]
//   node scripts/apifootball/cli.mjs geri-al [--eski <klasör>] [--yedek <yedek-ad>] [--ara ...] [--zorla] [--evet]
//
// AKIŞ (guncelle): (1) mevcut V8 klasörünü BUL (kardeş klasörler, Masaüstü/İndirilenler/Belgeler ve OneDrive yönlendirmeleri; birden çoksa numaralı liste) →
// (2) YEDEK (`yedek-<tarih>/`: araç dosyaları + bütün küçük durum dosyaları; ham veri YERİNDE kalır, yalnız sayılır) → (3) KURULUM (yeni araç dosyaları eski klasörün üstüne;
// `veri-yerel/`, ham veri ve durum dosyaları ile anahtar dosyasına DOKUNULMAZ) → (4) YENİDEN ÜRETİM (sorgusuz komutlar, doğru sırayla; her komut anahtarsız ve
// `API_FOOTBALL_SORGUSUZ=1` ile çalışır: istemci HER sorguyu reddeder) → (5) tek HTML kontrol ekranı (`veri-yerel/raporlar/kontrol.html`). Bir adım başarısız olursa DURUR ve GERI-AL önerir.
//
// NEYİN NEREDE TUTULDUĞU (kod okunarak; bkz. ortak.mjs veriKlasoru/yerelKlasoru, depo.mjs, planlayici.mjs, kimlik.mjs, kulup-ayari.mjs, isim-paketi.mjs):
//   <kök>\veri-ham\api-football\ham\**            HAM API yanıtları (büyük): ASLA değiştirilmez/silinmez/yedeğe kopyalanmaz; yalnız adet + boyut + iz sayılır (önce/sonra aynı olmalı)
//   <kök>\veri-ham\api-football\*.json …          DURUM: kota.json (kota defteri), kuyruk.json (indirme ilerlemesi), calisma.json, strateji.json, paket.json, kimlik-tablosu.json (kulüp eşleşmeleri),
//                                                 ligler.json, *-elle.json (kullanıcı kararları), oyun-paketi.json (ZIP ile gelen döküm), rapor\ (yerel raporlar), esleme.json, reyting-sonuc*.json …
//   <kök>\veri-yerel\kalibrasyon\                 kalibrasyon katmanları (başlangıç + güncel), kulup-ayari.json (editör ayarı), karşılaştırma
//   <kök>\veri-yerel\isimler\                     gerçek isim paketi ve tanı dosyaları (GERÇEK AD içerir; Git/ZIP dışı)
//   <kök>\veri-yerel\ca-pa-dagilim.*              CA/PA dağılım raporu
// API anahtarı bu klasörlerde DEĞİLDİR (%LOCALAPPDATA%\TeknikDirektorVeri\apikey.dpapi); bu modül o dosyayı ne okur, ne yazar, ne de loglar.

import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { SORGUSUZ_ORTAM } from './istemci.mjs';
import { atomikYaz, jsonOku } from './ortak.mjs';
import { isimCozucu } from './isim-coz.mjs';

export const SURUM = '8.3';
export const SURUM_ETIKET = 'V8.3';
const ARAC = dirname(fileURLToPath(import.meta.url));

// ---- yol sabitleri (kök'e göre, '/' ayraçlı) --------------------------------------------------------------------------------------------------
export const ARAC_KLASORU = 'scripts/apifootball';
export const VERI_KLASORU = 'veri-ham/api-football';
export const HAM_KLASORU = 'veri-ham/api-football/ham';
export const YEREL_KLASORU = 'veri-yerel';
export const GUNCELLEME_KLASORU = 'veri-yerel/guncelleme';
export const KONTROL_DOSYASI = 'veri-yerel/raporlar/kontrol.html';
export const GERI_AL_DOSYASI = 'veri-yerel/raporlar/geri-al.html';
export const AYAR_YOLU = 'veri-yerel/kalibrasyon/kulup-ayari.json';
export const ISIM_YOLU = 'veri-yerel/isimler/gercek-isimler.json';
/** Kök düzeyindeki araç dosyaları (ZIP kökü): yeni sürümden eski klasörün üstüne kopyalanır. */
export const KOK_ARAC_DOSYALARI = ['package.json', 'OKU-BENI.txt', 'BASLAT.cmd', 'GUNCELLE.cmd', 'GERI-AL.cmd'];
/** ZIP ile gelen oyun paketi dökümü (araç girdisi; ham API verisi DEĞİL): yeni sürümde varsa kopyalanır, eskisi yedeklenir. */
export const DOKUM_YOLU = 'veri-ham/api-football/oyun-paketi.json';

/**
 * Güncellemenin HİÇBİR koşulda değiştirmemesi gereken durum dosyaları (kota + indirme ilerlemesi + kulüp eşleşmeleri + kullanıcı kararları + editör ayarı).
 * Önce/sonra özdeşliği kontrol ekranında gösterilir; farklıysa güncelleme KALDI sayılır.
 */
export const KORUNAN_DOSYALAR = [
  { rel: `${VERI_KLASORU}/kota.json`, etiket: 'Kota defteri' },
  { rel: `${VERI_KLASORU}/kuyruk.json`, etiket: 'İndirme ilerlemesi (kuyruk)' },
  { rel: `${VERI_KLASORU}/calisma.json`, etiket: 'Çalışma durumu (pilot/tam)' },
  { rel: `${VERI_KLASORU}/strateji.json`, etiket: 'Sorgu stratejisi' },
  { rel: `${VERI_KLASORU}/paket.json`, etiket: 'API paket bilgisi' },
  { rel: `${VERI_KLASORU}/sezon-araligi.json`, etiket: 'Sezon aralığı' },
  { rel: `${VERI_KLASORU}/sayfa-siniri.json`, etiket: 'Sayfa sınırı' },
  { rel: `${VERI_KLASORU}/askida.json`, etiket: 'Askı işareti' },
  { rel: `${VERI_KLASORU}/hatalar.jsonl`, etiket: 'Hata günlüğü' },
  { rel: `${VERI_KLASORU}/pilot.json`, etiket: 'Pilot tanımı' },
  { rel: `${VERI_KLASORU}/ligler.json`, etiket: 'Lig doğrulaması' },
  { rel: `${VERI_KLASORU}/kimlik-tablosu.json`, etiket: 'Kulüp eşleşmesi (kimlik tablosu)' },
  { rel: `${VERI_KLASORU}/ligler-elle.json`, etiket: 'Elle lig kararları' },
  { rel: `${VERI_KLASORU}/kulupler-elle.json`, etiket: 'Elle kulüp kararları' },
  { rel: `${VERI_KLASORU}/kupalar-elle.json`, etiket: 'Elle kupa kararları' },
  { rel: `${VERI_KLASORU}/kita-ligleri.json`, etiket: 'Elle kıta kupası sınıfı' },
  { rel: `${VERI_KLASORU}/hazirlik-ligleri.json`, etiket: 'Hazırlık yarışmaları' },
  { rel: `${VERI_KLASORU}/pilot-kulupler-elle.json`, etiket: 'Elle pilot kulüpleri' },
  { rel: `${VERI_KLASORU}/isimler-elle.json`, etiket: 'Elle isim düzeltmeleri' },
  { rel: `${VERI_KLASORU}/kulup-inceleme.csv`, etiket: 'Doldurulmuş kulüp karar dosyası' },
  { rel: AYAR_YOLU, etiket: 'Kulüp editör ayarı (kulup-ayari.json)' },
  { rel: 'veri-yerel/isimler/tercih.json', etiket: 'Hoca kipi tercihi (tercih.json; güncelleme DOKUNMAZ)' },
];

const posix = (p) => p.split(sep).join('/');
const sha256Dosya = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// ---- dosya gezme ------------------------------------------------------------------------------------------------------------------------------

/** Klasörü özyinelemeli gezer: [{rel (kökten, '/'), abs, boyut, mtimeMs}] (rel'e göre sıralı). `atla(rel, dizinMi)` true ise o yol (ve altı) hiç gezilmez. */
export function dosyalariGez(kok, { atla = () => false, taban = kok } = {}) {
  const cikti = [];
  const gez = (d) => {
    let girdiler;
    try { girdiler = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const g of girdiler) {
      const abs = join(d, g.name);
      const rel = posix(relative(taban, abs));
      if (g.isDirectory()) { if (!atla(rel, true)) gez(abs); continue; }
      if (!g.isFile() || atla(rel, false)) continue;
      let s;
      try { s = statSync(abs); } catch { continue; }
      cikti.push({ rel, abs, boyut: s.size, mtimeMs: s.mtimeMs });
    }
  };
  if (existsSync(kok)) gez(kok);
  return cikti.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

/** HAM veri özeti: dosya sayısı + toplam boyut + iz (her dosyanın yol:boyut:değişim zamanı satırlarının SHA-256'sı). İçeriğe dokunulmadığını önce/sonra karşılaştırmak içindir. */
export function hamOzeti(kok) {
  const d = join(kok, ...HAM_KLASORU.split('/'));
  const dosyalar = dosyalariGez(d);
  const iz = createHash('sha256');
  let boyut = 0;
  for (const f of dosyalar) { boyut += f.boyut; iz.update(`${f.rel}:${f.boyut}:${Math.round(f.mtimeMs)}\n`); }
  return { adet: dosyalar.length, boyut, iz: iz.digest('hex').slice(0, 24) };
}

// ---- kapsam: neyin yedekleneceği ----------------------------------------------------------------------------------------------------------------

/** Yedeklenen/geri alınan dosyalar (kök'e göre): araç dosyaları + veri-ham/api-football (ham/ HARİÇ) + veri-yerel (guncelleme/ HARİÇ). */
export function yedekKapsami(kok) {
  const liste = [];
  for (const ad of KOK_ARAC_DOSYALARI) {
    const p = join(kok, ad);
    if (existsSync(p) && statSync(p).isFile()) liste.push({ rel: ad, abs: p, boyut: statSync(p).size });
  }
  const ekle = (altKlasor, atla) => {
    for (const f of dosyalariGez(join(kok, ...altKlasor.split('/')), { taban: kok, atla })) liste.push(f);
  };
  ekle(ARAC_KLASORU, () => false);
  ekle(VERI_KLASORU, (rel) => rel === HAM_KLASORU);
  ekle(YEREL_KLASORU, (rel) => rel === GUNCELLEME_KLASORU);
  const goruldu = new Set();
  return liste.filter((f) => (goruldu.has(f.rel) ? false : (goruldu.add(f.rel), true))).sort((a, b) => (a.rel < b.rel ? -1 : 1));
}

/** Kapsamdaki her dosyanın SHA-256'sı: Map<rel, {sha256, boyut}>. */
export function kapsamOzeti(kok) {
  const m = new Map();
  for (const f of yedekKapsami(kok)) m.set(f.rel, { sha256: sha256Dosya(f.abs), boyut: f.boyut });
  return m;
}

// ---- zaman ------------------------------------------------------------------------------------------------------------------------------------

const iki = (n) => String(n).padStart(2, '0');
/** Yerel saatle `YYYYMMDD-HHMMSS`. */
export function zamanDamgasi(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}${iki(d.getMonth() + 1)}${iki(d.getDate())}-${iki(d.getHours())}${iki(d.getMinutes())}${iki(d.getSeconds())}`;
}

// ---- eski klasörü bulma -----------------------------------------------------------------------------------------------------------------------

function girdiAdlari(d) {
  try { return readdirSync(d); } catch { return []; }
}
const dizinMi = (p) => { try { return statSync(p).isDirectory(); } catch { return false; }; };
/** Büyük/küçük harf duyarsız (Windows) dosya/klasör var mı. */
function varMi(d, ad) {
  return girdiAdlari(d).some((x) => x.toLowerCase() === ad.toLowerCase());
}

/** V8 araç klasörü işareti: `baslat.cmd` (windows klasöründe ya da kökte BASLAT.cmd). */
export function aracIsaretiVar(d) {
  const win = join(d, 'scripts', 'apifootball', 'windows');
  return varMi(win, 'baslat.cmd') || varMi(d, 'BASLAT.cmd');
}

/** Aday klasör mü: araç işareti + (veri-yerel/ ya da veri-ham/api-football/ klasörü). */
export function adayMi(d) {
  if (!dizinMi(d) || !aracIsaretiVar(d)) return false;
  return dizinMi(join(d, 'veri-yerel')) || dizinMi(join(d, 'veri-ham', 'api-football'));
}

/** Adayın son değişim zamanı: klasör + durum/yerel işaret dosyalarının en yenisi. */
export function sonDegisim(d) {
  let en = 0;
  for (const p of [d, join(d, 'veri-yerel'), join(d, 'veri-ham', 'api-football'), join(d, 'veri-ham', 'api-football', 'kota.json'), join(d, 'veri-ham', 'api-football', 'kuyruk.json'), join(d, 'veri-yerel', 'kalibrasyon')]) {
    try { en = Math.max(en, statSync(p).mtimeMs); } catch { /* yok */ }
  }
  return en;
}

/** Varsayılan arama kökleri: Masaüstü / İndirilenler / Belgeler (Türkçe ve İngilizce adlar) ve her OneDrive yönlendirmesi. `ekstra`: betiğin Windows'tan sorduğu gerçek yollar. */
export function aramaKokleri({ ev = homedir(), env = process.env, ekstra = [] } = {}) {
  const adlar = ['Desktop', 'Masaüstü', 'Downloads', 'İndirilenler', 'Documents', 'Belgeler'];
  const kokler = [...ekstra];
  const evler = new Set([ev]);
  for (const k of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) if (env[k]) evler.add(env[k]);
  for (const ad of girdiAdlari(ev)) if (/^onedrive/i.test(ad)) evler.add(join(ev, ad));
  for (const e of evler) for (const ad of adlar) kokler.push(join(e, ad));
  const goruldu = new Set();
  return kokler.filter((k) => k && !goruldu.has(resolve(k)) && (goruldu.add(resolve(k)), dizinMi(k)));
}

/**
 * Mevcut V8 klasörü adayları. Önce `yeniKok`un kardeşleri (aynı üst klasör; iki düzey), sonra arama köklerinin altı (iki düzey: "Klasör\Klasör" iç içe açmaları için).
 * Yeni klasörün KENDİSİ ve onun içindeki yollar aday sayılmaz. En son değiştirilen başta.
 * @returns {{yol:string, degisim:number, kaynak:string}[]}
 */
export function eskiAdaylar({ yeniKok, kokler = [], derinlik = 2 } = {}) {
  const yeni = yeniKok ? resolve(yeniKok) : null;
  const bulunan = new Map();
  const dene = (d, kaynak) => {
    const r = resolve(d);
    if (bulunan.has(r) || (yeni && (r === yeni || r.startsWith(yeni + sep)))) return;
    if (adayMi(r)) bulunan.set(r, { yol: r, degisim: sonDegisim(r), kaynak });
  };
  const tara = (taban, kaynak, kalan) => {
    for (const ad of girdiAdlari(taban)) {
      const p = join(taban, ad);
      if (!dizinMi(p)) continue;
      dene(p, kaynak);
      if (kalan > 1 && !bulunan.has(resolve(p))) tara(p, kaynak, kalan - 1);
    }
  };
  if (yeni) tara(dirname(yeni), 'kardeş klasör', derinlik);
  for (const k of kokler) tara(k, 'kullanıcı klasörü', derinlik);
  return [...bulunan.values()].sort((a, b) => b.degisim - a.degisim || (a.yol < b.yol ? -1 : 1));
}

/** Terminalden tek satır soru (readline); etkileşimsizse hata. */
export function terminalSoru({ giris = process.stdin, cikis = process.stdout, tty = process.stdin.isTTY } = {}) {
  return (metin) => new Promise((coz, red) => {
    if (!tty) { red(new Error('Etkileşimsiz ortamda soru sorulamaz: --eski <klasör> ve --evet verin.')); return; }
    const rl = createInterface({ input: giris, output: cikis, terminal: Boolean(cikis.isTTY) });
    rl.question(metin, (c) => { rl.close(); coz(c); });
  });
}
const evetMi = (c) => /^\s*[EeYy]/.test(String(c ?? ''));

const tarihYaz = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())} ${iki(d.getHours())}:${iki(d.getMinutes())}`; };

/**
 * Eski klasörü seçtirir: tek aday → onay (E/H; varsayılan E); çok aday → numaralı liste (varsayılan 1 = en son değiştirilen); aday yok ya da "0" → yol sorar.
 * @returns {Promise<string|null>} seçilen klasör ya da null (iptal)
 */
export async function eskiSec({ adaylar, soru, log = console.log, evet = false, uygunMu = adayMi, aciklama = 'güncellenecek V8 klasörü' }) {
  const gecerliYol = async () => {
    for (let i = 0; i < 3; i++) {
      const y = String(await soru(`${aciklama} yolu (boş = iptal): `) ?? '').trim().replace(/^"(.*)"$/, '$1');
      if (y === '') return null;
      const r = resolve(y);
      if (uygunMu(r)) return r;
      log(`"${r}" bir V8 araç klasörü gibi görünmüyor (baslat.cmd ve veri-yerel\\ ya da veri-ham\\api-football\\ bulunamadı). Yeniden deneyin.`);
    }
    return null;
  };
  if (adaylar.length === 0) {
    log(`Mevcut V8 klasörü kendiliğinden bulunamadı (kardeş klasörler, Masaüstü, İndirilenler, Belgeler ve OneDrive tarandı).`);
    return gecerliYol();
  }
  if (adaylar.length === 1) {
    const a = adaylar[0];
    log(`Bulunan V8 klasörü: ${a.yol} (son değişiklik ${tarihYaz(a.degisim)}; ${a.kaynak})`);
    return a.yol;
  }
  log('Birden çok V8 klasörü bulundu (en son değiştirilen önerilir):');
  adaylar.forEach((a, i) => log(`  ${i + 1}  ${a.yol}   [son değişiklik ${tarihYaz(a.degisim)}${i === 0 ? '; ÖNERİLEN' : ''}; ${a.kaynak}]`));
  log('  0  Başka bir yol gireceğim');
  if (evet) return adaylar[0].yol;
  for (let i = 0; i < 3; i++) {
    const c = String(await soru(`Numara (Enter = 1): `) ?? '').trim();
    if (c === '') return adaylar[0].yol;
    if (c === '0') return gecerliYol();
    const n = Number(c);
    if (Number.isInteger(n) && n >= 1 && n <= adaylar.length) return adaylar[n - 1].yol;
    log('Geçersiz numara.');
  }
  return null;
}

// ---- yedek ------------------------------------------------------------------------------------------------------------------------------------

export const YEDEK_BILGI = 'yedek-bilgi.json';
export const YEDEK_ONEK = 'yedek-';

/** Kökteki yedekler: [{ad, yol, zaman, manifest}] en yenisi başta. */
export function yedekleriListele(kok) {
  return girdiAdlari(kok)
    .filter((ad) => ad.startsWith(YEDEK_ONEK) && existsSync(join(kok, ad, YEDEK_BILGI)))
    .map((ad) => ({ ad, yol: join(kok, ad), manifest: jsonOku(join(kok, ad, YEDEK_BILGI), null) }))
    .filter((y) => y.manifest?.tur === 'guncelleme-yedegi')
    .sort((a, b) => (a.ad < b.ad ? 1 : -1));
}

/**
 * Yedek alır: `yedek-<tarih>/dosyalar/<rel>` + `yedek-bilgi.json` (her dosyanın boyutu ve SHA-256'sı; ham veri özeti). Ham veri KOPYALANMAZ.
 * Yazılan her dosya geri okunup doğrulanır; bir dosya bozuk kopyalandıysa hata verir (güncelleme başlamaz).
 */
export function yedekAl({ kok, simdi = Date.now(), log = () => {} }) {
  const damga = zamanDamgasi(simdi);
  let ad = `${YEDEK_ONEK}${damga}`;
  for (let i = 2; existsSync(join(kok, ad)); i++) ad = `${YEDEK_ONEK}${damga}-${i}`;
  const yol = join(kok, ad);
  const dosyalar = [];
  let boyut = 0;
  for (const f of yedekKapsami(kok)) {
    const hedef = join(yol, 'dosyalar', ...f.rel.split('/'));
    mkdirSync(dirname(hedef), { recursive: true });
    copyFileSync(f.abs, hedef);
    const sha = sha256Dosya(f.abs);
    if (sha256Dosya(hedef) !== sha) throw new Error(`Yedek doğrulanamadı: ${f.rel} (kopya özdeş değil). Disk dolu olabilir; güncelleme başlatılmadı.`);
    dosyalar.push({ rel: f.rel, boyut: f.boyut, sha256: sha });
    boyut += f.boyut;
  }
  const ham = hamOzeti(kok);
  const manifest = {
    surum: 1, tur: 'guncelleme-yedegi', yazilim: SURUM, zaman: new Date(simdi).toISOString(), kok, dosyaSayisi: dosyalar.length, boyut, ham, dosyalar, sonra: null,
    not: 'Ham API verisi (veri-ham/api-football/ham) yedeğe KOPYALANMAZ ve güncelleme/geri alma ona dokunmaz; yalnız adet + boyut + iz kaydedilir. API anahtarı bu klasörlerde değildir ve yedeklenmez.',
  };
  atomikYaz(join(yol, YEDEK_BILGI), JSON.stringify(manifest, null, 1));
  log(`Yedek: ${yol} (${dosyalar.length} dosya, ${(boyut / 1048576).toFixed(1)} MB)`);
  return { ad, yol, manifest };
}

/** Güncelleme sonu: kapsamdaki dosyaların son hâlini yedeğin bilgi dosyasına yazar (geri alma, güncelleme SONRASI değişen dosyaları ezmesin diye). */
export function yedegeSonraYaz({ kok, yedek }) {
  const bilgi = join(yedek.yol, YEDEK_BILGI);
  const m = jsonOku(bilgi, null);
  if (!m) return;
  m.sonra = [...kapsamOzeti(kok)].map(([rel, v]) => ({ rel, ...v }));
  m.hamSonra = hamOzeti(kok);
  atomikYaz(bilgi, JSON.stringify(m, null, 1));
}

// ---- kurulum ----------------------------------------------------------------------------------------------------------------------------------

const KURULUM_YASAK = /(^|\/)(veri-yerel|veri-ham|yedek-[^/]*|node_modules)(\/|$)|\.dpapi$|apikey/i;

/**
 * Yeni araç dosyalarını eski klasörün üstüne kopyalar. YALNIZ: `scripts/apifootball/**` (aynalanır: yeni sürümde olmayan eski araç dosyaları silinir; yedekte durur),
 * kök araç dosyaları ve (varsa) ZIP'in oyun-paketi.json dökümü. `veri-yerel/`, ham veri, durum dosyaları ve anahtar dosyasına DOKUNMAZ (kod düzeyinde reddedilir).
 * `yeniKok === kok` (ZIP eski klasörün üstüne açılmış) ise kopyalama yoktur.
 */
export function kur({ yeniKok, kok, log = () => {} }) {
  const yeni = resolve(yeniKok);
  const eski = resolve(kok);
  const sonuc = { yerinde: yeni === eski, kopyalanan: [], silinen: [], ayniKalan: 0 };
  if (sonuc.yerinde) { log('Yeni araç dosyaları zaten bu klasörde (ZIP üstüne açılmış); kopyalama atlandı.'); return sonuc; }
  if (!existsSync(join(yeni, 'scripts', 'apifootball', 'cli.mjs'))) throw new Error(`Yeni araç klasöründe scripts\\apifootball\\cli.mjs yok: ${yeni}`);
  const kopyala = (kaynak, rel) => {
    if (rel !== DOKUM_YOLU && KURULUM_YASAK.test(rel)) throw new Error(`Kurulum korumasi: ${rel} kopyalanamaz.`);
    const hedef = join(eski, ...rel.split('/'));
    if (existsSync(hedef) && sha256Dosya(hedef) === sha256Dosya(kaynak)) { sonuc.ayniKalan += 1; return; }
    mkdirSync(dirname(hedef), { recursive: true });
    copyFileSync(kaynak, hedef);
    sonuc.kopyalanan.push(rel);
  };
  const yeniAraclar = dosyalariGez(join(yeni, ...ARAC_KLASORU.split('/')), { taban: yeni });
  const yeniSet = new Set(yeniAraclar.map((f) => f.rel));
  for (const f of yeniAraclar) kopyala(f.abs, f.rel);
  for (const f of dosyalariGez(join(eski, ...ARAC_KLASORU.split('/')), { taban: eski })) {
    if (!yeniSet.has(f.rel)) { rmSync(f.abs, { force: true }); sonuc.silinen.push(f.rel); }
  }
  for (const ad of KOK_ARAC_DOSYALARI) if (existsSync(join(yeni, ad))) kopyala(join(yeni, ad), ad);
  if (existsSync(join(yeni, ...DOKUM_YOLU.split('/')))) kopyala(join(yeni, ...DOKUM_YOLU.split('/')), DOKUM_YOLU);
  log(`Kurulum: ${sonuc.kopyalanan.length} dosya kopyalandı, ${sonuc.ayniKalan} dosya zaten güncel, ${sonuc.silinen.length} eski araç dosyası kaldırıldı (yedekte).`);
  return sonuc;
}

// ---- durum özeti (korunanlar) -----------------------------------------------------------------------------------------------------------------

/** Kulüp eşleşmesi: kimlik tablosundaki doğrulanmış/toplam kulüp sayısı (ad içermez). */
export function kimlikOzeti(kok) {
  const t = jsonOku(join(kok, ...VERI_KLASORU.split('/'), 'kimlik-tablosu.json'), null);
  if (!t?.kulupler) return { var: false, dogrulandi: 0, toplam: 0 };
  const v = Object.values(t.kulupler);
  return { var: true, dogrulandi: v.filter((k) => k?.durum === 'dogrulandi').length, toplam: v.length };
}

/**
 * Hoca kipi durumu (yalnız OKUR; tercihe dokunmaz): iki ayrı isim paketinin hoca sayısı, kayıtlı tercih ve etkin kip (gercek-isimler.json üst verisi).
 * Dosya yoksa ilgili alan null. Güncelleme özetinde ve kontrol ekranında gösterilir.
 */
export function hocaKipiDurumu(kok) {
  const d = join(kok, 'veri-yerel', 'isimler');
  const say = (ad) => { const p = jsonOku(join(d, ad), null); return p && typeof p === 'object' && p.hocalar && typeof p.hocalar === 'object' ? Object.keys(p.hocalar).length : null; };
  const kip = (v) => (v === 'guncel' || v === 'baslangic' ? v : null);
  return { baslangic: say('gercek-isimler-baslangic.json'), guncel: say('gercek-isimler-guncel.json'), etkinSayi: say('gercek-isimler.json'), etkin: kip(jsonOku(join(d, 'gercek-isimler.json'), null)?.hocaKipi), tercih: kip(jsonOku(join(d, 'tercih.json'), null)?.hocaKipi) };
}

/** Korunan dosyaların SHA-256'sı (yoksa null), kulüp eşleşme sayısı, ham veri özeti, kota ve ilerleme özeti. */
export function durumOzeti(kok) {
  const dosyalar = {};
  for (const d of KORUNAN_DOSYALAR) {
    const p = join(kok, ...d.rel.split('/'));
    dosyalar[d.rel] = existsSync(p) ? sha256Dosya(p) : null;
  }
  const kota = jsonOku(join(kok, ...VERI_KLASORU.split('/'), 'kota.json'), null);
  const kuyruk = jsonOku(join(kok, ...VERI_KLASORU.split('/'), 'kuyruk.json'), null);
  const istekler = Object.values(kuyruk?.istekler ?? {});
  const durumSay = {};
  for (const i of istekler) durumSay[i?.durum ?? '?'] = (durumSay[i?.durum ?? '?'] ?? 0) + 1;
  return {
    dosyalar,
    kimlik: kimlikOzeti(kok),
    ham: hamOzeti(kok),
    kota: kota ? { gun: kota.gun ?? null, kullanilan: kota.kullanilan ?? null, apiLimit: kota.apiLimit ?? null } : null,
    ilerleme: kuyruk ? { istek: istekler.length, durumlar: durumSay } : null,
  };
}

// ---- editör ayarı etkisi (kulup-ayari.json; DOSYAYA DOKUNULMAZ) -------------------------------------------------------------------------------------

const KATMAN_KIPLERI = [['baslangic', 'kalibrasyon-katmani.json'], ['guncel', 'kalibrasyon-katmani-guncel.json']];
const ATTR_MIN = 10;
const ATTR_MAX = 200;

/**
 * Kayıtlı editör ayarının (kulup-ayari.json) bugünkü kalibrasyon katmanları üzerindeki ETKİSİ: her kulüp için, ayardaki oyuncuların CA kazancı toplamı ve ilk 11'e bölünmüş ortalaması
 * (motor `localCalibration.ts` ile aynı uygulama: kalibre değerlerin üstüne ARTIŞ, CA ≤ PA için en büyük pay ikili aramayla). Ayar dosyası değiştirilmez, büyütülmez, küçültülmez.
 * Kalibrasyon yeniden üretilince etkinin değişip değişmediğini görmek için önce ve sonra çağrılır.
 */
export async function ayarEtkisi({ kok }) {
  const ayarYolu = join(kok, ...AYAR_YOLU.split('/'));
  const ayar = jsonOku(ayarYolu, null);
  if (!ayar || ayar.tur !== 'kulup-ayari') return { var: false };
  const dok = jsonOku(join(kok, ...DOKUM_YOLU.split('/')), null);
  const sonuc = { var: true, sha256: sha256Dosya(ayarYolu), tabanOzeti: ayar.tabanOzeti ?? null, oyuncuSayisi: Object.keys(ayar.oyuncular ?? {}).length, kulupler: [], katmanlar: {} };
  if (!dok?.esit?.posWeights) return { ...sonuc, hata: 'oyun-paketi.json yok ya da `esit` tablosu yok: etki hesaplanamadı.' };
  const { kalibreEt, hesaplaCA, kuluplerListele, ayarOlcumu } = await import('./kulup-ayari.mjs');
  const E = { w: dok.esit.posWeights, s: dok.esit.posWeightSums, keys: dok.esit.posKeys, dogal: dok.esit.posNatural ?? 18, attr: dok.attrKeys };
  const katmanlar = {};
  for (const [kip, dosya] of KATMAN_KIPLERI) {
    const p = join(kok, 'veri-yerel', 'kalibrasyon', dosya);
    if (existsSync(p)) {
      katmanlar[kip] = jsonOku(p, null);
      sonuc.katmanlar[kip] = { var: true, ozet16: sha256Dosya(p).slice(0, 16) };
    } else { katmanlar[kip] = null; sonuc.katmanlar[kip] = { var: false, ozet16: null }; }
  }
  sonuc.tabanKipi = Object.entries(sonuc.katmanlar).find(([, v]) => v.var && v.ozet16 === ayar.tabanOzeti)?.[0] ?? null;
  const liste = kuluplerListele(dok);
  // Gösterim adı (V8.1): gerçek isim modu açık + doğrulanmış kulüp → gerçek ad; yoksa paket adı. `ad`/`anahtar` saklı alanlar DEĞİŞMEZ.
  const isimC = isimCozucu({ klasor: join(kok, 'veri-yerel', 'isimler'), uyar: () => {} });
  const oyuncuHaritasi = new Map();
  const { kimlikAnahtari, kadroKaydi } = await import('./katman-oku.mjs');
  for (const k of liste) for (const o of k.kulup.players ?? []) oyuncuHaritasi.set(kimlikAnahtari(o.key), o);
  const uygula = (o, artis, paArtisi) => {
    const g = o.game;
    const flat = Object.entries(artis ?? {}).map(([ad, n]) => [E.attr.indexOf(ad), n]).filter(([i]) => i >= 0);
    return (taban) => {
      if (flat.length === 0) return taban.ca;
      const at = (pay) => {
        const n = taban.attrs.slice();
        for (const [i, v] of flat) n[i] = Math.min(ATTR_MAX, Math.max(ATTR_MIN, taban.attrs[i] + Math.round((v * pay) / 1000)));
        return n;
      };
      let limit = g.pa;
      if (paArtisi > 0) limit = g.pa + Math.min(paArtisi, Math.max(0, hesaplaCA(E, at(1000), g.posFam) - g.pa));
      let pay = 1000;
      let sonra = at(pay);
      if (hesaplaCA(E, sonra, g.posFam) > limit) {
        let lo = 0;
        let hi = 1000;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (hesaplaCA(E, at(mid), g.posFam) <= limit) lo = mid; else hi = mid; }
        pay = lo;
        sonra = at(pay);
      }
      return pay === 0 ? taban.ca : hesaplaCA(E, sonra, g.posFam);
    };
  };
  for (const [anahtar, kayit] of Object.entries(ayar.kulupler ?? {})) {
    const k = liste.find((x) => x.anahtar === anahtar);
    const girdi = { anahtar, ad: k?.kulup?.name ?? null, gosterimAd: k ? isimC.kulup(k.ulke, k.kulup.name) : null, hedefCA: kayit.hedefCA ?? null, oyuncu: (kayit.oyuncular ?? []).length, eksikOyuncu: 0, kip: {} };
    for (const [kip] of KATMAN_KIPLERI) {
      if (!sonuc.katmanlar[kip].var) { girdi.kip[kip] = null; continue; }
      const olcum = [];
      for (const h of kayit.oyuncular ?? []) {
        const o = oyuncuHaritasi.get(h);
        const a = ayar.oyuncular?.[h];
        if (!o?.game || !a) { if (kip === 'baslangic') girdi.eksikOyuncu += 1; continue; }
        const taban = kalibreEt(E, o, katmanlar[kip]);
        const caSonra = uygula(o, a.artis, a.paArtisi ?? 0)(taban);
        // O TARİHTE bu kulüpte mi: başlangıçta oyun kulübü; güncel kipte katmanın kadro kaydı (başka kulüp ya da oyun dışı → değil; kayıt yoksa başlangıç kulübü).
        let kulupte = o.game.clubId === k?.kulup?.id;
        if (kip === 'guncel') {
          const rec = kadroKaydi(katmanlar[kip], o.key);
          if (rec && Object.prototype.hasOwnProperty.call(rec, 'kulup')) kulupte = typeof rec.kulup === 'string' && rec.kulup === anahtar;
        }
        olcum.push({ kulupte, kazanc: caSonra - taban.ca });
      }
      const m = ayarOlcumu(olcum);
      // `onbirOrtalama` ESKİDEN tüm ayarlı oyuncuların kazancı ÷ 11'di (yanlış "ilk 11" etiketi); artık KULÜPTE olan ayarlı oyuncuların kazancı ÷ 11'dir (kulupte*/baskaKulupte* alanlarıyla birlikte).
      girdi.kip[kip] = { toplamKazanc: m.tumKazanc, tumOnbirOrtalama: m.tumOnbirOrtalama, onbirOrtalama: m.kulupteOnbirOrtalama, uygulanan: m.ayarliOyuncu, kulupteOyuncu: m.kulupteOyuncu, kulupteKazanc: m.kulupteKazanc, baskaKulupteOyuncu: m.baskaKulupteOyuncu, baskaKulupteKazanc: m.baskaKulupteKazanc };
    }
    sonuc.kulupler.push(girdi);
  }
  return sonuc;
}

// ---- adımlar ----------------------------------------------------------------------------------------------------------------------------------

/**
 * Yeniden üretim adımları (§8g sırası: 7 → 16 → 17 → 9 → 14 → 18, ardından raporlar). Hepsi SORGUSUZ komuttur.
 * `kritik: false` olan adımların başarısızlığı güncellemeyi durdurmaz (yalnız bilgi/plan çıktısı).
 */
export const ADIMLAR = [
  { id: 'durum', menu: 6, ad: 'Kota ve ilerleme durumu (yalnız okuma)', komut: ['status'], kritik: false },
  { id: 'eslestir', menu: 7, ad: 'Oyuncu eşleştirme', komut: ['match'] },
  { id: 'reyting', menu: 7, ad: 'Reyting hesabı (başlangıç ve güncel kadro)', komut: ['rate'] },
  { id: 'ayrilis-baslangic', menu: 16, ad: 'Ayrılış/geliş kaynak denetimi (başlangıç)', komut: ['ayrilis-denetim'] },
  { id: 'ayrilis-guncel', menu: 16, ad: 'Ayrılış/geliş kaynak denetimi (güncel)', komut: ['ayrilis-denetim', '--kip', 'guncel'] },
  { id: 'dusuk-baslangic', menu: 17, ad: 'Düşük dakika denetimi (başlangıç)', komut: ['dusuk-dakika'] },
  { id: 'dusuk-guncel', menu: 17, ad: 'Düşük dakika denetimi (güncel)', komut: ['dusuk-dakika', '--kip', 'guncel'] },
  { id: 'katman', menu: 9, ad: 'Kalibrasyon katmanları (başlangıç ve güncel)', komut: ['import'] },
  { id: 'isim', menu: 9, ad: 'Gerçek isim paketi', komut: ['isim'] },
  { id: 'ayar', menu: 14, ad: 'Kulüp editör ayarı: etki doğrulaması (ayar dosyası DEĞİŞTİRİLMEZ)', ic: 'ayar' },
  { id: 'ca-pa', menu: 18, ad: 'CA/PA dağılım denetimi', komut: ['ca-pa-dagilim'] },
  { id: 'ca-dokum', menu: 7, ad: 'CA değişimi dökümü', komut: ['ca-dokum'] },
  { id: 'deger', menu: 7, ad: 'Piyasa değeri ve maaş denetimi', komut: ['deger-denetim'] },
  { id: 'mukerrer', menu: 7, ad: 'Mükerrer istatistik denetimi', komut: ['mukerrer'] },
  { id: 'doluluk', menu: 7, ad: 'İstatistik doluluk ölçümü', komut: ['doluluk'] },
  { id: 'pilot-baslangic', menu: 19, ad: 'Pilot raporu (başlangıç)', komut: ['pilot-rapor'] },
  { id: 'pilot-guncel', menu: 19, ad: 'Pilot raporu (güncel)', komut: ['pilot-rapor', '--kip', 'guncel'] },
  { id: 'karsilastir-baslangic', menu: 8, ad: 'Eski/yeni özellik karşılaştırması (başlangıç)', komut: ['karsilastir'] },
  { id: 'karsilastir-guncel', menu: 8, ad: 'Eski/yeni özellik karşılaştırması (güncel)', komut: ['karsilastir', '--kip', 'guncel'] },
  { id: 'kulup-inceleme', menu: 12, ad: 'Çözülmemiş kulüp inceleme dosyası', komut: ['kulup-inceleme'], kosul: 'karar-dosyasi-yok', kritik: false },
  { id: 'plan-isim', menu: 9, ad: 'Ek sorgu gerektiren isim eksikleri (YALNIZ PLAN; çalıştırılmaz)', komut: ['plan', '--isim'], kritik: false, onayBekleyen: true },
  { id: 'plan-kimlik', menu: 2, ad: 'Ek sorgu gerektiren kulüp eşleşmesi eksikleri (YALNIZ PLAN; çalıştırılmaz)', komut: ['plan', '--kimlik'], kritik: false, onayBekleyen: true },
  // V8.2: en sonda tanı paketi (tek ZIP; anahtar ve ham API yanıtı girmez). Alt süreçte anahtar yoktur; anahtar değeriyle ek tarama TANI.cmd'dedir.
  { id: 'tani', menu: 21, ad: 'Tanı paketi (tek ZIP: veri-yerel/tani; anahtar ve ham yanıt yok)', komut: ['tani'], kritik: false },
];

/** Alt süreç ortamı: API anahtarı ÇIKARILIR, sorgusuz koruma açılır, taban adres geçersiz bir adrese çevrilir (ikinci savunma), veri klasörleri kök'e sabitlenir. */
export function altOrtam(kok, env = process.env) {
  const e = { ...env };
  for (const k of Object.keys(e)) if (/^API_FOOTBALL_KEY$/i.test(k) || /apikey|api_key/i.test(k)) delete e[k];
  e[SORGUSUZ_ORTAM] = '1';
  e.API_FOOTBALL_BASE = 'http://127.0.0.1:9/';
  e.API_FOOTBALL_DIR = join(kok, ...VERI_KLASORU.split('/'));
  e.API_FOOTBALL_YEREL = join(kok, 'veri-yerel', 'kalibrasyon');
  e.API_FOOTBALL_ISIM = join(kok, 'veri-yerel', 'isimler');
  delete e.API_FOOTBALL_HOCA_KIPI; // güncelleme kullanıcının KAYITLI hoca kipi tercihini kullanır; ortamdaki geçici seçim ne uygulanır ne tercih dosyasına yazılır
  return e;
}

/** `cli.mjs <komut…>` alt sürecini çalıştırır (anahtarsız, sorgusuz, stdin kapalı). @returns {Promise<{kod:number, cikti:string}>} */
export function cliCalistir({ kok, komut, env = process.env, canliYaz = null }) {
  return new Promise((coz) => {
    const cli = join(kok, ...ARAC_KLASORU.split('/'), 'cli.mjs');
    const cocuk = spawn(process.execPath, [cli, ...komut], { cwd: kok, env: altOrtam(kok, env), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let cikti = '';
    const al = (b) => { const m = b.toString('utf8'); cikti += m; if (canliYaz) canliYaz(m); };
    cocuk.stdout.on('data', al);
    cocuk.stderr.on('data', al);
    cocuk.on('error', (h) => { cikti += `\nSüreç başlatılamadı: ${h.message}\n`; coz({ kod: 127, cikti }); });
    cocuk.on('close', (k) => coz({ kod: k ?? 1, cikti }));
  });
}

/** Log metninden olası anahtar değerini siler (savunma; alt süreç anahtarsızdır). */
export function logTemizle(metin, env = process.env) {
  let m = String(metin);
  const k = env.API_FOOTBALL_KEY;
  if (typeof k === 'string' && k.length >= 8) m = m.split(k).join('***');
  return m;
}

const sonSatirlar = (m, n = 8) => String(m).split(/\r?\n/).map((s) => s.trimEnd()).filter((s) => s !== '').slice(-n);

// ---- güncelleme ana akışı ---------------------------------------------------------------------------------------------------------------------

/**
 * Güncellemeyi yürütür. Bağımlılıklar test için enjekte edilebilir: `adimCalistir({id, komut}) → {kod, cikti}` ve `kontrolYaz(model) → {dosya}`.
 * @returns {Promise<{basari:boolean, model:object, kod:number}>}
 */
export async function guncelle({
  yeniKok, kok, simdi = () => Date.now(), env = process.env, log = console.log, adimCalistir = null, adimlar = ADIMLAR, kontrolYaz = null, ac = null,
}) {
  const baslangic = simdi();
  const damga = zamanDamgasi(baslangic);
  const logKlasoru = join(kok, ...GUNCELLEME_KLASORU.split('/'), damga);
  mkdirSync(logKlasoru, { recursive: true });
  const genelLog = join(logKlasoru, '00-genel.log');
  const yaz = (m) => { log(m); try { appendFileSync(genelLog, `${logTemizle(m, env)}\n`); } catch { /* log yazılamadı */ } };
  const calis = adimCalistir ?? (async ({ komut }) => cliCalistir({ kok, komut, env }));
  yaz(`${SURUM_ETIKET} güncellemesi: ${kok}`);
  yaz(`Yeni araç klasörü: ${yeniKok}`);
  yaz('Bu çalışma SORGUSUZDUR: API anahtarı kullanılmaz, hiçbir API sorgusu gönderilmez. Ek sorgu gerektiren eksikler yalnız listelenir.');

  const model = {
    tur: 'guncelleme', surum: SURUM, surumEtiket: SURUM_ETIKET, tarih: new Date(baslangic).toISOString(), kok, yeniKok, logKlasoru: posix(relative(kok, logKlasoru)),
    sonuc: 'kaldi', adimlar: [], korunan: null, ayarEtkisi: { once: null, sonra: null }, yedek: null, kurulum: null, hata: null, onayBekleyen: [],
    oncekiSurum: jsonOku(join(kok, 'package.json'), null)?.version ?? null, yeniSurum: jsonOku(join(yeniKok, 'package.json'), null)?.version ?? null,
  };
  const bitir = async (basari, hata = null) => {
    model.sonuc = basari ? 'gecti' : 'kaldi';
    model.hata = hata;
    model.bitis = new Date(simdi()).toISOString();
    try { model.sonrakiDurum = durumOzeti(kok); } catch (h) { model.sonrakiDurum = null; model.hata ??= `Son durum okunamadı: ${h.message}`; }
    model.korunan = korunanKarsilastir(model.oncekiDurum, model.sonrakiDurum);
    try { model.hocaKipi = { once: model.hocaKipiOnce ?? null, sonra: hocaKipiDurumu(kok) }; } catch { model.hocaKipi = null; }
    if (model.hocaKipi?.sonra) { const h = model.hocaKipi.sonra; yaz(`Hoca kipleri: başlangıç paketi ${h.baslangic ?? '—'} hoca, güncel paketi ${h.guncel ?? '—'} hoca; etkin kip: ${h.etkin === 'guncel' ? 'güncel' : h.etkin === 'baslangic' ? 'başlangıç' : '—'}; kayıtlı tercih: ${h.tercih ? (h.tercih === 'guncel' ? 'güncel' : 'başlangıç') : 'yok (varsayılan başlangıç)'} (güncelleme tercihi DEĞİŞTİRMEZ).`); if (!h.tercih) yaz('  Kalıcı hoca kipi seçmek için menü 9: B (başlangıç) ya da G (güncel) bir kez seçin; sonraki güncellemeler bu seçimi korur.'); }
    if (model.korunan && !model.korunan.hepsiEsit && basari) { model.sonuc = 'kaldi'; model.hata = 'Korunması gereken bir dosya değişti (kontrol ekranına bakın).'; }
    if (kontrolYaz) {
      try { model.kontrol = await kontrolYaz(model); } catch (h) { yaz(`Kontrol ekranı yazılamadı: ${h.message}`); }
    }
    try { atomikYaz(join(logKlasoru, 'ozet.json'), logTemizle(JSON.stringify({ ...model, yedek: model.yedek ? { ...model.yedek, nesne: undefined } : null }, null, 1), env)); } catch { /* yazılamadı */ }
    if (model.yedek?.nesne) { try { yedegeSonraYaz({ kok, yedek: model.yedek.nesne }); } catch (h) { yaz(`Yedek bilgisi güncellenemedi: ${h.message}`); } }
    if (model.kontrol?.dosya && ac) { try { ac(model.kontrol.dosya); } catch (h) { yaz(`Tarayıcı açılamadı: ${h.message} (dosya: ${model.kontrol.dosya})`); } }
    return { basari: model.sonuc === 'gecti', model, kod: model.sonuc === 'gecti' ? 0 : 1 };
  };

  // 0) Önceki durum + önceki etki
  yaz('Önceki durum kaydediliyor (kulüp eşleşmesi, kota/ilerleme, ham veri özeti) …');
  model.oncekiDurum = durumOzeti(kok);
  try { model.hocaKipiOnce = hocaKipiDurumu(kok); } catch { model.hocaKipiOnce = null; }
  yaz(`  kulüp eşleşmesi: ${model.oncekiDurum.kimlik.dogrulandi}/${model.oncekiDurum.kimlik.toplam}; ham veri: ${model.oncekiDurum.ham.adet} dosya, ${(model.oncekiDurum.ham.boyut / 1048576).toFixed(1)} MB`);
  try { model.ayarEtkisi.once = await ayarEtkisi({ kok }); } catch (h) { model.ayarEtkisi.once = { var: true, hata: String(h.message) }; }

  // 1) Yedek
  let yedek;
  try {
    yaz('Yedek alınıyor …');
    yedek = yedekAl({ kok, simdi: simdi(), log: yaz });
    model.yedek = { ad: yedek.ad, yol: yedek.yol, dosyaSayisi: yedek.manifest.dosyaSayisi, boyut: yedek.manifest.boyut, nesne: yedek };
  } catch (h) {
    yaz(`YEDEK ALINAMADI: ${h.message}`);
    return bitir(false, `Yedek alınamadı: ${h.message}. Hiçbir dosya değiştirilmedi.`);
  }

  // 2) Kurulum
  try {
    yaz('Yeni araç dosyaları kuruluyor …');
    model.kurulum = kur({ yeniKok, kok, log: yaz });
  } catch (h) {
    yaz(`KURULUM BAŞARISIZ: ${h.message}`);
    yaz(`Geri almak için GERI-AL.cmd çalıştırın (yedek: ${yedek.ad}).`);
    return bitir(false, `Kurulum başarısız: ${h.message}`);
  }

  // 3) Yeniden üretim
  let durdu = false;
  const toplam = adimlar.length;
  for (const [i, a] of adimlar.entries()) {
    const kayit = { id: a.id, menu: a.menu ?? null, ad: a.ad, durum: 'atlandi', sureMs: 0, kod: null, ozet: [], logDosyasi: null, onayBekleyen: a.onayBekleyen === true };
    model.adimlar.push(kayit);
    const onek = `[${i + 1}/${toplam}] Menü ${a.menu ?? '-'}: ${a.ad}`;
    if (durdu) { kayit.ozet = ['Önceki adım başarısız olduğu için çalıştırılmadı.']; continue; }
    if (a.kosul === 'karar-dosyasi-yok' && existsSync(join(kok, ...VERI_KLASORU.split('/'), 'kulup-inceleme.csv'))) {
      kayit.ozet = ['Doldurulmuş/mevcut karar dosyası (kulup-inceleme.csv) var; ezilmemesi için yeniden üretilmedi.'];
      yaz(`${onek} … ATLANDI (karar dosyası korunuyor)`);
      continue;
    }
    yaz(`${onek} …`);
    const t0 = simdi();
    let kod = 0;
    let cikti;
    try {
      if (a.ic === 'ayar') {
        const e = await ayarEtkisi({ kok });
        model.ayarEtkisi.sonra = e;
        cikti = ayarMetni(model.ayarEtkisi);
        if (e.hata) { kod = 1; cikti += `\nHata: ${e.hata}`; }
      } else {
        const r = await calis({ id: a.id, komut: a.komut });
        kod = r.kod;
        cikti = r.cikti;
      }
    } catch (h) { kod = 1; cikti = `Hata: ${h?.message ?? h}`; }
    kayit.sureMs = simdi() - t0;
    kayit.kod = kod;
    cikti = logTemizle(cikti, env);
    kayit.ozet = sonSatirlar(cikti);
    const logAd = `${String(i + 1).padStart(2, '0')}-${a.id}.log`;
    try { writeFileSync(join(logKlasoru, logAd), cikti); kayit.logDosyasi = `${model.logKlasoru}/${logAd}`; } catch { /* log yazılamadı */ }
    if (a.onayBekleyen) kayit.plan = String(cikti).split(/\r?\n/).map((s) => s.trimEnd()).filter((s) => s !== '');
    if (kod === 0) { kayit.durum = a.onayBekleyen ? 'onay-bekliyor' : 'gecti'; yaz(`    → ${a.onayBekleyen ? 'ONAY BEKLİYOR (yalnız plan; çalıştırılmadı)' : 'GEÇTİ'} (${(kayit.sureMs / 1000).toFixed(1)} sn)`); }
    else if (a.kritik === false) { kayit.durum = 'uyari'; yaz(`    → UYARI (çıkış kodu ${kod}; güncelleme sürüyor)`); }
    else {
      kayit.durum = 'kaldi';
      durdu = true;
      yaz(`    → KALDI (çıkış kodu ${kod})`);
      for (const s of sonSatirlar(cikti, 12)) yaz(`    ${s}`);
    }
    if (a.onayBekleyen) model.onayBekleyen.push({ id: a.id, ad: a.ad, komut: `node scripts\\apifootball\\cli.mjs ${a.komut.join(' ')}`, satirlar: kayit.plan ?? [], kod });
  }
  const kalan = model.adimlar.find((x) => x.durum === 'kaldi');
  if (kalan) {
    yaz('');
    yaz(`GÜNCELLEME DURDU: "${kalan.ad}" başarısız oldu. Eski dosyalara dönmek için GERI-AL.cmd çalıştırın (yedek: ${yedek.ad}). Ham veriye dokunulmadı.`);
    return bitir(false, `"${kalan.ad}" başarısız oldu (çıkış kodu ${kalan.kod}).`);
  }
  return bitir(true);
}

/** Önce/sonra karşılaştırması (kontrol ekranının "Korunanlar" bölümü). */
export function korunanKarsilastir(once, sonra) {
  if (!once || !sonra) return null;
  const dosyalar = KORUNAN_DOSYALAR.map((d) => ({ rel: d.rel, etiket: d.etiket, once: once.dosyalar[d.rel], sonra: sonra.dosyalar[d.rel], var: once.dosyalar[d.rel] !== null || sonra.dosyalar[d.rel] !== null, yeni: once.dosyalar[d.rel] === null && sonra.dosyalar[d.rel] !== null, esit: once.dosyalar[d.rel] === null || once.dosyalar[d.rel] === sonra.dosyalar[d.rel] }));
  const kimlik = { once: once.kimlik, sonra: sonra.kimlik, esit: once.kimlik.dogrulandi === sonra.kimlik.dogrulandi && once.kimlik.toplam === sonra.kimlik.toplam };
  const ham = { once: once.ham, sonra: sonra.ham, esit: once.ham.adet === sonra.ham.adet && once.ham.boyut === sonra.ham.boyut && once.ham.iz === sonra.ham.iz };
  const kota = { once: once.kota, sonra: sonra.kota, esit: JSON.stringify(once.kota) === JSON.stringify(sonra.kota) };
  const ilerleme = { once: once.ilerleme, sonra: sonra.ilerleme, esit: JSON.stringify(once.ilerleme) === JSON.stringify(sonra.ilerleme) };
  return { dosyalar, kimlik, ham, kota, ilerleme, hepsiEsit: dosyalar.every((d) => d.esit) && kimlik.esit && ham.esit && kota.esit && ilerleme.esit };
}

const virgul = (n) => String(n).replace('.', ',');
/** Ayar etkisi metni (kulüp başına "kulüpteki ayarlı oyuncuların kazancı ÷ 11"; önce/sonra; başka kulüpteki ayarlı oyuncular ayrı satır). */
export function ayarMetni(etki) {
  const o = etki?.once;
  const s = etki?.sonra;
  if (!s?.var && !o?.var) return 'Editör ayarı (kulup-ayari.json) yok; doğrulanacak bir şey yok.';
  const satir = [];
  for (const k of (s?.kulupler ?? o?.kulupler ?? [])) {
    const k0 = o?.kulupler?.find((x) => x.anahtar === k.anahtar);
    for (const kip of ['baslangic', 'guncel']) {
      const a = k0?.kip?.[kip];
      const b = k.kip?.[kip];
      if (!a && !b) continue;
      const fark = a && b ? (Math.abs(a.onbirOrtalama - b.onbirOrtalama) < 0.005 ? 'DEĞİŞMEDİ' : 'DEĞİŞTİ') : '—';
      const ay = (x) => (x ? `+${virgul(x.onbirOrtalama)}${typeof x.kulupteOyuncu === 'number' ? ` (kulüpte ${x.kulupteOyuncu} ayarlı oyuncu, kazanç +${x.kulupteKazanc})` : ''}` : '—');
      satir.push(`${k.gosterimAd ?? k.ad ?? k.anahtar} [${kip}]: önce ${ay(a)} → sonra ${ay(b)} CA (kulüpteki ayarlı oyuncuların kazancı ÷ 11; ilk 11 farkı DEĞİL) ${fark}`);
      if (b && typeof b.baskaKulupteOyuncu === 'number' && b.baskaKulupteOyuncu > 0) satir.push(`  ayrı satır: ${k.gosterimAd ?? k.ad ?? k.anahtar} [${kip}] başka kulüpte olan ayarlı oyuncu ${b.baskaKulupteOyuncu} (kazanç +${b.baskaKulupteKazanc}; bu kulübün gücüne katkı sayılmaz)`);
    }
  }
  satir.push(`Ayar dosyası değiştirilmedi (SHA-256 ${String(s?.sha256 ?? o?.sha256 ?? '').slice(0, 12)}).`);
  return satir.join('\n');
}

// ---- geri alma --------------------------------------------------------------------------------------------------------------------------------

/** Geri alma sırasında silinmeyen/ezilmeyen betikler (çalışan cmd/ps1 dosyaları kendi altından silinmesin). */
const CALISAN_BETIKLER = new Set(['guncelle.cmd', 'geri-al.cmd', 'guncelle.ps1', 'geri-al.ps1']);

/**
 * Yedeği geri yükler. Ham veriye DOKUNMAZ (doğrulanır). Kurallar:
 *  - yedekteki dosya bugün farklıysa geri yazılır; ANCAK güncellemeden SONRA başka bir şey tarafından değiştirilmişse (yedek-bilgi `sonra` kaydından farklı) `zorla` olmadıkça ezilmez (ilerleme/karar kaybı olmasın);
 *  - güncelleme TARAFINDAN oluşturulmuş yeni dosyalar (yedekte yok, `sonra` kaydında var ve hâlâ aynı) kaldırılır; sonradan değişmişse bırakılır;
 *  - `sonra` kaydı yoksa (güncelleme yarıda kesildi) yedekteki bütün dosyalar geri yazılır ve araç klasöründeki yedekte olmayan dosyalar kaldırılır.
 * @returns {{geriYazilan:string[], silinen:string[], korunan:{rel:string,neden:string}[], dogrulanan:number, bozuk:string[], ham:{once:object,sonra:object,esit:boolean}}}
 */
export function geriAl({ kok, yedek, zorla = false, log = () => {} }) {
  const m = yedek.manifest ?? jsonOku(join(yedek.yol, YEDEK_BILGI), null);
  if (m?.tur !== 'guncelleme-yedegi') throw new Error('Bu klasör bir güncelleme yedeği değil.');
  const hamOnce = hamOzeti(kok);
  const sonraHarita = m.sonra ? new Map(m.sonra.map((x) => [x.rel, x.sha256])) : null;
  const bugun = kapsamOzeti(kok);
  const yedekteki = new Set(m.dosyalar.map((d) => d.rel));
  const s = { geriYazilan: [], silinen: [], korunan: [], dogrulanan: 0, bozuk: [] };
  for (const d of m.dosyalar) {
    const simdiki = bugun.get(d.rel)?.sha256 ?? null;
    if (simdiki === d.sha256) continue;
    if (sonraHarita && !zorla && simdiki !== null && sonraHarita.get(d.rel) !== simdiki) { s.korunan.push({ rel: d.rel, neden: 'güncellemeden sonra değiştirilmiş; ezilmedi (--zorla ile ezilir)' }); continue; }
    if (CALISAN_BETIKLER.has(d.rel.split('/').pop().toLowerCase()) && simdiki !== null) { s.korunan.push({ rel: d.rel, neden: 'çalışan güncelleme/geri alma betiği; ezilmedi' }); continue; }
    const kaynak = join(yedek.yol, 'dosyalar', ...d.rel.split('/'));
    if (!existsSync(kaynak)) { s.bozuk.push(d.rel); continue; }
    mkdirSync(dirname(join(kok, ...d.rel.split('/'))), { recursive: true });
    copyFileSync(kaynak, join(kok, ...d.rel.split('/')));
    s.geriYazilan.push(d.rel);
  }
  for (const [rel, v] of bugun) {
    if (yedekteki.has(rel)) continue;
    if (CALISAN_BETIKLER.has(rel.split('/').pop().toLowerCase())) { s.korunan.push({ rel, neden: 'çalışan güncelleme/geri alma betiği; bırakıldı (zararsız)' }); continue; }
    const aracMi = rel === ARAC_KLASORU || rel.startsWith(`${ARAC_KLASORU}/`);
    const olusturduk = sonraHarita ? sonraHarita.get(rel) === v.sha256 : aracMi;
    if (!olusturduk) { if (sonraHarita) s.korunan.push({ rel, neden: 'yedekte yok ve sonradan değişmiş; bırakıldı' }); continue; }
    rmSync(join(kok, ...rel.split('/')), { force: true });
    s.silinen.push(rel);
  }
  const sonra = kapsamOzeti(kok);
  s.dogrulanan = 0;
  for (const d of m.dosyalar) {
    if (s.korunan.some((k) => k.rel === d.rel)) continue;
    if (sonra.get(d.rel)?.sha256 === d.sha256) s.dogrulanan += 1;
    else if (!s.bozuk.includes(d.rel)) s.bozuk.push(d.rel);
  }
  const hamSonra = hamOzeti(kok);
  s.ham = { once: hamOnce, sonra: hamSonra, esit: hamOnce.adet === hamSonra.adet && hamOnce.boyut === hamSonra.boyut && hamOnce.iz === hamSonra.iz, yedekteki: m.ham ?? null };
  log(`Geri alma: ${s.geriYazilan.length} dosya geri yazıldı, ${s.silinen.length} yeni dosya kaldırıldı, ${s.korunan.length} dosya bırakıldı, ${s.bozuk.length} sorun.`);
  return s;
}

// ---- komut satırı -----------------------------------------------------------------------------------------------------------------------------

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

/** Windows'ta dosyayı varsayılan uygulamayla (tarayıcı) açar; başka sistemde yalnız `--ac` verilmişse. */
export function dosyaAc(dosya) {
  const [komut, args] = process.platform === 'win32' ? ['explorer.exe', [dosya]] : process.platform === 'darwin' ? ['open', [dosya]] : ['xdg-open', [dosya]];
  const c = spawn(komut, args, { detached: true, stdio: 'ignore' });
  c.on('error', () => {});
  c.unref();
}

/**
 * `cli.mjs guncelle|geri-al` giriş noktası. `bag` yalnız test içindir (soru, log, kokler, adimCalistir, ac).
 * @returns {Promise<number>} çıkış kodu (0 başarı, 1 başarısız, 2 iptal/klasör yok)
 */
export async function komutSatiri(komut, argv, bag = {}) {
  const o = bayrakAyir(argv);
  const log = bag.log ?? console.log;
  const yeniKok = resolve(typeof o.yeni === 'string' ? o.yeni : bag.yeniKok ?? join(ARAC, '..', '..'));
  const ekstra = typeof o.ara === 'string' ? o.ara.split(';').map((x) => x.trim()).filter(Boolean) : [];
  const kokler = bag.kokler ?? aramaKokleri({ ekstra });
  const soru = bag.soru ?? terminalSoru();
  const evet = o.evet === true;
  const acFn = bag.ac ?? (o.acma === true ? null : (process.platform === 'win32' || o.ac === true ? dosyaAc : null));

  if (komut === 'guncelle') {
    let kok = typeof o.eski === 'string' ? resolve(o.eski) : null;
    if (kok && !adayMi(kok)) { log(`"${kok}" bir V8 araç klasörü gibi görünmüyor.`); return 2; }
    if (!kok) {
      kok = await eskiSec({ adaylar: eskiAdaylar({ yeniKok, kokler }), soru, log, evet });
      if (!kok) { log('Güncellenecek klasör seçilmedi; hiçbir şey değiştirilmedi.'); return 2; }
    }
    if (!evet) {
      log('');
      log(`Güncellenecek klasör: ${kok}`);
      log('Yapılacaklar: önce yedek alınır (ham veri yerinde kalır), araç dosyaları kurulur, sonra sorgusuz raporlar yeniden üretilir. API sorgusu GÖNDERİLMEZ.');
      if (!evetMi(await soru('Başlansın mı? (E/H): '))) { log('İptal edildi; hiçbir şey değiştirilmedi. Başka bir klasör için: GUNCELLE.cmd -Eski "<klasör yolu>"'); return 2; }
    }
    const { kontrolEkraniYaz } = await import('./kontrol-ekrani.mjs');
    const r = await guncelle({ yeniKok, kok, log, adimCalistir: bag.adimCalistir ?? null, kontrolYaz: (model) => kontrolEkraniYaz({ kok, model }), ac: acFn, ...(bag.simdi ? { simdi: bag.simdi } : {}), ...(bag.adimlar ? { adimlar: bag.adimlar } : {}) });
    log('');
    log(r.basari ? `GÜNCELLEME TAMAM (${SURUM_ETIKET}). Kontrol ekranı: ${r.model.kontrol?.dosya ?? '(yazılamadı)'}` : `GÜNCELLEME BAŞARISIZ: ${r.model.hata ?? ''} Kontrol ekranı: ${r.model.kontrol?.dosya ?? '(yazılamadı)'} — eski dosyalara dönmek için GERI-AL.cmd çalıştırın.`);
    return r.kod;
  }

  if (komut === 'geri-al') {
    const yedekli = (d) => dizinMi(d) && yedekleriListele(d).length > 0;
    let kok = typeof o.eski === 'string' ? resolve(o.eski) : null;
    if (!kok && yedekli(yeniKok)) kok = yeniKok;
    if (!kok) kok = await eskiSec({ adaylar: eskiAdaylar({ yeniKok, kokler }).filter((a) => yedekli(a.yol)), soru, log, evet, uygunMu: yedekli, aciklama: 'geri alınacak V8 klasörü' });
    if (!kok) { log('Yedeği olan bir V8 klasörü seçilmedi; hiçbir şey değiştirilmedi.'); return 2; }
    const yedekler = yedekleriListele(kok);
    if (yedekler.length === 0) { log(`Bu klasörde güncelleme yedeği yok: ${kok}`); return 2; }
    let yedek = typeof o.yedek === 'string' ? yedekler.find((y) => y.ad === o.yedek || y.ad === `${YEDEK_ONEK}${o.yedek}`) : yedekler[0];
    if (!yedek) { log(`Yedek bulunamadı: ${o.yedek}. Mevcut yedekler: ${yedekler.map((y) => y.ad).join(', ')}`); return 2; }
    if (typeof o.yedek !== 'string' && yedekler.length > 1 && !evet) {
      log('Yedekler (en yenisi önerilir):');
      yedekler.forEach((y, i) => log(`  ${i + 1}  ${y.ad}   [${y.manifest.dosyaSayisi} dosya, ${tarihYaz(Date.parse(y.manifest.zaman))}${i === 0 ? '; ÖNERİLEN' : ''}]`));
      const c = String(await soru('Numara (Enter = 1): ') ?? '').trim();
      const n = c === '' ? 1 : Number(c);
      if (!Number.isInteger(n) || n < 1 || n > yedekler.length) { log('Geçersiz numara; iptal edildi.'); return 2; }
      yedek = yedekler[n - 1];
    }
    log(`Geri yüklenecek yedek: ${yedek.yol} (${yedek.manifest.dosyaSayisi} dosya, ${tarihYaz(Date.parse(yedek.manifest.zaman))})`);
    if (!evet && !evetMi(await soru('Bu yedeğe dönülsün mü? Araç dosyaları ve yerel raporlar yedekteki hâline gelir; ham veri DEĞİŞMEZ. (E/H): '))) { log('İptal edildi; hiçbir şey değiştirilmedi.'); return 2; }
    const { geriAlEkraniYaz } = await import('./kontrol-ekrani.mjs'); // geri almadan ÖNCE yüklenir (araç dosyaları geri yazılınca kaybolabilir)
    const s = geriAl({ kok, yedek, zorla: o.zorla === true, log });
    const ek = geriAlEkraniYaz({ kok, yedek, sonuc: s });
    const logYolu = join(kok, ...GUNCELLEME_KLASORU.split('/'), `geri-al-${zamanDamgasi(Date.now())}.log`);
    try { mkdirSync(dirname(logYolu), { recursive: true }); writeFileSync(logYolu, JSON.stringify({ yedek: yedek.ad, ...s }, null, 1)); } catch { /* yazılamadı */ }
    const sorun = s.bozuk.length > 0 || !s.ham.esit;
    log(sorun ? `GERİ ALMA TAMAMLANDI AMA SORUN VAR: ${s.bozuk.length} dosya doğrulanamadı${s.ham.esit ? '' : ', ham veri özeti değişmiş'}. Ayrıntı: ${ek.dosya}` : `GERİ ALMA TAMAM: ${s.geriYazilan.length} dosya geri yazıldı, ${s.silinen.length} yeni dosya kaldırıldı, ham veri aynı (${s.ham.sonra.adet} dosya). Kontrol: ${ek.dosya}`);
    if (acFn) { try { acFn(ek.dosya); } catch { /* açılamadı */ } }
    return sorun ? 1 : 0;
  }
  log(`Bilinmeyen komut: ${komut}`);
  return 1;
}

