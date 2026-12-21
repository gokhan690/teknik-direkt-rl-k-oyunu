// Teslim ZIP'i üretir (Node yerleşikleri; ek bağımlılık yok):  node scripts/apifootball/zip-yap.mjs <çıktı.zip> <oyun-paketi.json>
// V8.3: çıktı adı verilmezse `teknik-direktor-api-araci-v8.3.zip`; ZIP kökünde BASLAT.cmd + GUNCELLE.cmd (tek tıkla güncelleme) + GERI-AL.cmd + TANI.cmd (tek tıkla tanı paketi) bulunur.
// İçerik: scripts/apifootball/** (araç + Windows başlatıcı), en küçük package.json, OKU-BENI.txt, BASLAT.cmd, GUNCELLE.cmd, GERI-AL.cmd, TANI.cmd ve
// veri-ham/api-football/oyun-paketi.json (verilen dökümden). ASLA: anahtar, indirilmiş ham veri, kuyruk/ilerleme dosyaları, node_modules, testler.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const ARAC = dirname(fileURLToPath(import.meta.url));

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Sabit tarih (1980-01-01): aynı girdi → aynı ZIP. */
const DOS_ZAMAN = 0;
const DOS_TARIH = (0 << 9) | (1 << 5) | 1;

/** @param dosyalar {ad: string, veri: Buffer}[]  @returns Buffer */
export function zipYaz(dosyalar) {
  const parcalar = [];
  const merkez = [];
  let konum = 0;
  for (const { ad, veri } of dosyalar) {
    const adB = Buffer.from(ad, 'utf8');
    const sikis = deflateRawSync(veri, { level: 9 });
    const yontem = sikis.length < veri.length ? 8 : 0;
    const govde = yontem === 8 ? sikis : veri;
    const crc = crc32(veri);
    const yerel = Buffer.alloc(30);
    yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(0x0800, 6); yerel.writeUInt16LE(yontem, 8);
    yerel.writeUInt16LE(DOS_ZAMAN, 10); yerel.writeUInt16LE(DOS_TARIH, 12); yerel.writeUInt32LE(crc, 14);
    yerel.writeUInt32LE(govde.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(adB.length, 26); yerel.writeUInt16LE(0, 28);
    parcalar.push(yerel, adB, govde);
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0); m.writeUInt16LE(20, 4); m.writeUInt16LE(20, 6); m.writeUInt16LE(0x0800, 8); m.writeUInt16LE(yontem, 10);
    m.writeUInt16LE(DOS_ZAMAN, 12); m.writeUInt16LE(DOS_TARIH, 14); m.writeUInt32LE(crc, 16); m.writeUInt32LE(govde.length, 20); m.writeUInt32LE(veri.length, 24);
    m.writeUInt16LE(adB.length, 28); m.writeUInt32LE(konum, 42);
    merkez.push(m, adB);
    konum += yerel.length + adB.length + govde.length;
  }
  const merkezBoyut = merkez.reduce((t, b) => t + b.length, 0);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(dosyalar.length, 8); son.writeUInt16LE(dosyalar.length, 10);
  son.writeUInt32LE(merkezBoyut, 12); son.writeUInt32LE(konum, 16);
  return Buffer.concat([...parcalar, ...merkez, son]);
}

/** ZIP içindeki dosya adları ve içerikleri (test ve son denetim için; yalnız bu aracın ürettiği biçim). */
export function zipOku(tampon) {
  const son = tampon.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const adet = tampon.readUInt16LE(son + 10);
  let k = tampon.readUInt32LE(son + 16);
  const cikti = [];
  for (let i = 0; i < adet; i++) {
    const yontem = tampon.readUInt16LE(k + 10);
    const sikisBoy = tampon.readUInt32LE(k + 20);
    const adBoy = tampon.readUInt16LE(k + 28);
    const yerelKonum = tampon.readUInt32LE(k + 42);
    const ad = tampon.subarray(k + 46, k + 46 + adBoy).toString('utf8');
    const yAdBoy = tampon.readUInt16LE(yerelKonum + 26);
    const yEkBoy = tampon.readUInt16LE(yerelKonum + 28);
    const bas = yerelKonum + 30 + yAdBoy + yEkBoy;
    const ham = tampon.subarray(bas, bas + sikisBoy);
    cikti.push({ ad, veri: yontem === 8 ? inflateRawSync(ham) : Buffer.from(ham) });
    k += 46 + adBoy;
  }
  return cikti;
}

const ASCII_CMD = (s) => s.replace(/\r?\n/g, '\r\n');

export const BASLAT_CMD = ASCII_CMD(`@echo off
rem Teknik Direktor - API-Football veri araci. Cift tiklayin; menu acilir.
rem Anahtar bu dosyada YOKTUR; baslatici sorar.
cd /d "%~dp0"
call "scripts\\apifootball\\windows\\baslat.cmd" %*
`);

export const ZIP_ADI = 'teknik-direktor-api-araci-v8.3.zip';
export const PAKET_SURUMU = '8.3';

export const GUNCELLE_CMD = ASCII_CMD(`@echo off
rem Teknik Direktor V8.1 - TEK TIKLA GUNCELLEME. Cift tiklayin: mevcut V8 klasorunuzu bulur, yedekler, yeni dosyalari kurar, raporlari yeniden uretir.
rem API anahtari bu dosyada YOKTUR ve kullanilmaz; hicbir API sorgusu gonderilmez.
cd /d "%~dp0"
call "scripts\\apifootball\\windows\\GUNCELLE.cmd" %*
`);

export const GERI_AL_CMD = ASCII_CMD(`@echo off
rem Teknik Direktor V8.1 - GERI AL. Cift tiklayin: son guncellemenin yedegini geri yukler; ham veriye dokunmaz.
cd /d "%~dp0"
call "scripts\\apifootball\\windows\\GERI-AL.cmd" %*
`);

export const TANI_CMD = ASCII_CMD(`@echo off
rem Teknik Direktor V8.2 - TANI PAKETI. Cift tiklayin: tani ve denetim dosyalarini TEK ZIP'te toplar. Hicbir API sorgusu gonderilmez; anahtar ve ham veri ZIP'e girmez.
cd /d "%~dp0"
call "scripts\\apifootball\\windows\\TANI.cmd" %*
`);

export const OKU_BENI = `TEKNIK DIREKTOR - API-FOOTBALL VERI ARACI (Windows) - V8.3

1) Node.js 20 ya da ustu kurulu olmali (nodejs.org, LTS). Baska hicbir sey kurmaniz gerekmez (npm install YOK).
2) Bu ZIP'i bir klasore acin. Daha once kullandiysaniz ayni klasorun ustune acin: indirilmis veriler ve ilerleme (veri-ham klasoru) korunur.
3) BASLAT.cmd dosyasina cift tiklayin. Ilk seferde API anahtarinizi sorar (yazdiginiz gorunmez); isterseniz sifreli saklar.
4) Menude sirayla: 1 (baglanti testi) -> 2 (lig ve kulup dogrulama) -> 3 (dort kulupluk pilot; rapor kendiliginden acilir).
5) Pilot raporunu inceleyin. Begendiyseniz 4 (butun veritabani) icin ekrandaki onay ifadesini yazin; kota biterse ertesi gun 5 ile kaldigi yerden devam edin.

Guvenlik: gunluk en cok 7.000, dakikada en cok 180 sorgu; sorgular tek tek (paralel degil) gider; hata, aski ya da kota olursa arac kendiliginden durur.
Her islemden once tahmini sorgu sayisi ve sure gosterilir. Anahtar hicbir dosyaya, loga ya da rapora yazilmaz.
Indirilen veri yalnizca sizin bilgisayarinizda kalir; dagitim izni dogrulanana kadar oyuna gomulmez.

KOMUTLAR VE SORGU MALIYETI (komut satiri: node scripts\\apifootball\\cli.mjs <komut>; anahtar yalniz sorgu atan komutlarda gerekir):
  SORGUSUZ (maliyet 0; yalnizca diskteki veriyi okur, anahtar gerekmez, hata verirse "yerel veri yok" der):
    status                 kota, kuyruk, ilerleme; pilot raporunda "tur bilinmiyor" satiri saptandiysa uyari satiri gosterir
    plan --pilot-oto       dort kulupluk pilotun tahmini sorgu sayisi ve suresi
    plan --pilot-ek N      pilota N (2-4) ek kulup eklemenin sorgu maliyeti (menu 11 once bunu gosterir)
    doluluk                indirilen verinin istatistik alani doluluk olcumu
    mukerrer               ozdes istatistik denetimi (rapor\\mukerrer-denetim.json/.csv) + turu bilinmeyen yarisma listesi
    ca-dokum               oyuncu basina CA degisiminin ozellik/istatistik dokumu (rapor\\ca-dokum.html/.csv); pilot raporuna da gomulur
    deger-denetim          CA degisiminin piyasa degerine etkisi (rapor\\deger-denetim.csv/.json)
    kulup-inceleme         cozulmemis kulupler icin inceleme dosyasi (menu 12)
    kulup-ice-aktar <csv>  doldurulmus kulup kararlarini dogrular ve kulupler-elle.json'a yazar (menu 13)
    kulup-ayari            ayri, geri alinabilir editor kulup ayari (menu 14): GUNCEL ve KALICI kadroya uygulanir (tarihli ayrilisi olan oyuncu guclendirilmez); PA varsayilan DEGISMEZ, artis yalniz --pa-artir ile; --ayrilisi-yok-say <anahtar,...> kullanici karari
    ayrilis-denetim        tarihli ayrilis/gelis KAYNAK denetimi (menu 16; rapor\\ayrilis-denetim.csv/.html/.json). Menu 14'ten ONCE calistirin.
    dusuk-dakika           dusuk dakikali ama yuksek CA/degerli oyuncu denetimi (menu 17; rapor\\dusuk-dakika-denetim.csv/.json). Hicbir degeri degistirmez.
  SORGU ATAN (maliyet once gosterilir, E/H sorulur):
    lig-turleri            ISTEGE BAGLI, TEK sorgu (Windows menu 15): yarismalarin turu (League/Cup). Raporda "turu bilinmiyor" uyarisi varsa bunu calistirin, sonra menu 7.
    run --pilot-oto --pilot-ek N   pilot + N ek kulup (menu 11)
    test, dogrula, kimlik, run --pilot-tamamla / --tam / --devam: kesin sayi ekranda gosterilir.

GERCEK ISIM PAKETI: menu 9 (veri paketini olustur), kalibrasyon katmanlarindan sonra veri-yerel\\isimler\\gercek-isimler.json dosyasini da uretir.
Bu dosya gercek adlar icerir: yalniz kendi cihazinizda kullanin, baskasiyla paylasmayin, depoya eklemeyin; bu ZIP'e de GIRMEZ.
Oyunda: Ayarlar > gercek isim paketi yukle. Eslesmeyen ya da supheli kulup/oyuncu kurgusal adiyla kalir; ad tahmin edilmez.
Yazilacak veri yoksa komut hata verir; "plan --isim" neyin eksik oldugunu ve tahmini sorgu maliyetini (sorgu atmadan) gosterir.
V8.2 HOCA KIPI: menu 9 her zaman iki paket yazar (gercek-isimler-baslangic.json ve gercek-isimler-guncel.json); gercek-isimler.json sectiginiz kipin kopyasidir.
Menu 9'da B (baslangic) ya da G (guncel) secimi KALICIDIR (veri-yerel\\isimler\\tercih.json); bos Enter kayitli tercihi kullanir. GUNCELLE.cmd tercihe dokunmaz.

V8.1 TEK TIKLA GUNCELLEME (onerilen): bu ZIP'i YENI bir klasore acin ve GUNCELLE.cmd'ye cift tiklayin. Arac mevcut V8 klasorunuzu kendisi bulur (birden cok varsa numarali liste),
once yedek alir (yedek-<tarih> klasoru; ham veri yerinde kalir, degismez), yeni arac dosyalarini kurar, sorgusuz raporlari yeniden uretir ve sonucu tek HTML kontrol ekraninda gosterir
(veri-yerel\\raporlar\\kontrol.html). Kulup eslesmeleri, kota ve indirme ilerlemesi, ham veri ve kulup editor ayari korunur. Hicbir API sorgusu gonderilmez, API anahtari sorulmaz/kullanilmaz.
Ek sorgu gerektiren eksikler yalniz listelenir ("onay bekliyor"); calistirilmaz. Bir sey ters giderse GERI-AL.cmd eski dosyalara dondurur (ham veriye dokunmaz).

V8.2 TANI PAKETI (TANI.cmd): cift tiklayin. Hicbir API sorgusu gonderilmez, API anahtari sorulmaz. Arac, bilgisayarinizdaki tani ve denetim dosyalarini (kalibrasyon katmanlari,
isim ve kulup tanisi, kulup eslesmeleri, kota ve ilerleme SAYILARI, maliyet plani) TEK ZIP'te toplar: veri-yerel\\tani\\teknik-direktor-tani-<tarih>.zip. Bitince klasor kendiliginden acilir.
ZIP'in icinde OZET.md vardir (tek sayfa); ZIP'i yukleyemezseniz OZET.md icerigini kopyalayip yapistirmaniz yeter. ZIP'e API anahtari ve ham API yanitlari ASLA girmez (otomatik sizinti denetimi;
girmeyen dosyalar TANI-MANIFEST.json'da nedeniyle yazilidir). Gercek ad iceren dosyalar OZET.md'de isaretlidir; paylasmadan once bakin. Maliyet plani yalnizca LISTEDIR: onayiniz olmadan hicbir sorgu gonderilmez.
Menuden de calisir: BASLAT.cmd > 21. Komut satiri: node scripts\\apifootball\\cli.mjs tani
Maliyet plani ayrica veri-yerel\\tani\\son-plan\\maliyet\\plan.json olarak yazilir. Plani CALISTIRMAK (API hakki harcar) yalniz menu 22 ile olur: once kuru calisma
(sorgu sayisi, sure, kota), sonra terminalde "PLAN <8 karakter>" onay ifadesini yazmaniz istenir. Onay ifadesi yazilmadan hicbir sorgu gonderilmez.

V8.2.1 KULUP ESLESMESI DENETIMI VE DUZELTME (menu 23): TANI artik butun kulup eslesmelerini kadroyla denetler (org\\kulup-denetim.csv). Bir kulubun oyunculari
API'de baglandigi takimda degil de baska bir takimda gorunuyorsa kulup "supheli" isaretlenir. Hicbir eslesme kendiliginden degismez. Menu 23 supheli kulupleri listeler,
sectiginiz kulubun kanitini gosterir ve YALNIZ terminalde "DUZELT <takim kimligi>" yazarsaniz kulupler-elle.json ve kimlik-tablosu.json dosyalarina yazar. Once iki dosyanin
yedegi alinir (kulupler-elle.onceki.json, kimlik-tablosu.onceki-<tarih>.json). Sorgu gonderilmez. Duzeltmeden sonra: menu 7, menu 9, sonra TANI.cmd.
Komut satiri: node scripts\\apifootball\\cli.mjs kulup-duzelt

V8.3 BETA KURULUMU (sorgusuz duzeltmeler): beta kurulumu (teknik-direktor-beta) bu arac klasorunu kullanir ve SORGU GONDERMEDEN su duzeltmeleri kendiliginden uygular:
(1) kanitli kulup duzeltmesi: bir kulubun oyunculari baglandigi takimda degil, AYNI ULKEDEKI baska bir takimda goruluyorsa (cok siki kanit kosullarinin HEPSI saglanirsa: en az 8 oyuncu,
dogum tarihi tam oyuncularin en az yarisi, bagli takimin en az 3 kati; takim baska kulube bagli degil; kayit sizin elle/onayli karariniz degil) kimlik tablosu duzeltilir (kilitli, yedekli) ve
veri-yerel\\raporlar\\kulup-oto-duzeltme.md dosyasina yazilir; kosullar saglanmazsa YALNIZ raporlanir, yanlis eslestirme yapilmaz. Komut: node scripts\\apifootball\\cli.mjs kulup-duzelt --otomatik
(2) supheli kulupte kurgusal ad: paket oyuncusu 15 ve uzeri olup eslesen oran %50'nin altindaysa kulubun gercek adi, stadyumu ve hocasi YAZILMAZ (kurgusal kalir; oyuncularin kendi eslesmeleri etkilenmez).
(3) kimlik tablosu yeniden degerlendirmesi API sorgusu gondermeden calisir (API_FOOTBALL_SORGUSUZ=1 ile kimlik komutu soru sormaz).
Menu 23 elle yol olarak aynen kalir (yazili "DUZELT <takim kimligi>" onayi).

GUNCELLEME (eski yontem; eski surumun ustune): ZIP'i ayni klasore, "ustune yaz" diyerek acin. ZIP yalnizca arac dosyalarini ve oyun-paketi.json'u yeniler;
veri-ham klasorundeki indirilmis veriler, ilerleme, kota defteri ve kimlik-tablosu.json (kulup eslesmeleri) silinmez/degismez.
Sonra menu 2'yi yeniden calistirin: onceki dogrulanmis eslesmeler korunur, cozulmemis kulupler once diskteki veriyle, gerekirse onayinizla birkac ek sorguyla yeniden aranir.
`;

const PAKET_JSON = JSON.stringify({ name: 'teknik-direktor-api-araci', version: PAKET_SURUMU, private: true, description: 'API-Football veri araci (yalniz Node yerlesikleri)', engines: { node: '>=20' }, scripts: { menu: 'node scripts/apifootball/cli.mjs' } }, null, 2) + '\n';

function gez(klasor, cikti = []) {
  for (const ad of readdirSync(klasor).sort()) {
    const p = join(klasor, ad);
    if (statSync(p).isDirectory()) gez(p, cikti);
    else cikti.push(p);
  }
  return cikti;
}

const YASAK_AD = /(^|\/)(node_modules|tests?|veri-ham|veri-yerel|ham)\//;
const YASAK_DOSYA = /(^|\/)(kuyruk|paket|kota|askida|hatalar|calisma|strateji|pilot|ligler)\.(json|jsonl)$|\.(log|dpapi)$|^\.env/;

/**
 * @param cikis ZIP yolu  @param dokum oyun-paketi.json yolu
 * @param anahtarlar bilinen gizli değerler (varsa içerikte bulunursa üretim reddedilir)
 */
export function zipHazirla({ cikis, dokum, anahtarlar = [], arac = ARAC }) {
  if (!cikis || !dokum) throw new Error('Kullanım: node scripts/apifootball/zip-yap.mjs <cikti.zip> <oyun-paketi.json>');
  const dok = readFileSync(dokum);
  const dokJson = JSON.parse(dok.toString('utf8'));
  if (!Array.isArray(dokJson.nations)) throw new Error('oyun-paketi.json geçersiz: "nations" yok.');
  const kok = resolve(arac, '..', '..');
  const dosyalar = [];
  for (const p of gez(arac)) {
    const ad = relative(kok, p).split(sep).join('/');
    if (YASAK_AD.test(ad) || YASAK_DOSYA.test(ad)) continue;
    dosyalar.push({ ad, veri: readFileSync(p) });
  }
  dosyalar.push({ ad: 'package.json', veri: Buffer.from(PAKET_JSON) });
  dosyalar.push({ ad: 'OKU-BENI.txt', veri: Buffer.from(OKU_BENI.replace(/\r?\n/g, '\r\n')) });
  dosyalar.push({ ad: 'BASLAT.cmd', veri: Buffer.from(BASLAT_CMD) });
  dosyalar.push({ ad: 'GUNCELLE.cmd', veri: Buffer.from(GUNCELLE_CMD) });
  dosyalar.push({ ad: 'GERI-AL.cmd', veri: Buffer.from(GERI_AL_CMD) });
  dosyalar.push({ ad: 'TANI.cmd', veri: Buffer.from(TANI_CMD) });
  dosyalar.push({ ad: 'veri-ham/api-football/oyun-paketi.json', veri: dok });
  for (const d of dosyalar) {
    const metin = d.veri.toString('latin1');
    for (const a of anahtarlar.filter((x) => typeof x === 'string' && x.length >= 8)) {
      if (metin.includes(a)) throw new Error(`ZIP üretimi reddedildi: ${d.ad} gizli bir anahtar değeri içeriyor.`);
    }
  }
  const zip = zipYaz(dosyalar);
  mkdirSync(dirname(resolve(cikis)), { recursive: true });
  writeFileSync(cikis, zip);
  return { cikis: resolve(cikis), dosyaSayisi: dosyalar.length, boyut: zip.length, dosyalar: dosyalar.map((d) => d.ad) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    let [cikis, dokum] = process.argv.slice(2);
    if (cikis && !dokum && /\.json$/i.test(cikis)) { dokum = cikis; cikis = ZIP_ADI; } // yalnız döküm verildiyse varsayılan V8.3 adı
    const r = zipHazirla({ cikis, dokum, anahtarlar: [process.env.API_FOOTBALL_KEY] });
    console.log(`ZIP hazır: ${r.cikis} (${r.dosyaSayisi} dosya, ${(r.boyut / 1024).toFixed(0)} KB). Anahtar, ham veri ve ilerleme dosyaları İÇERMEZ.`);
  } catch (h) {
    console.error(`Hata: ${h.message}`);
    process.exitCode = 1;
  }
}
