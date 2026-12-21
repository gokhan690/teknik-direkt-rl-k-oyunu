// `ca-pa-dagilim`: CA/PA dağılım denetimi (SIFIR sorgu; yerel oyun-paketi.json + reyting-sonuc.json). Yaş grubu × mevki grubu başına
// CA, PA, gelişim alanı (PA − CA), CA = PA ve PA − CA < 3 oranı; üç durumda: (1) paket (kalibrasyonsuz), (2) eski-kural (V7: kalibrasyonla
// yükselen CA PA'da durur, PA sabit), (3) b-kurali (V8; MOTORUN UYGULADIĞI kural, `engine/datapack/localCalibration.ts` `potentialPlan` ve
// `evidenceStrength`): ≥24 yaşta PA sabit, CA ≤ PA; ≤23 yaşta yalnız GÜÇLÜ kanıtla (son sezon dakikaları `rec` + kalibrasyon CA kazancı) PA sınırlı
// yükselir; kanıt zayıfsa PA sabit kalır ve CA, PA − en az alan sınırında tutulur (eski CA'nın altına inmez). CA artınca PA otomatik kaymaz.
// Reddedilen "PA aynı miktar kayar" (A) kuralı bu araçta YOKTUR.
// Dakika kaynağı motorla AYNI ÖNCELİKTEDİR: önce kalibrasyon katmanının (`kalibrasyon-katmani.json`) oyuncu başına isteğe bağlı `sure` alanı
// (dörtlüler [sezon, dakika, maç, reyting×1000]; reyting sürekliliği kanıtı da buradan), yoksa paket oyuncusunun `game.rec` alanı (oyun-paketi.json
// dökümü). İkisi de yoksa o oyuncuda kanıt "zayıf" sayılır (PA artmaz); çıktı kaç oyuncuda kaydın olduğunu / olmadığını yazar. API dakikalarından
// araç kendisi kayıt TÜRETMEZ: `sure`yi `iceaktar.mjs` yazar.
// Katsayılar `B_KATSAYI` içinde `BALANCE.calibPotential` ile birebir aynıdır (tests/apifootball/caPaDagilim.test.ts eşitliği zorlar).
// CA bu araçta ikili arama yapmaz: kalibre CA ≤ üst sınır ise olduğu gibi, aksi hâlde üst sınır alınır (motor sınıra en yakın payı seçer).
// Çıktı yalnız TOPLU tablodur: ad, kulüp ya da oyuncu anahtarı YOKTUR. Yazılan: veri-yerel/ca-pa-dagilim.csv + ca-pa-dagilim.txt.
// Motor PA'sı gizlidir; bu araç yalnız kullanıcının yerel dosyalarını okur, API'ye sorgu göndermez.

import { dirname } from 'node:path';
import { csvYaz } from './metin.mjs';
import { atomikYaz, jsonOku, veriKlasoru, yerelKlasoru, yol } from './ortak.mjs';
import { oyuncuKatmani, katmanYukle } from './katman-oku.mjs';

export const YAS_GRUPLARI = [['≤18', 0, 18], ['19-20', 19, 20], ['21-23', 21, 23], ['24-26', 24, 26], ['27-29', 27, 29], ['30+', 30, 99]];
export const MEVKI_GRUPLARI = ['GK', 'DC', 'Bek', 'OS', 'Kanat/AMC', 'FW', 'Tümü'];
export const DURUMLAR = ['paket', 'eski-kural', 'b-kurali'];

/** `BALANCE.calibPotential` + `BALANCE.develop.keeperAgeShift` ile birebir aynı (vitest eşitliği zorlar). */
export const B_KATSAYI = {
  youngMax: 23, roomFromAge: 16, room: [44, 43, 41, 24, 18, 14, 11, 8], weakRoomShare: 500, fullMin: 2700, regularMin: 1200, minSeasons: 2,
  seasonWeights: [3, 2, 1], gainFull: 8, strongMin: 450, maxRaise: 12,
  perfMinMinutes: 900, perfMinSeasons: 2, ratingLow: 6200, ratingHigh: 7000, spreadFull: 150, spreadZero: 700, perfNeutral: 500, perfSwing: 200,
};
export const KALECI_YAS_KAYMASI = 3; // BALANCE.develop.keeperAgeShift

const GUN_EPOCH = 10957; // oyun günü 0 = 2000-01-01 (core/gameDate.ts)

/** Takvim günü → oyun günü (Howard Hinnant yöntemi; motorun `fromYmd` ile aynı). */
export function oyunGunu(yil, ay, gun) {
  const y = ay <= 2 ? yil - 1 : yil;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (ay + (ay > 2 ? -3 : 9)) + 2) / 5) + gun - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468 - GUN_EPOCH;
}

export function mevkiGrubu(kod) {
  if (kod === 'GK') return 0;
  if (kod === 'DC') return 1;
  if (['DL', 'DR', 'WBL', 'WBR'].includes(kod)) return 2;
  if (['DM', 'MC', 'ML', 'MR'].includes(kod)) return 3;
  if (kod === 'ST') return 5;
  return 4;
}

/** Gün (oyun günü) → yıl × 10000 + ay × 100 + gün (motorun `ymdKey` işlemiyle aynı; `oyunGunu` tersi). */
export function gunAnahtari(gun) {
  const z = gun + GUN_EPOCH + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const ay = mp < 10 ? mp + 3 : mp - 9;
  return (yoe + era * 400 + (ay <= 2 ? 1 : 0)) * 10000 + ay * 100 + d;
}

/** Doğum gününe göre tam yaş (motorun `ageOn` işlemiyle aynı). */
export function yasHesapla(dogum, bugun) {
  const b = gunAnahtari(dogum);
  const t = gunAnahtari(bugun);
  const by = Math.floor(b / 10000);
  const ty = Math.floor(t / 10000);
  let yas = ty - by;
  if (t - ty * 10000 < b - by * 10000) yas--;
  return yas;
}

/**
 * Reyting sürekliliğinin kanıt çarpanı, binde (1000 = nötr; motorun `performanceFactor` işlemiyle aynı). `sure`: dörtlüler [sezon, dakika, maç, reyting×1000].
 * Yeterli (≥ `perfMinSeasons`, her biri ≥ `perfMinMinutes` dakikalı ve reytingi bilinen) sezon yoksa nötr.
 */
export function performansCarpani(sure) {
  const P = B_KATSAYI;
  let toplam = 0; let agirlik = 0; let sezon = 0; let alt = Infinity; let ust = -Infinity;
  for (let i = 0, s = 0; i + 3 < sure.length && s < P.seasonWeights.length; i += 4, s++) {
    const reyting = sure[i + 3];
    if (reyting < 0 || sure[i + 1] < P.perfMinMinutes) continue;
    const w = P.seasonWeights[s];
    toplam += w * reyting; agirlik += w; sezon++;
    alt = Math.min(alt, reyting); ust = Math.max(ust, reyting);
  }
  if (sezon < P.perfMinSeasons || agirlik === 0) return 1000;
  const duzey = Math.min(1000, Math.max(0, Math.floor(((Math.floor(toplam / agirlik) - P.ratingLow) * 1000) / (P.ratingHigh - P.ratingLow))));
  const fark = ust - alt;
  const kararli = fark <= P.spreadFull ? 1000 : fark >= P.spreadZero ? 0 : Math.floor(((P.spreadZero - fark) * 1000) / (P.spreadZero - P.spreadFull));
  const performans = Math.floor((duzey * kararli) / 1000);
  return 1000 + Math.floor(((performans - P.perfNeutral) * P.perfSwing) / 500);
}

const bilinenDakikaVar = (sure) => { for (let i = 0; i + 3 < sure.length; i += 4) if (sure[i + 1] >= 0) return true; return false; };

/**
 * Potansiyel kanıtının gücü, binde 0..1000 (motorun `evidenceStrength` işlemiyle aynı). Dakika kaynağı önce `sure` (dörtlüler [sezon, dakika, maç, reyting];
 * en az bir sezonun dakikası biliniyorsa), yoksa `rec` (üçlüler [sezon, dakika, maç]); en yeni önce; −1 = bilinmiyor (kanıt değil).
 * Kayıt yok / kazanç ≤ 0 / en az `minSeasons` düzenli sezon yok → 0. `sure` kullanıldıysa sonuç reyting sürekliliği çarpanıyla ölçeklenir (tavan 1000).
 */
export function kanitGucu(rec, kazanc, sure = null) {
  const P = B_KATSAYI;
  if (kazanc <= 0) return 0;
  const surdenOku = Array.isArray(sure) && bilinenDakikaVar(sure);
  const kaynak = surdenOku ? sure : rec;
  if (!Array.isArray(kaynak)) return 0;
  const adim = surdenOku ? 4 : 3;
  let toplam = 0; let agirlik = 0; let duzenli = 0;
  for (let i = 0, s = 0; i + adim - 1 < kaynak.length && s < P.seasonWeights.length; i += adim, s++) {
    const dk = kaynak[i + 1];
    if (dk < 0) continue;
    const w = P.seasonWeights[s];
    toplam += (w * Math.min(dk, P.fullMin) * 1000) / P.fullMin;
    agirlik += w;
    if (dk >= P.regularMin) duzenli++;
  }
  if (duzenli < P.minSeasons || agirlik === 0) return 0;
  const dakika = Math.floor(toplam / agirlik);
  const gelisim = Math.min(1000, Math.floor((kazanc * 1000) / P.gainFull));
  const taban = Math.floor((dakika * gelisim) / 1000);
  if (!surdenOku || taban === 0) return taban;
  return Math.min(1000, Math.floor((taban * performansCarpani(sure)) / 1000));
}

/**
 * B kuralı (motorun `potentialPlan` işlemiyle aynı): `{ limit, pa, guc }`. `limit` = kalibre CA için üst sınır, `pa` = kalibrasyon sonrası PA.
 * `g` = mevki grubu (0 = kaleci: etkin yaş `KALECI_YAS_KAYMASI` kadar küçük). `yas` null ya da > 23: PA sabit, limit = PA.
 */
export function potansiyelPlani({ rec, sure = null, g, ca0, pa0, caTam, yas }) {
  const P = B_KATSAYI;
  if (yas === null || yas > P.youngMax) return { limit: pa0, pa: pa0, guc: 0 };
  const etkin = g === 0 ? yas - KALECI_YAS_KAYMASI : yas;
  const idx = etkin - P.roomFromAge;
  const alan = idx < 0 ? P.room[0] : idx >= P.room.length ? 0 : P.room[idx];
  const guc = kanitGucu(rec, caTam - ca0, sure);
  if (guc >= P.strongMin) {
    const hedef = caTam + Math.floor((alan * guc) / 1000);
    const pa = Math.max(pa0, Math.min(hedef, pa0 + P.maxRaise));
    return { limit: pa, pa, guc };
  }
  const koru = Math.floor((alan * P.weakRoomShare) / 1000);
  return { limit: Math.max(ca0, pa0 - koru), pa: pa0, guc };
}

const ortalama = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const ortanca = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const yuvarla = (x, k = 1) => (x === null ? null : Number(x.toFixed(k)));

const yuzdelik = (v, p) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

/**
 * Satırlar: [{ yas, g, ca, pa, caYeni (yoksa null), rec (yoksa null), sure (katman alanı; yoksa null) }]. Üç durumdaki hücre tablosunu verir.
 * eski-kural (V7): caYeni > pa ise CA = PA (sınır = PA); düşüşte CA = caYeni; PA sabit.
 * b-kurali (V8, motor): `potansiyelPlani` limiti; CA = min(caYeni, limit); PA = planın PA'sı (yalnız ≤23 yaşta güçlü kanıtla artar, asla düşmez).
 */
export function dagilimKur(satirlar) {
  const durumSatir = (durum) => satirlar.map((s) => {
    const ham = { yas: s.yas, g: s.g, ca: s.ca, pa: s.pa, pa0: s.pa, recVar: Array.isArray(s.rec) || Array.isArray(s.sure), sureVar: Array.isArray(s.sure), kisildi: false };
    if (durum === 'paket' || s.caYeni === null) return ham;
    if (durum === 'eski-kural') return { ...ham, ca: Math.min(s.caYeni, Math.max(s.pa, s.ca)) };
    const plan = potansiyelPlani({ rec: s.rec, sure: s.sure ?? null, g: s.g, ca0: s.ca, pa0: s.pa, caTam: s.caYeni, yas: s.yas });
    const zayifGenc = s.yas <= B_KATSAYI.youngMax && plan.guc < B_KATSAYI.strongMin;
    return { ...ham, ca: Math.min(s.caYeni, plan.limit), pa: plan.pa, kisildi: zayifGenc && s.caYeni > plan.limit };
  });
  const tablo = [];
  for (const durum of DURUMLAR) {
    const rows = durumSatir(durum);
    for (const [etiket, lo, hi] of YAS_GRUPLARI) {
      for (let g = 0; g < MEVKI_GRUPLARI.length; g++) {
        const h = rows.filter((r) => r.yas >= lo && r.yas <= hi && (g === 6 || r.g === g));
        const aci = h.map((r) => r.pa - r.ca);
        const artis = h.filter((r) => r.pa > r.pa0).map((r) => r.pa - r.pa0);
        tablo.push({
          durum, yas: etiket, mevki: MEVKI_GRUPLARI[g], n: h.length, caOrt: yuvarla(ortalama(h.map((r) => r.ca))), caMed: ortanca(h.map((r) => r.ca)),
          paOrt: yuvarla(ortalama(h.map((r) => r.pa))), aciOrt: yuvarla(ortalama(aci)), aciMed: ortanca(aci),
          caEsitPa: h.length ? yuvarla(aci.filter((a) => a < 1).length / h.length, 3) : null, aci3Alti: h.length ? yuvarla(aci.filter((a) => a < 3).length / h.length, 3) : null,
          recVar: h.filter((r) => r.recVar).length, recYok: h.filter((r) => !r.recVar).length, sureVar: h.filter((r) => r.sureVar).length,
          paArtan: artis.length, artisP50: yuzdelik(artis, 0.5), artisP90: yuzdelik(artis, 0.9), artisMax: artis.length ? Math.max(...artis) : null,
          kisilan: h.filter((r) => r.kisildi).length,
        });
      }
    }
  }
  return tablo;
}

/** oyun-paketi.json + reyting-sonuc.json (+ isteğe bağlı katman) → satırlar. Kalibrasyonu olmayan oyuncuda caYeni null; dakika kaydı `game.rec` yoksa null; katman `sure` alanı yoksa null. */
export function satirlariCikar({ dok, sonuc, katman = null }) {
  const bas = dok.startDay ? oyunGunu(dok.startDay.year, dok.startDay.month, dok.startDay.day) : oyunGunu(dok.startYear ?? 2026, 7, 1);
  const yeni = new Map();
  for (const s of sonuc ?? []) if (s.reyting?.durum === 'tamam' && s.yeni && typeof s.yeni.caYeni === 'number') yeni.set(s.oyunKimlik, s.yeni.caYeni);
  const out = [];
  for (const n of dok.nations ?? []) for (const l of n.leagues ?? []) for (const c of l.clubs ?? []) for (const p of c.players ?? []) {
    const g = p.game;
    if (!g || typeof g.ca !== 'number' || typeof g.pa !== 'number' || typeof g.birth !== 'number') continue;
    out.push({ yas: yasHesapla(g.birth, bas), g: mevkiGrubu(g.bestPos), ca: g.ca, pa: g.pa, caYeni: yeni.has(p.key) ? yeni.get(p.key) : null, rec: Array.isArray(g.rec) ? g.rec : null, sure: Array.isArray(oyuncuKatmani(katman, p.key)?.sure) ? oyuncuKatmani(katman, p.key).sure : null });
  }
  return out;
}

export function ozetMetni(tablo) {
  const h = (durum, yas) => tablo.find((t) => t.durum === durum && t.yas === yas && t.mevki === 'Tümü');
  const sat = ['CA/PA dağılımı (toplu; ad ve kimlik yok)', 'Kurallar: paket = kalibrasyonsuz; eski-kural = V7 (CA PA\'da durur); b-kurali = V8 (motorun uyguladığı).', '',
    'yaş     | paket: n  alan  CA=PA  <3  | eski-kural: alan  CA=PA  <3  | b-kurali: alan  CA=PA  <3'];
  const p = (x) => (x === null ? '  - ' : `${Math.round(x * 100)}%`.padStart(4));
  for (const [etiket] of YAS_GRUPLARI) {
    const a = h('paket', etiket); const b = h('eski-kural', etiket); const c = h('b-kurali', etiket);
    sat.push(`${etiket.padEnd(7)} | ${String(a.n).padStart(5)} ${String(a.aciOrt ?? '-').padStart(5)} ${p(a.caEsitPa)} ${p(a.aci3Alti)} | ${String(b.aciOrt ?? '-').padStart(5)} ${p(b.caEsitPa)} ${p(b.aci3Alti)} | ${String(c.aciOrt ?? '-').padStart(5)} ${p(c.caEsitPa)} ${p(c.aci3Alti)}`);
  }
  sat.push('', 'B kuralı: PA artışı (ham CA ölçeği) ve zayıf kanıtla kısılan kalibrasyon', 'yaş     | dakika kaydı var/yok | PA artan  p50  p90  max | kanıtı zayıf diye kısılan');
  let kayitYok = 0; let toplam = 0;
  for (const [etiket] of YAS_GRUPLARI) {
    const c = h('b-kurali', etiket);
    kayitYok += c.recYok; toplam += c.n;
    const x = (v) => String(v ?? '-').padStart(4);
    sat.push(`${etiket.padEnd(7)} | ${String(c.recVar).padStart(9)} /${String(c.recYok).padStart(6)} | ${String(c.paArtan).padStart(8)} ${x(c.artisP50)} ${x(c.artisP90)} ${x(c.artisMax)} | ${String(c.kisilan).padStart(8)}`);
  }
  if (toplam > 0 && kayitYok === toplam) sat.push('', 'UYARI: hiçbir oyuncuda dakika kaydı yok (katman `sure` alanı da dökümde `game.rec` de): kanıt her yerde zayıf sayıldı, PA artışı hesaplanamaz. Katmanı `api:import` ile yeniden üretin (menü 9) ya da dökümde `rec` alanı gerekir.');
  sat.push('', 'alan = ortalama PA − CA; CA=PA = PA−CA<1 oranı; <3 = PA−CA<3 oranı. Dakika kaydı = önce katmanın `sure` alanı, yoksa pakette `game.rec` (motorla aynı öncelik); ikisi de yoksa kanıt zayıf. Tam tablo (yaş × mevki × durum): ca-pa-dagilim.csv');
  return sat.join('\n');
}

export function caPaDagilimYaz({ env = process.env } = {}) {
  const klasor = veriKlasoru(env);
  const dok = jsonOku(yol(klasor, 'oyun-paketi.json'), null);
  const sonuc = jsonOku(yol(klasor, 'reyting-sonuc.json'), null);
  if (!dok) throw new Error('Yerel veri yok: oyun-paketi.json gerekli (önce menü 9). Sorgu gönderilmedi.');
  let katman;
  try { katman = katmanYukle(env); } catch { katman = null; } // bozuk/uyumsuz katman: `sure` yok sayılır (yalnız `rec`); denetim dışı yazım yok
  const tablo = dagilimKur(satirlariCikar({ dok, sonuc: sonuc?.sonuc ?? [], katman }));
  const hedef = dirname(yerelKlasoru(env));
  const kolon = ['durum', 'yas', 'mevki', 'n', 'caOrt', 'caMed', 'paOrt', 'aciOrt', 'aciMed', 'caEsitPa', 'aci3Alti', 'recVar', 'recYok', 'sureVar', 'paArtan', 'artisP50', 'artisP90', 'artisMax', 'kisilan'];
  atomikYaz(yol(hedef, 'ca-pa-dagilim.csv'), csvYaz([kolon, ...tablo.map((t) => kolon.map((k) => t[k] ?? ''))]));
  const metin = ozetMetni(tablo) + (sonuc ? '' : '\n(reyting-sonuc.json yok: eski-kural ve b-kurali durumları pakete eşit.)');
  atomikYaz(yol(hedef, 'ca-pa-dagilim.txt'), metin);
  return { csv: yol(hedef, 'ca-pa-dagilim.csv'), txt: yol(hedef, 'ca-pa-dagilim.txt'), tablo, metin };
}
