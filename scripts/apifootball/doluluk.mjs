// İndirilen YEREL veriden API istatistik alanlarının doluluğunu ölçer (sorgu atmaz, ağ yok, anahtar yok). Çıktı AD İÇERMEZ: yalnız sayılar.
//
// Neden: "bir alan seyrek mi" kararı sabit/eski bir yoklamaya (76 satırlık ücretsiz paket örneği) dayanmamalı; kullanıcının diskindeki GERÇEK indirilen veriden ölçülmeli.
// Sayım birimi: tekilleştirilmiş, hesaba giren oyuncu-sezon-takım-lig satırı (dakikası > 0; hazırlık/milli takım dışarıda). Her satırda her alan için
// "dolu mu" (sayı ya da sayısal metin; null/boş = veri yok, 0 DEĞİL) sayılır. İki oran: satır oranı (dolu satır / satır) ve DAKİKA-AĞIRLIKLI oran
// (dolu satırların dakikası / toplam dakika). Karar (seyrek mi) dakika-ağırlıklı orana bakar: çok oynayan oyuncunun verisi ağırlık taşır.
// Kırılımlar: mevki grubu (saha / kaleci), lig sınıfı (A–E, KA–KC) ve sezon.

import { alanVar, dolulukAyarla, pasImza, pasIsabetCoz } from './reyting.mjs';
import { atomikYaz, jsonOku, yol } from './ortak.mjs';

export const DOLULUK_SURUM = 1;
export const DOLULUK_DOSYASI = 'doluluk.json';
export const DOLULUK_TABLO_DOSYASI = 'doluluk.md';

/** Ölçülen API istatistik alanları (yol: `games.minutes` gibi). `passes.accuracy:kullanilabilir`: alan dolu VE biçimi (yüzde/sayı) ayırt edilebilen satır. */
export const ALAN_LISTESI = [
  'games.appearences', 'games.lineups', 'games.minutes', 'games.rating', 'substitutes.in', 'substitutes.out', 'substitutes.bench',
  'shots.total', 'shots.on', 'goals.total', 'goals.conceded', 'goals.assists', 'goals.saves',
  'passes.total', 'passes.key', 'passes.accuracy', 'passes.accuracy:kullanilabilir',
  'tackles.total', 'tackles.blocks', 'tackles.interceptions', 'duels.total', 'duels.won',
  'dribbles.attempts', 'dribbles.success', 'dribbles.past',
  'fouls.drawn', 'fouls.committed', 'cards.yellow', 'cards.yellowred', 'cards.red',
  'penalty.won', 'penalty.commited', 'penalty.scored', 'penalty.missed', 'penalty.saved',
];

const al = (s, yolu) => yolu.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), s);
/** API'nin alan yazımı bazı yerlerde farklıdır (`appearences`/`appearances`). */
const deger = (s, a) => (a === 'games.appearences' ? (al(s, a) ?? al(s, 'games.appearances')) : al(s, a));

/** Bir istatistik satırının alan doluluğu: alan → boolean. */
export function satirDoluluk(s) {
  const d = {};
  for (const a of ALAN_LISTESI) {
    if (a === 'passes.accuracy:kullanilabilir') {
      const c = pasIsabetCoz(s.passes?.accuracy, s.passes?.total, Number(al(s, 'games.appearences') ?? al(s, 'games.appearances')) || undefined, null, s.games?.position === 'Goalkeeper');
      d[a] = c.oran !== null;
    } else d[a] = alanVar(deger(s, a));
  }
  return d;
}

const bosHucre = () => ({ satir: 0, dakika: 0, alan: Object.fromEntries(ALAN_LISTESI.map((a) => [a, { dolu: 0, doluDk: 0 }])) });
const grupAdi = (s) => (s?.games?.position === 'Goalkeeper' ? 'kaleci' : 'saha');

/**
 * Sayaç: `ekle(s, { sinif, sezon })` her kabul edilen istatistik satırı için çağrılır (dakikası > 0 olanlar). Sonuç `ozetle()` ile ad içermeyen nesneye çevrilir.
 */
export function dolulukSayaci() {
  const hucreler = new Map(); // `${grup}|${sinif}|${sezon}` → hücre
  const bicimHucre = new Map(); // `${ligId}|${sezon}` → { imza: {imza→satır}, kanit: {biçim→satır}, n }
  const bicim = { yuzde: 0, sayi: 0, macBasi: 0, belirsiz: 0, yok: 0 };
  return {
    ekle(s, { sinif = '?', sezon = 0 } = {}) {
      const dk = Number(s.games?.minutes);
      if (!(dk > 0)) return;
      const grup = grupAdi(s);
      const anahtar = `${grup}|${sinif ?? '?'}|${sezon}`;
      const h = hucreler.get(anahtar) ?? bosHucre();
      hucreler.set(anahtar, h);
      h.satir += 1;
      h.dakika += dk;
      const d = satirDoluluk(s);
      for (const a of ALAN_LISTESI) if (d[a]) { h.alan[a].dolu += 1; h.alan[a].doluDk += dk; }
      bicimKaydet(bicimHucre, s, sezon);
    },
    ozetle() { return dolulukOzetle(hucreler, bicim, bicimHucre); },
  };
}

// --- passes.accuracy biçimi: veri kümesi düzeyinde saptama ---

/** Karar için asgari kanıt: bir hücrede ya da ligde o biçimi TEK BAŞINA destekleyen (diğerlerini dışlayan) satır sayısı, çoğunluk oranı. */
export const BICIM_KARAR = { enAzKanit: 6, cogunluk: 0.8, enAzToplamPas: 150, enAzMac: 5, kuresel: { enAzKanit: 30, cogunluk: 0.85 } };

/** Bir satırın pas isabeti imzasını hücreye işler (`kanit`: yalnız yeterince büyük satırlar: biçimi tek başına belirleyenler). */
function bicimKaydet(harita, s, sezon) {
  const mac = Number(al(s, 'games.appearences') ?? al(s, 'games.appearances')) || 0;
  const imza = pasImza(s.passes?.accuracy, s.passes?.total, mac > 0 ? mac : undefined, s.games?.position === 'Goalkeeper');
  const anahtar = `${s.league?.id ?? '?'}|${sezon}`;
  const h = harita.get(anahtar) ?? { imza: {}, kanit: { yuzde: 0, sayi: 0, macBasi: 0 }, n: 0 };
  harita.set(anahtar, h);
  const ad = imza ?? 'bos';
  h.imza[ad] = (h.imza[ad] ?? 0) + 1;
  h.n += 1;
  const buyuk = Number(s.passes?.total) >= BICIM_KARAR.enAzToplamPas && mac >= BICIM_KARAR.enAzMac;
  if (buyuk && imza && !imza.includes('+') && imza !== 'yok') h.kanit[imza] += 1;
}

/** Kanıt sayılarından karar: biçim | 'karisik' (çoğunluk yok) | null (kanıt yetersiz). */
export function bicimKarari(kanit, esik = BICIM_KARAR) {
  const n = kanit.yuzde + kanit.sayi + kanit.macBasi;
  const enAz = esik.enAzKanit;
  if (n < enAz) return null;
  const [f, v] = Object.entries(kanit).sort((a, b) => b[1] - a[1])[0];
  return v / n >= esik.cogunluk ? f : 'karisik';
}

/**
 * Hücre → lig → küresel sırasıyla her satırın biçimi saptanır (bir hücrede kanıt yetersizse ligin bütün sezonlarına, o da yetmezse bütün veriye bakılır).
 * Dönüş: { karar: {'lig|sezon': biçim}, hucre: {'lig|sezon': {karar, kaynak: 'hucre'|'lig'|'kuresel', kanit}}, kuresel, say: satır sayıları (çözümlenmiş) }.
 * 'karisik' hücre karar haritasına GİRMEZ: satırlar tek başına çözülür, ayırt edilemeyen kullanılmaz.
 */
export function bicimHaritasi(bicimHucre) {
  const lig = new Map();
  const kuresel = { yuzde: 0, sayi: 0, macBasi: 0 };
  for (const [k, h] of bicimHucre) {
    const l = k.split('|')[0];
    const t = lig.get(l) ?? { yuzde: 0, sayi: 0, macBasi: 0 };
    for (const f of Object.keys(t)) { t[f] += h.kanit[f]; kuresel[f] += h.kanit[f]; }
    lig.set(l, t);
  }
  const kurK = bicimKarari(kuresel, { ...BICIM_KARAR, ...BICIM_KARAR.kuresel });
  const karar = {};
  const hucre = {};
  const say = { yuzde: 0, sayi: 0, macBasi: 0, belirsiz: 0, bicimDisi: 0, yok: 0 };
  for (const [k, h] of [...bicimHucre.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    let f = bicimKarari(h.kanit);
    let kaynak = 'hucre';
    if (f === null) { f = bicimKarari(lig.get(k.split('|')[0])); kaynak = 'lig'; }
    if (f === null && kurK && kurK !== 'karisik') { f = kurK; kaynak = 'kuresel'; }
    if (f && f !== 'karisik') karar[k] = f;
    hucre[k] = { karar: f ?? null, kaynak: f ? kaynak : null, kanit: h.kanit, satir: h.n };
    for (const [imza, adet] of Object.entries(h.imza)) {
      if (imza === 'bos') { say.yok += adet; continue; }
      if (f && f !== 'karisik') { if (imza.split('+').includes(f)) say[f] += adet; else say.bicimDisi += adet; } else if (imza !== 'yok' && !imza.includes('+')) say[imza] += adet;
      else say.belirsiz += adet;
    }
  }
  return { karar, hucre, kuresel: kurK, kureselKanit: kuresel, say };
}

const topla = (hucreListesi) => {
  const t = bosHucre();
  for (const h of hucreListesi) {
    t.satir += h.satir; t.dakika += h.dakika;
    for (const a of ALAN_LISTESI) { t.alan[a].dolu += h.alan[a].dolu; t.alan[a].doluDk += h.alan[a].doluDk; }
  }
  return t;
};
const oranla = (t) => ({
  satir: t.satir, dakika: t.dakika,
  alanlar: Object.fromEntries(ALAN_LISTESI.map((a) => [a, {
    dolu: t.alan[a].dolu, oran: t.satir ? Number((t.alan[a].dolu / t.satir).toFixed(4)) : null,
    doluDakika: t.alan[a].doluDk, dakikaOrani: t.dakika ? Number((t.alan[a].doluDk / t.dakika).toFixed(4)) : null,
  }])),
});

/** Hücreler → { surum, olculdu, gruplar: {saha, kaleci}, siniflar: {sınıf: {saha, kaleci}}, sezonlar: {...}, pasIsabetBicimi }. Ad içermez. */
export function dolulukOzetle(hucreler, bicim = null, bicimHucre = null) {
  const liste = [...hucreler.entries()].map(([k, h]) => { const [grup, sinif, sezon] = k.split('|'); return { grup, sinif, sezon, h }; });
  const gruplar = {};
  for (const g of ['saha', 'kaleci']) gruplar[g] = oranla(topla(liste.filter((x) => x.grup === g).map((x) => x.h)));
  const kirilim = (alanAdiK) => {
    const deg = [...new Set(liste.map((x) => x[alanAdiK]))].sort();
    return Object.fromEntries(deg.map((v) => [v, Object.fromEntries(['saha', 'kaleci'].map((g) => [g, oranla(topla(liste.filter((x) => x[alanAdiK] === v && x.grup === g).map((x) => x.h)))]))]));
  };
  const toplamSatir = gruplar.saha.satir + gruplar.kaleci.satir;
  return {
    surum: DOLULUK_SURUM, olculdu: toplamSatir > 0, satir: toplamSatir, dakika: gruplar.saha.dakika + gruplar.kaleci.dakika,
    not: 'Yalnız sayılar (ad yok). Satır = tekilleştirilmiş, hesaba giren oyuncu-sezon-takım-lig satırı (dakikası > 0; hazırlık ve milli takım dışarıda). Karar dakika-ağırlıklı orana bakar.',
    gruplar, siniflar: kirilim('sinif'), sezonlar: kirilim('sezon'),
    pasIsabetBicimi: bicim ? pasBicimiOzeti(bicim, bicimHucre) : null,
  };
}

/**
 * passes.accuracy biçim özeti. Satır sayıları veri kümesi düzeyindeki karardan sonra çözümlenir (yüzde / sezon sayısı / maç başına sayı / belirsiz / biçim dışı / boş);
 * karar haritası `reyting.mjs pasBicimiUygula` ile okunur. `bicimHucre` yoksa eski (satır-tek-başına) sayılar.
 */
function pasBicimiOzeti(bicim, bicimHucre) {
  const aciklama = 'passes.accuracy satırlarının biçimi: yüzde / sezon toplamı isabetli pas sayısı (sayi) / MAÇ BAŞINA isabetli pas sayısı (macBasi) / belirsiz (kullanılmaz) / biçim dışı (hücre biçimine uymayan; kullanılmaz) / yok (alan boş).';
  if (!bicimHucre) return { ...bicim, aciklama };
  const h = bicimHaritasi(bicimHucre);
  return { ...h.say, karar: h.karar, hucre: h.hucre, kuresel: h.kuresel, kureselKanit: h.kureselKanit, aciklama };
}

const yuz = (v) => (v === null || v === undefined ? '—' : `%${(v * 100).toFixed(1)}`);

/** Okunur tablo (Markdown): alan başına satır sayısı, dolu satır oranı, dakika-ağırlıklı doluluk (saha ve kaleci), sınıf ve sezon kırılımı. */
export function dolulukMetni(d) {
  if (!d?.olculdu) return 'Doluluk ölçülemedi: indirilmiş oyuncu istatistiği (players) yok. Önce pilot ya da indirme (menü 3/4); sorgu GÖNDERİLMEDİ.';
  const L = [];
  L.push(`# API istatistik alanı doluluğu (indirilen yerel veriden ölçüldü)`, '', `Satır: ${d.satir} (saha ${d.gruplar.saha.satir}, kaleci ${d.gruplar.kaleci.satir}); toplam dakika ${d.dakika}. Karar ÖLÇÜSÜ: dakika-ağırlıklı doluluk (eşik %30'un altı "seyrek").`, '');
  L.push('| Alan | Saha: satır | Saha: dolu satır | Saha: dakika-ağırlıklı | Kaleci: satır | Kaleci: dolu satır | Kaleci: dakika-ağırlıklı |', '|---|---|---|---|---|---|---|');
  for (const a of ALAN_LISTESI) {
    const s = d.gruplar.saha.alanlar[a];
    const k = d.gruplar.kaleci.alanlar[a];
    L.push(`| ${a} | ${d.gruplar.saha.satir} | ${yuz(s.oran)} | ${yuz(s.dakikaOrani)} | ${d.gruplar.kaleci.satir} | ${yuz(k.oran)} | ${yuz(k.dakikaOrani)} |`);
  }
  const OZET = ['passes.total', 'passes.key', 'passes.accuracy:kullanilabilir', 'dribbles.attempts', 'dribbles.success', 'tackles.total', 'duels.total', 'shots.total', 'goals.assists', 'fouls.committed'];
  for (const [ad, kir] of [['Lig sınıfına göre', d.siniflar], ['Sezona göre', d.sezonlar]]) {
    L.push('', `## ${ad} (saha oyuncuları, dakika-ağırlıklı doluluk)`, '', `| ${ad.split(' ')[0]} | Satır | ${OZET.join(' | ')} |`, `|---|---|${OZET.map(() => '---').join('|')}|`);
    for (const [k, v] of Object.entries(kir)) L.push(`| ${k} | ${v.saha.satir} | ${OZET.map((a) => yuz(v.saha.alanlar[a]?.dakikaOrani)).join(' | ')} |`);
  }
  if (d.pasIsabetBicimi) {
    const b = d.pasIsabetBicimi;
    L.push('', `## passes.accuracy biçimi`, '', `Yüzde olarak okunan: ${b.yuzde}; sezon toplamı isabetli pas SAYISI olarak okunan: ${b.sayi}; MAÇ BAŞINA isabetli pas sayısı olarak okunan: ${b.macBasi ?? 0}; belirsiz (kullanılmaz): ${b.belirsiz}; hücre biçimine uymayan (kullanılmaz): ${b.bicimDisi ?? 0}; alan boş: ${b.yok}.`);
    if (b.hucre) {
      const sayilar = {};
      for (const v of Object.values(b.hucre)) { const k = v.karar ?? 'kararsiz'; sayilar[k] = (sayilar[k] ?? 0) + 1; }
      L.push('', `Hücre (lig × sezon) kararları: ${Object.entries(sayilar).map(([k, n]) => `${k} ${n}`).join(', ')}. Küresel karar: ${b.kuresel ?? 'yok'} (kanıt: yüzde ${b.kureselKanit?.yuzde ?? 0}, sayı ${b.kureselKanit?.sayi ?? 0}, maç başına ${b.kureselKanit?.macBasi ?? 0}).`);
      if (sayilar.karisik) L.push('', `UYARI: ${sayilar.karisik} hücrede biçim karışık (çoğunluk yok); o hücrelerde yalnız tek okumalı satırlar kullanılır, kalanı dışarıda.`);
    }
  }
  return L.join('\n');
}

/** `doluluk.json` (ad içermez) ve `doluluk.md` yazar. @returns {string} json yolu */
export function dolulukYaz(d, klasor) {
  const j = yol(klasor, DOLULUK_DOSYASI);
  atomikYaz(j, d);
  atomikYaz(yol(klasor, DOLULUK_TABLO_DOSYASI), dolulukMetni(d));
  return j;
}

/** Diskteki `doluluk.json` (varsa). */
export const dolulukOku = (klasor) => jsonOku(yol(klasor, DOLULUK_DOSYASI), null);

/**
 * Çalışma zamanı ölçümünü diskten yükler (`etkinKoken` bunu kullanır). Dosya yoksa/boşsa ölçüm null kalır: temkinli yedek + "ölçülmedi" notu.
 * @returns {object|null} yüklenen ölçüm
 */
export function dolulukHazirla(klasor) {
  const d = dolulukOku(klasor);
  const ok = d?.olculdu === true ? d : null;
  dolulukAyarla(ok);
  return ok;
}
