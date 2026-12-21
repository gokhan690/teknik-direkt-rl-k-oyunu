/**
 * Sentetik ham veri üreticisi (rapor/katman testleri için). Bütün adlar ve sayılar UYDURMADIR; gerçek ad yoktur.
 * Ham veriyi doğrudan Depo biçiminde yazar (toplayıcıdan bağımsız) ve küçük bir oyun-paketi dökümü kurar.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ATTR_KEYS, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { HABIT_CONFLICTS, HABIT_KEYS, HABIT_MAX } from '../../src/engine/model/habits';
import { egriDolgusuEkle, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const KULUPLAR = { alfa: { id: 5001, ad: 'Klub Alfa', key: 'TUR|1|Klub Alfa' }, bravo: { id: 5002, ad: 'Klub Bravo', key: 'TUR|1|Klub Bravo' }, havuz: { id: 6001, ad: 'Klub Havuz', key: 'POR|0|Klub Havuz' } };
export const DISARI_TAKIM = 7777; // oyun dünyasında karşılığı olmayan API takımı
export const LIG = { tur: 1001, por: 3001, kita: 2 };
export const HOSTILE = '<img src=x onerror=alert(1)></script><script>alert(2)</script>';

type Stat = { min: number; pos?: string; shots?: number | null; sOn?: number | null; pas?: number | null; key?: number | null; dribA?: number | null; dribS?: number | null; tackles?: number | null; inter?: number | null; duels?: number | null; won?: number | null; foul?: number | null; drawn?: number | null; yellow?: number | null; red?: number | null; goals?: number | null; assists?: number | null; saves?: number | null; conc?: number | null };
const mevkiAd: Record<string, string> = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Attacker' };

function istatSatiri(takim: { id: number; ad: string }, lig: number, sezon: number, s: Stat, ligAdi = 'Lig Bir', ulke = 'Turkey') {
  const n = (v: number | null | undefined, k = 1) => (v === null ? null : v === undefined ? null : Math.round(v * k));
  const k = s.min / 90;
  return {
    team: { id: takim.id, name: takim.ad }, league: { id: lig, name: ligAdi, country: ulke, season: sezon },
    games: { appearences: Math.max(1, Math.round(k)), lineups: Math.max(1, Math.round(k)), minutes: s.min, position: mevkiAd[s.pos ?? 'M'], rating: '6.80', captain: false },
    // Her sezon/yarışma satırı AYRI bir kayıttır: gerçekte iki farklı sezon birebir aynı sayım vektörünü taşıyamaz (mükerrer denetimi bunu kopya sayar). Giren-oyuncu sayısı sezon+yarışmaya göre değişir; hiçbir reyting girdisi bunu kullanmaz.
    substitutes: { in: (sezon - 2000) * 100 + (lig % 100), out: 0, bench: 0 },
    goals: { total: n(s.goals), assists: n(s.assists), saves: n(s.saves), conceded: n(s.conc) }, shots: { total: n(s.shots), on: n(s.sOn) },
    passes: { total: n(s.pas), key: n(s.key), accuracy: null }, tackles: { total: n(s.tackles), blocks: null, interceptions: n(s.inter) },
    duels: { total: n(s.duels), won: n(s.won) }, dribbles: { attempts: n(s.dribA), success: n(s.dribS), past: null },
    fouls: { drawn: n(s.drawn), committed: n(s.foul) }, cards: { yellow: n(s.yellow), yellowred: 0, red: n(s.red) }, penalty: { scored: 0, missed: 0, saved: 0 },
  };
}

/** Deterministik sahte sayı üreteci (Math.random yok). */
function rng(tohum: number) {
  let a = tohum >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface OzelOyuncu { anahtar: string; first: string; last: string; apiAd: string; apiId: number; born: number; bd: string; line: 'G' | 'D' | 'M' | 'F'; kulup: keyof typeof KULUPLAR; nat?: string; ca?: number; pa?: number; habits?: number[]; prof?: any; satirlar: { takim: keyof typeof KULUPLAR | 'disari'; lig: number; sezon: number; stat: Stat; ligAdi?: string; ulke?: string }[]; kadro?: keyof typeof KULUPLAR | 'disari' | null; oyunda?: boolean; apiAdiKadro?: string }

export function ozelOyuncular(ekSezon2026 = false): OzelOyuncu[] {
  const M = (v: Partial<Stat> = {}): Stat => ({ min: 1800, pos: 'M', shots: 30, sOn: 10, pas: 900, key: 25, dribA: 30, dribS: 15, tackles: 60, inter: 30, duels: 200, won: 100, foul: 25, drawn: 20, yellow: 4, red: 0, goals: 4, assists: 3, ...v });
  const sat = (takim: any, sezon: number, stat: Stat, lig = LIG.tur) => ({ takim, lig, sezon, stat });
  const T: OzelOyuncu[] = [
    // Çok dakikalı, çok şut atan forvet.
    { anahtar: 'tur:deneme-golcu:2000', first: 'Deneme', last: 'Golcu', apiAd: 'D. Golcu', apiId: 100001, born: 2000, bd: '03-04', line: 'F', kulup: 'alfa', satirlar: [sat('alfa', 2025, M({ pos: 'F', shots: 200, sOn: 110, goals: 30, dribA: 160, dribS: 90, key: 60 })), sat('alfa', 2024, M({ pos: 'F', shots: 190, sOn: 100, goals: 28, dribA: 150, dribS: 80, key: 55 }))] },
    // Aynı ham şut sayısına sahip savunmacı ve forvet (mevkiye göre değerlendirme).
    { anahtar: 'tur:ayni-sutlu-fw:2000', first: 'Ayni', last: 'Sutlufw', apiAd: 'A. Sutlufw', apiId: 100002, born: 2000, bd: '05-06', line: 'F', kulup: 'alfa', satirlar: [sat('alfa', 2025, M({ pos: 'F', shots: 60 })), sat('alfa', 2024, M({ pos: 'F', shots: 60 }))] },
    { anahtar: 'tur:ayni-sutlu-df:2000', first: 'Ayni', last: 'Sutludf', apiAd: 'A. Sutludf', apiId: 100003, born: 2000, bd: '07-08', line: 'D', kulup: 'alfa', satirlar: [sat('alfa', 2025, M({ pos: 'D', shots: 60 })), sat('alfa', 2024, M({ pos: 'D', shots: 60 }))] },
    // Adaşlar: API'de aynı ad + aynı doğum yılı iki kişi (otomatik birleşmemeli).
    { anahtar: 'tur:ali-ornek:1999', first: 'Ali', last: 'Ornek', apiAd: 'A. Ornek', apiId: 100004, born: 1999, bd: '01-02', line: 'M', kulup: 'bravo', satirlar: [sat('bravo', 2025, M())] },
    { anahtar: 'x', first: '', last: '', apiAd: 'A. Ornek', apiId: 100005, born: 1999, bd: '01-02', line: 'M', kulup: 'bravo', oyunda: false, satirlar: [sat('bravo', 2025, M())] },
    // Boş (null) istatistik: şut/çalım alanı hiç yok; yalnız dakika ve pas var.
    { anahtar: 'tur:bos-veri:2001', first: 'Bos', last: 'Veri', apiAd: 'B. Veri', apiId: 100006, born: 2001, bd: '02-03', line: 'M', kulup: 'bravo', satirlar: [sat('bravo', 2025, M({ shots: null, sOn: null, dribA: null, dribS: null })), sat('bravo', 2024, M({ shots: null, sOn: null, dribA: null, dribS: null }))] },
    // Yalnız 2026/27 satırı olan oyuncu.
    { anahtar: 'tur:yeni-gelen:2002', first: 'Yeni', last: 'Gelen', apiAd: 'Y. Gelen', apiId: 100007, born: 2002, bd: '03-03', line: 'F', kulup: 'bravo', satirlar: [sat('bravo', 2026, M({ pos: 'F', min: 900, shots: 40 }))] },
    // Az dakikalı oyuncu.
    { anahtar: 'tur:az-dakika:2003', first: 'Az', last: 'Dakika', apiAd: 'A. Dakika', apiId: 100008, born: 2003, bd: '04-04', line: 'M', kulup: 'alfa', satirlar: [sat('alfa', 2025, M({ min: 120, shots: 20 }))] },
    // Kulüp değiştiren: 2024 Alfa, 2025 Bravo, kadro Bravo; ayrıca bir de yurt dışına giden.
    { anahtar: 'tur:gezgin:1998', first: 'Gezgin', last: 'Oyuncu', apiAd: 'G. Oyuncu', apiId: 100009, born: 1998, bd: '05-05', line: 'M', kulup: 'alfa', kadro: 'bravo', satirlar: [sat('alfa', 2024, M()), sat('bravo', 2025, M())] },
    { anahtar: 'tur:giden:1997', first: 'Gor', last: 'Giden', apiAd: 'G. Giden', apiId: 100010, born: 1997, bd: '06-06', line: 'M', kulup: 'alfa', kadro: 'disari', satirlar: [sat('alfa', 2025, M())] },
    // Kaleci.
    { anahtar: 'tur:kaleci-bir:1996', first: 'Kaleci', last: 'Bir', apiAd: 'K. Bir', apiId: 100011, born: 1996, bd: '07-07', line: 'G', kulup: 'alfa', satirlar: [sat('alfa', 2025, M({ pos: 'G', saves: 90, conc: 35, shots: null, sOn: null, pas: 600, key: null, dribA: null, dribS: null, tackles: null, inter: null, duels: null, won: null })), sat('alfa', 2024, M({ pos: 'G', saves: 80, conc: 40, shots: null, sOn: null, pas: 600, key: null, dribA: null, dribS: null, tackles: null, inter: null, duels: null, won: null }))] },
    // Havuz kulübü oyuncusu: ulusal lig + Avrupa kupası (KA) satırları.
    { anahtar: 'por:havuz-bir:2000', first: 'Havuz', last: 'Bir', apiAd: 'H. Bir', apiId: 100012, born: 2000, bd: '08-08', line: 'M', kulup: 'havuz', satirlar: [sat('havuz', 2025, M(), LIG.por), { takim: 'havuz', lig: LIG.kita, sezon: 2025, stat: M({ min: 540, shots: 12 }), ligAdi: 'Kita Kupa Ornek', ulke: 'World' }, sat('havuz', 2024, M(), LIG.por), { takim: 'havuz', lig: LIG.kita + 1, sezon: 2025, stat: M({ min: 400, shots: 40 }), ligAdi: 'Kita Kupa Iki', ulke: 'World' }] },
    // Düşmanca adlı eşleşmeyen API oyuncusu (kulüp kadrosunda, oyunda karşılığı yok).
    { anahtar: 'x', first: '', last: '', apiAd: HOSTILE, apiId: 100013, born: 1995, bd: '09-09', line: 'M', kulup: 'alfa', oyunda: false, satirlar: [sat('alfa', 2025, M())] },
    // PA'yı aşan CA: pakette PA düşük, performans yüksek.
    { anahtar: 'tur:pa-dar:2001', first: 'Pa', last: 'Dar', apiAd: 'P. Dar', apiId: 100014, born: 2001, bd: '10-10', line: 'F', kulup: 'bravo', ca: 60, pa: 62, satirlar: [sat('bravo', 2025, M({ pos: 'F', shots: 260, sOn: 150, goals: 40, key: 70 })), sat('bravo', 2024, M({ pos: 'F', shots: 260, sOn: 150, goals: 40, key: 70 }))] },
  ];
  if (ekSezon2026) {
    T[0]!.satirlar.push(sat('alfa', 2026, M({ pos: 'F', min: 1500, shots: 10, sOn: 1, goals: 0 })));
    T[3]!.satirlar.push(sat('bravo', 2026, M({ min: 900, shots: 5 })));
  }
  return T;
}

/** Dolgu oyuncuları: referans dağılımı (grup başına ≥30 kayıt) için. İsim ve sayılar sahte; sayılar dolgu indeksinden deterministik türetilir. */
function dolgu(): OzelOyuncu[] {
  const r = rng(7);
  const out: OzelOyuncu[] = [];
  let id = 200000;
  const hece = ['ba', 'ko', 'lu', 'me', 'ni', 'ra', 'su', 'te', 'vo', 'zi', 'qa', 'jo'];
  const soyad = (i: number, line: string) => `${hece[(i * 7 + line.charCodeAt(0)) % 12]}${hece[(i * 5 + 3) % 12]}${hece[(i * 11 + 1 + line.charCodeAt(0)) % 12]}${'xwkzq'[Math.floor(i / 12) % 5]}${hece[Math.floor(i / 3) % 12]}n`;
  for (const [line, adet] of [['D', 40], ['M', 40], ['F', 40], ['G', 12]] as const) {
    for (let i = 0; i < adet; i++) {
      const kulup = (['alfa', 'bravo'] as const)[i % 2]!;
      const bazSut = line === 'F' ? 55 : line === 'M' ? 25 : 8;
      const stat = (d: number): Stat => ({ min: 1500 + Math.floor(r() * 1200), pos: line, shots: line === 'G' ? null : Math.round(bazSut * (0.5 + r())), sOn: line === 'G' ? null : Math.round(bazSut * (0.2 + r() * 0.3)), pas: line === 'G' ? 500 : Math.round(500 + r() * 700), key: line === 'G' ? null : Math.round(r() * 40), dribA: line === 'G' ? null : Math.round(r() * 60), dribS: line === 'G' ? null : Math.round(r() * 30), tackles: line === 'G' ? null : Math.round(20 + r() * 60), inter: line === 'G' ? null : Math.round(10 + r() * 40), duels: line === 'G' ? null : Math.round(100 + r() * 150), won: line === 'G' ? null : Math.round(40 + r() * 80), foul: Math.round(r() * 40), drawn: Math.round(r() * 40), yellow: Math.round(r() * 8), red: 0, goals: line === 'G' ? 0 : Math.round(r() * (line === 'F' ? 15 : 4)), assists: Math.round(r() * 6), saves: line === 'G' ? Math.round(60 + r() * 60) : null, conc: line === 'G' ? Math.round(20 + r() * 30) : null, ...(d ? {} : {}) });
      out.push({ anahtar: `tur:dolgu-${line.toLowerCase()}${i}:${1990 + (i % 12)}`, first: `Dolgu${line}`, last: soyad(i, line), apiAd: `D. ${soyad(i, line)}`, apiId: id++, born: 1990 + (i % 12), bd: `0${1 + (i % 9)}-1${i % 9}`, line, kulup,
        satirlar: [{ takim: kulup, lig: LIG.tur, sezon: 2025, stat: stat(0) }, { takim: kulup, lig: LIG.tur, sezon: 2024, stat: stat(1) }] });
    }
  }
  return out;
}

const tak = (k: string) => (k === 'disari' ? { id: DISARI_TAKIM, ad: 'Klub Disari' } : KULUPLAR[k as keyof typeof KULUPLAR]);

/** Dökümdeki oyun oyuncusu. */
function oyunOyuncusu(o: OzelOyuncu, no: number) {
  // Dağılımı olan (düz olmayan) sahte özellikler: hedef değer dağılımdan alınır; düz dağılım her adayı mevcut değere eşitler.
  const attrs = Array.from({ length: ATTR_KEYS.length }, (_, j) => 60 + ((no * 17 + j * 29 + o.born) % 120));
  const posFam = Array.from({ length: POS_KEYS.length }, () => 0);
  const i = POS_KEYS.indexOf(({ G: 'GK', D: 'CB', M: 'CM', F: 'ST' } as Record<string, string>)[o.line]! as (typeof POS_KEYS)[number]);
  posFam[i] = 20;
  const ca = o.ca ?? 100;
  return {
    key: o.anahtar, first: o.first, last: o.last, line: o.line, pos: null, alt: [], nat: o.nat ?? 'TUR', born: o.born, bd: o.bd, no, h: 180, w: 75, ovr: 70, pot: 75, givenAttrs: [], profBasis: o.prof?.basis ?? null, imported: [], hasStats: true, deal: false,
    game: { id: no, ca, pa: o.pa ?? 130, attrs, clubId: 0, birth: -9000, posFam, bestPos: 'X', foot: 0, height: 180, weight: 75, injuryProne: 40, olculenPaket: [], habits: o.habits ?? [], prof: o.prof ?? null, wage: 20000, wageKaynak: 'tahmin', wageTahmin: 20000, value: 1000000,
      gridV: Array.from({ length: 31 }, (_, k) => 1000000 + (k - 15) * 50000), gridW: Array.from({ length: 31 }, (_, k) => 20000 + (k - 15) * 500) },
  };
}

export function sahteEsit() {
  return { posKeys: [...POS_KEYS], posWeights: POS_WEIGHTS.map((w) => [...w]), posWeightSums: [...POS_WEIGHT_SUMS], posNatural: POS_NATURAL, habitKeys: [...HABIT_KEYS], habitConflicts: HABIT_CONFLICTS.map(([a, b]) => [HABIT_KEYS[a], HABIT_KEYS[b]]), habitMax: HABIT_MAX, gridDelta: [-15, 15], not: 'sentetik' };
}

const yaz = (_d: string, ep: string, params: Record<string, unknown>, govde: unknown, depo: any) => depo.hamYaz(ep, params, govde);

/** Ham veri + döküm + ligler.json + esleme girdisi yazar. `ekSezon2026` true ise 2026/27 satırları da eklenir. */
export async function sentetikKur(klasor: string, { ekSezon2026 = false, ozelDisi = [] as string[] } = {}) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  mkdirSync(klasor, { recursive: true });
  const oyuncular = [...ozelOyuncular(ekSezon2026), ...dolgu()];
  const kapsam = { standings: true, players: true };
  const sezonlar = [2026, 2025, 2024].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: kapsam }));
  yaz(klasor, 'leagues', { country: 'Turkey' }, { response: [{ league: { id: LIG.tur, name: 'Lig Bir', type: 'League' }, country: { name: 'Turkey', code: 'TR' }, seasons: sezonlar }], results: 1, paging: { current: 1, total: 1 } }, depo);
  yaz(klasor, 'leagues', { country: 'Portugal' }, { response: [{ league: { id: LIG.por, name: 'Liga Havuz', type: 'League' }, country: { name: 'Portugal', code: 'PT' }, seasons: sezonlar }], results: 1, paging: { current: 1, total: 1 } }, depo);
  for (const [lig, takimlar] of [[LIG.tur, [KULUPLAR.alfa, KULUPLAR.bravo]], [LIG.por, [KULUPLAR.havuz]]] as const) {
    yaz(klasor, 'teams', { league: lig, season: 2025 }, { response: takimlar.map((t) => ({ team: { id: t.id, name: t.ad } })), results: takimlar.length, paging: { current: 1, total: 1 } }, depo);
  }
  // Oyuncu istatistikleri: takım+sezon başına bir ham dosya (sayfa 1).
  const grupla = new Map<string, any[]>();
  for (const o of oyuncular) {
    if (ozelDisi.includes(o.anahtar)) continue;
    const bu = { player: { id: o.apiId, name: o.apiAd, firstname: o.apiAd.split(' ')[0], lastname: o.apiAd.split(' ').slice(1).join(' '), birth: { date: `${o.born}-${o.bd}` }, nationality: o.nat === 'POR' ? 'Portugal' : 'Turkey' } as any, statistics: [] as any[] };
    for (const s of o.satirlar) bu.statistics.push(istatSatiri(tak(s.takim), s.lig, s.sezon, s.stat, s.ligAdi, s.ulke));
    const a = `${o.kulup}|${o.satirlar[0]?.sezon}`;
    if (!grupla.has(a)) grupla.set(a, []);
    grupla.get(a)!.push(bu);
  }
  let n = 0;
  for (const [a, liste] of grupla) { yaz(klasor, 'players', { team: tak(a.split('|')[0]!).id, season: Number(a.split('|')[1]), page: 1, x: n++ }, { response: liste, results: liste.length, paging: { current: 1, total: 1 } }, depo); }
  // Kadrolar (en yeni kadro: oyuncunun `kadro` takımı ya da kendi kulübü).
  const kadro = new Map<number, any[]>();
  for (const o of oyuncular) {
    const t = o.kadro === undefined ? tak(o.kulup) : o.kadro === null ? tak(o.kulup) : tak(o.kadro);
    if (!kadro.has(t.id)) kadro.set(t.id, []);
    kadro.get(t.id)!.push({ id: o.apiId, name: o.apiAd, age: 2026 - o.born, number: kadro.get(t.id)!.length + 1, position: mevkiAd[o.line] });
  }
  for (const [id, liste] of kadro) yaz(klasor, 'players/squads', { team: id }, { response: [{ team: { id, name: id === DISARI_TAKIM ? 'Klub Disari' : Object.values(KULUPLAR).find((k) => k.id === id)!.ad }, players: liste }], results: 1, paging: { current: 1, total: 1 } }, depo);
  writeFileSync(join(klasor, 'ligler.json'), JSON.stringify({
    surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: LIG.tur, durum: 'dogrulandi', anahtar: 'TUR-1' }, { ulke: 'Portugal', kod: 'POR', kademe: 0, apiId: LIG.por, durum: 'dogrulandi', anahtar: 'POR-0' }],
    avrupaKupalari: { durum: 'dogrulandi', kupalar: [{ id: LIG.kita, ad: 'Kita Kupa Ornek', sinif: 'KA' }, { id: LIG.kita + 1, ad: 'Kita Kupa Iki' }] },
  }));
  // Döküm
  const esit = sahteEsit();
  const oyunlar = oyuncular.filter((o) => o.oyunda !== false);
  const klup = (k: keyof typeof KULUPLAR, tier: number) => ({ key: KULUPLAR[k].key, id: KULUPLAR[k].id, gameId: KULUPLAR[k].id, name: KULUPLAR[k].ad, city: 'Sehir', rep: 5000, players: oyunlar.filter((o) => o.kulup === k).map((o, i) => oyunOyuncusu(o, i + 1)) , tier });
  const dok = {
    format: 'td-oyun-paketi-dok', surum: 2, startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, attrKeys: [...ATTR_KEYS], gameMatched: oyunlar.length, total: oyunlar.length,
    nations: [
      { code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [klup('alfa', 1), klup('bravo', 1)].map(({ tier: _t, ...c }) => c) }] },
      { code: 'POR', name: 'Sentetik Iki', wealth: 1, leagues: [{ tier: 0, name: 'Havuz', clubs: [klup('havuz', 0)].map(({ tier: _t, ...c }) => c) }] },
    ], esit,
  };
  egriDolgusuEkle(dok);
  writeFileSync(join(klasor, 'oyun-paketi.json'), JSON.stringify(dok));
  return { dok, oyuncular };
}

/**
 * Toplayıcıdan BAĞIMSIZ sahte ham veri (`sahteSunucu.ts` yanıt biçimleriyle aynı): Türkiye 1001/1002 ligleri, ligde 3 takım (kimlik lig*10+i),
 * takımda 25 oyuncu (kimlik takım*100+i), 2025 ve 2024 sezonları. hat/iceaktar testleri boru hattını toplayıcıya bağlı kalmadan sınar.
 */
export async function sahteHamYaz(klasor: string, sezonlar = [2025, 2024]) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  const kapsam = { standings: true, players: true };
  const sz = [2026, 2025, 2024].map((y) => ({ year: y, start: `${y}-08-10`, end: `${y + 1}-05-25`, current: y === 2026, coverage: kapsam }));
  depo.hamYaz('leagues', { country: 'Turkey' }, { response: [1001, 1002].map((id, i) => ({ league: { id, name: i ? 'Turkey Ikinci Lig' : 'Turkey Birinci Lig', type: 'League' }, country: { name: 'Turkey', code: 'TR' }, seasons: sz })), results: 2, paging: { current: 1, total: 1 } });
  for (const lig of [1001, 1002]) {
    const takimlar = [1, 2, 3].map((i) => lig * 10 + i);
    depo.hamYaz('teams', { league: lig, season: 2025 }, { response: takimlar.map((t) => ({ team: { id: t, name: `Takim ${lig}-${t - lig * 10}` } })), results: 3, paging: { current: 1, total: 1 } });
    for (const t of takimlar) {
      const adlar = (i: number) => ({ id: t * 100 + i, name: `Oyuncu ${t}-${i}`, firstname: 'Ad', lastname: `Soyad${t}x${i}`, age: 20 + (i % 15), birth: { date: `${2026 - 20 - (i % 15)}-03-04` }, nationality: 'Turkey', height: '180 cm', weight: '75 kg' });
      depo.hamYaz('players/squads', { team: t }, { response: [{ team: { id: t, name: `Takim ${lig}-${t - lig * 10}` }, players: [1, 2, 3, 4].map((n) => ({ id: t * 100 + n, name: `A. Soyad${t}x${n}`, age: 22 + n, number: n, position: n === 1 ? 'Goalkeeper' : 'Midfielder' })) }], results: 1, paging: { current: 1, total: 1 } });
      for (const sezon of sezonlar) {
        for (const sayfa of [1, 2]) {
          const idler = Array.from({ length: 25 }, (_, i) => i + 1).slice((sayfa - 1) * 20, sayfa * 20);
          depo.hamYaz('players', { team: t, season: sezon, page: sayfa }, { results: idler.length, paging: { current: sayfa, total: 2 }, response: idler.map((i) => ({ player: adlar(i), statistics: [{ team: { id: t, name: `Takim ${t}` }, league: { id: lig, season: sezon }, games: { appearences: 20, lineups: 18, minutes: 1500 + i, position: i % 2 ? 'Midfielder' : 'Attacker', rating: '6.9', captain: false }, substitutes: { in: sezon - 2000, out: 0, bench: 0 }, goals: { total: i % 7, assists: 1 }, passes: { total: 800, key: 20, accuracy: 80 }, shots: { total: 40, on: 15 } }] })) });
        }
      }
    }
  }
  writeFileSync(join(klasor, 'ligler.json'), JSON.stringify({ surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, durum: 'dogrulandi', anahtar: 'TUR-1' }, { ulke: 'Turkey', kod: 'TUR', kademe: 2, apiId: 1002, durum: 'dogrulandi', anahtar: 'TUR-2' }], avrupaKupalari: { durum: 'bos', kupalar: [] } }));
}
