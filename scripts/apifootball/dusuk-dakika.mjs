// `dusuk-dakika`: yıllardır düşük dakika alan ama yüksek CA / değerle başlayan oyuncuların DENETİMİ (sorgu yok; yerel reyting-sonuc.json + oyun-paketi.json).
// AD: CSV'de ana `ad` sütunu çözümleyiciden gelir (gerçek isim modu açık + doğrulanmış kayıt → gerçek ad; aksi halde kurgusal); sona denetim sütunları (kurgusal_ad, paket_kimligi, ad_kaynagi, kurgusal_kulup) eklenir. Dosya yerel kalır. Hiçbir değeri DEĞİŞTİRMEZ: yalnız "bu CA / değer neye dayanıyor?" sorusunu yanıtlar.
//
// Eşik: kariyer başlangıcından önceki son ÜÇ sezonun HER BİRİNDE dakika < `esik` (varsayılan 900 = reyting hesabının `AYAR.dusurmeMin` değeri;
//   bir sezonun ~yarısı: 38 maçlık ligde ~10 tam maç. Aynı sayı, "az dakika → CA'yı aşağı çekme" korumasının eşiğidir; tek eşik, iki ayrı yorum çıkarmaz).
// "Dakikası yok" iki ayrı durumdur ve AYRI sayılır:
//   - `satir-yok`: o sezon için API satırı hiç yok (kapsam dışı lig, kadroda değil, ya da veri indirilmemiş) → dakika BİLİNMİYOR, sıfır sayılmaz.
//   - `dusuk`: satır var, dakika eşiğin altında → bilinen düşük dakika.
//   Denetim satırı yalnız en az bir sezon `dusuk` ya da (hepsi `satir-yok` + eşleşmiş oyuncu + yüksek CA/değer) ise yazılır; hiç eşleşmeyen oyuncu "api-verisi-yok" olarak ayrı sayılır.
// Ek kapsam: son iki sezonda dakika yok/düşük + reyting kanıtı ≥3 yıl öncesinin sezonundan (`eski-sezon-kaniti`).
// Yüksek: aynı lig seviyesi × hat içindeki CA ya da değer yüzdeliği ≥ 75.
//
// Bulgu (kod okuması): `sezonlariSec` yalnız SATIRI olan sezonlardan son üçünü alır; satırı olmayan yıl "sıfır dakika" sayılmaz. Bu yüzden yalnız eski bir sezonu olan oyuncunun etkin dakikası
//   o eski sezonun dakikasıdır (bayatlık çarpanı 0,5–0,35 güveni düşürür ama dakikayı sıfırlamaz). Bilinmeyen = sıfır DEĞİL (veri uydurulmaz). Denetim bu durumu `eski-sezon-kaniti` ile işaretler.
//   Oyun içi değerin "dakika" etkeni (`vParts.minutes`) yeni oyunda geçmiş dakika izi yoksa nötrdür (ln 0): düşük dakika başlangıç değerini kendiliğinden düşürmez; bu motor davranışıdır, burada yalnız ölçülür.

import { csvYaz } from './metin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yol } from './ortak.mjs';
import { KURGUSAL_COZUCU } from './isim-coz.mjs';
import { cozucuAl, denetimDegerleri, kulupGoster, oyuncuGosterim } from './gosterim-ad.mjs';
import { KIP_GUNCEL, KIP_TEMMUZ, REYTING_SONUC_DOSYALARI, kipEki } from './katman-oku.mjs';

export const VARSAYILAN_ESIK = 900;
const YUKSEK_YUZDELIK = 75;

const yuzdelikEsigi = (liste, y) => {
  const s = liste.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (s.length === 0) return null;
  return s[Math.min(s.length - 1, Math.floor((y / 100) * s.length))];
};

/** Bir oyuncunun sezon başına dakikası: `istatistik` satırlarından (yalnız kullanılabilir sezonlar: kariyer başlangıcından önceki). */
export function sezonDakikalari(istatistik, baslangicYili, n = 3) {
  const out = [];
  for (let i = 1; i <= n; i += 1) {
    const sezon = baslangicYili - i;
    const satirlar = (istatistik ?? []).filter((r) => r.sezon === sezon && r.kullanildi !== false && r.tur !== 'hazirlik');
    out.push({ sezon, dakika: satirlar.length ? satirlar.reduce((t, r) => t + (r.min ?? 0), 0) : null });
  }
  return out;
}

/**
 * Denetim tablosu. `sonuc`: reyting-sonuc.json `.sonuc`; `dok`: oyun-paketi.json; `baslangicYili`: kariyer başlangıç yılı (2026).
 * Dönüş: { satirlar, ozet }. Satırda saklanan ad kurgusaldır (`ad`); gösterim adı CSV üretiminde çözümleyiciden geçer.
 */
export function dusukDakikaKur({ sonuc, dok, baslangicYili = 2026, esik = VARSAYILAN_ESIK, kip = KIP_TEMMUZ }) {
  const oyun = new Map();
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const p of c.players ?? []) oyun.set(p.key, { p, tier: l.tier ?? n.tier ?? null });
  const adlar = dok.esit?.valueParts ?? ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'];
  const adIdx = (a) => adlar.indexOf(a);

  // Yüzdelik eşikleri: lig düzeyi × hat.
  const grup = new Map();
  for (const s of sonuc) {
    const o = oyun.get(s.oyunKimlik);
    if (!o?.p?.game) continue;
    const k = `${s.tier ?? o.tier ?? ''}|${o.p.line ?? ''}`;
    if (!grup.has(k)) grup.set(k, { ca: [], deger: [] });
    grup.get(k).ca.push(o.p.game.ca);
    if (typeof o.p.game.value === 'number') grup.get(k).deger.push(o.p.game.value);
  }
  const esikler = new Map([...grup].map(([k, v]) => [k, { ca: yuzdelikEsigi(v.ca, YUKSEK_YUZDELIK), deger: yuzdelikEsigi(v.deger, YUKSEK_YUZDELIK) }]));

  const satirlar = [];
  let apiVerisiYok = 0; let incelenen = 0;
  for (const s of sonuc) {
    const o = oyun.get(s.oyunKimlik);
    if (!o?.p?.game) continue;
    const g = o.p.game;
    if (typeof g.value !== 'number') continue; // kulüpsüz/serbest: değer yok
    incelenen += 1;
    const sezonlar = sezonDakikalari(s.istatistik, baslangicYili);
    const varOlan = sezonlar.filter((x) => x.dakika !== null);
    if ((s.istatistik ?? []).length === 0) apiVerisiYok += 1;
    const dusukSezon = varOlan.filter((x) => x.dakika < esik);
    const hepsiAlti = sezonlar.every((x) => x.dakika === null || x.dakika < esik);
    // Ek kapsam: son İKİ sezonda satır yok ya da eşiğin altında, ama reyting yalnız ESKİ bir sezona (kariyer başlangıcından ≥3 yıl önce) dayanıyorsa da denetlenir:
    // bilinmeyen dakika sıfır sayılmaz, ama oyuncu "yıllardır oynamıyor olabilir"; bu satırlar `eski-sezon-kaniti` ile ayrı işaretlenir.
    const sonIkiAlti = sezonlar.slice(0, 2).every((x) => x.dakika === null || x.dakika < esik);
    const eskiKanit = (s.reyting?.sezonlar ?? []).length > 0 && s.reyting.sezonlar[0] <= baslangicYili - 3;
    if (!hepsiAlti && !(sonIkiAlti && eskiKanit)) continue;
    const k = `${s.tier ?? o.tier ?? ''}|${o.p.line ?? ''}`;
    const e = esikler.get(k) ?? { ca: null, deger: null };
    const yuksekCa = e.ca !== null && g.ca >= e.ca;
    const yuksekDeger = e.deger !== null && g.value >= e.deger;
    if (!yuksekCa && !yuksekDeger) continue;
    const r = s.reyting ?? {};
    const vp = Array.isArray(g.vParts) ? g.vParts : null;
    const dayanak = [];
    if (varOlan.length === 0) dayanak.push('son-3-sezonda-satir-yok');
    if (dusukSezon.length > 0) dayanak.push('bilinen-dusuk-dakika');
    if (eskiKanit) dayanak.push('eski-sezon-kaniti');
    if (r.eskiVeri === true) dayanak.push('bayat-veri');
    if (r.durum !== 'tamam') dayanak.push(`reyting-${r.durum ?? 'yok'}`);
    else if ((r.etkinDakika ?? 0) < 900) dayanak.push('az-dakika-dusurme-yok');
    if (s.yeni && s.yeni.caYeni > s.yeni.caOnce) dayanak.push('ca-arttirildi-api');
    if (g.wageKaynak === 'kaynakli') dayanak.push('maas-kaynakli');
    if (vp && vp[adIdx('minutes')] === 0) dayanak.push('deger-dakika-etkeni-notr');
    if (vp && vp[adIdx('level')] > 0) dayanak.push('deger-lig-duzeyi-artisi');
    // Eski "development" kalemi = taban ölçeği × yaş × mevki × (gençte potansiyel): BÜYÜME DEĞİL. V8 dökümü varsa gerçek bileşenlere ayrılır; yoksa kaba kalem yalnız "ana kalem" diye anılır.
    const vb = g.vBreak && dok.esit?.valueBreakdownKeys ? Object.fromEntries(dok.esit.valueBreakdownKeys.map((k, i) => [k, g.vBreak.ln[i]])) : null;
    if (vb) {
      if (vb.potential > 0) dayanak.push('deger-algilanan-potansiyel-artisi');
      if (vb.minutes < 0) dayanak.push('deger-dakika-dusurdu');
      if (g.vBreak.guven < 0.5) dayanak.push('deger-dakika-guveni-dusuk');
    } else if (vp && vp[adIdx('development')] > 0) dayanak.push('deger-ana-kalem-pozitif');
    satirlar.push({
      oyunKimlik: s.oyunKimlik, ad: s.ad ?? null, kulup: s.kulup, ulke: s.ulke ?? null, tier: s.tier ?? o.tier ?? null, hat: o.p.line ?? null, yas: s.yas,
      dakika1: sezonlar[0].dakika, dakika2: sezonlar[1].dakika, dakika3: sezonlar[2].dakika,
      ca: g.ca, pa: g.pa, caYeni: s.yeni?.caYeni ?? null, deger: g.value, yuksekCa, yuksekDeger,
      reytingDurumu: r.durum ?? null, etkinDakika: r.etkinDakika ?? null, guven: r.guven ?? null, kullanilanSezonlar: (r.sezonlar ?? []).join('|'), veriYasi: r.veriYasi ?? null,
      vDevelopment: vp ? vp[adIdx('development')] : null, vMinutes: vp ? vp[adIdx('minutes')] : null, vLevel: vp ? vp[adIdx('level')] : null, vMarket: vp ? vp[adIdx('market')] : null,
      maasKaynak: g.wageKaynak ?? null, dayanak,
      vTaban: vb ? vb.base : null, vYas: vb ? vb.age : null, vPotansiyel: vb ? vb.potential : null, vDakikaV8: vb ? vb.minutes : null, dakikaGuveni: g.vBreak?.guven ?? null, degerV7: Array.isArray(g.gridV7) ? g.gridV7[-(dok.esit?.gridDelta?.[0] ?? -15)] ?? null : null,
    });
  }
  satirlar.sort((a, b) => b.deger - a.deger);
  const say = (f) => satirlar.filter(f).length;
  return {
    satirlar,
    ozet: {
      kip, esik, incelenen, apiVerisiYok, dusukDakikaYuksek: satirlar.length,
      yalnizSatirYok: say((x) => x.dayanak.includes('son-3-sezonda-satir-yok')),
      bilinenDusuk: say((x) => x.dayanak.includes('bilinen-dusuk-dakika')),
      eskiSezonKaniti: say((x) => x.dayanak.includes('eski-sezon-kaniti')),
      caArttirildi: say((x) => x.dayanak.includes('ca-arttirildi-api')),
      dakikaEtkeniNotr: say((x) => x.dayanak.includes('deger-dakika-etkeni-notr')),
      not: 'Bilinmeyen dakika sıfır sayılmaz. Kaynaklı maaş/değer bu araçla DEĞİŞTİRİLMEZ; yalnız dayanak raporlanır. Gerçek sayılar yalnız kullanıcının kendi diskindeki veriyle çıkar.',
    },
  };
}

const KOLON = ['oyunKimlik', 'ad', 'kulup', 'tier', 'hat', 'yas', 'dakika_t-1', 'dakika_t-2', 'dakika_t-3', 'ca', 'pa', 'caYeni', 'deger', 'yuksekCa', 'yuksekDeger', 'reytingDurumu', 'etkinDakika', 'guven', 'kullanilanSezonlar', 'veriYasi', 'v_gelisim', 'v_dakika', 'v_duzey', 'v_pazar', 'maasKaynak', 'dayanak', 'v8_taban', 'v8_yas', 'v8_potansiyel', 'v8_dakika', 'dakikaGuveni', 'deger_v7', 'kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup'];
// Kulüp adı gösterimi (V8.1): gerçek isim modu açık + doğrulanmış kulüp kaydı varsa gerçek ad; paket adı son sütunda (denetim). Rapor oyuncu adı taşımaz (bilinçli).
export function dusukDakikaCsv(satirlar, { isim = KURGUSAL_COZUCU } = {}) {
  return csvYaz([KOLON, ...satirlar.map((x) => { const g = oyuncuGosterim(isim, x.oyunKimlik, x.ad ?? ''); return [x.oyunKimlik, x.ad == null ? '' : g.ad, kulupGoster(isim, x.ulke, x.kulup), x.tier, x.hat, x.yas, x.dakika1 ?? 'satir-yok', x.dakika2 ?? 'satir-yok', x.dakika3 ?? 'satir-yok', x.ca, x.pa, x.caYeni, x.deger, x.yuksekCa, x.yuksekDeger, x.reytingDurumu, x.etkinDakika, x.guven, x.kullanilanSezonlar, x.veriYasi, x.vDevelopment, x.vMinutes, x.vLevel, x.vMarket, x.maasKaynak, x.dayanak.join('|'), x.vTaban ?? '', x.vYas ?? '', x.vPotansiyel ?? '', x.vDakikaV8 ?? '', x.dakikaGuveni ?? '', x.degerV7 ?? '', ...(x.ad == null ? ['', x.oyunKimlik, 'kurgusal'] : denetimDegerleri(g)), x.kulup]; })]);
}

export function dusukDakikaMetni(r) {
  const o = r.ozet;
  return [
    `Düşük dakika denetimi (eşik: son 3 sezonun her birinde < ${o.esik} dk; sorgu: 0)`,
    ...(o.kip === KIP_GUNCEL ? ['  Kadro kipi: GÜNCEL (reyting-sonuc-guncel.json; sezonlar 2026/27 dahil son üç: süren sezon yalnız yeterli dakikası varsa sayılır, yoksa "satır yok" görünür).'] : ['  Kadro kipi: BAŞLANGIÇ (reyting-sonuc.json; kariyer başlangıcından önceki son üç sezon).']),
    `  İncelenen oyuncu: ${o.incelenen} (hiç API satırı olmayan: ${o.apiVerisiYok})`,
    `  Düşük dakikalı ama yüksek CA/değerli: ${o.dusukDakikaYuksek}`,
    `    yalnız "satır yok" (dakika bilinmiyor): ${o.yalnizSatirYok} · bilinen düşük dakika: ${o.bilinenDusuk} · eski sezon kanıtıyla: ${o.eskiSezonKaniti}`,
    `    API ile CA artırılan: ${o.caArttirildi} · değerde dakika etkeni nötr: ${o.dakikaEtkeniNotr}`,
    `  ${o.not}`,
  ].join('\n');
}

export function dusukDakikaYaz({ env = process.env, esik = VARSAYILAN_ESIK, enCok = null, kip = KIP_TEMMUZ, isim = null } = {}) {
  const klasor = veriKlasoru(env);
  const sonucDosyasi = REYTING_SONUC_DOSYALARI[kip];
  if (!sonucDosyasi) throw new Error(`Bilinmeyen kadro kipi: ${kip}`);
  const ek = kipEki(kip);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const sonuc = jsonOku(yol(klasor, sonucDosyasi), null);
  if (!dok || !sonuc) throw new Error(`Yerel veri yok: oyun-paketi.json ve ${sonucDosyasi} gerekli (önce menü 7: eşleştir + reytingleri hesapla${kip === KIP_GUNCEL ? '; güncel sonuç menü 7 ve 9 ile üretilir' : ''}). Sorgu gönderilmedi.`);
  // Güncel kipte süren sezon (kariyer başlangıç yılı) hesaba girebilir: son üç sezon bir yıl ileri kayar (2026, 2025, 2024).
  const baslangicYili = (dok.startYear ?? 2026) + (kip === KIP_GUNCEL ? 1 : 0);
  const r = dusukDakikaKur({ kip, sonuc: sonuc.sonuc, dok, baslangicYili, esik: Number.isFinite(esik) && esik > 0 ? esik : VARSAYILAN_ESIK });
  const satirlar = enCok && enCok > 0 ? r.satirlar.slice(0, enCok) : r.satirlar;
  const csv = yol(klasor, 'rapor', `dusuk-dakika-denetim${ek}.csv`);
  atomikYaz(csv, dusukDakikaCsv(satirlar, { isim: cozucuAl(isim, env) }));
  atomikYaz(yol(klasor, 'rapor', `dusuk-dakika-denetim${ek}.json`), JSON.stringify(r.ozet));
  return { ...r, kip, satirlar, csv, metin: dusukDakikaMetni(r) };
}
