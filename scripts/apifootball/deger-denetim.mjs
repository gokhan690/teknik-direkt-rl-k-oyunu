// `deger-denetim`: CA değişiminin piyasa değerine ve maaşa etkisi (sorgu yok; yerel reyting-sonuc.json + oyun-paketi.json). AD İÇERMEZ.
// Araç tahmini = motor ızgarası (gridV, V8) olduğundan "araç = motor" eşitliği burada ayrıca doğrulanır; gridV7 = dondurulmuş V7 (önce/sonra).
// V8 değeri = taban(CA) × yaş-mevki eğrisi × yeniden satış × algılanan potansiyel × mevki × süre(güvenle) × form × lig × kulüp × sözleşme × sakatlık × kıtlık × talep × itibar, sonra doyum.
// CA yalnız taban etkenine (üstel: ln V ≈ sabit + 0,076·CA) ve pazar doyumuna dolaylı girer. KABA sütunlar (development…market) eski sekiz kalemdir: "development" =
// taban × potansiyel × yaş × yeniden satış × mevki toplamıdır, BÜYÜME DEĞİL (29 yaşında büyüme 0 iken de pozitiftir: taban ölçeği). Gerçek bileşenler `v8_*` sütunlarındadır.

import { izgaraOku } from './deger-tahmin.mjs';
import { csvYaz } from './metin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, oyuncuGosterim } from './gosterim-ad.mjs';

const ortanca = (l) => { if (l.length === 0) return null; const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const n3 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(3)) : null);

/** Bir oyuncu için: ln değer oranı, CA başına eğim (yerel esneklik: ızgara komşu farkları), etken payları, maaş korunumu. */
export function degerAyrisimi(g, esit, caOnce, caYeni) {
  if (!g || !Array.isArray(g.gridV)) return null;
  const [lo, hi] = esit.gridDelta;
  const fark = caYeni - caOnce;
  const v0 = izgaraOku(g.gridV, 0, esit.gridDelta).deger;
  const v1 = izgaraOku(g.gridV, fark, esit.gridDelta);
  const w0 = izgaraOku(g.gridW, 0, esit.gridDelta)?.deger;
  const w1 = izgaraOku(g.gridW, fark, esit.gridDelta);
  const lnOran = v0 > 0 && v1.deger > 0 ? Math.log(v1.deger / v0) : null;
  // Yerel yarı-esneklik: ln V'nin CA'ya göre eğimi, 0 çevresinde (−3..+3 ızgara noktaları).
  const egimler = [];
  for (let d = Math.max(lo, -3); d < Math.min(hi, 3); d++) {
    const a = g.gridV[d - lo]; const b = g.gridV[d + 1 - lo];
    if (a > 0 && b > 0) egimler.push(Math.log(b / a));
  }
  const yerelEgim = egimler.length ? egimler.reduce((x, y) => x + y, 0) / egimler.length : null;
  const adlar = esit.valueParts ?? ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'];
  const parcalar = Array.isArray(g.vParts) ? Object.fromEntries(g.vParts.map((x, i) => [adlar[i] ?? `p${i}`, x / 1000])) : null;
  const kaynakli = g.wageKaynak === 'kaynakli';
  // V8 ayrıştırması: gerçek bileşenler (taban CA→değer, yaş-mevki eğrisi, yeniden satış, algılanan potansiyel, mevki, süre, form, lig, kulüp, sözleşme,
  // sakatlık, kıtlık, talep, itibar, doyum); ln×1000 ve € katkısı. "gelişim" tek kalem DEĞİLDİR: taban ölçeği ve yaş eğrisi büyüme sayılmaz.
  const anahtar = esit.valueBreakdownKeys ?? null;
  const vb = g.vBreak && anahtar ? g.vBreak : null;
  const v8Ln = vb ? Object.fromEntries(anahtar.map((k, i) => [k, vb.ln[i]])) : null;
  const v8Eur = vb ? Object.fromEntries(anahtar.map((k, i) => [k, vb.eur[i]])) : null;
  const v70 = Array.isArray(g.gridV7) ? izgaraOku(g.gridV7, 0, esit.gridDelta).deger : null;
  const v71 = Array.isArray(g.gridV7) ? izgaraOku(g.gridV7, fark, esit.gridDelta).deger : null;
  return {
    degerV7Once: v70, degerV7Sonra: v71, dakikaGuveni: vb?.guven ?? null, algilananGelisme: vb?.gelisme ?? null, v8Ln, v8Eur,
    caFark: fark, degerOnce: v0, degerSonra: v1.deger, aralikDisi: v1.aralikDisi, lnOran: n3(lnOran), yuzdeDegisim: lnOran === null ? null : n3((v1.deger / v0 - 1) * 100),
    caBasinaLn: lnOran !== null && fark !== 0 ? n3(lnOran / fark) : null, yerelYariEsneklik: n3(yerelEgim), etkenLn: parcalar,
    // CA'dan kaynaklanmayan toplam: CA'ya bağlı geliştirme payının dışındaki ln payları (yaş etkisi geliştirme içindedir; bkz. etkenLn.development)
    maas: { kaynak: g.wageKaynak ?? null, sozlesme: g.wage ?? null, tahminOnce: w0 ?? null, tahminSonra: w1?.deger ?? null, korundu: kaynakli ? true : null },
  };
}

/** Bütün hesaplanan oyuncular için tablo + özet. `sonuc`: reyting-sonuc.json; `dok`: oyun-paketi.json. */
export function degerDenetimiKur({ sonuc, dok, isim = KURGUSAL_COZUCU }) {
  const esit = dok.esit;
  const oyun = new Map();
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) oyun.set(p.key, p);
  const satirlar = [];
  for (const s of sonuc) {
    if (!s.yeni) continue;
    const p = oyun.get(s.oyunKimlik);
    const a = degerAyrisimi(p?.game, esit, s.yeni.caOnce, s.yeni.caYeni);
    if (!a) continue;
    const tool = s.yeni.tahmin?.deger?.sonra ?? null;
    const adG = oyuncuGosterim(isim, s.oyunKimlik, s.ad); // gösterim adı (V8.1); kurgusal ad yalnız denetim alanında
    satirlar.push({ oyunKimlik: s.oyunKimlik, ad: adG.ad, kurgusalAd: s.ad, adKaynagi: adG.gercek ? 'gercek' : 'kurgusal', caOnce: s.yeni.caOnce, caYeni: s.yeni.caYeni, ...a, aracMotoraEsit: tool === a.degerSonra, maasDegisti: s.yeni.tahmin?.maas?.degisti ?? null, maasSonra: s.yeni.tahmin?.maas?.sonra ?? null });
  }
  const degisen = satirlar.filter((x) => x.caFark !== 0 && x.lnOran !== null);
  const kaynakliSatir = satirlar.filter((x) => x.maas.kaynak === 'kaynakli');
  return {
    satirlar,
    ozet: {
      n: satirlar.length, caDegisen: degisen.length,
      ortancaYerelYariEsneklik: n3(ortanca(satirlar.map((x) => x.yerelYariEsneklik).filter((v) => v !== null))),
      ortancaCaBasinaLn: n3(ortanca(degisen.map((x) => x.caBasinaLn).filter((v) => v !== null))),
      aracMotoraEsitDegil: satirlar.filter((x) => !x.aracMotoraEsit).length,
      kaynakliMaasSayisi: kaynakliSatir.length, kaynakliMaasDegisen: kaynakliSatir.filter((x) => x.maasDegisti === true || x.maasSonra !== x.maas.sozlesme).length,
      vPartsVar: satirlar.filter((x) => x.etkenLn).length,
      not: 'Değer CA ile üstel değişir (≈ yerel yarı-esneklik × ΔCA); CA dışındaki etkenler (yaş, form, dakika, sözleşme, sakatlık, lig/kulüp itibarı, milli takım, talep) ΔCA ile değişmez. Araç tahmini motor ızgarasıdır.',
    },
  };
}

const V8_ANAHTAR = ['base', 'age', 'resale', 'potential', 'group', 'minutes', 'form', 'league', 'club', 'contract', 'injury', 'scarcity', 'demand', 'reputation', 'saturation'];
const KOLON = ['oyunKimlik', 'ad', 'caOnce', 'caYeni', 'caFark', 'degerV7Once', 'degerV7Sonra', 'degerOnce', 'degerSonra', 'dakikaGuveni', 'algilananGelisme', 'yuzdeDegisim', 'lnOran', 'caBasinaLn', 'yerelYariEsneklik', 'development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market', ...V8_ANAHTAR.map((k) => `v8_${k}`), 'maasKaynak', 'maasSozlesme', 'maasTahminOnce', 'maasTahminSonra', 'maasSonra', 'aracMotoraEsit', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']; // son üç sütun YALNIZ denetim (ad sütunu gösterim adıdır)
export function degerDenetimCsv(satirlar) {
  const l = satirlar.map((x) => [x.oyunKimlik, x.ad, x.caOnce, x.caYeni, x.caFark, x.degerV7Once ?? '', x.degerV7Sonra ?? '', x.degerOnce, x.degerSonra, x.dakikaGuveni ?? '', x.algilananGelisme ?? '', x.yuzdeDegisim, x.lnOran, x.caBasinaLn, x.yerelYariEsneklik, ...['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'].map((k) => x.etkenLn?.[k] ?? ''), ...V8_ANAHTAR.map((k) => x.v8Ln?.[k] ?? ''), x.maas.kaynak, x.maas.sozlesme, x.maas.tahminOnce, x.maas.tahminSonra, x.maasSonra, x.aracMotoraEsit, x.kurgusalAd, x.oyunKimlik, x.adKaynagi]);
  return csvYaz([KOLON, ...l]);
}

export function degerDenetimiYaz({ env = process.env, isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const sonuc = jsonOku(yol(klasor, 'reyting-sonuc.json'), null);
  if (!dok || !sonuc) throw new Error('Yerel veri yok: oyun-paketi.json ve reyting-sonuc.json gerekli (önce menü 7: eşleştir + reytingleri hesapla). Sorgu gönderilmedi.');
  const r = degerDenetimiKur({ sonuc: sonuc.sonuc, dok, isim: cozucuAl(isim, env) });
  atomikYaz(yol(klasor, 'rapor', 'deger-denetim.csv'), degerDenetimCsv(r.satirlar));
  atomikYaz(yol(klasor, 'rapor', 'deger-denetim.json'), r.ozet);
  return { ...r, csv: yol(klasor, 'rapor', 'deger-denetim.csv') };
}
