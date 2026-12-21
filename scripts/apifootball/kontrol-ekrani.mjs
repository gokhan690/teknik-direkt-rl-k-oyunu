// V8.1 TEK HTML KONTROL EKRANI (GUNCELLE sonucu): veri-yerel/raporlar/kontrol.html. Yerel dosyadır: ağdan HİÇBİR şey yüklemez (dış betik/stil/yazı tipi/görsel yok).
// İçerik: genel sonuç (geçti/kaldı), adım adım tablo, korunanlar (önce/sonra), editör ayarı etkisi, gerçek isim paketi sayıları ve eksik nedenleri, menü başına terminal özeti +
// CSV/HTML bağlantıları, ONAY BEKLEYEN ek sorgular (çalıştırılmaz), gerçek isim modu durumu. Gerçek adlar bu sayfada yalnız kullanıcının kendi bilgisayarında bulunan yerel raporlara bağlantı olarak geçer.
// `kontrolHtml(model)` SAF işlevdir (diske dokunmaz); diskten okunan kısım `modeliZenginlestir`dedir.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { csvOku } from './metin.mjs';
import { atomikYaz, jsonOku } from './ortak.mjs';
import { GERI_AL_DOSYASI, hocaKipiDurumu, ISIM_YOLU, KONTROL_DOSYASI, SURUM_ETIKET, VERI_KLASORU } from './guncelle.mjs';

const V = VERI_KLASORU;
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const virgul = (n) => String(n).replace('.', ',');
const mb = (b) => `${virgul((b / 1048576).toFixed(1))} MB`;
const sayi = (n) => (typeof n === 'number' ? n.toLocaleString('tr-TR') : '—');
/** kontrol.html'den (veri-yerel/raporlar/) kök'e göreli yola bağlantı; her parça kodlanır (Türkçe/boşluklu klasör adları). */
const baglanti = (rel) => `../../${String(rel).split('/').map(encodeURIComponent).join('/')}`;

/** Menü başına rapor kataloğu (kök'e göre göreli dosya adları). Var olan dosyalar bağlantı olur; olmayanlar "üretilmedi". */
export const RAPOR_KATALOGU = [
  { menu: 2, baslik: 'Lig ve kulüp doğrulama / eşleşmeyen kulüpler', dosyalar: [`${V}/ligler-dogrulama.md`, `${V}/eslesmeyen-kulupler.csv`, `${V}/esleme-tani.json`] },
  { menu: 6, baslik: 'Kota ve indirme ilerlemesi', dosyalar: [] },
  { menu: 7, baslik: 'Oyuncu eşleştirme ve reyting', dosyalar: [`${V}/inceleme.csv`, `${V}/eslesmeyen.csv`, `${V}/pilot-100.csv`, `${V}/pilot-100.md`, `${V}/reyting-ozet.json`] },
  { menu: 8, baslik: 'Eski / yeni özellik karşılaştırması', dosyalar: [`${V}/rapor/karsilastirma.html`, `${V}/rapor/karsilastirma.csv`, `${V}/rapor/karsilastirma-guncel.html`, `${V}/rapor/karsilastirma-guncel.csv`] },
  { menu: 9, baslik: 'Kalibrasyon katmanları ve gerçek isim paketi', dosyalar: ['veri-yerel/kalibrasyon/karsilastirma.md', 'veri-yerel/kalibrasyon/karsilastirma.csv', 'veri-yerel/isimler/isim-raporu.csv', 'veri-yerel/isimler/gercek-isimler-lig-kimligi.json', 'veri-yerel/isimler/gercek-isimler-oyuncu-huni.csv'] },
  { menu: 12, baslik: 'Çözülmemiş kulüpler inceleme dosyası', dosyalar: [`${V}/kulup-inceleme.html`, `${V}/kulup-inceleme.csv`] },
  { menu: 14, baslik: 'Kulüp editör ayarı raporu', dosyalar: [`${V}/rapor/kulup-ayari.html`, `${V}/rapor/kulup-ayari.csv`, `${V}/rapor/kulup-ayari-kadro.csv`] },
  { menu: 16, baslik: 'Tarihli ayrılış/geliş kaynak denetimi', dosyalar: [`${V}/rapor/ayrilis-denetim.html`, `${V}/rapor/ayrilis-denetim.csv`, `${V}/rapor/ayrilis-mukerrer.csv`, `${V}/rapor/ayrilis-denetim-guncel.html`, `${V}/rapor/ayrilis-denetim-guncel.csv`] },
  { menu: 17, baslik: 'Düşük dakika denetimi', dosyalar: [`${V}/rapor/dusuk-dakika-denetim.csv`, `${V}/rapor/dusuk-dakika-denetim-guncel.csv`] },
  { menu: 18, baslik: 'CA/PA dağılımı', dosyalar: ['veri-yerel/ca-pa-dagilim.csv', 'veri-yerel/ca-pa-dagilim.txt'] },
  { menu: 19, baslik: 'Pilot raporu', dosyalar: [`${V}/rapor/pilot.html`, `${V}/rapor/pilot.csv`, `${V}/rapor/pilot-guncel.html`, `${V}/rapor/pilot-guncel.csv`] },
];
/** Menüsüz ek raporlar (CA dökümü, değer/maaş denetimi, mükerrer denetim, doluluk). */
export const EK_RAPORLAR = [`${V}/rapor/ca-dokum.html`, `${V}/rapor/ca-dokum.csv`, `${V}/rapor/deger-denetim.csv`, `${V}/rapor/deger-denetim.json`, `${V}/rapor/mukerrer-denetim.csv`, `${V}/rapor/mukerrer-denetim.json`, `${V}/doluluk.md`];

const TANI_DOSYALARI = [
  { ad: 'İsim raporu (satır satır neden/ayrıntı: hoca, kulüp, lig, kupa)', rel: 'veri-yerel/isimler/isim-raporu.csv' },
  { ad: 'Lig/kupa kimlik tablosu (kanıt ve güven)', rel: 'veri-yerel/isimler/gercek-isimler-lig-kimligi.json' },
  { ad: 'Oyuncu hunisi (eşleşme > isim > reyting > kalibrasyon, neden kodlarıyla)', rel: 'veri-yerel/isimler/gercek-isimler-oyuncu-huni.csv' },
  { ad: 'Eşleşmeyen kulüpler (kanıtlar ve adaylar)', rel: `${V}/eslesmeyen-kulupler.csv` },
  { ad: 'Eşleştirme tanısı (ad içermez)', rel: `${V}/esleme-tani.json` },
];

const dosyaVar = (kok, rel) => { try { return statSync(join(kok, ...rel.split('/'))).isFile(); } catch { return false; } };
const dosyaBoyutu = (kok, rel) => { try { return statSync(join(kok, ...rel.split('/'))).size; } catch { return 0; } };

/** İsim paketi sayıları (kulüp/hoca/lig/kupa/oyuncu…), tam adlı oyuncu sayısı ve eksik nedenleri (isim-raporu.csv). Paket yoksa `paketVar: false`. */
export function isimOzeti(kok, env = process.env) {
  const yol = join(kok, ...ISIM_YOLU.split('/'));
  const mod = String(env.API_FOOTBALL_ISIM_MODU ?? '').trim().toLowerCase();
  const o = { paketVar: false, boyut: 0, sayilar: {}, tamAdli: 0, durumlar: [], eksik: [], tani: [], mod: { arac: 'kapali-paket-yok', kaynak: 'paket yok (kurgusal adlarla çalışır; menü 9)' } };
  o.tani = TANI_DOSYALARI.map((t) => ({ ...t, var: dosyaVar(kok, t.rel) }));
  const paket = jsonOku(yol, null);
  if (!paket || typeof paket !== 'object') return o;
  o.paketVar = true;
  o.boyut = dosyaBoyutu(kok, ISIM_YOLU);
  for (const [anahtar, deger] of Object.entries(paket)) {
    if (deger && typeof deger === 'object' && !Array.isArray(deger)) o.sayilar[anahtar] = Object.keys(deger).length;
  }
  if (paket.oyuncular && typeof paket.oyuncular === 'object') o.tamAdli = Object.values(paket.oyuncular).filter((x) => x && typeof x === 'object' && typeof x.tam === 'string' && x.tam !== '').length;
  // Hoca kipleri (V8.2): iki ayrı paketin hoca sayısı, kayıtlı tercih ve etkin kip (gercek-isimler.json'un üst verisi). Dosya yoksa null.
  o.hocaKipleri = hocaKipiDurumu(kok);
  const kurgusal = mod === 'kurgusal';
  o.mod = { arac: kurgusal ? 'kapali' : 'acik', kaynak: kurgusal ? 'API_FOOTBALL_ISIM_MODU=kurgusal ile kapatılmış' : 'paket var: araçta varsayılan AÇIK (kapatmak için API_FOOTBALL_ISIM_MODU=kurgusal ya da --isim kurgusal)' };
  const csvYolu = join(kok, 'veri-yerel', 'isimler', 'isim-raporu.csv');
  if (existsSync(csvYolu)) {
    try {
      const { baslik, satirlar } = csvOku(readFileSync(csvYolu, 'utf8'));
      const iTur = baslik.indexOf('tur');
      const iDurum = baslik.indexOf('durum');
      const iNeden = baslik.indexOf('neden');
      if (iTur >= 0 && iDurum >= 0 && iNeden >= 0) {
        const durum = new Map();
        const eksik = new Map();
        for (const s of satirlar) {
          const t = s[iTur] ?? '';
          const d = s[iDurum] ?? '';
          const n = s[iNeden] ?? '';
          const dk = `${t}\u0000${d}`;
          durum.set(dk, (durum.get(dk) ?? 0) + 1);
          if (d !== 'yazildi' && d !== 'aday' && n !== '') { const k = `${t}\u0000${n}`; eksik.set(k, (eksik.get(k) ?? 0) + 1); }
        }
        o.durumlar = [...durum].map(([k, adet]) => { const [tur, d] = k.split('\u0000'); return { tur, durum: d, adet }; }).sort((a, b) => (a.tur < b.tur ? -1 : a.tur > b.tur ? 1 : a.durum < b.durum ? -1 : 1));
        o.eksik = [...eksik].map(([k, adet]) => { const [tur, neden] = k.split('\u0000'); return { tur, neden, adet }; }).sort((a, b) => b.adet - a.adet || (a.tur < b.tur ? -1 : 1)).slice(0, 60);
      }
    } catch { /* okunamadı: tablo boş kalır */ }
  }
  return o;
}


/** Rapor kataloğu: her menü için var/yok bayrağıyla dosyalar; katalogda olmayan rapor klasörü dosyaları "diğer" altında. */
export function raporlariTopla(kok) {
  const gruplar = RAPOR_KATALOGU.map((g) => ({ menu: g.menu, baslik: g.baslik, dosyalar: g.dosyalar.map((rel) => ({ rel, ad: rel.split('/').pop(), var: dosyaVar(kok, rel), boyut: dosyaBoyutu(kok, rel) })) }));
  const bilinen = new Set([...RAPOR_KATALOGU.flatMap((g) => g.dosyalar), ...EK_RAPORLAR]);
  const ek = EK_RAPORLAR.map((rel) => ({ rel, ad: rel.split('/').pop(), var: dosyaVar(kok, rel), boyut: dosyaBoyutu(kok, rel) }));
  const digerler = [];
  try {
    for (const ad of readdirSync(join(kok, ...V.split('/'), 'rapor')).sort()) {
      const rel = `${V}/rapor/${ad}`;
      if (!bilinen.has(rel) && dosyaVar(kok, rel)) digerler.push({ rel, ad, var: true, boyut: dosyaBoyutu(kok, rel) });
    }
  } catch { /* rapor klasörü yok */ }
  return { gruplar, ek, digerler: digerler.slice(0, 80) };
}

/** Diskten okunan bölümleri modele ekler (saf olmayan tek yer). */
export function modeliZenginlestir({ kok, model, env = process.env }) {
  return { ...model, isim: model.isim ?? isimOzeti(kok, env), raporlar: model.raporlar ?? raporlariTopla(kok) };
}

// ---- HTML -------------------------------------------------------------------------------------------------------------------------------------

const DURUM = {
  gecti: { etiket: 'GEÇTİ', sinif: 'gecti' },
  kaldi: { etiket: 'KALDI', sinif: 'kaldi' },
  atlandi: { etiket: 'ATLANDI', sinif: 'atlandi' },
  uyari: { etiket: 'UYARI', sinif: 'uyari' },
  'onay-bekliyor': { etiket: 'ONAY BEKLİYOR', sinif: 'onay' },
};
const rozet = (d) => `<span class="r ${(DURUM[d] ?? DURUM.atlandi).sinif}">${h((DURUM[d] ?? { etiket: d }).etiket)}</span>`;
const esitRozet = (esit, ek = '') => (esit ? `<span class="r gecti">AYNI${ek}</span>` : '<span class="r kaldi">FARKLI</span>');

const STIL = `body{font:14px/1.45 Segoe UI,Arial,sans-serif;margin:0;background:#10151c;color:#e6edf3}main{max-width:1100px;margin:0 auto;padding:16px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:26px 0 8px;border-bottom:1px solid #2b3542;padding-bottom:4px}h3{font-size:14px;margin:14px 0 4px}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border:1px solid #2b3542;padding:5px 8px;text-align:left;vertical-align:top}th{background:#18202a}
.r{display:inline-block;padding:1px 8px;border-radius:10px;font-weight:600;font-size:12px}.gecti{background:#1b5e20;color:#fff}.kaldi{background:#b71c1c;color:#fff}.atlandi{background:#455a64;color:#fff}.uyari{background:#e65100;color:#fff}.onay{background:#1565c0;color:#fff}
.buyuk{font-size:18px;padding:4px 16px}.kutu{background:#18202a;border:1px solid #2b3542;border-radius:6px;padding:8px 12px;margin:8px 0}.sol{color:#9fb0c0}
pre{background:#0b0f14;border:1px solid #2b3542;padding:8px;overflow:auto;white-space:pre-wrap;margin:4px 0}a{color:#6cb6ff}details summary{cursor:pointer}code{background:#0b0f14;padding:0 4px}`;

function adimlarBolumu(m) {
  const satir = (a) => `<tr><td>${a.menu ?? '—'}</td><td>${h(a.ad)}</td><td>${rozet(a.durum)}</td><td>${a.sureMs ? `${virgul((a.sureMs / 1000).toFixed(1))} sn` : '—'}</td><td>${a.kod === null || a.kod === undefined ? '—' : h(a.kod)}</td>`
    + `<td>${a.ozet?.length ? `<details><summary>${h(a.ozet[a.ozet.length - 1].slice(0, 110))}</summary><pre>${h(a.ozet.join('\n'))}</pre></details>` : '—'}${a.logDosyasi ? `<div><a href="${baglanti(a.logDosyasi)}">log</a></div>` : ''}</td></tr>`;
  return `<h2>1. Adım adım sonuç</h2><table><tr><th>Menü</th><th>Adım</th><th>Sonuç</th><th>Süre</th><th>Çıkış</th><th>Terminal özeti</th></tr>${(m.adimlar ?? []).map(satir).join('')}</table>`;
}

function korunanBolumu(m) {
  const k = m.korunan;
  if (!k) return '<h2>2. Korunanlar</h2><p>Önce/sonra karşılaştırması yapılamadı.</p>';
  const kim = k.kimlik;
  const ham = k.ham;
  const hamSatir = (x) => `${sayi(x?.adet)} dosya, ${mb(x?.boyut ?? 0)}, iz ${h(x?.iz ?? '—')}`;
  const dosyaSatirlari = k.dosyalar.filter((d) => d.var).map((d) => `<tr><td>${h(d.etiket)}</td><td><code>${h(d.rel)}</code></td><td>${d.once === null ? 'yoktu' : 'vardı'}</td><td>${d.sonra === null ? 'yok' : 'var'}</td><td>${d.yeni ? '<span class="r atlandi">YENİ OLUŞTU</span>' : esitRozet(d.esit)}</td></tr>`).join('');
  return `<h2>2. Korunanlar (önce / sonra)</h2>
<table><tr><th>Ne</th><th>Önce</th><th>Sonra</th><th>Sonuç</th></tr>
<tr><td>Kulüp eşleşmesi (doğrulanmış / toplam)</td><td>${sayi(kim.once.dogrulandi)} / ${sayi(kim.once.toplam)}</td><td>${sayi(kim.sonra.dogrulandi)} / ${sayi(kim.sonra.toplam)}</td><td>${esitRozet(kim.esit)}</td></tr>
<tr><td>Ham veri (veri-ham\\api-football\\ham)</td><td>${hamSatir(ham.once)}</td><td>${hamSatir(ham.sonra)}</td><td>${esitRozet(ham.esit)}</td></tr>
<tr><td>Kota defteri (bugün kullanılan)</td><td>${k.kota.once ? `${h(k.kota.once.gun)}: ${sayi(k.kota.once.kullanilan)}` : '—'}</td><td>${k.kota.sonra ? `${h(k.kota.sonra.gun)}: ${sayi(k.kota.sonra.kullanilan)}` : '—'}</td><td>${esitRozet(k.kota.esit)}</td></tr>
<tr><td>İndirme ilerlemesi (kuyruktaki istek)</td><td>${k.ilerleme.once ? sayi(k.ilerleme.once.istek) : '—'}</td><td>${k.ilerleme.sonra ? sayi(k.ilerleme.sonra.istek) : '—'}</td><td>${esitRozet(k.ilerleme.esit)}</td></tr></table>
<details><summary>Korunan durum dosyaları (SHA-256 karşılaştırması)</summary><table><tr><th>Dosya</th><th>Yol</th><th>Önce</th><th>Sonra</th><th>Sonuç</th></tr>${dosyaSatirlari}</table></details>
<p class="sol">API anahtarı dosyasına (%LOCALAPPDATA%\\TeknikDirektorVeri) bu araç ERİŞMEDİ: okunmadı, taşınmadı, loglanmadı. Alt süreçler anahtarsız ve <code>API_FOOTBALL_SORGUSUZ=1</code> ile çalıştı; hiçbir API sorgusu gönderilmedi.</p>`;
}

function ayarBolumu(m) {
  const o = m.ayarEtkisi?.once;
  const s = m.ayarEtkisi?.sonra;
  if (!o?.var && !s?.var) return '<h2>3. Kulüp editör ayarı</h2><p>Editör ayarı dosyası (kulup-ayari.json) yok; doğrulanacak bir şey yok.</p>';
  const ad = (k) => h(k.gosterimAd ?? k.ad ?? k.anahtar);
  const gosterim = (x) => (x ? `+${virgul(x.onbirOrtalama)} CA (kulüpte ${typeof x.kulupteOyuncu === 'number' ? x.kulupteOyuncu : x.uygulanan} ayarlı oyuncu${typeof x.baskaKulupteOyuncu === 'number' && x.baskaKulupteOyuncu > 0 ? `; başka kulüpte ${x.baskaKulupteOyuncu} oyuncu +${virgul(x.baskaKulupteKazanc)} ayrı` : ''})` : '—');
  const satirlar = (s?.kulupler ?? o?.kulupler ?? []).flatMap((k) => ['baslangic', 'guncel'].map((kip) => {
    const k0 = o?.kulupler?.find((x) => x.anahtar === k.anahtar);
    const a = k0?.kip?.[kip];
    const b = k.kip?.[kip];
    if (!a && !b) return '';
    const ayni = a && b && Math.abs(a.onbirOrtalama - b.onbirOrtalama) < 0.005;
    const kullanilan = (s?.tabanKipi ?? o?.tabanKipi) === kip ? ' (ayarın hesaplandığı kadro)' : '';
    return `<tr><td>${ad(k)}</td><td>${kip === 'baslangic' ? 'Başlangıç kadrosu' : 'Güncel kadro'}${kullanilan}</td><td>${gosterim(a)}</td><td>${gosterim(b)}</td><td>${a && b ? (ayni ? '<span class="r gecti">DEĞİŞMEDİ</span>' : '<span class="r uyari">DEĞİŞTİ</span>') : '—'}</td></tr>`;
  })).join('');
  const sha = (x) => (x?.sha256 ? `<code>${h(x.sha256.slice(0, 16))}</code>` : '—');
  return `<h2>3. Kulüp editör ayarı (kulup-ayari.json)</h2>
<p>Ayar dosyası GÜNCELLEMEDE DEĞİŞTİRİLMEZ (ne büyütülür ne küçültülür). Aşağıda kalibrasyon katmanları yeniden üretilmeden ÖNCE ve SONRA, ayarın etkisi gösterilir: <b>kulüpte olan ayarlı oyuncuların CA kazancı ÷ 11</b> (ilk 11 farkı DEĞİL; ayarlı oyuncular ilk 11'de olmayabilir). O tarihte başka kulüpte olan ayarlı oyuncular ayrı belirtilir ve bu sayıya katılmaz.</p>
<table><tr><th>Kulüp</th><th>Kadro kipi</th><th>Önce</th><th>Sonra</th><th>Etki</th></tr>${satirlar}</table>
<p>Dosya SHA-256: önce ${sha(o)} → sonra ${sha(s)} ${o?.sha256 && s?.sha256 ? esitRozet(o.sha256 === s.sha256) : ''}. ${s?.hata ? `<span class="r uyari">${h(s.hata)}</span>` : ''}</p>
<p class="sol">Etki "DEĞİŞTİ" ise yeni kalibrasyon farklı taban üretti; ayarı yeniden hesaplamak isterseniz menü 14'ü çalıştırın (kendiliğinden yapılmaz).</p>`;
}

const kipAdi = (k) => (k === 'guncel' ? 'güncel' : k === 'baslangic' ? 'başlangıç' : 'bilinmiyor');
/** Hoca kipleri: iki paketin hoca sayısı ve etkin (tercih edilen) kip. Güncelleme tercihi DEĞİŞTİRMEZ. */
function hocaKipiSatiri(k) {
  if (!k || (k.baslangic === null && k.guncel === null && !k.etkin)) return '';
  const say = (n) => (n === null ? '—' : sayi(n));
  return `<p>Hoca kipleri: başlangıç paketi <b>${say(k.baslangic)}</b> hoca · güncel paketi <b>${say(k.guncel)}</b> hoca. ETKİN kip (oyunun okuduğu <code>gercek-isimler.json</code>): <b>${h(kipAdi(k.etkin))}</b>; kayıtlı tercih: <b>${h(k.tercih ? kipAdi(k.tercih) : 'yok (varsayılan başlangıç)')}</b>. Güncelleme bu tercihi değiştirmez; kip menü 9'da seçilir.</p>`;
}

function isimBolumu(m) {
  const i = m.isim;
  if (!i) return '';
  const modMetin = i.mod.arac === 'acik' ? '<span class="r gecti">AÇIK</span>' : i.mod.arac === 'kapali' ? '<span class="r uyari">KAPALI</span>' : '<span class="r atlandi">PAKET YOK</span>';
  const ad = { oyuncular: 'Oyuncu', kulupler: 'Kulüp (kod, stadyum dahil)', hocalar: 'Teknik direktör', ligler: 'Lig', kupalar: 'Kupa (ulusal, süper, kıta)' };
  const sayiSatiri = Object.entries(i.sayilar).map(([k, n]) => `<tr><td>${h(ad[k] ?? k)}</td><td>${sayi(n)}</td></tr>`).join('');
  const durumSatiri = i.durumlar.map((d) => `<tr><td>${h(d.tur)}</td><td>${h(d.durum)}</td><td>${sayi(d.adet)}</td></tr>`).join('');
  const eksikSatiri = i.eksik.map((e) => `<tr><td>${h(e.tur)}</td><td><code>${h(e.neden)}</code></td><td>${sayi(e.adet)}</td></tr>`).join('');
  const taniSatiri = i.tani.map((t) => `<li>${t.var ? `<a href="${baglanti(t.rel)}">${h(t.ad)}</a>` : `${h(t.ad)} <span class="r atlandi">üretilmedi</span>`}</li>`).join('');
  return `<h2>4. Gerçek isim paketi</h2>
<p>Gerçek isim modu (araç): ${modMetin} <span class="sol">${h(i.mod.kaynak)}. Oyunda: Ayarlar'daki gerçek isim anahtarı (paketi oyuna yükleyin).</span></p>
${i.paketVar ? `<p>Paket: <code>veri-yerel\\isimler\\gercek-isimler.json</code> (${mb(i.boyut)}); tam resmi adı olan oyuncu: <b>${sayi(i.tamAdli)}</b>. Bu dosya GERÇEK AD içerir: yalnız bu bilgisayarda kalır, depoya/ZIP'e girmez.</p>
<table><tr><th>Bölüm</th><th>Yazılan kayıt</th></tr>${sayiSatiri}</table>
${hocaKipiSatiri(i.hocaKipleri)}
${i.durumlar.length ? `<details><summary>Yazılan / atlanan (tür × durum)</summary><table><tr><th>Tür</th><th>Durum</th><th>Adet</th></tr>${durumSatiri}</table></details>` : ''}
${i.eksik.length ? `<h3>Eksik nedenleri (yazılmayan kayıtlar; yanlış gerçek ad atanmaz)</h3><table><tr><th>Tür</th><th>Neden kodu</th><th>Adet</th></tr>${eksikSatiri}</table>` : '<p>Eksik neden tablosu yok (isim-raporu.csv okunamadı ya da boş).</p>'}`
    : '<p><span class="r kaldi">Gerçek isim paketi bulunamadı</span> (menü 9 ya da bu güncelleme üretir; eşleşme/veri yoksa üretilemez). Araç kurgusal adlarla çalışır.</p>'}
<h3>Tanı dosyaları</h3><ul>${taniSatiri}</ul>`;
}

function raporBolumu(m) {
  const r = m.raporlar;
  if (!r) return '';
  const adimlar = m.adimlar ?? [];
  const link = (d) => (d.var ? `<a href="${baglanti(d.rel)}">${h(d.ad)}</a> <span class="sol">(${mb(d.boyut)})</span>` : `<span class="sol">${h(d.ad)} — üretilmedi</span>`);
  const grup = (g) => {
    const ad = adimlar.filter((a) => a.menu === g.menu);
    const durum = ad.length ? (ad.some((a) => a.durum === 'kaldi') ? 'kaldi' : ad.every((a) => a.durum === 'atlandi') ? 'atlandi' : ad.some((a) => a.durum === 'uyari') ? 'uyari' : ad.every((a) => a.durum === 'onay-bekliyor') ? 'onay-bekliyor' : 'gecti') : null;
    const ozet = ad.map((a) => a.ozet?.length ? `<details><summary>${h(a.ad)}: terminal özeti</summary><pre>${h(a.ozet.join('\n'))}</pre></details>` : '').join('');
    return `<tr><td>${g.menu}</td><td>${h(g.baslik)} ${durum ? rozet(durum) : ''}${ozet}</td><td>${g.dosyalar.length ? g.dosyalar.map((d) => `<div>${link(d)}</div>`).join('') : '—'}</td></tr>`;
  };
  return `<h2>5. Menü başına raporlar</h2><table><tr><th>Menü</th><th>Rapor</th><th>Dosyalar</th></tr>${r.gruplar.map(grup).join('')}
<tr><td>—</td><td>Ek raporlar (CA dökümü, değer/maaş, mükerrer, doluluk)</td><td>${r.ek.map((d) => `<div>${link(d)}</div>`).join('')}</td></tr>
${r.digerler.length ? `<tr><td>—</td><td>Diğer yerel raporlar</td><td>${r.digerler.map((d) => `<div>${link(d)}</div>`).join('')}</td></tr>` : ''}</table>`;
}

function onayBolumu(m) {
  const l = m.onayBekleyen ?? [];
  const govde = l.length ? l.map((p) => `<div class="kutu"><b>${h(p.ad)}</b> <span class="r onay">ONAY BEKLİYOR</span><div class="sol">Çalıştırılmadı. Plan çıktısı (komut: <code>${h(p.komut)}</code>):</div><pre>${h((p.satirlar ?? []).join('\n') || '(plan çıktısı boş)')}</pre></div>`).join('') : '<p>Plan çıktısı alınamadı.</p>';
  return `<h2>6. Onay bekleyen ek sorgular</h2><p>Aşağıdakiler mevcut verilerle kapatılamayan eksiklerdir. Hiçbiri bu güncellemede ÇALIŞTIRILMADI; sorgu gerektirdiğinden menüden (E/H onayıyla, önce maliyeti gösterilerek) çalıştırılabilir.</p>${govde}`;
}

/** SAF: kontrol ekranı HTML'i. `m` = guncelle() modeli + isim + raporlar. */
export function kontrolHtml(m) {
  const adimlar = m.adimlar ?? [];
  const sayim = (d) => adimlar.filter((a) => a.durum === d).length;
  const genel = m.sonuc === 'gecti' ? 'gecti' : 'kaldi';
  const kapsam = adimlar.length;
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Teknik Direktör ${h(m.surumEtiket ?? SURUM_ETIKET)} güncelleme kontrolü</title><style>${STIL}</style></head>
<body><main>
<h1>Teknik Direktör — ${h(m.surumEtiket ?? SURUM_ETIKET)} güncelleme kontrol ekranı</h1>
<div class="kutu"><span class="r buyuk ${genel}">${genel === 'gecti' ? 'GÜNCELLEME GEÇTİ' : 'GÜNCELLEME KALDI'}</span>
<table><tr><th>Sürüm</th><td>${h(m.surumEtiket ?? SURUM_ETIKET)} <span class="sol">(paket sürümü: önceki ${h(m.oncekiSurum ?? '—')} → yeni ${h(m.yeniSurum ?? '—')})</span></td></tr>
<tr><th>Tarih</th><td>${h(m.tarih ?? '')}</td></tr>
<tr><th>Güncellenen klasör</th><td><code>${h(m.kok ?? '')}</code></td></tr>
<tr><th>Yedek</th><td>${m.yedek ? `<code>${h(m.yedek.ad)}</code> (${sayi(m.yedek.dosyaSayisi)} dosya, ${mb(m.yedek.boyut ?? 0)}). Geri dönmek için <b>GERI-AL.cmd</b> çalıştırın.` : 'alınamadı'}</td></tr>
<tr><th>Adımlar</th><td>${adimlar.length ? `${sayim('gecti')} geçti, ${sayim('kaldi')} kaldı, ${sayim('uyari')} uyarı, ${sayim('onay-bekliyor')} onay bekliyor, ${sayim('atlandi')} atlandı (toplam ${kapsam})` : 'çalışmadı'}</td></tr>
${m.kurulum ? `<tr><th>Kurulum</th><td>${m.kurulum.yerinde ? 'ZIP bu klasörün üstüne açılmış; kopyalama yok' : `${sayi(m.kurulum.kopyalanan.length)} araç dosyası kopyalandı, ${sayi(m.kurulum.ayniKalan)} zaten güncel, ${sayi(m.kurulum.silinen.length)} eski araç dosyası kaldırıldı`}</td></tr>` : ''}
${m.hata ? `<tr><th>Hata</th><td><span class="r kaldi">${h(m.hata)}</span></td></tr>` : ''}</table></div>
${adimlarBolumu(m)}
${korunanBolumu(m)}
${ayarBolumu(m)}
${isimBolumu(m)}
${raporBolumu(m)}
${onayBolumu(m)}
<p class="sol">Bu sayfa yerel bir dosyadır (${h(KONTROL_DOSYASI)}); ağdan hiçbir şey yüklemez. Gerçek adlar yalnız bu bilgisayardaki yerel dosyalardadır; depoya, GitHub'a ve dağıtım paketine girmez.</p>
</main></body></html>
`;
}

/** Modeli zenginleştirip `veri-yerel/raporlar/kontrol.html` dosyasına yazar. @returns {{dosya:string}} */
export function kontrolEkraniYaz({ kok, model, env = process.env }) {
  const dosya = join(kok, ...KONTROL_DOSYASI.split('/'));
  atomikYaz(dosya, kontrolHtml(modeliZenginlestir({ kok, model, env })));
  return { dosya };
}

/** Geri alma sonrası kontrol sayfası (`veri-yerel/raporlar/geri-al.html`). */
export function geriAlHtml({ yedek, sonuc }) {
  const m = yedek.manifest;
  const tamam = sonuc.bozuk.length === 0 && sonuc.ham.esit;
  const liste = (a, n = 40) => (a.length ? `<details><summary>${a.length} dosya</summary><pre>${h(a.slice(0, n).join('\n'))}${a.length > n ? `\n… (+${a.length - n})` : ''}</pre></details>` : '0');
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><title>Teknik Direktör geri alma kontrolü</title><style>${STIL}</style></head>
<body><main><h1>Geri alma kontrolü</h1>
<div class="kutu"><span class="r buyuk ${tamam ? 'gecti' : 'kaldi'}">${tamam ? 'GERİ ALMA GEÇTİ' : 'GERİ ALMA SORUNLU'}</span>
<table><tr><th>Yedek</th><td><code>${h(yedek.ad)}</code> (${h(m.zaman)}; ${sayi(m.dosyaSayisi)} dosya)</td></tr>
<tr><th>Zaten aynı olan (yedekle özdeş)</th><td>${sayi(sonuc.dogrulanan)}</td></tr>
<tr><th>Geri yazılan</th><td>${liste(sonuc.geriYazilan)}</td></tr>
<tr><th>Güncellemenin oluşturduğu ve kaldırılan</th><td>${liste(sonuc.silinen)}</td></tr>
<tr><th>Ezilmeyen / bırakılan</th><td>${sonuc.korunan.length ? `<pre>${h(sonuc.korunan.map((k) => `${k.rel}: ${k.neden}`).join('\n'))}</pre>` : '0'}</td></tr>
<tr><th>Doğrulanamayan</th><td>${sonuc.bozuk.length ? `<span class="r kaldi">${h(sonuc.bozuk.join(', '))}</span>` : '0'}</td></tr>
<tr><th>Ham veri (adet / boyut / iz)</th><td>${sayi(sonuc.ham.once.adet)} / ${mb(sonuc.ham.once.boyut)} → ${sayi(sonuc.ham.sonra.adet)} / ${mb(sonuc.ham.sonra.boyut)} ${esitRozet(sonuc.ham.esit)}</td></tr></table></div>
<p class="sol">Geri alma ham veriye DOKUNMAZ. Bu sayfa yerel bir dosyadır (${h(GERI_AL_DOSYASI)}); ağdan hiçbir şey yüklemez.</p></main></body></html>
`;
}

export function geriAlEkraniYaz({ kok, yedek, sonuc }) {
  const dosya = join(kok, ...GERI_AL_DOSYASI.split('/'));
  atomikYaz(dosya, geriAlHtml({ yedek, sonuc }));
  return { dosya };
}
