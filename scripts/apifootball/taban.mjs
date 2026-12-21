// Sabit referans tabanları (öncüller) ve oyun paketinin KENDİ özellik eğrileri. Reyting `reyting.mjs` bunları kullanır.
//
// NEDEN: Önceki sürüm referansı (ortalama/sapma) yalnız indirilen satırlardan kuruyordu; pilotta bu dört büyük kulübün kendi oyuncularıydı
// (örnek içi z: "herkes birbirine göre"), ve yüzdeliği oyunun TÜM saha oyuncularının (savunmacı dahil) özellik dağılımına eşliyordu.
// Şimdi: (1) taban = mevki grubu başına SABİT, belgelenmiş öncül (hangi kulüplerin indirildiğinden bağımsız); örnek yeterince büyükse
// (en az `ORNEK.enAzSatir` satır ve `ORNEK.enAzTakim` farklı takım) öncül örnekle ölçeklenir, aksi hâlde öncül kalır ve rapor "düşük güven" der;
// (2) hedef eğri = oyun paketinin aynı mevki grubu × lig sınıfı çekirdek kadrosunun özellik dağılımı.
//
// ÖNCÜL DEĞERLER ÖLÇÜLMEMİŞ VARSAYIMDIR. İlk sekiz metrik ortalaması oyunun kendi paket-istatistik tablosundan (`src/engine/world/statAttrs.ts`
// COUNT_RULES) alınmıştır; diğerleri genel futbol bilgisinden yaklaşık değerlerdir. Tam veritabanı inince örnekten türetilen ölçek bunları düzeltir.

import { sinirla } from './ortak.mjs';

/** Mevki grupları (oyunun 8 mevki grubu): kaleci, stoper, bek, ön libero, merkez orta saha, kanat, ofansif orta saha, forvet. */
export const INCE = ['GK', 'CB', 'FB', 'DM', 'CM', 'WM', 'AM', 'ST'];
const BEST_POS = { GK: 'GK', DC: 'CB', DL: 'FB', DR: 'FB', WBL: 'FB', WBR: 'FB', DM: 'DM', MC: 'CM', ML: 'WM', MR: 'WM', AML: 'WM', AMR: 'WM', AMC: 'AM', ST: 'ST' };
/** Kaba grup (G/D/M/F) için ince grup payları (API yalnız "Defender/Midfielder/Attacker" der): belgelenmiş varsayım. */
export const PAY = {
  D: { CB: 0.55, FB: 0.45 },
  M: { DM: 0.22, CM: 0.33, WM: 0.25, AM: 0.2 },
  F: { ST: 0.55, WM: 0.3, AM: 0.15 },
  G: { GK: 1 },
};

/** Paket en iyi mevki kodu (`game.bestPos`) → ince grup; yoksa null. */
export const inceOf = (bestPos) => BEST_POS[bestPos] ?? null;
export const kabaOfInce = (ince) => ({ GK: 'G', CB: 'D', FB: 'D', DM: 'M', CM: 'M', WM: 'M', AM: 'M', ST: 'F' })[ince] ?? null;

// [GK, CB, FB, DM, CM, WM, AM, ST]
const S = (m, { cv = null, taban = 0, sd = null }) => ({ m, sd: sd ?? m.map((x) => Math.max(taban, cv * x)) });

/** Metrik öncülleri: ortalama ve sapma (mevki başına). Tür: 90 dakika sayısı ya da oran. Ortalama kaynağı: motor tablosu (M) ya da yaklaşık (Y). */
export const ONSEL = {
  npGol90: S([0, 0.04, 0.04, 0.05, 0.1, 0.22, 0.25, 0.42], { cv: 0.5, taban: 0.03 }), // M (goals, penaltısız)
  sut90: S([0, 0.4, 0.5, 0.7, 1.2, 1.9, 2.0, 2.6], { cv: 0.4, taban: 0.2 }), // M
  isabetliSut90: S([0, 0.12, 0.17, 0.24, 0.42, 0.7, 0.74, 1.0], { cv: 0.45, taban: 0.08 }), // Y
  donusum: S([0.05, 0.1, 0.08, 0.07, 0.08, 0.115, 0.125, 0.16], { sd: [0.05, 0.06, 0.05, 0.045, 0.04, 0.05, 0.05, 0.055] }), // Y (penaltısız gol / şut)
  asist90: S([0, 0.02, 0.12, 0.06, 0.12, 0.2, 0.2, 0.14], { cv: 0.6, taban: 0.04 }), // Y
  kilitPas90: S([0, 0.3, 0.9, 0.8, 1.2, 1.6, 1.9, 0.9], { cv: 0.5, taban: 0.15 }), // M (keyPasses)
  pas90: S([25, 55, 45, 58, 50, 34, 34, 22], { cv: 0.3, taban: 4 }), // Y
  pasIsabet: S([72, 86, 79, 86, 84, 76, 80, 72], { sd: [8, 4, 5, 4, 4, 5, 5, 6] }), // M (passPct; kaleci Y)
  calimBasarili90: S([0, 0.3, 0.8, 0.6, 0.9, 1.8, 1.5, 1.0], { cv: 0.5, taban: 0.1 }), // M (dribbles)
  calimDeneme90: S([0, 0.55, 1.5, 1.15, 1.7, 3.4, 2.85, 1.9], { cv: 0.5, taban: 0.2 }), // Y (başarılı ≈ 0,53 × deneme)
  calimOrani: S([0.5, 0.55, 0.55, 0.58, 0.58, 0.55, 0.55, 0.5], { sd: [0.15, 0.12, 0.1, 0.1, 0.09, 0.09, 0.09, 0.1] }), // Y
  mudahale90: S([0, 1.7, 2.3, 2.6, 2.0, 1.3, 1.1, 0.6], { cv: 0.35, taban: 0.2 }), // M (tackles)
  pasArasi90: S([0, 1.6, 1.4, 1.6, 1.1, 0.6, 0.5, 0.3], { cv: 0.4, taban: 0.15 }), // M (interceptions)
  blok90: S([0, 0.8, 0.5, 0.5, 0.3, 0.15, 0.12, 0.08], { cv: 0.6, taban: 0.06 }), // Y
  ikili90: S([3, 9, 10.5, 10, 9.5, 8.5, 6.5, 8], { cv: 0.3, taban: 1 }), // Y
  ikiliOrani: S([0.5, 0.58, 0.52, 0.52, 0.5, 0.47, 0.46, 0.45], { sd: [0.08, 0.06, 0.06, 0.06, 0.06, 0.06, 0.06, 0.06] }), // Y
  faulYapilan90: S([0.1, 1.1, 1.0, 1.4, 1.1, 0.9, 0.8, 1.0], { cv: 0.4, taban: 0.2 }), // Y
  faulAlinan90: S([0.1, 0.6, 1.0, 1.1, 1.1, 1.5, 1.4, 1.3], { cv: 0.45, taban: 0.2 }), // Y
  kart90: S([0.04, 0.22, 0.2, 0.28, 0.2, 0.15, 0.13, 0.13], { cv: 0.6, taban: 0.06 }), // Y
  kurtarisOrani: S([0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7], { sd: Array(8).fill(0.06) }), // M (SAVE_PCT = 70)
  yenilenGol90: S([1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2], { sd: Array(8).fill(0.35) }), // Y (yalnız kaleci)
  puan: S(Array(8).fill(6.6), { sd: Array(8).fill(0.3) }), // Y (API maç puanı)
};

/**
 * Örnek ölçeği için eşikler. V4.2: "yeterli" artık yalnız satır ve takım SAYISI değil, örneğin DÜNYAYI TEMSİL ETMESİ demektir: pilot gibi birkaç büyük kulübün
 * oyuncularının kariyer satırları 150 satır ve 12 takımı kolayca aşar ama seçilmiş (elit) bir örnektir; öncülü bu örneğe göre ölçeklemek "ortalamayı" yukarı
 * çeker ve herkesin z'sini aşağı iter (merkezleme hatası). Bu yüzden: ≥ `enAzSatir` satır, ≥ `enAzTakim` takım, etkin takım sayısı (1/Σpay²) ≥ `enAzEtkinTakim`
 * ve tek takımın payı ≤ `enCokPay`.
 */
export const ORNEK = { enAzSatir: 600, enAzTakim: 40, enAzEtkinTakim: 30, enCokPay: 0.08, onAgirlik: 100, altSinir: 0.7, ustSinir: 1.4 };

/** Bir mevki grubunun (ince ya da kaba) metrik tabanı. `carpan` örnekten gelen ölçek düzeltmesidir (1 = öncül). */
export function tabanDeger(grup, metrik, carpan = 1) {
  const t = ONSEL[metrik];
  if (!t) return null;
  const i = INCE.indexOf(grup);
  let m;
  let sd;
  if (i >= 0) { m = t.m[i]; sd = t.sd[i]; } else if (PAY[grup]) {
    const pay = Object.entries(PAY[grup]);
    m = pay.reduce((s, [g, w]) => s + w * t.m[INCE.indexOf(g)], 0);
    sd = Math.sqrt(pay.reduce((s, [g, w]) => s + w * (t.sd[INCE.indexOf(g)] ** 2 + (t.m[INCE.indexOf(g)] - m) ** 2), 0));
  } else return null;
  return { m: m * carpan, sd: sd * carpan, ratio: ORAN_METRIKLERI.has(metrik) };
}
/** Oran (yüzde/oran) metriklerinde örnek ölçeği ve takım çarpanı uygulanmaz. */
export const ORAN_METRIKLERI = new Set(['donusum', 'pasIsabet', 'calimOrani', 'ikiliOrani', 'kurtarisOrani', 'puan']);

/** Takım gücü: hücum yanlarında beklenen değer takımın gol üretimiyle, savunma yanlarında yenilen golle ölçeklenir. */
export const TAKIM = { ligOrtGol: 1.35, hucumUs: 0.35, savunmaUs: 0.25, hucumAralik: [0.85, 1.25], savunmaAralik: [0.85, 1.2] };
export const HUCUM_METRIKLERI = new Set(['npGol90', 'sut90', 'isabetliSut90', 'asist90', 'kilitPas90', 'calimDeneme90', 'calimBasarili90', 'pas90', 'faulAlinan90']);
export const SAVUNMA_METRIKLERI = new Set(['mudahale90', 'pasArasi90', 'blok90', 'ikili90']);

/** Üs (kesirli) kök: 0.35 ve 0.25 üsleri için Math.pow yeterli (araç Node'da çalışır; motor değil). */
export function takimFaktoru(golAtilan, golYenilen) {
  const f = (x, us, [lo, hi]) => (x > 0 ? sinirla(Math.pow(x / TAKIM.ligOrtGol, us), lo, hi) : 1);
  return { hucum: f(golAtilan, TAKIM.hucumUs, TAKIM.hucumAralik), savunma: f(golYenilen, TAKIM.savunmaUs, TAKIM.savunmaAralik) };
}

/**
 * Örnek ölçeği: indirilen satırlardan (kaba grup × metrik) ortalama / öncül karışım ortalaması. Yeterli örnek yoksa 1 ve `durum: 'onsel'`.
 * `kayitlar`: [{ grup: 'G'|'D'|'M'|'F', oranlar, takimId }] (yalnız tamamlanmış sezonlar; ≥ refMin dakika).
 */
export function olcekKur(kayitlar, refMin = 450) {
  const out = { durum: 'onsel', gruplar: {} };
  for (const g of ['G', 'D', 'M', 'F']) {
    const gl = kayitlar.filter((k) => k.grup === g && k.oranlar && k.oranlar.min >= refMin);
    const takimlar = new Set(gl.map((k) => k.takimId).filter((x) => x !== null && x !== undefined));
    const pay = new Map();
    for (const k of gl) if (k.takimId !== null && k.takimId !== undefined) pay.set(k.takimId, (pay.get(k.takimId) ?? 0) + 1);
    const toplamPay = [...pay.values()].reduce((a, b) => a + b, 0);
    const etkinTakim = toplamPay > 0 ? toplamPay * toplamPay / [...pay.values()].reduce((a, b) => a + b * b, 0) : 0;
    const enCokPay = toplamPay > 0 ? Math.max(...pay.values()) / toplamPay : 1;
    const yeterli = gl.length >= ORNEK.enAzSatir && takimlar.size >= ORNEK.enAzTakim && etkinTakim >= ORNEK.enAzEtkinTakim && enCokPay <= ORNEK.enCokPay;
    const carpan = {};
    for (const m of Object.keys(ONSEL)) {
      if (ORAN_METRIKLERI.has(m)) continue;
      const v = gl.map((k) => k.oranlar[m]).filter((x) => typeof x === 'number' && Number.isFinite(x));
      const onsel = tabanDeger(g, m)?.m;
      if (!yeterli || v.length < ORNEK.enAzSatir || !onsel || onsel < 0.05) { carpan[m] = 1; continue; }
      const ort = v.reduce((a, b) => a + b, 0) / v.length;
      const s = ort / onsel;
      carpan[m] = sinirla((v.length * s + ORNEK.onAgirlik) / (v.length + ORNEK.onAgirlik), ORNEK.altSinir, ORNEK.ustSinir);
    }
    out.gruplar[g] = { satir: gl.length, takim: takimlar.size, etkinTakim: Number(etkinTakim.toFixed(1)), enCokPay: Number(enCokPay.toFixed(3)), yeterli, carpan };
    if (yeterli) out.durum = 'ornek-olcekli';
  }
  out.tempo = takimTempoKur(kayitlar);
  return out;
}

// --- takım tempo vekili: topa sahiplik (rakip topa sahipliği) ---

/**
 * Topa sahiplik vekili. API `teams/statistics` topa sahiplik ya da pas vermez (yalnız gol/maç/kart/diziler); elimizdeki tek ucuz vekil takımın oyuncularının
 * pas hacmidir: takımın toplam pası / aynı oyuncuların mevki ve dakikasına göre BEKLENEN pası. Oran 1 → lig ortalaması. Varsayımlar (ölçülmemiş): oran → sahiplik
 * eğimi `egim`, rakip sahipliğinin savunma sayılarına etkisi `us` (1 = tam orantılı). Veri azsa (takım başına ≥ `enAzSatir` oyuncu-satırı ve `enAzDakika`) vekil YOK: etki 1.
 */
export const TEMPO = { enAzSatir: 6, enAzDakika: 3000, ligOrtSahiplik: 0.485, egim: 0.315, alt: 0.35, ust: 0.68, us: 0.8, aralik: [0.75, 1.3] };

/** Pas hacmi oranı → tahmini topa sahiplik (0–1). */
export const sahiplikOf = (oran) => sinirla(TEMPO.ligOrtSahiplik + TEMPO.egim * (oran - 1), TEMPO.alt, TEMPO.ust);

/** Rakibin topa sahipliğine göre savunma sayısı çarpanı: rakip topu ne kadar çok tutarsa o kadar çok müdahale/ara/blok/ikili beklenir. */
export function rakipTopFaktoru(oran) {
  const rakip = 1 - sahiplikOf(oran);
  return sinirla(Math.pow(rakip / (1 - TEMPO.ligOrtSahiplik), TEMPO.us), TEMPO.aralik[0], TEMPO.aralik[1]);
}

/**
 * `kayitlar`: [{ grup, oranlar, takimId, sezon? }] → Map(`takim|sezon` ya da `takim` → { oran, rakipFaktor, sahiplik, dakika, satir }). Kaleci satırı sayılmaz.
 * Sezon alanı olan satır hem `takim|sezon` hem `takim` (bütün sezonlar) anahtarına yazılır: sezonluk örnek (≥ 6 satır, ≥ 3000 dk) yetmezse okuyucu `takim` anahtarına düşer.
 * Sezon alanı yoksa yalnız `takim` anahtarı vardır.
 */
export function takimTempoKur(kayitlar) {
  const acc = new Map();
  for (const k of kayitlar) {
    const o = k.oranlar;
    if (k.takimId === null || k.takimId === undefined || !o || k.grup === 'G' || !(o.pas90 > 0)) continue;
    const dk = o.dk?.pas90 ?? 0;
    const bek = tabanDeger(k.grup, 'pas90')?.m;
    if (!(dk >= 300) || !bek) continue;
    // Sezon bilinen satır iki anahtara yazılır: `takim|sezon` (sezonluk tempo) ve `takim` (bütün sezonlar; sezonluk örnek yetersizse yedek).
    const anahtarlar = k.sezon !== undefined && k.sezon !== null ? [`${k.takimId}|${k.sezon}`, `${k.takimId}`] : [`${k.takimId}`];
    for (const anahtar of anahtarlar) {
      const a = acc.get(anahtar) ?? { pas: 0, bek: 0, dk: 0, satir: 0 };
      a.pas += (o.pas90 * dk) / 90; a.bek += (bek * dk) / 90; a.dk += dk; a.satir += 1;
      acc.set(anahtar, a);
    }
  }
  const out = new Map();
  for (const [k, a] of acc) {
    if (a.satir < TEMPO.enAzSatir || a.dk < TEMPO.enAzDakika) continue;
    const oran = a.pas / a.bek;
    out.set(k, { oran: Number(oran.toFixed(3)), sahiplik: Number(sahiplikOf(oran).toFixed(3)), rakipFaktor: Number(rakipTopFaktoru(oran).toFixed(3)), dakika: Math.round(a.dk), satir: a.satir });
  }
  return out;
}

// --- oyun paketinin özellik eğrileri ---

/** Çekirdek kadro: kulüp × ince grup başına en yüksek CA'lı bu kadar oyuncu ("≥ 450 dakika oynayan düzenli oyuncular" yerine vekil). */
export const CEKIRDEK = { GK: 1, CB: 4, FB: 3, DM: 2, CM: 3, WM: 3, AM: 2, ST: 3 };
export const EGRI_ENAZ = 40;

/**
 * Oyun özellik eğrileri. `oyuncular`: [{ line, bestPos, sinif, kulupKey, game: { attrs, ca } }] (yalnız `game` dolu olanlar).
 * Anahtarlar: `ince|sinif`, `ince|*`, `kaba|sinif`, `kaba|*`; her biri özellik indeksi → sıralı değerler dizisi; `ca` anahtarı CA dizisi.
 */
export function egriKur(oyuncular, nitelikSayisi) {
  const gruplar = new Map();
  for (const o of oyuncular) {
    if (!o.game?.attrs) continue;
    const ince = inceOf(o.bestPos) ?? (o.line === 'G' ? 'GK' : null);
    const k = `${o.kulupKey ?? '?'}|${ince ?? o.line}`;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push({ ...o, ince });
  }
  const egri = new Map();
  const ekle = (anahtar, o) => {
    let e = egri.get(anahtar);
    if (!e) { e = { attrs: Array.from({ length: nitelikSayisi }, () => []), ca: [] }; egri.set(anahtar, e); }
    o.game.attrs.forEach((v, i) => { if (i < nitelikSayisi) e.attrs[i].push(v); });
    if (typeof o.game.ca === 'number') e.ca.push(o.game.ca);
  };
  for (const liste of gruplar.values()) {
    liste.sort((a, b) => (b.game.ca ?? 0) - (a.game.ca ?? 0));
    const ince = liste[0].ince;
    const n = ince ? CEKIRDEK[ince] : 3;
    for (const o of liste.slice(0, n)) {
      const kaba = o.line === 'G' ? 'G' : o.line;
      for (const a of [ince, kaba].filter(Boolean)) { ekle(`${a}|${o.sinif ?? '*'}`, o); ekle(`${a}|*`, o); }
    }
  }
  for (const e of egri.values()) { e.attrs.forEach((l) => l.sort((a, b) => a - b)); e.ca.sort((a, b) => a - b); }
  return egri;
}

const nicelikOf = (sirali, p) => {
  const x = sinirla(p, 0, 1) * (sirali.length - 1);
  const i = Math.floor(x);
  return sirali[i] + (i + 1 < sirali.length ? (sirali[i + 1] - sirali[i]) * (x - i) : 0);
};

/**
 * Yüzdelik p → oyun özellik değeri. Önce (ince, sınıf), sonra (kaba, sınıf), (ince, tümü), (kaba, tümü); örneği `EGRI_ENAZ` altındaki düzey atlanır.
 * Dönüş: { deger, duzey, n } ya da null (eğri yok: aday üretilmez; doğrusal "yedek" UYDURULMAZ).
 */
export function egridenDeger(egri, { ince, kaba, sinif }, indeks, p) {
  const adaylar = [[ince, sinif], [kaba, sinif], [ince, '*'], [kaba, '*']].filter(([g]) => g);
  for (const [g, s] of adaylar) {
    const e = egri?.get(`${g}|${s}`);
    const l = indeks === 'ca' ? e?.ca : e?.attrs[indeks];
    if (l && l.length >= EGRI_ENAZ) return { deger: nicelikOf(l, p), duzey: `${g}|${s}`, n: l.length };
  }
  return null;
}

/**
 * Değerin eğrideki yüzdeliği (orta sıra; 0,5/n .. 1−0,5/n). `egridenDeger` ile aynı düzey sırası. Dönüş: { p, duzey, n } ya da null.
 * Mevcut özellik değerinin kendi mevki × sınıf çekirdeğindeki konumunu verir (yenilik tabanlı güncellemenin "beklenen z"si bundan türer).
 */
export function egriYuzdelik(egri, { ince, kaba, sinif }, indeks, deger) {
  const adaylar = [[ince, sinif], [kaba, sinif], [ince, '*'], [kaba, '*']].filter(([g]) => g);
  for (const [g, s] of adaylar) {
    const e = egri?.get(`${g}|${s}`);
    const l = indeks === 'ca' ? e?.ca : e?.attrs[indeks];
    if (l && l.length >= EGRI_ENAZ) {
      let alt = 0; let esit = 0;
      for (const v of l) { if (v < deger) alt += 1; else if (v === deger) esit += 1; else break; }
      const n = l.length;
      return { p: sinirla((alt + 0.5 * esit) / n, 0.5 / n, 1 - 0.5 / n), duzey: `${g}|${s}`, n };
    }
  }
  return null;
}
