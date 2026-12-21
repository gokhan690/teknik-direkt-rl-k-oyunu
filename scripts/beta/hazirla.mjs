// BETA veri hazırlığı (BASLAT.cmd'nin ilk açılışta çalıştırdığı adım). SORGUSUZ, ANAHTARSIZ: hiçbir alt süreçte API anahtarı bulunmaz ve
// `API_FOOTBALL_SORGUSUZ=1` açıktır (istemci her sorguyu reddeder). Veri aracının çekirdeğini (scripts/apifootball/guncelle.mjs) YENİDEN KULLANIR.
//
// Akış: (1) veri klasörünü bul → (2) damga denetimi → (3) hazırlık: ön yedek → kimlik (diskteki veriyle yeniden değerlendirme) → kulup-duzelt --otomatik →
// guncelle (kurulum + bütün sorgusuz yeniden üretim) → (4) yerel rapor + damga. Bir adım başarısızsa oyun yine MEVCUT verilerle açılır (uyarıyla).
// Kullanıcıya yalnız ilerleme satırları gösterilir; menü yoktur. Gerçek ad bu dosyanın ekran/günlük çıktısına GİRMEZ (ayrıntı yerel `veri-yerel/beta/` altındadır).

import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BETA_SURUMU = '1';
const VERI = ['veri-ham', 'api-football'];
const BETA_YEREL = ['veri-yerel', 'beta'];
const RAPOR = ['veri-yerel', 'raporlar', 'beta-hazirlik.md'];
const KIMLIK_TABLOSU = [...VERI, 'kimlik-tablosu.json'];

const jsonOku = (p, v = null) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return v; } };
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const sureMetni = (ms) => (ms < 1000 ? `${ms} ms` : ms < 60000 ? `${(ms / 1000).toFixed(1)} sn` : `${Math.floor(ms / 60000)} dk ${Math.round((ms % 60000) / 1000)} sn`);

/** Araç klasöründe (`<arac>/scripts/apifootball/...`) bir modül yükler. */
export async function aracModulu(aracKok, ad) {
  const yol = join(aracKok, 'scripts', 'apifootball', ad);
  if (!existsSync(yol)) throw new Error(`Veri aracı dosyası bulunamadı: ${yol}`);
  return import(pathToFileURL(yol).href);
}

/** Araç sürümü (arac/package.json "version"); yoksa null. */
export const aracSurumu = (aracKok) => jsonOku(join(aracKok, 'package.json'))?.version ?? null;

// ---- 1) veri klasörünü bul --------------------------------------------------------------------------------------------------------------------

/** Veri klasörü uygun mu: V8 araç klasörü işareti + ham veri klasörü + kimlik tablosu. */
export const veriUygunMu = (arac, d) => Boolean(d) && arac.adayMi(d) && existsSync(join(d, ...KIMLIK_TABLOSU));

function hamAdedi(d) {
  let n = 0;
  const gez = (k) => {
    let g;
    try { g = readdirSync(k, { withFileTypes: true }); } catch { return; }
    for (const x of g) { if (x.isDirectory()) gez(join(k, x.name)); else n += 1; }
  };
  gez(join(d, ...VERI, 'ham'));
  return n;
}
const kotaZamani = (d) => { try { return statSync(join(d, ...VERI, 'kota.json')).mtimeMs; } catch { return 0; } };

/** Birden çok adaydan, AÇIKÇA öndeki varsa onu döndürür (en çok ham dosya + en yeni kota.json); yoksa null. */
export function acikOndekiAday(adaylar, { hamAdet = hamAdedi, kotaZaman = kotaZamani } = {}) {
  const olcu = adaylar.map((a) => ({ a, ham: hamAdet(a.yol), kota: kotaZaman(a.yol) }));
  const hamSirali = [...olcu].sort((x, y) => y.ham - x.ham);
  const ust = hamSirali[0];
  const ikinci = hamSirali[1];
  if (!ust || !ikinci) return ust?.a ?? null;
  const enYeniKota = Math.max(...olcu.map((o) => o.kota));
  if (ust.ham > ikinci.ham && (ust.kota >= enYeniKota || ust.ham >= ikinci.ham * 2)) return ust.a;
  const kotaSirali = [...olcu].sort((x, y) => y.kota - x.kota);
  if (kotaSirali[0].kota > kotaSirali[1].kota && kotaSirali[0].ham >= kotaSirali[1].ham && kotaSirali[0].ham > 0) return kotaSirali[0].a;
  return null;
}

/**
 * Veri klasörünü bulur: `--veri` → ayar.json (önceki seçim) → otomatik tarama. @returns {Promise<{yol:string|null, kaynak:string, uyari?:string}>}
 */
export async function veriKlasoruBul({ arac, veriArg = null, ayarDosyasi, aracKok, betaKok, kokler = null, soru = null, log = () => {}, ayrinti = () => {} }) {
  const temiz = (y) => resolve(String(y).trim().replace(/^"+|"+$/g, ''));
  if (veriArg) {
    const d = temiz(veriArg);
    if (veriUygunMu(arac, d)) return { yol: d, kaynak: '--veri' };
    return { yol: null, kaynak: '--veri', uyari: `Verdiğiniz klasör veri klasörüne benzemiyor (V8 aracı ve veri-ham\\api-football\\kimlik-tablosu.json gerekir): ${d}` };
  }
  const ayar = jsonOku(ayarDosyasi, null);
  if (ayar?.veri && veriUygunMu(arac, ayar.veri)) return { yol: resolve(ayar.veri), kaynak: 'önceki seçim' };

  const aranacak = kokler ?? arac.aramaKokleri({ ekstra: betaKok ? [dirname(betaKok)] : [] });
  const adaylar = arac.eskiAdaylar({ yeniKok: aracKok, kokler: aranacak }).filter((a) => veriUygunMu(arac, a.yol));
  ayrinti(`Veri klasörü adayı sayısı: ${adaylar.length}`);
  if (adaylar.length === 0) return { yol: null, kaynak: 'tarama' };
  if (adaylar.length === 1) return { yol: adaylar[0].yol, kaynak: 'tarama' };
  const onde = acikOndekiAday(adaylar);
  if (onde) { log(`Birden çok veri klasörü bulundu; en dolu/en yeni olan seçildi: ${onde.yol}`); return { yol: onde.yol, kaynak: 'tarama (en dolu)' }; }
  if (!soru) { log(`Birden çok veri klasörü bulundu; en son değiştirilen seçildi: ${adaylar[0].yol}`); return { yol: adaylar[0].yol, kaynak: 'tarama (en yeni)' }; }
  try {
    const sec = await arac.eskiSec({ adaylar, soru, log, uygunMu: (d) => veriUygunMu(arac, d), aciklama: 'veri klasörü' });
    return sec ? { yol: sec, kaynak: 'seçim' } : { yol: null, kaynak: 'seçim' };
  } catch {
    log(`Etkileşimli seçim yapılamadı; en son değiştirilen seçildi: ${adaylar[0].yol}`);
    return { yol: adaylar[0].yol, kaynak: 'tarama (en yeni)' };
  }
}

// ---- alt süreç --------------------------------------------------------------------------------------------------------------------------------

/**
 * `cli.mjs <komut…>` alt süreci: BETA'NIN araç betikleriyle, veri klasörü ortamıyla. Anahtar değişkenleri silinir, `API_FOOTBALL_SORGUSUZ=1`,
 * `API_FOOTBALL_BASE=http://127.0.0.1:9/`, stdin kapalı. Zaman aşımında YALNIZ bu çocuk süreç durdurulur (PID ile).
 */
export function betaCli({ arac, aracKok, veri, komut, env = process.env, zamanAsimiMs = 30 * 60 * 1000 }) {
  return new Promise((coz) => {
    const cli = join(aracKok, 'scripts', 'apifootball', 'cli.mjs');
    if (!existsSync(cli)) { coz({ kod: 127, cikti: `cli.mjs bulunamadı: ${cli}` }); return; }
    const cocuk = spawn(process.execPath, [cli, ...komut], { cwd: veri, env: arac.altOrtam(veri, env), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let cikti = '';
    let bitti = false;
    const zaman = setTimeout(() => { if (!bitti) { cikti += '\nZaman aşımı: işlem durduruldu.\n'; try { cocuk.kill(); } catch { /* bitmiş */ } } }, zamanAsimiMs);
    const al = (b) => { cikti += b.toString('utf8'); };
    cocuk.stdout.on('data', al);
    cocuk.stderr.on('data', al);
    cocuk.on('error', (h) => { cikti += `\nSüreç başlatılamadı: ${h.message}\n`; bitti = true; clearTimeout(zaman); coz({ kod: 127, cikti }); });
    cocuk.on('close', (k) => { bitti = true; clearTimeout(zaman); coz({ kod: k ?? 1, cikti }); });
  });
}

// ---- kimlik tablosu özeti ---------------------------------------------------------------------------------------------------------------------

/** Kimlik tablosunun SHA-256'sı + kulüp anahtarı → takım kimliği haritası (AD YOK). Tablo yoksa null. */
export function kimlikOzeti(veri) {
  const p = join(veri, ...KIMLIK_TABLOSU);
  if (!existsSync(p)) return null;
  const t = jsonOku(p, null);
  const harita = {};
  const kulupler = t?.kulupler && typeof t.kulupler === 'object' ? t.kulupler : {};
  for (const anahtar of Object.keys(kulupler).sort()) harita[anahtar] = kulupler[anahtar]?.apiTakimId ?? null;
  return { sha256: sha(p), harita };
}

/** İki özet arasındaki değişen kulüpler: [{anahtar, once, sonra}] (yalnız kimlik + anahtar). */
export function kimlikFarki(once, sonra) {
  if (!once || !sonra) return [];
  const anahtarlar = [...new Set([...Object.keys(once.harita), ...Object.keys(sonra.harita)])].sort();
  const fark = [];
  for (const a of anahtarlar) {
    const o = once.harita[a] ?? null;
    const s = sonra.harita[a] ?? null;
    if (o !== s) fark.push({ anahtar: a, once: o, sonra: s });
  }
  return fark;
}

// ---- rapor ------------------------------------------------------------------------------------------------------------------------------------

const boyutMetni = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function dosyaDurumu(veri, rel) {
  const p = join(veri, ...rel.split('/'));
  try { return { var: true, boyut: statSync(p).size }; } catch { return { var: false, boyut: 0 }; }
}

export function raporMetni(o) {
  const s = [];
  s.push('# BETA hazırlık raporu');
  s.push('');
  s.push(`- Tarih: ${o.zaman}`);
  s.push(`- Beta sürümü: ${o.betaSurumu}; veri aracı sürümü: ${o.aracSurumu ?? 'bilinmiyor'}`);
  s.push(`- Sonuç: ${o.sonuc}`);
  s.push(`- Toplam süre: ${sureMetni(o.sureMs)}`);
  s.push(`- Ön yedek: ${o.yedekAd ?? 'alınamadı'}`);
  s.push('');
  s.push('## Adımlar');
  for (const a of o.adimlar) s.push(`- ${a.ad}: ${a.durum}${a.sureMs != null ? ` (${sureMetni(a.sureMs)})` : ''}${a.not ? ` — ${a.not}` : ''}`);
  s.push('');
  s.push('## Kulüp eşleşmesi (kimlik tablosu)');
  s.push(`- Değişen kulüp sayısı: ${o.kimlikFarki.length}`);
  for (const f of o.kimlikFarki.slice(0, 200)) s.push(`  - ${f.anahtar}: ${f.once ?? '—'} → ${f.sonra ?? '—'}`);
  if (o.kimlikFarki.length > 200) s.push(`  - … (${o.kimlikFarki.length - 200} kayıt daha)`);
  s.push('');
  s.push('## Otomatik kulüp düzeltme');
  s.push(`- ${o.otoOzet}`);
  s.push('- Ayrıntı: veri-yerel\\beta\\kulup-duzelt.log ve veri-yerel\\raporlar\\ altındaki kulüp denetim raporları.');
  s.push('');
  s.push('## Üretilen dosyalar (yerel; paylaşmayın)');
  for (const d of o.dosyalar) s.push(`- ${d.ad}: ${d.var ? `var (${boyutMetni(d.boyut)})` : 'yok'}`);
  s.push('');
  s.push('## Geri alma');
  s.push(o.yedekAd ? `- Bir sorun olursa GERI-AL.cmd (arac klasöründe) ile yedeğe dönebilirsiniz. Yedek klasörü: ${o.yedekAd}` : '- Yedek alınamadığı için dosyalar değiştirilmedi.');
  if (o.hatalar.length) { s.push(''); s.push('## Uyarılar'); for (const h of o.hatalar) s.push(`- ${h}`); }
  s.push('');
  return s.join('\n');
}

// ---- ana akış ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Hazırlığı yürütür.
 * @param {object} o
 * @param {string} o.aracKok            araç kökü (`<beta>/arac`; depoda depo kökü)
 * @param {string} o.betaKok            beta kök klasörü (ek arama kökü: üst klasörü)
 * @param {string} o.ayarDosyasi        `beta/ayar.json` (önceki veri klasörü seçimi)
 * @param {string|null} [o.veriArg]     `--veri`
 * @param {boolean} [o.yenidenHazirla]  `--yeniden-hazirla`
 * @param {boolean} [o.hazirlama]       `--hazirlama` (hazırlığı atla; yalnız veri klasörünü bul)
 * @param {(m:string)=>void} [o.log]    kullanıcıya gösterilen ilerleme satırları (AD İÇERMEZ)
 * @param {Function|null} [o.soru]      numaralı seçim için tek satır soru işlevi
 * @param {object} [o.bag]              test enjeksiyonları: arac, cli({komut}), guncelle, kontrolYaz, simdi, kokler
 * @returns {Promise<{veriKoku:string|null, durum:string, uyarilar:string[], rapor:string|null, yedekAd:string|null, kimlikFarki:object[]}>}
 */
export async function hazirla({ aracKok, betaKok = null, ayarDosyasi, veriArg = null, yenidenHazirla = false, hazirlama = false, log = () => {}, soru = null, bag = {} }) {
  const simdi = bag.simdi ?? (() => Date.now());
  const uyarilar = [];
  const arac = bag.arac ?? await aracModulu(aracKok, 'guncelle.mjs');
  const surum = aracSurumu(aracKok);
  const sonuc = { veriKoku: null, durum: 'veri-yok', uyarilar, rapor: null, yedekAd: null, kimlikFarki: [] };

  // 1) veri klasörü
  const ayrintiDosyasi = (veri) => join(veri, ...BETA_YEREL, 'hazirlik.log');
  const bul = await veriKlasoruBul({ arac, veriArg, ayarDosyasi, aracKok, betaKok, kokler: bag.kokler ?? null, soru, log });
  if (!bul.yol) {
    if (bul.uyari) uyarilar.push(bul.uyari);
    log(bul.uyari ?? 'Veri klasörü bulunamadı; oyun kurgusal verilerle açılacak.');
    log('Gerçek veriyle oynamak için veri klasörünüzü gösterin:  BASLAT.cmd --veri "C:\\...\\teknik-direktor-api-araci-v8"');
    return sonuc;
  }
  const veri = bul.yol;
  sonuc.veriKoku = veri;
  log(`Veri klasörü: ${veri}`);
  try { mkdirSync(dirname(ayarDosyasi), { recursive: true }); writeFileSync(ayarDosyasi, JSON.stringify({ veri }, null, 1)); } catch (h) { uyarilar.push(`Seçim kaydedilemedi (${h.message}); sonraki açılışta yeniden aranacak.`); }

  const detay = (m) => { try { mkdirSync(join(veri, ...BETA_YEREL), { recursive: true }); appendFileSync(ayrintiDosyasi(veri), `${new Date(simdi()).toISOString()} ${m}\n`); } catch { /* yazılamadı */ } };

  // 2) damga
  const damgaYolu = join(veri, ...BETA_YEREL, 'hazirlik.json');
  const damga = jsonOku(damgaYolu, null);
  if (hazirlama) { sonuc.durum = 'atlandi'; log('Hazırlık atlandı (--hazirlama).'); return sonuc; }
  const guncel = damga && damga.aracSurumu === surum && damga.betaSurumu === BETA_SURUMU && damga.sonuc !== 'basarisiz';
  if (guncel && !yenidenHazirla) {
    sonuc.durum = 'hazir';
    log(`Veri hazırlığı güncel (${damga.zaman}); atlandı. Yeniden hazırlamak için: BASLAT.cmd --yeniden-hazirla`);
    return sonuc;
  }
  const oncekiSure = damga?.sureMs ? ` (önceki hazırlık ${sureMetni(damga.sureMs)} sürdü)` : '';
  log(`Veri hazırlanıyor${oncekiSure}. İlk açılışta birkaç dakika sürebilir; pencereyi kapatmayın.`);

  const t0 = simdi();
  const adimlar = [];
  const adim = async (ad, f) => {
    const b = simdi();
    let r;
    try { r = await f(); } catch (h) { r = { durum: 'kaldi', not: String(h?.message ?? h) }; }
    adimlar.push({ ad, durum: r.durum, not: r.not ?? null, sureMs: simdi() - b });
    return r;
  };
  const cli = bag.cli ?? (({ komut }) => betaCli({ arac, aracKok, veri, komut }));
  const hata = (m) => { uyarilar.push(m); detay(m); };

  // a) ön yedek
  log('1/4 Yedek alınıyor …');
  let yedekAd = null;
  const ya = await adim('Ön yedek', async () => {
    const y = arac.yedekAl({ kok: veri, simdi: simdi(), log: detay });
    yedekAd = y.ad;
    return { durum: 'tamam', not: `${y.ad} (${y.manifest.dosyaSayisi} dosya)` };
  });
  sonuc.yedekAd = yedekAd;
  if (ya.durum !== 'tamam') {
    // Yedek yoksa HİÇBİR dosya değiştirilmez.
    hata(`Yedek alınamadı: ${ya.not}. Güvenlik için hiçbir dosya değiştirilmedi; oyun mevcut verilerle açılacak.`);
    log(`Yedek alınamadı; veri değiştirilmedi. (${ya.not})`);
    sonuc.durum = 'uyari';
    await damgaYaz({ veri, damgaYolu, surum, simdi, sonuc: 'basarisiz', kimlikDegisti: 0, sureMs: simdi() - t0, adimlar, yedekAd, kimlikFarki: [], otoOzet: 'Yapılmadı (yedek yok).', hatalar: uyarilar, rapor: false });
    return sonuc;
  }
  log(`    Yedek: ${yedekAd}`);

  // b) kimlik: yeniden değerlendirme + oto-düzeltme
  log('2/4 Kulüp eşleşmeleri yeniden değerlendiriliyor …');
  const kimlikOnce = kimlikOzeti(veri);
  const kimlikAdimi = await adim('Kimlik yeniden değerlendirme (kimlik)', async () => {
    const r = await cli({ komut: ['kimlik', '--en-cok', '0'] });
    detay(`kimlik çıkış kodu ${r.kod}`);
    try { mkdirSync(join(veri, ...BETA_YEREL), { recursive: true }); writeFileSync(join(veri, ...BETA_YEREL, 'kimlik.log'), String(r.cikti)); } catch { /* yazılamadı */ }
    return r.kod === 0 ? { durum: 'tamam' } : { durum: 'uyari', not: `çıkış kodu ${r.kod}` };
  });
  if (kimlikAdimi.durum !== 'tamam') hata(`Kimlik yeniden değerlendirme tamamlanamadı (${kimlikAdimi.not}).`);
  const oto = await adim('Otomatik kulüp düzeltme (kulup-duzelt --otomatik)', async () => {
    const r = await cli({ komut: ['kulup-duzelt', '--otomatik'] });
    try { mkdirSync(join(veri, ...BETA_YEREL), { recursive: true }); writeFileSync(join(veri, ...BETA_YEREL, 'kulup-duzelt.log'), String(r.cikti)); } catch { /* yazılamadı */ }
    if (r.kod === 0) return { durum: 'tamam' };
    return { durum: 'atlandi', not: /Bilinmeyen komut|unknown/i.test(String(r.cikti)) ? 'komut bu araç sürümünde yok' : `çıkış kodu ${r.kod}` };
  });
  const otoOzet = oto.durum === 'tamam' ? 'Tamamlandı.' : `Atlandı (${oto.not}); oyun mevcut eşleşmelerle açılır.`;
  if (oto.durum !== 'tamam') detay(`kulup-duzelt --otomatik: ${oto.durum} (${oto.not})`);
  const kimlikSonra = kimlikOzeti(veri);
  const fark = kimlikFarki(kimlikOnce, kimlikSonra);
  sonuc.kimlikFarki = fark;
  const kimlikDegisti = kimlikOnce && kimlikSonra && kimlikOnce.sha256 !== kimlikSonra.sha256;
  log(`    Değişen kulüp eşleşmesi: ${fark.length}${kimlikDegisti && fark.length === 0 ? ' (yalnız ek bilgi güncellendi)' : ''}`);

  // c) guncelle: kurulum + bütün sorgusuz yeniden üretim
  log('3/4 Veri araçları kuruluyor ve raporlar yeniden üretiliyor (en uzun adım) …');
  const gunc = await adim('Güncelleme ve yeniden üretim (guncelle)', async () => {
    const guncelleFn = bag.guncelle ?? arac.guncelle;
    const kontrolYaz = bag.kontrolYaz === undefined
      ? async (m) => { const k = await aracModulu(aracKok, 'kontrol-ekrani.mjs'); return k.kontrolEkraniYaz({ kok: veri, model: m }); }
      : bag.kontrolYaz;
    const guncelLog = (m) => {
      detay(String(m));
      const satir = String(m).trim();
      if (/^\[\d+\/\d+\]/.test(satir)) log(`    ${satir.replace(/\s…$/, ' …')}`);
    };
    const r = await guncelleFn({ yeniKok: aracKok, kok: veri, ac: () => {}, log: guncelLog, ...(kontrolYaz ? { kontrolYaz } : {}), ...(bag.adimCalistir ? { adimCalistir: bag.adimCalistir } : {}), ...(bag.adimlar ? { adimlar: bag.adimlar } : {}) });
    const kalan = (r.model?.adimlar ?? []).filter((a) => a.durum === 'kaldi').map((a) => a.id);
    const uyar = (r.model?.adimlar ?? []).filter((a) => a.durum === 'uyari').map((a) => a.id);
    if (r.basari) return { durum: uyar.length ? 'uyari' : 'tamam', not: uyar.length ? `uyarılı adımlar: ${uyar.join(', ')}` : null };
    return { durum: 'kaldi', not: `${r.model?.hata ?? 'bilinmeyen hata'}${kalan.length ? ` (başarısız: ${kalan.join(', ')})` : ''}` };
  });
  if (gunc.durum === 'kaldi') {
    hata(`Güncelleme/yeniden üretim tamamlanamadı: ${gunc.not}. Eski dosyalara dönmek için GERI-AL.cmd çalıştırabilirsiniz (yedek: ${yedekAd}). Oyun mevcut verilerle açılacak.`);
  } else if (gunc.durum === 'uyari') uyarilar.push(`Bazı isteğe bağlı adımlar uyarıyla bitti (${gunc.not}).`);

  // d) rapor + damga
  log('4/4 Rapor yazılıyor …');
  const sonucAd = adimlar.some((a) => a.durum === 'kaldi') ? 'basarisiz' : adimlar.every((a) => a.durum === 'tamam' || a.durum === 'atlandi') ? 'tamam' : 'uyari';
  const sureMs = simdi() - t0;
  await damgaYaz({ veri, damgaYolu, surum, simdi, sonuc: sonucAd, kimlikDegisti: fark.length, sureMs, adimlar, yedekAd, kimlikFarki: fark, otoOzet, hatalar: uyarilar, rapor: true });
  sonuc.rapor = join(veri, ...RAPOR);
  sonuc.durum = sonucAd === 'tamam' ? 'hazir' : sonucAd === 'uyari' ? 'uyari' : 'basarisiz';
  log(sonucAd === 'tamam' ? `Hazırlık tamam (${sureMetni(sureMs)}).` : `Hazırlık uyarılarla bitti (${sureMetni(sureMs)}): ayrıntı ${sonuc.rapor}`);
  return sonuc;
}

async function damgaYaz({ veri, damgaYolu, surum, simdi, sonuc, kimlikDegisti, sureMs, adimlar, yedekAd, kimlikFarki: fark, otoOzet, hatalar, rapor }) {
  const zaman = new Date(simdi()).toISOString();
  try {
    mkdirSync(dirname(damgaYolu), { recursive: true });
    writeFileSync(damgaYolu, JSON.stringify({ betaSurumu: BETA_SURUMU, aracSurumu: surum, zaman, sonuc, kimlikDegisti, sureMs }, null, 1));
  } catch (h) { hatalar.push(`Damga yazılamadı: ${h.message}`); }
  if (!rapor) return;
  try {
    const p = join(veri, ...RAPOR);
    mkdirSync(dirname(p), { recursive: true });
    const dosyalar = [
      ['Kalibrasyon katmanı (başlangıç)', 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json'],
      ['Kalibrasyon katmanı (güncel)', 'veri-yerel/kalibrasyon/kalibrasyon-katmani-guncel.json'],
      ['Kulüp editör ayarı', 'veri-yerel/kalibrasyon/kulup-ayari.json'],
      ['Gerçek isim paketi', 'veri-yerel/isimler/gercek-isimler.json'],
    ].map(([ad, rel]) => ({ ad, ...dosyaDurumu(veri, rel) }));
    writeFileSync(p, raporMetni({ zaman, betaSurumu: BETA_SURUMU, aracSurumu: surum, sonuc, sureMs, yedekAd, adimlar, kimlikFarki: fark, otoOzet, dosyalar, hatalar }));
  } catch (h) { hatalar.push(`Rapor yazılamadı: ${h.message}`); }
}
