// BETA dağıtım paketi (ZIP) üretimi:  node scripts/beta/paketle.mjs <cikti.zip> <oyun-paketi.json>
// Önkoşul: `npm run build:beta` (dist-beta/). Kök klasör `teknik-direktor-beta/`: BASLAT.cmd, OKU-BENI.txt, beta/ (sunucu+hazırlık+başlatıcı), oyun/ (= dist-beta), arac/ (veri aracı ZIP içeriği).
// SIZINTI KAPISI: gerçek veri / isim paketi / API anahtarı / ham API yanıtı paketten geçemez; bulunursa üretim REDDEDİLİR. Yalnız Node yerleşikleri.

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipHazirla, zipOku, zipYaz } from '../apifootball/zip-yap.mjs';

const BU = dirname(fileURLToPath(import.meta.url));
const DEPO = resolve(BU, '..', '..');
export const KOK_KLASOR = 'teknik-direktor-beta';
export const ZIP_ADI = 'teknik-direktor-beta-v1.zip';
const BETA_DOSYALARI = ['sunucu.mjs', 'hazirla.mjs', 'baslat.mjs'];

const CRLF = (s) => s.replace(/\r?\n/g, '\r\n');

export const BASLAT_CMD = CRLF(`@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js bulunamadi. Oyunun acilmasi icin Node.js 20 ya da ustu gerekli.
  echo Acilan sayfadan LTS surumunu kurun, sonra BASLAT.cmd dosyasina yeniden cift tiklayin.
  start "" https://nodejs.org/en/download
  echo.
  pause
  exit /b 1
)
node beta\\baslat.mjs %*
if errorlevel 1 (
  echo.
  echo Bir sorun olustu. Yukaridaki iletiyi okuyun. Gunluk dosyasi: beta\\baslat.log
  echo.
  pause
  exit /b 1
)
`);

export const OKU_BENI = CRLF(`TEKNIK DIREKTOR - BETA (Windows)

NE YAPAR
BASLAT.cmd dosyasina cift tiklayin: oyun bilgisayarinizda tarayicida acilir (adres http://127.0.0.1:47820/).
Bu pencereyi kapatinca oyun kapanir. Kayitlariniz TARAYICIDA saklanir (ayni tarayici, ayni adres); baska tarayicida ya da baska adreste gorunmez.

GEREKEN
Node.js 20 ya da ustu (nodejs.org, LTS). Baska hicbir sey kurmaniz gerekmez. Internet ya da API anahtari GEREKMEZ; hicbir sorgu gonderilmez.

ILK ACILIS
BASLAT.cmd veri klasorunuzu kendisi arar (Masaustu, Indirilenler, Belgeler ve yanindaki klasorler: "teknik-direktor-api-araci-v8..." gibi).
Ilk acilista veri hazirlanir; birkac dakika surebilir, pencereyi kapatmayin. Sonraki acilislar hizlidir.
Bulamazsa oyun KURGUSAL verilerle acilir. Klasoru kendiniz gostermek icin:
  BASLAT.cmd --veri "C:\\Users\\ADINIZ\\Downloads\\teknik-direktor-api-araci-v8"
Hazirligi yeniden yapmak icin: BASLAT.cmd --yeniden-hazirla

YEDEK VE GERI ALMA
Hazirliktan ONCE veri klasorunuzde yedek-<tarih> adli bir klasor olusur (indirilmis ham veriye dokunulmaz; yalniz kucuk durum dosyalari yedeklenir).
Bir sorun olursa arac klasorundeki GERI-AL.cmd dosyasina cift tiklayin: dosyalar yedege doner. Hazirlik raporu: <veri klasoru>\\veri-yerel\\raporlar\\beta-hazirlik.md

GERCEK / KURGUSAL ISIMLER
Oyunda Ayarlar bolumunden gercek isim paketini acip kapatabilirsiniz. Veri klasorunuzde paket yoksa kurgusal adlar kullanilir.
Gercek veri ve isim paketi bu ZIP'in icinde DEGILDIR; yalnizca sizin bilgisayarinizda kalir. Baskasiyla paylasmayin.

SORUN OLURSA
Su iki dosyayi gonderin (anahtar ve ad icermezler):
  beta\\baslat.log
  <veri klasoru>\\veri-yerel\\raporlar\\beta-hazirlik.md
Port 47820 baska bir programdaysa kayitlariniz korunsun diye port degistirilmez: o programi kapatip yeniden deneyin.
`);

// ---- sızıntı kapısı ---------------------------------------------------------------------------------------------------------------------------

const KOD_UZANTISI = new Set(['.mjs', '.js', '.cjs']);
const YASAK_AD = new Set(['kota.json', 'kimlik-tablosu.json']);
const MANIFEST_MI = (ad) => ad === 'manifest.json' || ad.toLowerCase().endsWith('.webmanifest');

/**
 * Paket dosyalarını denetler. @param {{ad:string, veri:Buffer}[]} dosyalar (ad: kök klasöre göre '/' ayraçlı)  @param {string[]} anahtarlar bilinen gizli değerler
 * @returns {string[]} ihlal listesi (boşsa temiz)
 */
export function sizintiKapisi(dosyalar, anahtarlar = []) {
  const ihlal = [];
  const gizli = anahtarlar.filter((a) => typeof a === 'string' && a.length >= 8);
  for (const { ad, veri } of dosyalar) {
    const parcalar = ad.split('/');
    const dosyaAdi = parcalar[parcalar.length - 1];
    const kucuk = dosyaAdi.toLowerCase();
    const uzanti = extname(kucuk);
    if (parcalar.slice(0, -1).some((p) => p.toLowerCase() === 'veri-yerel')) ihlal.push(`${ad}: veri-yerel/ klasörü pakete giremez`);
    if (parcalar.slice(0, -1).some((p) => p.toLowerCase() === 'ham')) ihlal.push(`${ad}: ham/ klasörü pakete giremez`);
    if (YASAK_AD.has(kucuk)) ihlal.push(`${ad}: ${kucuk} pakete giremez`);
    if (kucuk.endsWith('.dpapi')) ihlal.push(`${ad}: .dpapi dosyası pakete giremez`);
    if (kucuk === '.env' || kucuk.startsWith('.env.')) ihlal.push(`${ad}: .env dosyası pakete giremez`);
    if (/(isim-paketi|gercek-isimler)/.test(kucuk) && !KOD_UZANTISI.has(uzanti)) ihlal.push(`${ad}: isim paketi dosyası pakete giremez`);
    if (parcalar[0] === 'oyun' && uzanti === '.json' && !MANIFEST_MI(kucuk)) ihlal.push(`${ad}: oyun/ içinde yalnız manifest türü .json olabilir`);
    const metin = veri.toString('latin1');
    if (metin.includes('"parameters"') && metin.includes('"response"') && metin.includes('"paging"')) ihlal.push(`${ad}: API-Football ham yanıt imzası içeriyor`);
    for (const a of gizli) if (veri.includes(a)) ihlal.push(`${ad}: verilen bir anahtar değerini içeriyor`);
  }
  return ihlal;
}

// ---- yardımcılar ------------------------------------------------------------------------------------------------------------------------------

function gez(klasor, cikti = []) {
  for (const ad of readdirSync(klasor).sort()) {
    const p = join(klasor, ad);
    if (statSync(p).isDirectory()) gez(p, cikti);
    else cikti.push(p);
  }
  return cikti;
}

/** `zipHazirla` ile üretilen araç ZIP'inin içeriği (kök klasörsüz): [{ad, veri}]. */
export function aracDosyalari({ dokum, anahtarlar = [], aracKlasoru }) {
  const gecici = mkdtempSync(join(tmpdir(), 'td-beta-arac-'));
  try {
    const zipYolu = join(gecici, 'arac.zip');
    zipHazirla({ cikis: zipYolu, dokum, anahtarlar, ...(aracKlasoru ? { arac: aracKlasoru } : {}) });
    return zipOku(readFileSync(zipYolu));
  } finally {
    rmSync(gecici, { recursive: true, force: true });
  }
}

/**
 * Beta ZIP'ini üretir.
 * @returns {{cikis:string, dosyaSayisi:number, boyut:number, dosyalar:string[]}}
 */
export function betaPaketle({ cikis, dokum, oyunKlasoru = join(DEPO, 'dist-beta'), betaKlasoru = BU, anahtarlar = [], aracKlasoru = null }) {
  if (!cikis || !dokum) throw new Error('Kullanım: node scripts/beta/paketle.mjs <cikti.zip> <oyun-paketi.json>');
  const oyun = resolve(oyunKlasoru);
  let oyunVar = false;
  try { oyunVar = statSync(join(oyun, 'index.html')).isFile(); } catch { /* yok */ }
  if (!oyunVar) throw new Error(`Oyun derlemesi bulunamadı (${oyun}). Önce çalıştırın: npm run build:beta`);

  const dosyalar = [];
  const ekle = (ad, veri) => dosyalar.push({ ad: `${KOK_KLASOR}/${ad}`, veri: Buffer.isBuffer(veri) ? veri : Buffer.from(veri, 'utf8') });
  ekle('BASLAT.cmd', BASLAT_CMD);
  ekle('OKU-BENI.txt', OKU_BENI);
  for (const ad of BETA_DOSYALARI) ekle(`beta/${ad}`, readFileSync(join(betaKlasoru, ad)));
  for (const p of gez(oyun)) ekle(`oyun/${relative(oyun, p).split(sep).join('/')}`, readFileSync(p));
  for (const f of aracDosyalari({ dokum, anahtarlar, aracKlasoru })) ekle(`arac/${f.ad}`, f.veri);

  const ihlaller = sizintiKapisi(dosyalar.map((d) => ({ ad: d.ad.slice(KOK_KLASOR.length + 1), veri: d.veri })), anahtarlar);
  if (ihlaller.length > 0) throw new Error(`Paket üretimi REDDEDİLDİ (sızıntı kapısı):\n  ${ihlaller.join('\n  ')}`);

  const zip = zipYaz(dosyalar);
  mkdirSync(dirname(resolve(cikis)), { recursive: true });
  writeFileSync(cikis, zip);
  return { cikis: resolve(cikis), dosyaSayisi: dosyalar.length, boyut: zip.length, dosyalar: dosyalar.map((d) => d.ad) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [cikis, dokum] = process.argv.slice(2);
    const r = betaPaketle({ cikis, dokum, anahtarlar: [process.env.API_FOOTBALL_KEY] });
    console.log(`Beta paketi hazır: ${r.cikis} (${r.dosyaSayisi} dosya, ${(r.boyut / 1048576).toFixed(2)} MB). Gerçek veri, isim paketi ve anahtar İÇERMEZ (sızıntı kapısı geçti).`);
    for (const d of r.dosyalar.filter((x) => !x.includes('/oyun/') && !x.includes('/scripts/'))) console.log(`  ${d}`);
    console.log(`  … oyun/ ve arac/scripts/ altında ${r.dosyalar.filter((x) => x.includes('/oyun/') || x.includes('/scripts/')).length} dosya`);
  } catch (h) {
    console.error(`Hata: ${h.message}`);
    process.exitCode = 1;
  }
}
