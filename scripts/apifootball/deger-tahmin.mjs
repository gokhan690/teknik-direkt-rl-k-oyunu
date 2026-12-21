// Motorsuz "yeni genel güç / piyasa değeri / maaş tahmini": yalnız oyun-paketi.json dökümünden çalışır (Node, bağımlılıksız).
//
// Yöntem (b): motorun işlevleri döküm sırasında (tests/apifootball/paketDokUret.ts) her oyuncu için CA farkına göre ızgarada hesaplanır
//   - değer: valueOf(oyun, {...oyuncu, ca: ca + fark}); maaş tahmini: estimateCurrentWage(oyun, {...oyuncu, ca: ca + fark}); fark = -15..+15 (tam sayı).
//   Tam sayı farklarda ızgara motorun kendi sayısıdır (aradeğerleme yoktur; CA tam sayıdır). Izgara dışı fark kenara bağlanır ve "aralikDisi" bayrağı verilir.
// CA türetme (yöntem a, yalın formül): computeCa = en iyi doğal mevkideki mevki puanı (ağırlıklı özellik ortalaması), 1..200. Ağırlık tablosu dökümdedir.
// Eşitlik testleri: tests/apifootball/paketDokEsitlik.test.ts (motorla birebir karşılaştırır).
// Hiçbir gerçek ad içermez; PA kullanılmaz.

/** Özelliklerin verilen mevki için ağırlıklı ortalaması (motor: positionRating). */
export function mevkiPuani(attrs, agirlik, toplam) {
  let s = 0;
  for (let i = 0; i < attrs.length; i++) s += attrs[i] * agirlik[i];
  return s / toplam;
}

/** Doğal mevkiler (yatkınlık >= doğal eşik); hiç yoksa en yatkını (motor: naturalPositions). */
export function dogalMevkiler(posFam, dogal) {
  const out = [];
  for (let p = 0; p < posFam.length; p++) if (posFam[p] >= dogal) out.push(p);
  if (out.length === 0) {
    let b = 0;
    for (let p = 1; p < posFam.length; p++) if (posFam[p] > posFam[b]) b = p;
    out.push(b);
  }
  return out;
}

/** Motorun mevcut yetenek (CA) hesabı: en iyi doğal mevkideki mevki puanı, 1..200 tam sayı (motor: computeCa). */
export function caHam(attrs, posFam, esit) {
  let best = 0;
  for (const p of dogalMevkiler(posFam, esit.posNatural)) best = Math.max(best, mevkiPuani(attrs, esit.posWeights[p], esit.posWeightSums[p]));
  return best;
}

export function caHesapla(attrs, posFam, esit) {
  return Math.max(1, Math.min(200, Math.round(caHam(attrs, posFam, esit))));
}

/** Maaş tarifesinde "basamak": CA farkı küçükken (|fark| ≤ 3) modelin tahmini bu orandan fazla oynarsa. Motorun kadro-sırası bağlama davranışıdır (bkz. docs). */
export const MAAS_BASAMAK_ORANI = 0.15;
export const MAAS_BASAMAK_CA = 3;

/**
 * Izgaradan CA başına en büyük göreli sıçrama: her oyuncu için komşu CA farkları arasındaki |w[k+1] − w[k]| / w[k]. `dok`: oyun-paketi.json.
 * Dönüş: { oyuncu, olcum, enBuyuk: {oran, oyunKimlik, fark, once, sonra}, esikAsan (oran > MAAS_BASAMAK_ORANI olan çift sayısı), oyuncuSayisi, monoton: {deger: ihlal sayısı, maas: ihlal sayısı} }.
 */
export function izgaraSicramalari(dok, { alan = 'gridW' } = {}) {
  let oyuncu = 0; let olcum = 0; let esikAsan = 0; let kucukIhlal = 0; let degerIhlal = 0;
  let enBuyuk = { oran: 0, oyunKimlik: null, fark: null, once: null, sonra: null };
  for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) {
    const g = p.game;
    const w = g?.[alan];
    if (!Array.isArray(w) || w.length < 2) continue;
    oyuncu += 1;
    const lo = dok.esit?.gridDelta?.[0] ?? -15;
    for (let k = 0; k + 1 < w.length; k++) {
      if (!(w[k] > 0)) continue;
      const oran = Math.abs(w[k + 1] - w[k]) / w[k];
      olcum += 1;
      if (oran > MAAS_BASAMAK_ORANI) esikAsan += 1;
      if (w[k + 1] < w[k]) kucukIhlal += 1;
      if (oran > enBuyuk.oran) enBuyuk = { oran: Number(oran.toFixed(3)), oyunKimlik: p.key, fark: lo + k, once: w[k], sonra: w[k + 1] };
    }
    const v = g.gridV;
    if (Array.isArray(v)) for (let k = 0; k + 1 < v.length; k++) if (v[k + 1] < v[k]) degerIhlal += 1;
  }
  return { oyuncu, olcum, enBuyuk, esikAsan, monoton: { deger: degerIhlal, maas: kucukIhlal } };
}

/** Izgaradan okuma: `fark` tam sayıya yuvarlanır; ızgara dışında kenara bağlanır. */
export function izgaraOku(dizi, fark, aralik) {
  if (!Array.isArray(dizi) || dizi.length === 0) return null;
  const [lo, hi] = aralik;
  const f = Math.round(fark);
  const k = Math.max(lo, Math.min(hi, f));
  return { deger: dizi[k - lo], aralikDisi: k !== f };
}

/**
 * Yeni CA için değer ve maaş tahmini. `g` = dökümdeki oyuncunun `game` alanı. Dönüş null: oyuncu kulüpsüz ya da ızgara yok.
 * Kaynaklı maaş (açıklanan sözleşme) DEĞİŞMEZ: `maas.degisti = false`, yeni = eski; model değeri yine de `tahminSonra` olarak verilir.
 */
export function degerMaasTahmini(g, yeniCA, esit, caOnce = g?.ca) {
  if (!g || !Array.isArray(g.gridV)) return null;
  const aralik = esit.gridDelta;
  // Izgara, oyuncunun KAYITLI CA'sı etrafında kurulur; fark formül CA'sından ölçülür (gerçek dökümde ikisi aynıdır: paketDokEsitlik testi).
  const fark = yeniCA - caOnce;
  const v = izgaraOku(g.gridV, fark, aralik);
  const w = izgaraOku(g.gridW, fark, aralik);
  const v0 = izgaraOku(g.gridV, 0, aralik).deger;
  const w0 = izgaraOku(g.gridW, 0, aralik).deger;
  const kaynakli = g.wageKaynak === 'kaynakli';
  // V8 önce/sonra: dondurulmuş V7 formülü (`gridV7`, nötr süre izi) ile V8 (`gridV`) aynı CA'da yan yana; V8 değeri `deger.once`/`sonra`dır.
  const a7 = Array.isArray(g.gridV7) ? izgaraOku(g.gridV7, fark, aralik) : null;
  const v70 = Array.isArray(g.gridV7) ? izgaraOku(g.gridV7, 0, aralik).deger : null;
  return {
    etiket: 'tahmin',
    deger: {
      once: v0, sonra: v.deger, aralikDisi: v.aralikDisi, oran: v0 > 0 ? Number((v.deger / v0).toFixed(3)) : null,
      // V7 (eski formül) ve V8 farkı: v7Once/v7Sonra = V7 değeri, v8Once = v0; dakikaGuveni 0..1 (eksik/eski veri güveni düşürür, sıfır dakika sayılmaz).
      v7Once: v70, v7Sonra: a7 ? a7.deger : null, v8Once: v0, v8Sonra: v.deger, dakikaGuveni: g.vBreak?.guven ?? null,
    },
    maas: {
      sozlesme: g.wage ?? null, kaynak: g.wageKaynak ?? null,
      tahminOnce: w0, tahminSonra: w.deger, aralikDisi: w.aralikDisi,
      // Gösterilen yeni maaş: kaynaklıysa sözleşme aynen kalır; değilse modelin yeni tahmini.
      sonra: kaynakli ? (g.wage ?? w.deger) : w.deger, degisti: !kaynakli && w.deger !== w0,
      // Küçük CA farkında büyük maaş sıçraması: motorun kadro-sırası bağlama basamağı ("tarife basamağı"), ölçüm hatası değildir.
      tarifeBasamagi: !kaynakli && Math.abs(fark) <= MAAS_BASAMAK_CA && w0 > 0 && Math.abs(w.deger - w0) / w0 > MAAS_BASAMAK_ORANI,
    },
  };
}
