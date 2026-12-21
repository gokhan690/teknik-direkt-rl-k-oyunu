// V8.2 TANI PAKETİ (SORGUSUZ): kullanıcının Windows bilgisayarında TEK TIKLA (TANI.cmd) çalışır; tanı/denetim dosyalarını TEK ZIP'te toplar.
//   node scripts/apifootball/cli.mjs tani [--cikis <yol.zip>]
// Hiçbir API sorgusu göndermez: `API_FOOTBALL_SORGUSUZ=1` altında çalışır (istemci.mjs her sorguyu reddeder). Anahtar yalnız SIZINTI TARAMASI için ortamda bulunabilir; hiçbir yere yazılmaz.
//
// Modüller (V8.2 A/B: kalibrasyon, isim, kurum, maliyet planı) DİNAMİK ve İSTEĞE BAĞLI yüklenir: yoksa ya da hata atarsa uyarı yazılır, paket yine üretilir (hata metni HATALAR.md'ye, anahtar sansürlü).
// Ek olarak mevcut yerel dosyalar toplanır (katmanlar, editör ayarı, isim tanı CSV'leri + paket SAYIM özeti, kontrol ekranı, eşleşme alanları, kota/ilerleme sayıları).
// SIZINTI KAPISI (ZIP yazılmadan önce, her dosya için): (a) yol `ham/` içeriyorsa; (b) içerik ortamdaki anahtar değerini içeriyorsa; (c) üst düzey `response` + (`parameters` | `paging`) olan JSON
// (ham API yanıtı); (d) anahtar bağlamında (`x-apisports-key`/`apikey`) 32+ onaltılık dizi. Biri tutarsa dosya ZIP'e GİRMEZ, TANI-MANIFEST.json'a nedeniyle yazılır; ZIP yine üretilir.
// ZIP: zip-yap.mjs içindeki saf Node ZIP yazıcısı. Gerçek isim PAKETİNİN KENDİSİ hiçbir koşulda girmez (yalnız sayım özeti).

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { SORGUSUZ_ORTAM } from './istemci.mjs';
import { katmanDogrula } from './iceaktar.mjs';
import { KATMAN_DOSYASI, KATMAN_DOSYASI_GUNCEL, kimlikAnahtari } from './katman-oku.mjs';
import { csvYaz } from './metin.mjs';
import { jsonOku, veriKlasoru, yerelKlasoru } from './ortak.mjs';
import { zipYaz } from './zip-yap.mjs';

export const TANI_SURUMU = '8.3';
/** Editör kulüp ayarı dosyası (kulup-ayari.mjs AYAR_DOSYASI ile aynı; o modülü ağır içe aktarmamak için sabit). */
const AYAR_DOSYASI = 'kulup-ayari.json';
export const ZIP_BOYUT_UYARISI = 100 * 1024 * 1024;
const OZET_SATIR_SINIRI = 200;
const ANAHTAR_BAGLAMI = /(?:x-apisports-key|x-rapidapi-key|api[_-]?key)["'\s:=]{1,8}["']?[0-9a-f]{32,}/i;

const MODULLER = [
  { ad: 'kalibrasyon', dosya: 'tani-kalibrasyon.mjs', islev: 'taniKalibrasyon' },
  { ad: 'isim', dosya: 'tani-isim.mjs', islev: 'taniIsim' },
  { ad: 'kurum', dosya: 'tani-org.mjs', islev: 'taniOrg' },
];

const sha256 = (veri) => createHash('sha256').update(veri).digest('hex');
const tampon = (v) => (Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8'));
const kisalt = (s, n = 160) => { const t = String(s).replace(/\s+/g, ' '); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** Hata metninden anahtarı siler (ve anahtar benzeri onaltılık dizileri maskeler). */
export function sansurle(metin, anahtar) {
  let s = String(metin ?? '');
  if (anahtar && anahtar.length >= 8) s = s.split(anahtar).join('***');
  return s.replace(/[0-9a-f]{32,}/gi, '***');
}

/** ZIP içi yol: ters eğik çizgi → eğik çizgi; mutlak yol, `..` ve boş parça reddedilir (null). */
function guvenliYol(ad) {
  const p = String(ad ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (p === '' || p.startsWith('/') || /^[A-Za-z]:/.test(p)) return null;
  const parcalar = p.split('/');
  if (parcalar.some((x) => x === '' || x === '..')) return null;
  return parcalar.join('/');
}

/**
 * SIZINTI KAPISI: tek dosya için. Döner: null (temiz) ya da neden metni. Anahtar DEĞERİ hiçbir koşulda yazdırılmaz.
 */
export function sizintiNedeni({ ad, veri }, anahtarlar = []) {
  if (/(^|\/)ham\//i.test(String(ad).replace(/\\/g, '/'))) return 'a: yol ham/ içeriyor (ham API yanıtı ZIP\'e girmez)';
  const tamp = tampon(veri);
  const metin = tamp.toString('latin1');
  for (const a of anahtarlar) {
    if (typeof a === 'string' && a.trim().length >= 8 && metin.includes(a.trim())) return 'b: içerik API anahtarı değerini içeriyor';
  }
  const utf = tamp.toString('utf8');
  if (/\.json$/i.test(ad) || /^\s*[{[]/.test(utf.slice(0, 64))) {
    try {
      const j = JSON.parse(utf.charCodeAt(0) === 0xfeff ? utf.slice(1) : utf);
      if (j && typeof j === 'object' && !Array.isArray(j) && 'response' in j && ('parameters' in j || 'paging' in j)) return 'c: ham API yanıtı biçimi (response + parameters/paging)';
    } catch { /* JSON değil: yalnız metin denetimleri */ }
  }
  if (ANAHTAR_BAGLAMI.test(utf)) return 'd: anahtar benzeri 32+ onaltılık dizi (apikey bağlamında)';
  return null;
}

// ---- yerel dosya toplama ------------------------------------------------------------------------------------------------------------------------------

function topla(ctx, ad, veri, { adIcerir = false, kaynak = 'yerel' } = {}) {
  const yolu = guvenliYol(ad);
  if (!yolu) { ctx.disarida.push({ ad: String(ad), neden: 'geçersiz yol' }); return; }
  ctx.adaylar.push({ ad: yolu, veri: tampon(veri), adIcerir: Boolean(adIcerir), kaynak });
}

function dosyaEkle(ctx, kaynakYol, hedefAd, secenek = {}) {
  if (!existsSync(kaynakYol)) return false;
  topla(ctx, hedefAd, readFileSync(kaynakYol), secenek);
  return true;
}

function sayim(nesne) {
  if (Array.isArray(nesne)) return nesne.length;
  return nesne && typeof nesne === 'object' ? Object.keys(nesne).length : 0;
}

function katmanlariTopla(ctx, { yerel, klasor }) {
  const dok = jsonOku(resolve(klasor, 'oyun-paketi.json'), null);
  if (!dok) ctx.uyarilar.push('oyun-paketi.json yok: katman ad denetimi paket adlarıyla çakışma olmadan yapıldı.');
  for (const ad of [KATMAN_DOSYASI, KATMAN_DOSYASI_GUNCEL]) {
    const p = resolve(yerel, ad);
    if (!existsSync(p)) { ctx.uyarilar.push(`eksik girdi: katman dosyası yok (${ad}).`); continue; }
    try {
      const katman = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
      const d = katmanDogrula(katman, dok);
      if (!d.ok) { ctx.disarida.push({ ad: `kalibrasyon/${ad}`, neden: `katman ad/kimlik denetimini geçemedi (${d.toplam} sorun: ${d.sorunlar.slice(0, 2).join('; ')})` }); ctx.uyarilar.push(`katman EKLENMEDİ (${ad}): ad/kimlik denetimini geçemedi.`); continue; }
      topla(ctx, `kalibrasyon/${ad}`, readFileSync(p));
    } catch (h) { ctx.uyarilar.push(`katman okunamadı (${ad}): ${kisalt(h.message, 100)}`); }
  }
  for (const ad of ['MANIFEST.json', 'karsilastirma.csv', 'karsilastirma.md']) {
    if (!dosyaEkle(ctx, resolve(yerel, ad), `kalibrasyon/${ad}`)) ctx.uyarilar.push(`eksik girdi: ${ad} yok.`);
  }
}

function editorTopla(ctx, { yerel }) {
  if (!dosyaEkle(ctx, resolve(yerel, AYAR_DOSYASI), `editor/${AYAR_DOSYASI}`)) ctx.uyarilar.push(`eksik girdi: editör kulüp ayarı yok (${AYAR_DOSYASI}); ayar uygulanmamış olabilir.`);
}

/** İki hoca kipinin hoca SAYILARI (V8.2): başlangıç ve güncel paketleri, etkin kip (gercek-isimler.json üst verisi) ve kayıtlı tercih. Paketler ZIP'e GİRMEZ; yalnız sayılar. */
function hocaKipSayilari(isim, etkinPaket) {
  const say = (f) => { const p = jsonOku(resolve(isim, f), null); return p ? sayim(p.hocalar) : null; };
  const kip = (v) => (v === 'guncel' || v === 'baslangic' ? v : null);
  return { baslangic: say('gercek-isimler-baslangic.json'), guncel: say('gercek-isimler-guncel.json'), etkin: kip(etkinPaket?.hocaKipi), tercih: kip(jsonOku(resolve(isim, 'tercih.json'), null)?.hocaKipi) };
}

function isimTopla(ctx, { env, yerelKok }) {
  const isim = resolve(env.API_FOOTBALL_ISIM && env.API_FOOTBALL_ISIM.trim() !== '' ? env.API_FOOTBALL_ISIM : resolve(yerelKok, 'isimler'));
  if (!existsSync(isim)) { ctx.uyarilar.push('eksik girdi: veri-yerel/isimler klasörü yok.'); return; }
  // Tanı CSV'leri ve isim raporu (GERÇEK AD içerir). Paketin KENDİSİ (gercek-isimler.json) ve lig kimlik tablosu girmez.
  for (const f of readdirSync(isim).sort()) {
    if (/\.csv$/i.test(f)) dosyaEkle(ctx, resolve(isim, f), `isimler/${f}`, { adIcerir: true });
  }
  if (!existsSync(resolve(isim, 'isim-raporu.csv'))) ctx.uyarilar.push('eksik girdi: isim-raporu.csv yok.');
  const paket = jsonOku(resolve(isim, 'gercek-isimler.json'), null);
  if (!paket) { ctx.uyarilar.push('gerçek isim paketi yok: sayım özeti yazılmadı.'); return; }
  const kulupler = paket.kulupler ?? {};
  const ozet = {
    surum: paket.surum ?? null, uretim: paket.uretim ?? null,
    oyuncu: sayim(paket.oyuncular), kulup: sayim(kulupler),
    hoca: sayim(paket.hocalar), stadyum: Object.values(kulupler).filter((k) => k && (k.stadyum || k.stadium || k.venue)).length,
    lig: sayim(paket.ligler), kupa: sayim(paket.kupalar),
    hocaKipleri: hocaKipSayilari(isim, paket),
    not: 'Yalnız SAYIM özeti; isim paketinin kendisi bu ZIP\'e girmez.',
  };
  ctx.isimOzeti = ozet;
  topla(ctx, 'isimler/isim-paketi-ozeti.json', JSON.stringify(ozet, null, 1));
}

function raporTopla(ctx, { yerelKok }) {
  if (!dosyaEkle(ctx, resolve(yerelKok, 'raporlar', 'kontrol.html'), 'raporlar/kontrol.html')) ctx.uyarilar.push('eksik girdi: raporlar/kontrol.html yok (GUNCELLE.cmd henüz çalışmamış olabilir).');
  const gk = resolve(yerelKok, 'guncelleme');
  if (existsSync(gk)) {
    const damgalar = readdirSync(gk).filter((f) => existsSync(resolve(gk, f, 'ozet.json'))).sort();
    const son = damgalar[damgalar.length - 1];
    if (son) dosyaEkle(ctx, resolve(gk, son, 'ozet.json'), `raporlar/guncelle-ozet-${son}.json`);
  }
}

function eslemeTopla(ctx, { klasor }) {
  const e = jsonOku(resolve(klasor, 'esleme.json'), null);
  if (!e) { ctx.uyarilar.push('eksik girdi: esleme.json yok; eşleşme alanları yazılmadı.'); return; }
  // Dosya KOPYALANMAZ: yalnız seçilen alanlar. Kulüp: kurgusal paket adı + API takım kimliği. Oyuncu: paket kimliği (+ özet), API kimliği, güven, güncel takım kimliği.
  const kulupSatirlari = (e.kulupler ?? []).map((k) => [k.ulke ?? '', k.kademe ?? '', k.oyunKulupKey ?? '', k.oyunKulup ?? '', k.apiTakimId ?? '', k.skor ?? '', k.kaynak ?? 'ad-eslestirme']);
  topla(ctx, 'esleme/kulup-eslesmeleri.csv', csvYaz([['ulke', 'kademe', 'oyunKulupKey', 'oyunKulup', 'apiTakimId', 'guven', 'kaynak'], ...kulupSatirlari]));
  const oyuncuSatirlari = (e.oyuncular ?? []).map((o) => [o.oyunKimlik ?? '', o.oyunKimlik != null ? kimlikAnahtari(o.oyunKimlik) : '', o.apiId ?? '', o.guven ?? '', o.apiGuncelTakim ?? '', 'ad-dogum-eslestirme']);
  topla(ctx, 'esleme/oyuncu-eslesmeleri.csv', csvYaz([['oyunKimlik', 'oyuncuAnahtari', 'apiOyuncuId', 'guven', 'apiGuncelTakimId', 'kaynak'], ...oyuncuSatirlari]));
  ctx.eslemeOzeti = { kulup: kulupSatirlari.length, oyuncu: oyuncuSatirlari.length };
}

function kotaTopla(ctx, { klasor }) {
  const kota = jsonOku(resolve(klasor, 'kota.json'), null);
  const kuyruk = jsonOku(resolve(klasor, 'kuyruk.json'), null);
  const istekler = Object.values(kuyruk?.istekler ?? {});
  const durumlar = {};
  for (const i of istekler) durumlar[i?.durum ?? '?'] = (durumlar[i?.durum ?? '?'] ?? 0) + 1;
  const ham = {};
  const hamKlasor = resolve(klasor, 'ham');
  if (existsSync(hamKlasor)) {
    for (const d of readdirSync(hamKlasor).sort()) {
      const p = resolve(hamKlasor, d);
      try { if (statSync(p).isDirectory()) ham[d] = readdirSync(p).filter((f) => f.endsWith('.json')).length; } catch { /* okunamadı */ }
    }
  } else ctx.uyarilar.push('ham veri klasörü yok: dosya sayıları yazılmadı.');
  const nesne = {
    kota: kota ? { gun: kota.gun ?? null, bugunKullanilan: kota.kullanilan ?? null, gunlukSinir: kota.apiLimit ?? null } : null,
    ilerleme: kuyruk ? { istek: istekler.length, durumlar } : null,
    hamDosyaSayisi: { toplam: Object.values(ham).reduce((a, b) => a + b, 0), ucNoktaBasina: ham },
    not: 'Yalnız sayılar; ham API yanıtı, anahtar ve istek parametreleri yok.',
  };
  ctx.kota = nesne;
  topla(ctx, 'durum/kota-ilerleme.json', JSON.stringify(nesne, null, 1));
}

// ---- modül çalıştırma -----------------------------------------------------------------------------------------------------------------------------------

async function modulYukle(m, enjekte) {
  if (enjekte && Object.prototype.hasOwnProperty.call(enjekte, m.ad)) {
    const f = enjekte[m.ad];
    if (f === null || f === undefined) return { yok: true };
    return { islev: f };
  }
  const url = new URL(m.dosya, import.meta.url).href;
  try {
    const mod = await import(url);
    if (typeof mod[m.islev] !== 'function') return { yok: true, sebep: `${m.dosya} içinde ${m.islev} yok` };
    return { islev: mod[m.islev] };
  } catch (h) {
    const yokMu = h?.code === 'ERR_MODULE_NOT_FOUND' && String(h.message).includes(m.dosya);
    return yokMu ? { yok: true } : { hata: h };
  }
}

/** Modül sonucunu doğrular ve ctx'e işler. Sözleşme: { dosyalar, ozet, uyarilar, sorgular }. */
function sonucIsle(ctx, ad, r) {
  if (!r || typeof r !== 'object') { ctx.uyarilar.push(`${ad}: modül geçerli bir sonuç döndürmedi.`); return; }
  for (const d of Array.isArray(r.dosyalar) ? r.dosyalar : []) {
    if (!d || typeof d.ad !== 'string' || d.icerik === undefined || d.icerik === null) { ctx.uyarilar.push(`${ad}: geçersiz dosya girdisi atlandı.`); continue; }
    topla(ctx, d.ad, d.icerik, { adIcerir: d.adIcerir === true, kaynak: ad });
  }
  ctx.ozetler[ad] = r.ozet && typeof r.ozet === 'object' ? r.ozet : {};
  for (const u of Array.isArray(r.uyarilar) ? r.uyarilar : []) ctx.uyarilar.push(`${ad}: ${kisalt(u, 220)}`);
  for (const s of Array.isArray(r.sorgular) ? r.sorgular : []) ctx.sorgular.push({ ...s, modul: ad });
}

function hataKaydi(ctx, ad, h, anahtar) {
  const metin = sansurle(`${h?.message ?? h}\n${String(h?.stack ?? '').split('\n').slice(1, 4).join('\n')}`, anahtar).trim();
  ctx.hatalar.push({ ad, metin });
  ctx.uyarilar.push(`${ad}: modül HATA verdi, atlandı (ayrıntı HATALAR.md): ${kisalt(sansurle(h?.message ?? h, anahtar), 120)}`);
}

// ---- OZET.md ---------------------------------------------------------------------------------------------------------------------------------------------

function degerMetni(v) {
  if (v === null || v === undefined) return '-';
  if (typeof v === 'object') return kisalt(JSON.stringify(v), 150);
  return kisalt(v, 150);
}

export function ozetYaz({ ctx, girenler, disarida, zaman, maliyet }) {
  const L = [];
  L.push(`# Teknik Direktör — tanı paketi (V${TANI_SURUMU})`);
  L.push('');
  L.push(`Üretim: ${zaman} · Sorgusuz (hiçbir API sorgusu gönderilmedi) · Anahtar ve ham API yanıtı pakette YOK.`);
  const adli = girenler.filter((d) => d.adIcerir);
  L.push(`Dosya: ${girenler.length} · Gerçek ad içeren dosya: ${adli.length} · Dışarıda bırakılan: ${disarida.length}`);
  L.push('');
  L.push('## Modül özetleri');
  const adlar = Object.keys(ctx.ozetler);
  if (adlar.length === 0) L.push('- (hiçbir tanı modülü çalışmadı; uyarılara bakın)');
  for (const ad of adlar) {
    L.push(`### ${ad}`);
    for (const [k, v] of Object.entries(ctx.ozetler[ad]).slice(0, 30)) L.push(`- ${k}: ${degerMetni(v)}`);
  }
  // Öne çıkanlar (V8.3): modül özetleri 30 alanla kesildiği için en önemli üç sayı ayrıca yazılır.
  const one = [];
  const kd = ctx.ozetler.kurum?.kulupDenetim;
  if (kd) one.push(`- kulüp eşleşme denetimi: incelenen ${kd.incelenen} · şüpheli ${kd.supheli} · düşük eşleşme ${kd.dusukEslesme} (org/kulup-denetim.csv; düzeltme yalnız menü 23, yazılı onayla)`);
  const dg = ctx.ozetler.isim?.dogumTamGuclu;
  if (dg) one.push(`- güçlü isim önerilerinin doğum-tam kararı: ${degerMetni(dg)} (isim/oneri.csv, dogum_tam_karari)`);
  const ku = ctx.ozetler.kurum?.kupa;
  if (ku) one.push(`- ulusal/süper kupa: yazılan ${ku.yazilan}/${ku.beklenen} · eksik ${ku.eksik}${ku.apideYok ? ` (bunun ${ku.apideYok} tanesi API'de süper kupası olmayan ülke; eksik sayılmaz)` : ''}`);
  if (one.length > 0) L.push('### öne çıkanlar', ...one);
  if (ctx.isimOzeti) L.push(`### isim paketi (sayım)`, ...Object.entries(ctx.isimOzeti).filter(([k]) => k !== 'not').map(([k, v]) => `- ${k}: ${degerMetni(v)}`));
  if (ctx.eslemeOzeti) L.push('### eşleşmeler', `- kulüp: ${ctx.eslemeOzeti.kulup} · oyuncu: ${ctx.eslemeOzeti.oyuncu}`);
  if (ctx.kota) {
    L.push('### kota ve ilerleme');
    L.push(`- bugünkü kullanım: ${degerMetni(ctx.kota.kota?.bugunKullanilan)} / ${degerMetni(ctx.kota.kota?.gunlukSinir)} · ham dosya toplamı: ${ctx.kota.hamDosyaSayisi.toplam}`);
  }
  L.push('');
  L.push('## Maliyet planı (onay gerektirir; hiçbiri çalıştırılmadı)');
  L.push(`- ek sorgu kalemi: ${maliyet.kalem} · toplam sorgu: ${maliyet.toplam}${maliyet.yontem ? ` (${maliyet.yontem})` : ''}`);
  for (const [k, v] of Object.entries(maliyet.ozet ?? {}).slice(0, 12)) L.push(`- ${k}: ${degerMetni(v)}`);
  L.push('');
  L.push('## Uyarılar');
  if (ctx.uyarilar.length === 0) L.push('- (yok)');
  const UYARI_SINIR = 40;
  for (const u of ctx.uyarilar.slice(0, UYARI_SINIR)) L.push(`- ${kisalt(u, 220)}`);
  if (ctx.uyarilar.length > UYARI_SINIR) L.push(`- … ve ${ctx.uyarilar.length - UYARI_SINIR} uyarı daha (HATALAR.md / modül dosyaları)`);
  L.push('');
  L.push('## Dışarıda bırakılanlar (sızıntı kapısı ve denetimler)');
  if (disarida.length === 0) L.push('- (yok)');
  for (const d of disarida.slice(0, 20)) L.push(`- ${d.ad}: ${kisalt(d.neden, 160)}`);
  if (disarida.length > 20) L.push(`- … ve ${disarida.length - 20} dosya daha (TANI-MANIFEST.json)`);
  L.push('');
  L.push('## Dosya listesi (⚠ = gerçek ad içerir; paylaşırken dikkat)');
  const kalan = Math.max(10, OZET_SATIR_SINIRI - L.length - 6);
  const liste = [...girenler].sort((a, b) => a.ad.localeCompare(b.ad));
  for (const d of liste.slice(0, kalan)) L.push(`- ${d.adIcerir ? '⚠ ' : ''}${d.ad} (${(d.veri.length / 1024).toFixed(1)} KB)`);
  if (liste.length > kalan) {
    const sayac = {};
    for (const d of liste.slice(kalan)) { const k = d.ad.includes('/') ? d.ad.split('/')[0] : '(kök)'; sayac[k] = (sayac[k] ?? 0) + 1; }
    L.push(`- … ${liste.length - kalan} dosya daha: ${Object.entries(sayac).map(([k, v]) => `${k}/ ${v}`).join(', ')} (tamamı TANI-MANIFEST.json'da)`);
  }
  return `${L.slice(0, OZET_SATIR_SINIRI).join('\n')}\n`;
}

/** Sabit plan klasörü (veri-yerel/tani/<bu>/maliyet/plan.json): menü 22 en yeni planı burada bulur. */
export const SON_PLAN_KLASORU = 'son-plan';

/** ZIP'e giren `maliyet/` dosyalarını (ad içermeyen) hedef klasöre atomik yazar; plan.json yoksa hiçbir şey yazmaz. Döner: plan.json yolu ya da null. */
export function sonPlanYaz(girenler, hedefKlasor) {
  const maliyet = girenler.filter((d) => /^maliyet\/[^/]+$/.test(d.ad) && !d.adIcerir);
  if (!maliyet.some((d) => d.ad === 'maliyet/plan.json')) return null;
  mkdirSync(hedefKlasor, { recursive: true });
  for (const d of maliyet) {
    const hedef = resolve(hedefKlasor, d.ad.slice('maliyet/'.length));
    const gecici = `${hedef}.tmp-${process.pid}`;
    writeFileSync(gecici, d.veri);
    renameSync(gecici, hedef);
  }
  return resolve(hedefKlasor, 'plan.json');
}

// ---- ana işlev -------------------------------------------------------------------------------------------------------------------------------------------

const iki = (n) => String(n).padStart(2, '0');
export const damga = (d) => `${d.getFullYear()}${iki(d.getMonth() + 1)}${iki(d.getDate())}-${iki(d.getHours())}${iki(d.getMinutes())}`;

/**
 * @param env      ortam (varsayılan process.env). Anahtar varsa YALNIZ sızıntı taramasında kullanılır.
 * @param cikis    ZIP yolu; verilmezse `<veri-yerel>/tani/teknik-direktor-tani-<YYYYMMDD-HHMM>.zip`
 * @param simdi    () => Date (test)
 * @param moduller test için: { kalibrasyon|isim|kurum|maliyet: fonksiyon | null (= yok) }
 * @returns { cikis, boyut, dosyaSayisi, adIcerenSayisi, disarida, uyarilar, manifest, boyutUyarisi }
 */
export async function taniPaketi({ env = process.env, cikis = null, simdi = () => new Date(), moduller = null, log = () => {} } = {}) {
  const klasor = veriKlasoru(env);
  const yerel = yerelKlasoru(env);
  const yerelKok = dirname(yerel);
  const anahtar = typeof env.API_FOOTBALL_KEY === 'string' && env.API_FOOTBALL_KEY.trim() !== '' ? env.API_FOOTBALL_KEY.trim() : null;
  const anahtarlar = anahtar ? [anahtar] : [];
  const calismaEnv = { ...env, [SORGUSUZ_ORTAM]: '1' };
  const eskiSorgusuz = process.env[SORGUSUZ_ORTAM];
  process.env[SORGUSUZ_ORTAM] = '1'; // modüller env parametresini yoksaysa bile sorgusuz kalır
  const ctx = { adaylar: [], disarida: [], uyarilar: [], hatalar: [], ozetler: {}, sorgular: [], isimOzeti: null, eslemeOzeti: null, kota: null };
  const zamanNesne = simdi();
  try {
    // 0) isim paketinin karar yolu (isimPaketiKur) ağırdır: bir kez kurulur, isim / kurum / maliyet modülleri paylaşır (yoksa her biri kendisi kurar).
    let isimPaketi = null;
    if (moduller === null) {
      try { isimPaketi = (await import('./isim-paketi.mjs')).isimPaketiKur({ env: calismaEnv }); } catch (h) { ctx.uyarilar.push(`isim paketi bir kez kurulamadı (${sansurle(String(h?.message ?? h), anahtar).slice(0, 120)}); modüller kendileri dener.`); }
    }
    // 1) tanı modülleri (hepsi isteğe bağlı)
    for (const m of MODULLER) {
      const y = await modulYukle(m, moduller);
      if (y.yok) { ctx.uyarilar.push(`${m.ad}: tanı modülü bulunamadı${y.sebep ? ` (${y.sebep})` : ''}; atlandı.`); continue; }
      if (y.hata) { hataKaydi(ctx, m.ad, y.hata, anahtar); continue; }
      try { sonucIsle(ctx, m.ad, await Promise.resolve(y.islev({ env: calismaEnv, ...(isimPaketi ? { isimPaketi } : {}) }))); } catch (h) { hataKaydi(ctx, m.ad, h, anahtar); }
    }
    // 2) maliyet planı (diğer modüllerin sorgularının birleşimi)
    const maliyet = { kalem: ctx.sorgular.length, toplam: ctx.sorgular.reduce((t, s) => t + (Number(s.adet) || 0), 0), ozet: {}, yontem: 'ham liste' };
    const mm = await modulYukle({ ad: 'maliyet', dosya: 'maliyet-plani.mjs', islev: 'maliyetPlani' }, moduller);
    if (mm.yok) ctx.uyarilar.push('maliyet: maliyet-plani.mjs bulunamadı; ham sorgu listesi yazıldı.');
    else if (mm.hata) hataKaydi(ctx, 'maliyet', mm.hata, anahtar);
    else {
      try {
        const r = await Promise.resolve(mm.islev({ sorgular: ctx.sorgular, env: calismaEnv, ...(isimPaketi ? { isimPaketi } : {}) }));
        sonucIsle(ctx, 'maliyet', r);
        maliyet.ozet = ctx.ozetler.maliyet ?? {};
        maliyet.yontem = 'maliyet-plani.mjs';
        const t = Number(maliyet.ozet.toplamSorgu ?? maliyet.ozet.toplam ?? maliyet.ozet.sorguToplami);
        if (Number.isFinite(t)) maliyet.toplam = t;
      } catch (h) { hataKaydi(ctx, 'maliyet', h, anahtar); }
    }
    if (maliyet.yontem === 'ham liste') {
      topla(ctx, 'maliyet/sorgular-ham.csv', csvYaz([['modul', 'kategori', 'neden', 'ucNokta', 'parametre', 'adet', 'kapsam'], ...ctx.sorgular.map((s) => [s.modul, s.kategori ?? '', s.neden ?? '', s.ucNokta ?? '', typeof s.parametre === 'object' ? JSON.stringify(s.parametre) : (s.parametre ?? ''), s.adet ?? '', s.kapsam ?? ''])]));
    }
    // 3) mevcut yerel dosyalar
    const yerelAdimlar = [
      ['katmanlar', () => katmanlariTopla(ctx, { yerel, klasor })], ['editör', () => editorTopla(ctx, { yerel })], ['isim', () => isimTopla(ctx, { env, yerelKok })],
      ['raporlar', () => raporTopla(ctx, { yerelKok })], ['eşleşme', () => eslemeTopla(ctx, { klasor })], ['kota', () => kotaTopla(ctx, { klasor })],
    ];
    for (const [ad, f] of yerelAdimlar) { try { f(); } catch (h) { hataKaydi(ctx, `yerel-${ad}`, h, anahtar); } }

    // 4) SIZINTI KAPISI (üretilen dosyalar dahil bütün adaylar); aynı yol iki kez gelirse sonuncusu kalır
    const harita = new Map();
    for (const d of ctx.adaylar) harita.set(d.ad, d);
    const girenler = [];
    const disarida = [...ctx.disarida];
    for (const d of harita.values()) {
      const neden = sizintiNedeni(d, anahtarlar);
      if (neden) { disarida.push({ ad: d.ad, neden: `sızıntı kapısı ${neden}` }); ctx.uyarilar.push(`sızıntı kapısı: ${d.ad} ZIP'e girmedi (${neden.split(':')[0]}).`); } else girenler.push(d);
    }
    // 5) HATALAR.md, OZET.md, TANI-MANIFEST.json
    const zaman = zamanNesne.toISOString();
    if (ctx.hatalar.length > 0) {
      const hMd = `# Modül hataları (anahtar sansürlü)\n\n${ctx.hatalar.map((h) => `## ${h.ad}\n\n\`\`\`\n${h.metin}\n\`\`\`\n`).join('\n')}`;
      const hd = { ad: 'HATALAR.md', veri: Buffer.from(hMd, 'utf8'), adIcerir: false, kaynak: 'tani-paketi' };
      const n = sizintiNedeni(hd, anahtarlar);
      if (n) disarida.push({ ad: hd.ad, neden: `sızıntı kapısı ${n}` }); else girenler.push(hd);
    }
    const ozetMd = { ad: 'OZET.md', veri: Buffer.from(ozetYaz({ ctx, girenler, disarida, zaman, maliyet }), 'utf8'), adIcerir: false, kaynak: 'tani-paketi' };
    girenler.push(ozetMd);
    const manifest = {
      arac: 'teknik-direktor-tani-paketi', surum: TANI_SURUMU, uretim: zaman, sorgusuz: true,
      dosyalar: girenler.map((d) => ({ dosya: d.ad, boyut: d.veri.length, sha256: sha256(d.veri), adIcerir: d.adIcerir, kaynak: d.kaynak })),
      disarida,
      uyari: 'API anahtarı ve ham API yanıtı bu pakete girmez. adIcerir=true dosyalar gerçek ad içerir.',
    };
    const manifestDosya = { ad: 'TANI-MANIFEST.json', veri: Buffer.from(JSON.stringify(manifest, null, 1), 'utf8'), adIcerir: false, kaynak: 'tani-paketi' };
    if (sizintiNedeni(manifestDosya, anahtarlar)) throw new Error('TANI-MANIFEST.json sızıntı kapısına takıldı (beklenmeyen durum).');
    girenler.push(manifestDosya);
    // 6) ZIP
    const hedef = resolve(cikis ?? resolve(yerelKok, 'tani', `teknik-direktor-tani-${damga(zamanNesne)}.zip`));
    const zip = zipYaz([ozetMd, manifestDosya, ...girenler.filter((d) => d !== ozetMd && d !== manifestDosya).sort((a, b) => a.ad.localeCompare(b.ad))].map((d) => ({ ad: d.ad, veri: d.veri })));
    mkdirSync(dirname(hedef), { recursive: true });
    const gecici = `${hedef}.tmp-${process.pid}`; // atomik: yarım ZIP kalmaz (Buffer yazımı için ortak.atomikYaz kullanılmaz: o JSON'a çevirir)
    writeFileSync(gecici, zip);
    renameSync(gecici, hedef);
    // Menü 22 (plan-calistir) planı ZIP'i açmadan bulabilsin: AD İÇERMEYEN maliyet dosyaları sabit klasöre de yazılır (veri-yerel/tani/son-plan/maliyet/). Sorgu yok.
    const sonPlan = sonPlanYaz(girenler, resolve(yerelKok, 'tani', SON_PLAN_KLASORU, 'maliyet'));
    const boyutUyarisi = zip.length > ZIP_BOYUT_UYARISI;
    if (boyutUyarisi) log(`UYARI: ZIP ${(zip.length / 1048576).toFixed(0)} MB (> 100 MB); paylaşmak yerine OZET.md içeriğini yapıştırmak daha kolay olabilir.`);
    return { sonPlan, cikis: hedef, boyut: zip.length, dosyaSayisi: girenler.length, adIcerenSayisi: girenler.filter((d) => d.adIcerir).length, disarida, uyarilar: ctx.uyarilar, manifest, boyutUyarisi, dosyalar: girenler.map((d) => d.ad) };
  } finally {
    if (eskiSorgusuz === undefined) delete process.env[SORGUSUZ_ORTAM]; else process.env[SORGUSUZ_ORTAM] = eskiSorgusuz;
  }
}

/** CLI girişi: `cli.mjs tani`. Döner çıkış kodu. */
export async function komutSatiri(secenek = {}, env = process.env, yaz = (m) => console.log(m)) {
  const r = await taniPaketi({ env, cikis: typeof secenek.cikis === 'string' ? secenek.cikis : null, log: yaz });
  yaz(`Tanı paketi hazır: ${r.cikis}`);
  yaz(`Boyut: ${(r.boyut / 1024).toFixed(0)} KB · dosya: ${r.dosyaSayisi} · ad içeren dosya: ${r.adIcerenSayisi} · dışarıda bırakılan: ${r.disarida.length} · uyarı: ${r.uyarilar.length}`);
  if (r.sonPlan) yaz(`Maliyet planı (menü 22 bunu okur): ${r.sonPlan}`);
  yaz('Hiçbir API sorgusu gönderilmedi. Anahtar ve ham API yanıtı pakete girmedi. ZIP yüklenemezse ZIP içindeki OZET.md içeriğini yapıştırın.');
  return 0;
}
