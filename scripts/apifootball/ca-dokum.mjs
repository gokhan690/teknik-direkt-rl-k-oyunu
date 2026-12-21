// `ca-dokum`: oyuncu başına CA değişiminin ÖZELLİK ve İSTATİSTİK bazında dökümü (sorgu yok; yerel reyting-sonuc.json + oyun-paketi.json).
// Zincir: ham istatistik → 90 dk oran → düzeltmeler (lig sınıfı, takım hücum/savunma, rakibin topa sahipliği, rol) → mevki-sınıf öncülünde z
//         → güvenilirlik/büzülme (K) → uygulanan değişim → CA payı. CA payları, yuvarlamadan ÖNCEKİ CA farkının tam toplamıdır:
//   CAham = en iyi doğal mevkide Σ w_i·özellik_i / Σ w_i ; yeni en iyi mevki p için pay_i = w_i·Δözellik_i / Σw ;
//   Σ pay_i + mevkiDegisimi = CAham(yeni) − CAham(eski)  (mevkiDegisimi: en iyi mevki değiştiyse ≤ 0 düzeltme terimi, yoksa 0).
// Çıktı AD İÇERMEZ (oyunun benzetilmiş adı ve kimlik); gerçek (API) ad yalnız `--oyuncu` süzgecinde yerel olarak eşleşme için okunur, yazılmaz.

import { csvYaz } from './metin.mjs';
import { ATTR_KEYS } from './reyting.mjs';
import { caHam, dogalMevkiler, mevkiPuani } from './deger-tahmin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, oyuncuGosterim } from './gosterim-ad.mjs';

/** Özellik başına CA payı. `attrs`/`yeniAttrs`: 53 uzunluklu dizi (10..200). Dönüş: { caHamOnce, caHamYeni, mevki, paylar[i], mevkiDegisimi, toplam }. */
export function caPaylari(attrs, yeniAttrs, posFam, esit) {
  const caHamOnce = caHam(attrs, posFam, esit);
  const caHamYeni = caHam(yeniAttrs, posFam, esit);
  let mevki = null; let en = -Infinity;
  for (const p of dogalMevkiler(posFam, esit.posNatural)) {
    const s = mevkiPuani(yeniAttrs, esit.posWeights[p], esit.posWeightSums[p]);
    if (s > en) { en = s; mevki = p; }
  }
  const w = esit.posWeights[mevki];
  const toplamW = esit.posWeightSums[mevki];
  const paylar = attrs.map((a, i) => ((yeniAttrs[i] - a) * w[i]) / toplamW);
  const mevkiDegisimi = mevkiPuani(attrs, w, toplamW) - caHamOnce;
  const toplam = paylar.reduce((a, b) => a + b, 0) + mevkiDegisimi;
  return { caHamOnce, caHamYeni, mevki, paylar, mevkiDegisimi, toplam, agirlik: w.map((x) => x / toplamW) };
}

const htmlKac = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sade = (s) => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const n2 = (v, k = 2) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(k)) : null);

function oyuncuDokumu(s, g, esit, isim = KURGUSAL_COZUCU) {
  const adG = oyuncuGosterim(isim, s.oyunKimlik, s.ad); // gösterim adı (V8.1): gerçek isim modu açık + doğrulanmış kayıt varsa gerçek ad; kurgusal ad yalnız denetim alanında
  const r = s.reyting;
  const attrs = g.game.attrs;
  const yeniAttrs = [...attrs];
  const uygulanan = [];
  for (const [ad, a] of Object.entries(r.adaylar ?? {})) {
    const i = ATTR_KEYS.indexOf(ad);
    if (i < 0 || a.olcek !== undefined || typeof a.deger !== 'number') continue;
    if (a.uygulanir === true) { yeniAttrs[i] = a.deger; uygulanan.push(ad); }
  }
  const cp = caPaylari(attrs, yeniAttrs, g.game.posFam, esit);
  const satir = (ad, a, uyg) => {
    const i = ATTR_KEYS.indexOf(ad);
    const ge = a.gerekce ?? {};
    const kal = ge.kalibrasyon ?? null;
    const sn = kal?.siniflar ?? [];
    return {
      ozellik: ad, once: a.onceki ?? attrs[i], sonra: a.deger, delta: a.deger - (a.onceki ?? attrs[i]), uygulandi: uyg, kaynak: a.koruma?.kaynak ?? null, karar: a.koruma?.karar ?? null,
      caPayi: uyg ? n2(cp.paylar[i], 3) : 0, caAgirligi: n2(cp.agirlik[i], 4),
      zBilesik: ge.zBilesik ?? null, Ra: ge.Ra ?? null, rho: kal?.rho ?? null, tau: kal?.tau ?? null, olcumGurultusu: kal?.olcumGurultusu ?? null, kazancK: kal?.kazanc ?? ge.R ?? null,
      zPaket: sn.length ? n2(sn.reduce((t, c) => t + c.pay * c.zPaket, 0) / (sn.reduce((t, c) => t + c.pay, 0) || 1), 3) : null,
      beklenenZ: sn.length ? n2(sn.reduce((t, c) => t + c.pay * c.beklenenZ, 0) / (sn.reduce((t, c) => t + c.pay, 0) || 1), 3) : null,
      yenilik: sn.length ? n2(sn.reduce((t, c) => t + c.pay * c.yenilik, 0) / (sn.reduce((t, c) => t + c.pay, 0) || 1), 3) : null,
      istatistikKirpma: kal?.istatistikKirpma ?? null, naifHedef: kal?.naifHedef ?? ge.hedef ?? null, degerFarki: kal?.degerFarki ?? null, adimSiniri: ge.adimSiniri ?? null, kisitlar: (ge.kisitlar ?? []).join('|'),
      metrikler: (ge.metrikler ?? []).map((m) => {
        const sz = m.sezonlar ?? [];
        const dk = sz.reduce((t, x) => t + (x.dakika ?? 0), 0);
        const ag = (f) => (dk > 0 ? sz.reduce((t, x) => t + (x[f] ?? 0) * (x.dakika ?? 0), 0) / dk : null);
        return {
          metrik: m.ad, apiAlan: (m.apiAlan ?? []).join('+'), agirlik: m.agirlik ?? null, butceCarpani: m.butceCarpani ?? null, isaret: m.isaret ?? null, guvenilirlik: m.guvenilirlik ?? null, zMetrik: m.z ?? null,
          dakika: dk, oran90: n2(ag('deger90'), 3), beklenen: n2(ag('beklenen'), 3), sapma: n2(ag('sapma'), 3), takimCarpani: n2(ag('takimCarpani'), 3), rakipTopCarpani: n2(ag('rakipTopCarpani'), 3),
        };
      }),
    };
  };
  const ozellikler = [];
  for (const [ad, a] of Object.entries(r.adaylar ?? {})) {
    if (a.olcek !== undefined || typeof a.deger !== 'number') continue;
    ozellikler.push(satir(ad, a, a.uygulanir === true));
  }
  ozellikler.sort((x, y) => (x.caPayi ?? 0) - (y.caPayi ?? 0));
  return {
    oyunKimlik: s.oyunKimlik, ad: adG.ad, kurgusal_ad: s.ad, paket_kimligi: s.oyunKimlik, ad_kaynagi: adG.gercek ? 'gercek' : 'kurgusal', mevki: s.kimlik?.oyuncu?.oyunMevki ?? null, enIyiMevki: cp.mevki, caOnce: s.yeni?.caOnce ?? null, caYeni: s.yeni?.caYeni ?? null,
    caHamOnce: n2(cp.caHamOnce, 3), caHamYeni: n2(cp.caHamYeni, 3), caHamFark: n2(cp.caHamYeni - cp.caHamOnce, 3), paylarToplami: n2(cp.toplam, 3), mevkiDegisimi: n2(cp.mevkiDegisimi, 3),
    baglam: r.baglam ?? null, etkinDakika: r.etkinDakika ?? null, guven: r.guven ?? null, sezonlar: r.sezonlar ?? [], degerOnce: s.yeni?.tahmin?.deger?.once ?? null, degerSonra: s.yeni?.tahmin?.deger?.sonra ?? null, ozellikler,
  };
}

/** `oyuncu`: oyunKimlik | oyun adı parçası | (yerel) API adı parçası; virgülle birden çok. Verilmezse `enCok` kadar en çok CA kaybeden (`sirala: 'mutlak'` ise |ΔCA| en büyükler). */
export function caDokumuKur({ sonuc, dok }, { oyuncu = null, enCok = 20, hepsi = false, sirala = 'kayip', isim = KURGUSAL_COZUCU } = {}) {
  const esit = dok.esit;
  if (!esit) throw new Error('oyun-paketi.json içinde esit (ağırlık tablosu) yok: önce `npm run api:paket`.');
  const oyunByKey = new Map();
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) oyunByKey.set(p.key, p);
  const aday = sonuc.filter((s) => s.kategori !== 'oyun-verisi-yok' && s.reyting?.durum === 'tamam' && s.yeni && oyunByKey.get(s.oyunKimlik)?.game?.attrs && Array.isArray(oyunByKey.get(s.oyunKimlik).game.posFam));
  let secilen;
  if (oyuncu) {
    const sorgular = String(oyuncu).split(',').map(sade).filter(Boolean);
    secilen = aday.filter((s) => sorgular.some((q) => sade(s.oyunKimlik) === q || sade(s.ad).includes(q) || sade(isim.oyuncu(s.oyunKimlik, s.ad)).includes(q) || sade(s.kimlik?.oyuncu?.apiAd).includes(q)));
  } else {
    const fark = (x) => x.yeni.caYeni - x.yeni.caOnce;
    secilen = [...aday].sort(sirala === 'mutlak' ? (a, b) => Math.abs(fark(b)) - Math.abs(fark(a)) || fark(a) - fark(b) : (a, b) => fark(a) - fark(b));
    if (!hepsi) secilen = secilen.slice(0, enCok);
  }
  return secilen.map((s) => oyuncuDokumu(s, oyunByKey.get(s.oyunKimlik), esit, isim));
}

const KOLON = ['oyunKimlik', 'ad', 'mevki', 'ozellik', 'once', 'sonra', 'delta', 'uygulandi', 'kaynak', 'karar', 'caPayi', 'caAgirligi', 'metrik', 'apiAlan', 'dakika', 'oran90', 'beklenen', 'sapma', 'takimCarpani', 'rakipTopCarpani', 'agirlik', 'butceCarpani', 'isaret', 'guvenilirlik', 'zMetrik', 'zBilesik', 'Ra', 'rho', 'tau', 'olcumGurultusu', 'kazancK', 'zPaket', 'beklenenZ', 'yenilik', 'istatistikKirpma', 'naifHedef', 'degerFarki', 'adimSiniri', 'kisitlar', 'caHamFark', 'paylarToplami', 'mevkiDegisimi', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']; // son üç sütun YALNIZ denetim (ad sütunu gösterim adıdır)

export function caDokumCsv(oyuncular) {
  const satirlar = [];
  for (const o of oyuncular) {
    for (const z of o.ozellikler) {
      const temel = { oyunKimlik: o.oyunKimlik, ad: o.ad, kurgusal_ad: o.kurgusal_ad, paket_kimligi: o.paket_kimligi, ad_kaynagi: o.ad_kaynagi, mevki: o.mevki, ...z, caHamFark: o.caHamFark, paylarToplami: o.paylarToplami, mevkiDegisimi: o.mevkiDegisimi };
      const ms = z.metrikler.length ? z.metrikler : [{}];
      // CA payı ve değişim her özellik için YALNIZ ilk satırda yazılır (özelliğin birden çok istatistik satırı toplamı şişirmesin).
      const TEKIL = new Set(['once', 'sonra', 'delta', 'caPayi', 'caHamFark', 'paylarToplami', 'mevkiDegisimi']);
      ms.forEach((m, j) => satirlar.push(KOLON.map((k) => (j > 0 && TEKIL.has(k) ? '' : (m[k] ?? temel[k] ?? '')))));
    }
  }
  return csvYaz([KOLON, ...satirlar]);
}

/** Bir oyuncunun döküm bölümü (özellik tablosu): bağımsız sayfa ve pilot raporuna gömülen katlanmış bölüm aynı parçayı kullanır. */
function oyuncuBolumu(o, baslikEtiketi = 'h2') {
  const ozel = o.ozellikler.filter((z) => z.uygulandi).map((z) => `<tr><td>${htmlKac(z.ozellik)}</td><td>${z.once} → ${z.sonra}</td><td>${z.delta}</td><td>${z.caPayi}</td><td>${z.zBilesik ?? ''}</td><td>${z.rho ?? ''}</td><td>${z.kazancK ?? ''}</td><td>${z.yenilik ?? ''}</td><td>${htmlKac(z.metrikler.map((m) => `${m.metrik} (z ${m.zMetrik}, bütçe ×${m.butceCarpani})`).join('; '))}</td></tr>`).join('');
  return `<section><${baslikEtiketi}>${htmlKac(o.ad)} <small>${htmlKac(o.mevki ?? '')} · CA ${o.caOnce} → ${o.caYeni} · ham fark ${o.caHamFark} (paylar ${o.paylarToplami}, mevki düzeltmesi ${o.mevkiDegisimi})</small></${baslikEtiketi}>
<table><tr><th>Özellik</th><th>Değer</th><th>Δ</th><th>CA payı</th><th>z istatistik</th><th>ρ</th><th>K</th><th>yenilik</th><th>istatistikler</th></tr>${ozel || '<tr><td colspan="9">Uygulanan özellik değişikliği yok.</td></tr>'}</table></section>`;
}

/**
 * Pilot raporuna gömülecek KATLANMIŞ bölüm: en çok değişen oyuncuların özellik bazlı CA dökümü + tam dökümün (aynı klasördeki ca-dokum.html/.csv) bağlantısı.
 * Oyuncu yoksa boş dize. Veri hesaplanmış sayılardır (ad içermez; oyunun benzetilmiş adı).
 */
export function caDokumBolumu(oyuncular, { tamDosya = 'ca-dokum.html', csvDosya = 'ca-dokum.csv' } = {}) {
  if (!oyuncular || oyuncular.length === 0) return '';
  const ic = oyuncular.map((o) => oyuncuBolumu(o, 'h4')).join('\n');
  return `<h2>CA değişimi dökümü: en çok değişen ${oyuncular.length} oyuncu (özellik bazında)</h2>
<details id="ca-dokum"><summary>Aç: hangi özellikten kaç CA, hangi istatistiğin etkisiyle (katlanmış)</summary>
<p class="mut">CA payları yuvarlamadan önceki farkın toplamıdır. Zincir: ham istatistik → 90 dk oran → düzeltmeler (lig sınıfı, takım, rakibin topa sahipliği, rol) → z → K → uygulanan Δ → CA payı. Tam döküm (daha çok oyuncu, her istatistik satırı): <a href="${htmlKac(tamDosya)}">${htmlKac(tamDosya)}</a> · <a href="${htmlKac(csvDosya)}">${htmlKac(csvDosya)}</a>.</p>
${ic}
</details>`;
}

export function caDokumHtml(oyuncular, { baslik = 'CA değişimi dökümü' } = {}) {
  const bol = oyuncular.map((o) => oyuncuBolumu(o)).join('\n');
  return `<!doctype html><meta charset="utf-8"><title>${htmlKac(baslik)}</title><style>body{font:14px system-ui;margin:16px;background:#111;color:#ddd}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #444;padding:3px 6px}small{color:#9ab}</style><h1>${htmlKac(baslik)}</h1><p>CA payları yuvarlamadan önceki farkın toplamıdır; kaynak veri ad içermez. Zincir: ham istatistik → 90 dk oran → düzeltmeler → z → K → uygulanan Δ → CA payı.</p>${bol}`;
}

/** CLI: rapor/ca-dokum.csv + .html. Sorgu yok. */
export function caDokumYaz({ env = process.env, oyuncu = null, enCok = 20, hepsi = false, sirala = 'kayip', isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const sonuc = jsonOku(yol(klasor, 'reyting-sonuc.json'), null);
  if (!dok || !sonuc) throw new Error('Yerel veri yok: oyun-paketi.json ve reyting-sonuc.json gerekli (önce menü 7: eşleştir + reytingleri hesapla). Sorgu gönderilmedi.');
  const o = caDokumuKur({ sonuc: sonuc.sonuc, dok }, { oyuncu, enCok, hepsi, sirala, isim: cozucuAl(isim, env) });
  const rapor = yol(klasor, 'rapor');
  atomikYaz(yol(rapor, 'ca-dokum.csv'), caDokumCsv(o));
  atomikYaz(yol(rapor, 'ca-dokum.html'), caDokumHtml(o));
  return { oyuncu: o.length, csv: yol(rapor, 'ca-dokum.csv'), html: yol(rapor, 'ca-dokum.html'), ozet: o };
}
