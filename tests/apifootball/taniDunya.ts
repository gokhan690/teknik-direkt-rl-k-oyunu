/**
 * Tanı dünyası (V82D): kullanıcının tanı ZIP'inden çıkan AD İÇERMEYEN girdilerle (iki kalibrasyon katmanı + editör kulüp ayarı) oyun
 * dünyasını OYUNUN KURDUĞU GİBİ kurar ve denetler. Motor kodu değişmez; yalnız dışa aktarılan işlevler çağrılır. Bulutta çalışır; ZIP'e girmez.
 *
 * Yükleme yolu oyunla aynıdır (kanıt: raporda dosya:satır):
 *  - Katman birleştirme: `src/worker/localLayer.ts fetchLocalLayer` (ayar dosyası `kulupAyari` bölümü olarak eklenir; katman yoksa ayar tek başına
 *    yalnız başlangıç kipinde).
 *  - Doğrulama ve kip eşleşmesi: `src/worker/host.ts loadLayer` (`parseLocalLayer`, kip ≠ istenen kip → katman yok sayılır).
 *  - Kuruluş: `src/worker/host.ts newGame` → `createGame({ ...seçenekler, calibration: katman })` (içeride `parseLocalLayer` + `worldRoster` +
 *    `calibratePlayer` çağrıları: `worldgen.ts`).
 * Çıktılar ad İÇERMEZ (oyuncu = paket kimliği + h-özeti; görünen ad yerleşik paketin KURGUSAL adıdır).
 */
import { calibratePlayer, parseLocalLayer, playerKey } from '../../src/engine/datapack/localCalibration';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { packKeys } from '../../src/engine/datapack/schema';
import { ageOn, toYmd } from '../../src/engine/core/gameDate';
import { advance } from '../../src/engine/sim/advance';
import { createGame, START_YEAR } from '../../src/engine/sim/newGame';
import { findPlayer } from '../../src/engine/world/lookup';
import { ATTR_KEYS, ATTR_MAX, ATTR_MIN, POS_KEYS } from '../../src/engine/model/attrs';
import { bestPosition, computeCa } from '../../src/engine/player/rating';
import { valueOf, withHeldMarket } from '../../src/engine/player/value';
import type { Club, GameState, Player } from '../../src/engine/model/state';
import { valueAudit, RULES } from '../veri/ucretDeger';

export type Kip = 'temmuz-2026' | 'guncel-2026-27';
export const KIPLER: readonly Kip[] = ['temmuz-2026', 'guncel-2026-27'];
/** Girdi dosya adları (iceaktar.mjs `KATMAN_DOSYALARI` + kulup-ayari.mjs `AYAR_DOSYASI`). */
export const DOSYA_ADLARI = { 'temmuz-2026': 'kalibrasyon-katmani.json', 'guncel-2026-27': 'kalibrasyon-katmani-guncel.json', ayar: 'kulup-ayari.json' } as const;

export interface DunyaGirdi {
  temmuz?: unknown;
  guncel?: unknown;
  ayar?: unknown;
  tohum?: string;
  /** Sonradan dünyaya giren oyuncu denetimi için simüle edilecek gün (0 = yapma). */
  simGun?: number;
  /** Yalnız sınama: dünyaya alınacak ülke indeksleri (verilmezse ligi olan bütün ülkeler + kıta havuzu, uygulamadaki gibi). */
  ulkeler?: number[];
  hafif?: boolean;
}
export interface DunyaCikti {
  dosyalar: { ad: string; icerik: string; adIcerir: false }[];
  ozet: Record<string, number | string>;
  uyarilar: string[];
}

type Kayit = Record<string, unknown>;
const kayitMi = (v: unknown): v is Kayit => v !== null && typeof v === 'object' && !Array.isArray(v);

/** `localLayer.ts fetchLocalLayer` birleştirmesinin aynısı (yalnız ağ okuması yok). */
export function katmanBirlestir(variant: 'temmuz' | 'guncel', layer: unknown, ayar: unknown): unknown {
  const l = kayitMi(layer) ? layer : null;
  const a = kayitMi(ayar) ? ayar : null;
  if (a === null) return l;
  if (l === null) return variant === 'guncel' ? null : { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', kulupAyari: a };
  return { ...l, kulupAyari: a };
}

/** `host.ts loadLayer`: geçerli ve kipi uyuyorsa ham katman, yoksa null (neden döner). */
export function katmanYukle(variant: 'temmuz' | 'guncel', raw: unknown): { katman: unknown; neden: string | null; reddeden?: string } {
  if (raw === null || raw === undefined) return { katman: null, neden: 'katman yok' };
  try {
    const parsed = parseLocalLayer(raw, START_YEAR);
    return parsed.kip === (variant === 'guncel' ? 'guncel-2026-27' : 'temmuz-2026') ? { katman: raw, neden: null } : { katman: null, neden: `kip uyuşmuyor (${parsed.kip})` };
  } catch (e) {
    // `EngineError.params.player`: katmanı reddettirmeye yol açan ilk kayıt (`h…` özeti; ad içermez). Motor TÜM katmanı reddeder ve oyun bunu sessizce yok sayar.
    const prm = (e as { params?: { reason?: string; player?: string } }).params;
    return { katman: null, neden: `katman reddedildi: ${prm?.reason ?? (e as Error).message}`, ...(typeof prm?.player === 'string' ? { reddeden: prm.player } : {}) };
  }
}

/** Aynı kadro/işlem yapısı, hiç özellik adayı ve ayar yok: "kalibrasyonsuz" referans (yerleşim aynı kalır, yalnız özellikler değişmez). */
function bosKatman(raw: Kayit, kip: Kip): Kayit {
  const out: Kayit = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip };
  if (raw.kadro !== undefined) out.kadro = raw.kadro;
  if (raw.tarihliIslemler !== undefined) out.tarihliIslemler = raw.tarihliIslemler;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Dünya kurma ve dizin

interface Yer { p: Player; konum: 'kadro' | 'rezerv' | 'u19' | 'serbest' | 'kiralik'; club: Club | null }
interface Dunya { g: GameState; dizin: Map<string, Yer>; sn: number }

function dunyaKur(girdi: DunyaGirdi, calibration: unknown, gercekTakvim = false): Dunya {
  const t0 = Date.now();
  const nations = girdi.ulkeler ?? DEFAULT_PACK.nations.map((_, i) => i).filter((i) => DEFAULT_PACK.nations[i]!.leagues.length > 0);
  const g = createGame({ seed: girdi.tohum ?? 'tani-dunya', managerName: 'Tani', clubId: 0, nations, light: girdi.hafif ?? true, realCalendar: gercekTakvim, ...(calibration === null ? {} : { calibration }) });
  return { g, dizin: dizinle(g), sn: (Date.now() - t0) / 1000 };
}

function dizinle(g: GameState): Map<string, Yer> {
  const dizin = new Map<string, Yer>();
  for (const p of g.players) {
    if (!p.data?.key) continue;
    const club = p.clubId === null || p.clubId === undefined ? null : g.clubs[p.clubId] ?? null;
    dizin.set(p.data.key, { p, club, konum: p.loan ? 'kiralik' : club === null ? 'serbest' : 'kadro' });
  }
  for (const c of g.clubs) {
    for (const p of c.reserve) if (p.data?.key && !dizin.has(p.data.key)) dizin.set(p.data.key, { p, club: c, konum: 'rezerv' });
    for (const p of c.u19) if (p.data?.key && !dizin.has(p.data.key)) dizin.set(p.data.key, { p, club: c, konum: 'u19' });
  }
  return dizin;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Küçük yardımcılar

const f = (n: number, d = 2): string => (Number.isFinite(n) ? n.toFixed(d).replace('.', ',') : '');
const ort = (a: readonly number[]): number => (a.length === 0 ? NaN : a.reduce((s, x) => s + x, 0) / a.length);
function yuzdelik(a: readonly number[], q: number): number {
  if (a.length === 0) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
}
const sayac = (a: readonly string[]): Map<string, number> => { const m = new Map<string, number>(); for (const x of a) m.set(x, (m.get(x) ?? 0) + 1); return m; };
const sayacMd = (m: Map<string, number>): string => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- (yok)';

type Csv = (satirlar: unknown[][]) => string;
async function csvYazici(): Promise<Csv> {
  const m = (await import(/* @vite-ignore */ new URL('../../scripts/apifootball/metin.mjs', import.meta.url).href)) as { csvYaz: Csv };
  return m.csvYaz;
}

const tierOf = (g: GameState, c: Club | null): string => {
  if (!c) return '-';
  const comp = g.comps[c.comp];
  return comp && comp.kind === 'league' ? `${g.nations[c.nation]!.code}-${comp.tier}` : `${g.nations[c.nation]!.code}-x`;
};

/** Adayların kaç tanesi oyuncuda aynen (kalibre değer) duruyor. */
function adayUyumu(attrs: readonly number[], flat: readonly number[]): { aday: number; esit: number } {
  let esit = 0;
  for (let j = 0; j < flat.length; j += 2) if (attrs[flat[j]!] === flat[j + 1]) esit++;
  return { aday: flat.length / 2, esit };
}
const farkSayisi = (a: readonly number[], b: readonly number[]): number => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };

// ---------------------------------------------------------------------------------------------------------------------------------
// Ana işlev

export async function taniDunya(girdi: DunyaGirdi): Promise<DunyaCikti> {
  const csv = await csvYazici();
  const dosyalar: DunyaCikti['dosyalar'] = [];
  const ozet: DunyaCikti['ozet'] = {};
  const uyarilar: string[] = [];
  const ekle = (ad: string, icerik: string) => dosyalar.push({ ad, icerik, adIcerir: false });

  const paketAnahtar = new Map<string, string>(); // h-özeti → paket kimliği
  for (const k of packKeys(DEFAULT_PACK).values()) paketAnahtar.set(playerKey(k), k);

  const mdUygulama: string[] = ['# Uygulama kanıtı', '', 'Katmandaki her oyuncu kimliği için: pakette var mı, başlangıç dünyasında var mı, kalibrasyon uygulandı mı (kalibrasyonsuz ve kalibrasyonlu dünya aynı tohumla, ayar yok sayılarak karşılaştırılır).', ''];
  const mdDb: string[] = ['# Veritabanı denetimi', ''];
  const mdAyar: string[] = ['# Editör kulüp ayarı', ''];
  const uygSatir: unknown[][] = [['kip', 'h', 'oyunKimlik', 'paketteVar', 'dunyadaVar', 'konum', 'adayOzellik', 'uygulananOzellik', 'caOnce', 'caSonra', 'paOnce', 'paSonra', 'caLePa', 'durum', 'neden', 'calibratePlayerDegisen', 'calibratePlayerPay', 'yenidenHesapEsit', 'sonradanGirdi']];
  const ayarSatir: unknown[][] = [['kip', 'oyunKimlik', 'h', 'kulup', 'ulke', 'caOnce', 'caSonra', 'caFark', 'ozellikArtisi', 'artanOzellik', 'paOnce', 'paSonra', 'paDegisti', 'paFarkiKaynagi']];
  const dunyalar = new Map<Kip, Dunya>();
  const baslar = new Map<Kip, Dunya>();
  const ayarSozu = kayitMi(girdi.ayar) ? girdi.ayar : null;
  if (girdi.ayar !== undefined && girdi.ayar !== null && ayarSozu === null) uyarilar.push('kulup-ayari.json nesne değil: yok sayıldı');
  if (ayarSozu === null) mdAyar.push('Ayar dosyası (`kulup-ayari.json`) girdide YOK; denetlenecek kulüp ayarı yok.');

  for (const kip of KIPLER) {
    const variant = kip === 'guncel-2026-27' ? 'guncel' : 'temmuz';
    const ham = variant === 'guncel' ? girdi.guncel : girdi.temmuz;
    const hamKayit = kayitMi(ham) ? ham : null;
    const birlesik = katmanBirlestir(variant, hamKayit, ayarSozu);
    const yuk = katmanYukle(variant, birlesik);
    if (yuk.katman === null) {
      const rec = yuk.reddeden !== undefined && kayitMi(hamKayit?.oyuncular) ? (hamKayit!.oyuncular as Kayit)[yuk.reddeden] : undefined;
      const sureOzet = kayitMi(rec) && Array.isArray(rec.sure) ? JSON.stringify(rec.sure) : null;
      const oyuncuOzet = yuk.reddeden !== undefined ? ` Reddettiren oyuncu özeti: \`${yuk.reddeden}\`${sureOzet !== null ? `; \`sure\` = ${sureOzet} ([sezon, dakika, maç, reyting]x en çok 3 sezon)` : ''}.` : '';
      uyarilar.push(`${kip}: dünya kurulmadı (${yuk.neden}${yuk.reddeden !== undefined ? `; oyuncu ${yuk.reddeden}` : ''})`);
      mdUygulama.push(`## ${kip}`, `Dünya kurulmadı: ${yuk.neden}.${oyuncuOzet}`, '', 'Motor katmanı BÜTÜNÜYLE reddeder; oyun bunu sessizce yok sayar (hiçbir kalibrasyon uygulanmaz).', '');
      ozet[`${kip}: katman reddedildi`] = yuk.neden ?? '';
      if (ayarSozu !== null) mdAyar.push(`## ${kip}`, '', `Ayar dosyası okundu (${kayitMi(ayarSozu.oyuncular) ? Object.keys(ayarSozu.oyuncular).length : 0} oyuncu kaydı) ama bu kipin katmanı motorca reddedildiği için (${yuk.neden}) ayarın dünyadaki etkisi ÖLÇÜLEMEDİ.`, '');
      if (yuk.reddeden !== undefined) ozet[`${kip}: reddettiren oyuncu`] = yuk.reddeden;
      continue;
    }
    const cal = parseLocalLayer(yuk.katman, START_YEAR);
    const bos = bosKatman(hamKayit ?? { kip }, kip);
    const apiKatman = hamKayit; // ayarsız katman (ayar yoksa birleşikle aynı)
    const w0 = dunyaKur(girdi, bos);
    baslar.set(kip, w0);
    const w1 = ayarSozu !== null && apiKatman !== null ? dunyaKur(girdi, apiKatman) : null;
    const w2 = dunyaKur(girdi, yuk.katman);
    dunyalar.set(kip, w2);
    ozet[`${kip}: dünya kurma sn (ilk 3 dünya)`] = f(w0.sn + (w1?.sn ?? 0) + w2.sn, 1);
    const dyn0 = w0.dizin;
    const startDay = w2.g.today;

    // ---- a) uygulama kanıtı
    const ham0 = kayitMi(hamKayit?.oyuncular) ? (hamKayit!.oyuncular as Kayit) : {};
    const anahtarlar = Object.keys(ham0).sort();
    const say = { toplam: anahtarlar.length, adayli: 0, paketteYok: 0, dunyadaYok: 0, uygulandi: 0, degismedi: 0, adaysiz: 0, dunyadaYokUygulandi: 0, caPaIhlal: 0, esitDegil: 0, esit: 0 };
    const neden = new Map<string, number>();
    const sim = girdi.simGun !== undefined && girdi.simGun > 0 ? dunyaKur(girdi, yuk.katman, true) : null;
    if (sim) {
      for (let kalan = girdi.simGun!; kalan > 0; kalan -= 7) advance(sim.g, { maxDays: Math.min(7, kalan) });
      sim.dizin = dizinle(sim.g);
    }
    const sonradan = { girdi: 0, uygulandi: 0, uygulanmadi: 0 };
    for (const h of anahtarlar) {
      const key = paketAnahtar.get(h) ?? '';
      const flat = cal.players.get(h);
      const w0y = key === '' ? undefined : dyn0.get(key);
      const w2y = key === '' ? undefined : w2.dizin.get(key);
      let durum: string; let nd = ''; let ca0: number | '' = ''; let ca2: number | '' = ''; let pa0: number | '' = ''; let pa2: number | '' = '';
      let uyg: number | '' = ''; let don: { changed: number; share: number } | null = null; let esit: string = ''; let ihlal: string = '';
      if (flat === undefined) { durum = 'katmanda-aday-yok'; say.adaysiz++; } else {
        say.adayli++;
        if (key === '') { durum = 'paket-disi-kimlik'; say.paketteYok++; } else if (!w0y || !w2y) { durum = 'uygulanmadi-dunyada-yok'; say.dunyadaYok++; } else {
          ca0 = w0y.p.ca; ca2 = w2y.p.ca; pa0 = w0y.p.pa; pa2 = w2y.p.pa;
          uyg = farkSayisi(w0y.p.attrs, w2y.p.attrs);
          ihlal = w2y.p.ca > w2y.p.pa ? 'EVET' : 'hayır';
          if (ihlal === 'EVET') say.caPaIhlal++;
          // Oyunun kendi işleviyle yeniden hesap: kalibrasyonsuz dünyadaki oyuncunun kopyasına `calibratePlayer` (aynı katman, aynı gün).
          const kopya = structuredClone(w0y.p);
          don = calibratePlayer(kopya, key, cal, startDay);
          const e = don !== null && farkSayisi(kopya.attrs, w2y.p.attrs) === 0 && kopya.ca === w2y.p.ca && kopya.pa === w2y.p.pa;
          esit = e ? 'evet' : 'HAYIR';
          if (e) say.esit++; else say.esitDegil++;
          if (uyg > 0) { durum = 'uygulandi'; say.uygulandi++; } else {
            durum = 'dunyada-degismedi'; say.degismedi++;
            const u = adayUyumu(w0y.p.attrs, flat);
            nd = u.esit === u.aday ? 'aday-degerler-zaten-esit' : don !== null && don.share < 1000 ? (w0y.p.ca >= w0y.p.pa ? 'ca-pa-siniri(CA=PA, pay<1000, yuvarlamada degisim yok)' : 'ca-pa-siniri(pay<1000)') : 'bilinmiyor';
          }
        }
        if (durum === 'uygulanmadi-dunyada-yok' && key !== '') {
          const s = sim?.dizin.get(key);
          if (s) { sonradan.girdi++; const u = adayUyumu(s.p.attrs, flat); if (u.esit > 0) sonradan.uygulandi++; else sonradan.uygulanmadi++; }
        }
      }
      if (nd) neden.set(nd, (neden.get(nd) ?? 0) + 1);
      const sd = durum === 'uygulanmadi-dunyada-yok' ? (sim ? (sim.dizin.has(key) ? 'girdi' : 'girmedi') : 'simüle-edilmedi') : '';
      uygSatir.push([kip, h, key, key !== '' ? 'evet' : 'hayır', w2y ? 'evet' : 'hayır', w2y?.konum ?? '', flat ? flat.length / 2 : 0, uyg, ca0, ca2, pa0, pa2, ihlal, durum, nd, don?.changed ?? '', don?.share ?? '', esit, sd]);
    }
    // Katmanda var ama dünyada yoksa uygulanmadı (beklenen); dünyada yok ama uygulanmış oyuncu: dünyada olmayanın durum satırında CA yoktur → 0 olmalı.
    for (const k of w2.dizin.keys()) if (!dyn0.has(k) && cal.players.has(playerKey(k))) say.dunyadaYokUygulandi++; // kalibrasyon dünyaya oyuncu EKLEMEDİ (yerleşim aynı)
    ozet[`${kip}: katman oyuncu kaydı`] = say.toplam;
    ozet[`${kip}: aday taşıyan`] = say.adayli;
    ozet[`${kip}: uygulandı`] = say.uygulandi;
    ozet[`${kip}: katmanda var + dünyada yok → uygulanmadı (beklenen)`] = say.dunyadaYok;
    ozet[`${kip}: dünyada yok ama uygulandı (0 olmalı)`] = say.dunyadaYokUygulandi;
    ozet[`${kip}: dünyada var ama değişmedi`] = say.degismedi;
    ozet[`${kip}: calibratePlayer yeniden hesap ≠ dünya (0 olmalı)`] = say.esitDegil;
    ozet[`${kip}: CA>PA (0 olmalı)`] = say.caPaIhlal;
    mdUygulama.push(`## ${kip}`, '',
      `- Katman oyuncu kaydı: ${say.toplam}; aday taşıyan: ${say.adayli}; adaysız kayıt: ${say.adaysiz}`,
      `- Dünyada var + özellik değişti (uygulandı): ${say.uygulandi}`,
      `- Dünyada var, özellik değişmedi: ${say.degismedi}`,
      `- Katmanda var + dünyada yok → uygulanmadı (beklenen): ${say.dunyadaYok}`,
      `- Paket dışı kimlik: ${say.paketteYok}`,
      `- Dünyada yok ama uygulandı: ${say.dunyadaYokUygulandi} (0 olmalı: kalibrasyonlu dünyada olup kalibrasyonsuz dünyada olmayan katman oyuncusu; kalibrasyon yalnız dünyaya giren paket oyuncusunda çağrılır, oyuncu eklemez)`,
      `- \`calibratePlayer\` yeniden hesabı dünya sonucuyla eşit: ${say.esit}; eşit değil: ${say.esitDegil}`,
      `- CA>PA ihlali: ${say.caPaIhlal}`,
      '', '"Değişmedi" nedenleri:', sayacMd(neden), '');
    if (sim) {
      mdUygulama.push(`Sonradan giriş (gerçek takvim açık, ${girdi.simGun} gün simüle): başlangıçta dünyada olmayan katman oyuncularından sonradan dünyaya giren: ${sonradan.girdi}; bunlardan kalibre değeri taşıyan: ${sonradan.uygulandi}; taşımayan: ${sonradan.uygulanmadi}.`, '');
      ozet[`${kip}: sonradan giren katman oyuncusu (${girdi.simGun} gün)`] = sonradan.girdi;
      ozet[`${kip}: sonradan giren ve kalibre`] = sonradan.uygulandi;
    } else mdUygulama.push('Sonradan giriş simülasyonu yapılmadı (simGun=0).', '');

    // ---- b) veritabanı denetimi
    const g = w2.g;
    const satirlar: unknown[][] = [['id', 'oyunKimlik', 'h', 'ad', 'konum', 'kulupId', 'kulup', 'ulke', 'ligKademe', 'yas', 'mevki', 'CA', 'PA', ...ATTR_KEYS, 'piyasaDegeri', 'haftalikMaas', 'sozlesmeBitis', 'dev', 'trend', 'kalibreEdildi', 'caFarki']];
    const tum: { p: Player; konum: Yer['konum']; club: Club | null }[] = [];
    for (const [, y] of w2.dizin) tum.push(y);
    const adlilar = new Set(tum.map((y) => y.p));
    for (const p of g.players) if (!adlilar.has(p)) tum.push({ p, konum: p.loan ? 'kiralik' : p.clubId === null ? 'serbest' : 'kadro', club: p.clubId === null || p.clubId === undefined ? null : g.clubs[p.clubId] ?? null });
    for (const c of g.clubs) {
      for (const p of c.reserve) if (!adlilar.has(p)) tum.push({ p, konum: 'rezerv', club: c });
      for (const p of c.u19) if (!adlilar.has(p)) tum.push({ p, konum: 'u19', club: c });
    }
    tum.sort((a, b) => a.p.id - b.p.id);
    const cal0 = new Map<string, Player>();
    for (const [k, y] of dyn0) cal0.set(k, y.p);
    const sorun = { caPa: 0, caSapma: 0, ozellikDisi: 0, paAralik: 0, yasAralik: 0, mevkiZayif: 0 };
    const caOnce: number[] = []; const caSonra: number[] = []; const caFarklar: number[] = []; const ozFark: number[] = [];
    const yaslar: number[] = [];
    withHeldMarket(g, () => {
      for (const { p, konum, club } of tum) {
        const key = p.data?.key ?? '';
        const h = key === '' ? '' : playerKey(key);
        const yas = ageOn(p.birth, g.today);
        const best = bestPosition(p.attrs, p.pos);
        const base = key === '' ? undefined : cal0.get(key);
        const kal = base !== undefined && cal.players.has(h) && farkSayisi(base.attrs, p.attrs) > 0;
        if (p.ca > p.pa) sorun.caPa++;
        if (computeCa(p.attrs, p.pos) !== p.ca) sorun.caSapma++;
        if (p.attrs.some((v) => v < ATTR_MIN || v > ATTR_MAX || !Number.isInteger(v))) sorun.ozellikDisi++;
        if (p.pa < 1 || p.pa > 200 || p.ca < 1) sorun.paAralik++;
        if (yas < 15 || yas > 45) sorun.yasAralik++;
        if ((p.pos[best] ?? 0) < 10) sorun.mevkiZayif++;
        yaslar.push(yas);
        if (base !== undefined && cal.players.has(h)) { caOnce.push(base.ca); caSonra.push(p.ca); caFarklar.push(p.ca - base.ca); ozFark.push(farkSayisi(base.attrs, p.attrs)); }
        const degerli = p.clubId !== null && p.clubId !== undefined;
        satirlar.push([p.id, key, h, `${p.first} ${p.last}`, konum, club?.id ?? '', club?.name ?? '', club ? g.nations[club.nation]!.code : '', tierOf(g, club), yas, POS_KEYS[best], p.ca, p.pa, ...p.attrs,
          degerli ? valueOf(g, p) : '', p.contract?.wage ?? '', p.contract ? (() => { const y = toYmd(p.contract.end); return `${y.year}-${String(y.month).padStart(2, '0')}-${String(y.day).padStart(2, '0')}`; })() : '', p.dev ?? '', p.trend ?? '', kal ? 'evet' : 'hayır', base !== undefined ? p.ca - base.ca : '']);
      }
    });
    ekle(`veritabani-denetim-${variant === 'guncel' ? 'guncel' : 'baslangic'}.csv`, csv(satirlar));

    // Kulüp ve lig güç dağılımı (A kadro: club.squad; ilk 11 = en yüksek 11 CA).
    const kulupSatir: unknown[][] = [['kulupId', 'kulup', 'ulke', 'ligKademe', 'kadro', 'ilk11CaOrt', 'ilk18CaOrt', 'kadroDegeri', 'rezerv', 'u19']];
    const ligler = new Map<string, { id: number; ad: string; ilk11: number; deger: number }[]>();
    const kulupGuc = new Map<number, number>();
    withHeldMarket(g, () => {
      for (const c of g.clubs) {
        const oy = c.squad.map((id) => findPlayer(g, id)).filter((p): p is Player => p !== undefined).sort((a, b) => b.ca - a.ca);
        const ilk11 = ort(oy.slice(0, 11).map((p) => p.ca));
        const ilk18 = ort(oy.slice(0, 18).map((p) => p.ca));
        const deger = oy.reduce((s, p) => s + valueOf(g, p), 0);
        kulupGuc.set(c.id, ilk11);
        const t = tierOf(g, c);
        kulupSatir.push([c.id, c.name, g.nations[c.nation]!.code, t, oy.length, f(ilk11), f(ilk18), deger, c.reserve.length, c.u19.length]);
        const l = ligler.get(t) ?? []; l.push({ id: c.id, ad: c.name, ilk11, deger }); ligler.set(t, l);
      }
    });
    ekle(`kulup-guc-${variant === 'guncel' ? 'guncel' : 'baslangic'}.csv`, csv(kulupSatir));
    const ligMd: string[] = [];
    const ligAnahtar = [...ligler.keys()].sort();
    for (const t of ligAnahtar) {
      const l = ligler.get(t)!.sort((a, b) => b.ilk11 - a.ilk11);
      ligMd.push(`| ${t} | ${l.length} | ${f(ort(l.map((x) => x.ilk11)), 1)} | ${f(l[0]!.ilk11, 1)} | ${f(l[l.length - 1]!.ilk11, 1)} | ${f(ort(l.map((x) => x.deger)) / 1e6, 1)} |`);
    }
    // Kademe örtüşmesi: aynı ülkede alt kademenin en güçlüsü, üst kademenin en zayıfını ve medyanını geçiyor mu.
    const ortus: string[] = [];
    for (const t of ligAnahtar) {
      const m = /^(.+)-(\d+)$/.exec(t); if (!m) continue;
      const ust = ligler.get(t)!; const alt = ligler.get(`${m[1]}-${Number(m[2]) + 1}`); if (!alt) continue;
      const ustMin = Math.min(...ust.map((x) => x.ilk11)); const ustMed = yuzdelik(ust.map((x) => x.ilk11), 0.5);
      ortus.push(`| ${t} → ${m[1]}-${Number(m[2]) + 1} | ${f(ustMin, 1)} | ${f(Math.max(...alt.map((x) => x.ilk11)), 1)} | ${alt.filter((x) => x.ilk11 > ustMin).length} | ${alt.filter((x) => x.ilk11 > ustMed).length} |`);
    }
    // Değer/maaş aykırıları: mevcut tests/veri/ucretDeger.ts denetimi.
    let valueSatir = 'hesaplanamadı';
    try {
      const va = valueAudit(g, 50);
      valueSatir = RULES.map((r) => `${r}: ${va.counts[r]}`).join(', ');
      ozet[`${kip}: değer/maaş kural ihlalleri`] = valueSatir;
    } catch (e) { uyarilar.push(`${kip}: valueAudit çalışmadı: ${(e as Error).message}`); }
    ozet[`${kip}: oyuncu sayısı (dünya)`] = tum.length;
    ozet[`${kip}: CA>PA`] = sorun.caPa;
    mdDb.push(`## ${kip}`, '',
      `Dünyadaki oyuncu: ${tum.length} (kulüp: ${g.clubs.length}); paket oyuncusu: ${w2.dizin.size}.`, '',
      '| Kural | Sayı | Beklenen |', '|---|---|---|',
      `| CA > PA | ${sorun.caPa} | 0 |`, `| CA ≠ özelliklerden hesaplanan CA | ${sorun.caSapma} | 0 |`, `| Özellik aralık dışı/tam sayı değil (${ATTR_MIN}..${ATTR_MAX}) | ${sorun.ozellikDisi} | 0 |`,
      `| PA/CA aralık dışı (1..200) | ${sorun.paAralik} | 0 |`, `| Yaş <15 ya da >45 | ${sorun.yasAralik} | 0 |`, `| En iyi mevki yatkınlığı <10 | ${sorun.mevkiZayif} | 0 |`, '',
      `Yaş: ortalama ${f(ort(yaslar), 1)}, medyan ${f(yuzdelik(yaslar, 0.5), 0)}, p5 ${f(yuzdelik(yaslar, 0.05), 0)}, p95 ${f(yuzdelik(yaslar, 0.95), 0)}.`, '',
      `Değer/maaş kuralları (tests/veri/ucretDeger.ts): ${valueSatir}.`, '',
      '### Kalibrasyon öncesi / sonrası (katmanda aday taşıyıp dünyada bulunan oyuncular)', '',
      caFarklar.length === 0 ? 'Karşılaştırılacak oyuncu yok.' : [
        `- Oyuncu: ${caFarklar.length}; CA ortalaması ${f(ort(caOnce))} → ${f(ort(caSonra))} (fark ${f(ort(caFarklar))}); medyan ${f(yuzdelik(caOnce, 0.5), 0)} → ${f(yuzdelik(caSonra, 0.5), 0)}; p10 ${f(yuzdelik(caOnce, 0.1), 0)} → ${f(yuzdelik(caSonra, 0.1), 0)}; p90 ${f(yuzdelik(caOnce, 0.9), 0)} → ${f(yuzdelik(caSonra, 0.9), 0)}.`,
        `- CA artan: ${caFarklar.filter((x) => x > 0).length}, azalan: ${caFarklar.filter((x) => x < 0).length}, aynı: ${caFarklar.filter((x) => x === 0).length}; en büyük artış ${Math.max(...caFarklar)}, en büyük düşüş ${Math.min(...caFarklar)}; oyuncu başına değişen özellik ortalaması ${f(ort(ozFark), 1)}.`].join('\n'), '',
      '### Lig gücü (kulüp başına ilk 11 CA ortalaması; kadro değeri M€ ortalaması)', '', '| Lig | Kulüp | Ort. | En iyi | En zayıf | Ort. kadro değeri M€ |', '|---|---|---|---|---|---|', ...ligMd, '',
      '### Kademe örtüşmesi', '', '| Geçiş | Üst kademe en zayıf | Alt kademe en güçlü | Alt kademede üst en zayıfı geçen kulüp | Alt kademede üst medyanı geçen kulüp |', '|---|---|---|---|---|', ...ortus, '',
      `Kulüp ayrıntısı: kulup-guc-${variant === 'guncel' ? 'guncel' : 'baslangic'}.csv; oyuncu satırları: veritabani-denetim-${variant === 'guncel' ? 'guncel' : 'baslangic'}.csv.`, '');

    // ---- c) editör ayarı (w2 ↔ w1: yalnız ayar farkı)
    if (ayarSozu !== null) {
      const adj = cal.adjust;
      mdAyar.push(`## ${kip}`, '');
      if (!adj || w1 === null) {
        mdAyar.push(adj ? 'Ayar var ama API katmanı yok: ayar tek başına (başlangıç kipinde) uygulanır; ayarsız referans kurulamadı, ayar etkisi kalibrasyonsuz dünyayla (W0) karşılaştırıldı.' : 'Ayar geçerli kayıt içermiyor (hiç oyuncu uygulanmıyor).', '');
      }
      if (adj) {
        const ref = w1 ?? w0;
        const kulupSay = new Map<string, number[]>();
        let paDeg = 0; let paArtisiVar = 0; let yok = 0; let sayi = 0; const caF: number[] = []; const ozA: number[] = [];
        const ayarRec = kayitMi(ayarSozu.oyuncular) ? (ayarSozu.oyuncular as Kayit) : {};
        for (const h of [...adj.keys()].sort()) {
          const key = paketAnahtar.get(h) ?? '';
          const y2 = key === '' ? undefined : w2.dizin.get(key); const y1 = key === '' ? undefined : ref.dizin.get(key);
          if (!y2 || !y1) { yok++; ayarSatir.push([kip, key, h, '', '', '', '', '', '', '', '', '', '', 'dünyada yok (uygulanmadı)']); continue; }
          sayi++;
          const fark = y2.p.ca - y1.p.ca; const art = y2.p.attrs.reduce((s, v, i) => s + (v - y1.p.attrs[i]!), 0);
          const artan = ATTR_KEYS.filter((_, i) => y2.p.attrs[i] !== y1.p.attrs[i]).join(' ');
          const paDegisti = y2.p.pa !== y1.p.pa; if (paDegisti) paDeg++;
          const rec = ayarRec[h]; const paAlan = kayitMi(rec) && typeof rec.paArtisi === 'number';
          if (paAlan) paArtisiVar++;
          caF.push(fark); ozA.push(art);
          const kn = y2.club ? `${y2.club.name}|${g.nations[y2.club.nation]!.code}` : '-';
          kulupSay.set(kn, [...(kulupSay.get(kn) ?? []), fark]);
          ayarSatir.push([kip, key, h, y2.club?.name ?? '', y2.club ? g.nations[y2.club.nation]!.code : '', y1.p.ca, y2.p.ca, fark, art, artan, y1.p.pa, y2.p.pa, paDegisti ? 'EVET' : 'hayır', paDegisti ? (paAlan ? 'ayar dosyasında paArtisi var' : 'ayarda paArtisi YOK (beklenmeyen)') : '']);
        }
        // Kulüp ilk 11 ortalama CA farkı (ayarlı kulüplerde ilk 11 = en güçlü 11, ayarsız ve ayarlı dünyada ayrı ayrı).
        // Üç ölçü YAN YANA (aynı şey değildir): (1) aracın yöntemi = ayarlı oyuncuların CA kazancı toplamı / 11, oyuncu BAŞLANGIÇ kipindeki kulübüne yazılır;
        // (2) aynı toplam, yalnız BU kipte o kulüpte bulunan ayarlı oyuncular için / 11; (3) motorun ilk 11 farkı (ayarlı ↔ ayarsız dünya, en güçlü 11).
        const basDunya = dunyalar.get('temmuz-2026') ?? baslar.get('temmuz-2026') ?? null;
        const kn1 = new Map<string, { n: number; kazanc: number }>(); // yöntem 1: başlangıç kulübü
        for (const h of [...adj.keys()].sort()) {
          const key = paketAnahtar.get(h) ?? '';
          const yb = key === '' ? undefined : (basDunya ?? w2).dizin.get(key);
          const ya = key === '' ? undefined : w2.dizin.get(key); const yr = key === '' ? undefined : ref.dizin.get(key);
          if (!yb?.club || !ya || !yr) continue;
          const kk = `${yb.club.name}|${basDunya ? basDunya.g.nations[yb.club.nation]!.code : g.nations[yb.club.nation]!.code}`;
          const v = kn1.get(kk) ?? { n: 0, kazanc: 0 }; v.n++; v.kazanc += ya.p.ca - yr.p.ca; kn1.set(kk, v);
        }
        const ic = (d: Dunya, ad: string, ulke: string) => { const c = d.g.clubs.find((x) => x.name === ad && d.g.nations[x.nation]!.code === ulke); return c ? ort(c.squad.map((id) => findPlayer(d.g, id)).filter((p): p is Player => p !== undefined).sort((a, b) => b.ca - a.ca).slice(0, 11).map((p) => p.ca)) : NaN; };
        const top11Fark: string[] = [];
        const yanYana: string[] = ['| Kulüp | Ayarlı (başlangıç kulübü) | Araç yöntemi: kazanç/11 | Ayarlı (bu kipte kulüpte) | Bu kipte kulüpte kalanların kazancı/11 | Motor: ilk 11 farkı |', '|---|---|---|---|---|---|'];
        const anahtarlar2 = [...new Set([...kn1.keys(), ...kulupSay.keys()])].sort();
        const yanOzet: Record<string, number> = {};
        for (const kn of anahtarlar2) {
          const [ad, ulke] = kn.split('|');
          const k1 = kn1.get(kn); const k2 = kulupSay.get(kn);
          const motor = ic(w2, ad!, ulke!) - ic(ref, ad!, ulke!);
          yanYana.push(`| ${kn.replace('|', ' / ')} | ${k1?.n ?? 0} | ${k1 ? f(k1.kazanc / 11) : '-'} | ${k2?.length ?? 0} | ${k2 ? f(k2.reduce((a, b) => a + b, 0) / 11) : '-'} | ${f(motor)} |`);
          if (k2) top11Fark.push(`- ${kn.replace('|', ' / ')}: ayarlı oyuncu ${k2.length}, ayarlı oyuncu başına CA farkı ${f(ort(k2))}; kulüp ilk 11 CA ortalaması ${f(ic(ref, ad!, ulke!))} → ${f(ic(w2, ad!, ulke!))} (fark ${f(motor)})`);
          if (anahtarlar2.length === 1) { yanOzet.arac = k1 ? k1.kazanc / 11 : NaN; yanOzet.buKipte = k2 ? k2.reduce((a, b) => a + b, 0) / 11 : NaN; yanOzet.motor = motor; }
        }
        if (anahtarlar2.length === 1) { ozet[`${kip}: araç yöntemi kazanç/11`] = f(yanOzet.arac!); ozet[`${kip}: bu kipte kulüpte kalanların kazancı/11`] = f(yanOzet.buKipte!); ozet[`${kip}: motor ilk 11 farkı`] = f(yanOzet.motor!); }
        const ayarPaKorundu = paDeg === 0;
        ozet[`${kip}: ayarlı oyuncu (dünyada)`] = sayi; ozet[`${kip}: ayar ort. CA farkı`] = f(ort(caF)); ozet[`${kip}: ayarda PA değişen (0 olmalı)`] = paDeg;
        mdAyar.push(
          `- Ayar kaydı: ${adj.size}; dünyada bulunup uygulanan: ${sayi}; dünyada olmadığı için uygulanmayan: ${yok}; eski \`pa\` alanı nedeniyle yok sayılan PA artışı: ${cal.counts.adjustPaIgnored}`,
          `- Kulüp sayısı: ${kulupSay.size}`,
          `- Ayarlı oyuncu başına ortalama CA farkı: **${f(ort(caF))}** (kullanıcı +1,09 bekliyor; ilk 11 farkı için aşağıdaki kulüp satırı); özellik artışı toplamı oyuncu başına ${f(ort(ozA), 1)} (ham ölçek).`,
          `- CA farkı dağılımı: ${sayacMd(sayac(caF.map(String))).split('\n').join(' ')}`,
          `- PA: ${ayarPaKorundu ? 'HİÇBİR ayarlı oyuncuda değişmedi (kanıt: editor-ayari.csv paOnce = paSonra)' : `${paDeg} oyuncuda DEĞİŞTİ (ayar dosyasında \`paArtisi\` taşıyan: ${paArtisiVar})`}`, '', '### Üç ölçü yan yana', '', 'Araç yöntemi (ayarlı oyuncuların CA kazancı / 11; oyuncu başlangıç kulübüne yazılır) ile motorun gerçek ilk 11 farkı AYNI DEĞİLDİR: kazanç ilk 11 dışında kalan oyuncuda ya da bu kipte başka kulüpteki oyuncuda ilk 11 ortalamasına yansımaz.', '', ...yanYana, '', '### Kulüpler', '', ...top11Fark, '');
        mdAyar.push(ayarPaKorundu ? '' : 'UYARI: PA değişti; PA otomatik artırılmamalıdır — ayar dosyasını `--pa-artir` olmadan yeniden üretin.', '');
      }
    }
  }

  // ---- başlangıç ↔ güncel kip farkları
  const bas = dunyalar.get('temmuz-2026'); const gun = dunyalar.get('guncel-2026-27');
  if (bas && gun) {
    const a = bas.dizin; const b = gun.dizin;
    let yalnizA = 0; let yalnizB = 0; let kulupDegisti = 0; let caFarkli = 0; let ort1 = 0;
    for (const [k, y] of a) { const z = b.get(k); if (!z) { yalnizA++; continue; } if (y.club?.name !== z.club?.name || (y.club && z.club && y.club.nation !== z.club.nation)) kulupDegisti++; if (y.p.ca !== z.p.ca) { caFarkli++; ort1 += z.p.ca - y.p.ca; } }
    for (const k of b.keys()) if (!a.has(k)) yalnizB++;
    ozet['kip farkı: kulüp değiştiren paket oyuncusu'] = kulupDegisti;
    mdDb.push('## Başlangıç ve güncel kadro farkı', '', `- Yalnız başlangıçta olan paket oyuncusu: ${yalnizA}; yalnız güncel kipte olan: ${yalnizB}; kulübü değişen: ${kulupDegisti}; CA'sı farklı: ${caFarkli} (ortalama fark ${f(caFarkli === 0 ? 0 : ort1 / caFarkli)}).`,
      `- Oyuncu sayısı (paket oyuncusu): başlangıç ${a.size}, güncel ${b.size}.`, '');
  }
  if (dunyalar.size === 0) uyarilar.push('hiç dünya kurulamadı: katman dosyası yok ya da geçersiz');

  ekle('uygulama-kaniti.csv', csv(uygSatir)); ekle('uygulama-kaniti.md', mdUygulama.join('\n') + '\n');
  ekle('veritabani-ozet.md', mdDb.join('\n') + '\n');
  ekle('editor-ayari.md', mdAyar.join('\n') + '\n');
  if (ayarSatir.length > 1) ekle('editor-ayari.csv', csv(ayarSatir));
  return { dosyalar, ozet, uyarilar };
}
