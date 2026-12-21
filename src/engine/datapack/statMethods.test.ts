import { describe, expect, it } from 'vitest';
import { A, P } from '../model/attrs';
import { ovrToCa } from '../player/scale';
import type { PackSeasonStats, SeasonMetric } from './seasonStats';
import { BALANCE } from '../balance';
import { START_YEAR } from '../sim/newGame';
import {
  COMPUTED_CONF, DEFAULT_REF_SEASON, familyAttrs, PROXY_CAP, pullCap, pulledValue, recencyWeight, refSeasonFor, statEvidence, statFamilies, STAT_FAMILIES,
  type AttrEvidence, type StatFamily,
} from './statMethods';

/**
 * V4.1 V1 — istatistikten özellik: her aile için sentetik girdiyle tekdüzelik, dakikayla büzülme, penaltı ayrımı,
 * lig düzeyi ve topa sahip olma düzeltmesi, etiket ve güven. Bütün sayılar uydurmadır.
 */

const rec = (m: Partial<Record<SeasonMetric, number>>, over: Partial<PackSeasonStats> = {}): PackSeasonStats => ({
  season: 2025, comp: 'lig', min: 2700, lvl: 70, poss: 50, src: 'syn', date: '2026-06-30', conf: 3, m, ...over,
});

const ev = (recs: PackSeasonStats[], pos: number, attr: number): AttrEvidence | undefined => statEvidence(recs, pos).find((e) => e.attr === attr);
const val = (recs: PackSeasonStats[], pos: number, attr: number): number => ev(recs, pos, attr)!.value;
const conf = (recs: PackSeasonStats[], pos: number, attr: number): number => ev(recs, pos, attr)!.conf;
const fam = (recs: PackSeasonStats[], pos: number, f: StatFamily) => statFamilies(recs, pos).find((x) => x.family === f)!;

describe('istatistikten özellik — ortak makine', () => {
  it('dokuz aile var; her aile en az bir özellik hesaplar', () => {
    expect([...STAT_FAMILIES]).toEqual(['passing', 'finishing', 'pace', 'dribbling', 'defending', 'physical', 'aerial', 'goalkeeping', 'mental']);
    for (const f of STAT_FAMILIES) expect(familyAttrs(f).length, f).toBeGreaterThan(0);
  });

  it('istatistik yoksa hiçbir aile sonuç vermez; hız ailesi "yalnız tahmin" der', () => {
    const out = statFamilies(undefined, P.ST);
    expect(out.every((f) => f.attrs.length === 0)).toBe(true);
    expect(out.find((f) => f.family === 'pace')!.status).toBe('estimateOnly');
    expect(out.filter((f) => f.family !== 'pace').every((f) => f.status === 'noData')).toBe(true);
  });

  it('sonuçlar tam sayıdır ve 10..200 aralığındadır; aynı girdi aynı sonucu verir', () => {
    const r = [rec({ passes: 2000, passesCmp: 1700, keyPasses: 40, goals: 9, pens: 2, penAtt: 3, shots: 70, npxg: 6.4, dribbles: 40, dribbleAtt: 70, tackles: 40, tackleAtt: 70, interceptions: 30, aerialWon: 30, aerialLost: 30, fouls: 30, yellows: 4, pressures: 500, recoveries: 150 })];
    const a = statEvidence(r, P.MC);
    expect(a).toEqual(statEvidence(r, P.MC));
    for (const e of a) {
      expect(Number.isInteger(e.value) && Number.isInteger(e.raw) && Number.isInteger(e.conf)).toBe(true);
      expect(e.value).toBeGreaterThanOrEqual(10);
      expect(e.value).toBeLessThanOrEqual(200);
    }
  });

  it('küçük örnek öncüle büzülür: aynı oran, az dakikada daha düşük güven ve öncüle daha yakın değer', () => {
    const prior = Math.round(ovrToCa(70));
    // 90 dakikada 0,8 penaltısız gol (forvet tabanının iki katı) — 270 dakika ile 2700 dakika.
    const short = [rec({ goals: 3, pens: 0, shots: 9 }, { min: 270 })];
    const long = [rec({ goals: 24, pens: 0, shots: 90 }, { min: 2700 })];
    expect(conf(short, P.ST, A.finishing)).toBeLessThan(conf(long, P.ST, A.finishing));
    expect(val(short, P.ST, A.finishing) - prior).toBeLessThan(val(long, P.ST, A.finishing) - prior);
    expect(val(short, P.ST, A.finishing)).toBeGreaterThan(prior);
    // Az dakikalı oyuncu birkaç iyi hareketle tepeye çıkamaz: 90 dakikada 3 gol bile hesaplanmış sayılmaz.
    const burst = [rec({ goals: 3, pens: 0, shots: 4 }, { min: 90 })];
    expect(ev(burst, P.ST, A.finishing)!.computed).toBe(false);
    expect(val(burst, P.ST, A.finishing) - prior).toBeLessThan(15);
  });

  it('nadir olay az bilgi taşır: stoperin golsüz sezonu bitiriciliği forvetin golsüz sezonu kadar düşürmez', () => {
    const zero = [rec({ goals: 0, pens: 0, shots: 10 })];
    const prior = Math.round(ovrToCa(70));
    expect(prior - val(zero, P.DC, A.finishing)).toBeLessThan(prior - val(zero, P.ST, A.finishing));
  });

  it('sezon yakınlığı: yeni sezon eski sezondan ağır basar; dört sezondan eskisi kullanılmaz', () => {
    expect(recencyWeight(0)).toBe(1);
    expect(recencyWeight(1)).toBeCloseTo(0.6, 12);
    expect(recencyWeight(2)).toBeCloseTo(0.36, 12);
    expect(recencyWeight(5)).toBe(0);
    const good = rec({ passes: 2000, passesCmp: 1840 }, { season: 2025 });
    const bad = rec({ passes: 2000, passesCmp: 1560 }, { season: 2023 });
    const recentGood = val([good, bad], P.MC, A.passing);
    const recentBad = val([{ ...good, season: 2023 }, { ...bad, season: 2025 }], P.MC, A.passing);
    expect(recentGood).toBeGreaterThan(recentBad);
    const ancient = rec({ passes: 2000, passesCmp: 1840 }, { season: 2015 });
    expect(statEvidence([rec({ passes: 2000, passesCmp: 1700 }), ancient], P.MC).find((e) => e.attr === A.passing)!.seasons).toEqual([2025]);
  });

  it('dakikası bilinmeyen kayıt maç sayısından okunur, işaretlenir ve güveni düşer', () => {
    const withMin = [rec({ apps: 30, goals: 15, pens: 0, shots: 80 }, { min: 2100 })];
    const fromApps = [rec({ apps: 30, goals: 15, pens: 0, shots: 80 }, { min: undefined })];
    const e = ev(fromApps, P.ST, A.finishing)!;
    expect(e.flags).toContain('minutesFromApps');
    expect(e.minutes).toBe(2100);
    expect(e.conf).toBeLessThan(conf(withMin, P.ST, A.finishing));
  });

  it('lig düzeyi: aynı üretim güçlü ligde daha yüksek özellik; düzeyi bilinmeyen kayıt işaretlenir', () => {
    const m = { passes: 2000, passesCmp: 1720, keyPasses: 40 };
    expect(val([rec(m, { lvl: 80 })], P.MC, A.passing)).toBeGreaterThan(val([rec(m, { lvl: 55 })], P.MC, A.passing));
    expect(val([rec(m, { lvl: 80 })], P.MC, A.vision)).toBeGreaterThan(val([rec(m, { lvl: 55 })], P.MC, A.vision));
    const noLvl = ev([rec(m, { lvl: undefined })], P.MC, A.passing)!;
    expect(noLvl.flags).toContain('noLevel');
    expect(noLvl.conf).toBeLessThan(conf([rec(m)], P.MC, A.passing));
  });

  it('topa sahip olma: hücum sayısı az topla oynayan takımda, savunma sayısı çok topla oynayan takımda daha değerlidir', () => {
    const atk = { keyPasses: 40 };
    expect(val([rec(atk, { poss: 35 })], P.MC, A.vision)).toBeGreaterThan(val([rec(atk, { poss: 65 })], P.MC, A.vision));
    const def = { tackles: 50, tackleAtt: 80, interceptions: 40 };
    expect(val([rec(def, { poss: 65 })], P.DC, A.positioning)).toBeGreaterThan(val([rec(def, { poss: 35 })], P.DC, A.positioning));
    // Pas isabeti: aynı yüzde, topa az sahip takımda daha zor.
    const pass = { passes: 2000, passesCmp: 1700 };
    expect(val([rec(pass, { poss: 40 })], P.MC, A.passing)).toBeGreaterThan(val([rec(pass, { poss: 62 })], P.MC, A.passing));
    expect(ev([rec(def, { poss: undefined })], P.DC, A.positioning)!.flags).toContain('noPossession');
  });

  it('güven eşiği etiketi belirler; kanıt hangi ölçütlerin, kaç dakikanın kullanıldığını söyler', () => {
    const e = ev([rec({ passes: 2400, passesCmp: 2050 }, { min: 3000 })], P.MC, A.passing)!;
    expect(e.computed).toBe(e.conf >= COMPUTED_CONF);
    expect(e.computed).toBe(true);
    expect(e.metrics).toEqual(['passes', 'passesCmp']);
    expect(e.minutes).toBe(3000);
    expect(e.seasons).toEqual([2025]);
    const weak = ev([rec({ passes: 60, passesCmp: 50 }, { min: 90 })], P.MC, A.passing)!;
    expect(weak.computed).toBe(false);
    expect(fam([rec({ passes: 60, passesCmp: 50 }, { min: 90 })], P.MC, 'passing').status).toBe('weak');
  });
});

describe('istatistikten özellik — aile yöntemleri', () => {
  it('pas: isabet, uzun pas, kilit pas, ara pası ve orta ayrı özelliklere gider; daha iyi oran daha yüksek değer', () => {
    const lo = rec({ passes: 2000, passesCmp: 1600, longPasses: 200, longPassesCmp: 90, keyPasses: 20, throughBalls: 2, crosses: 60, crossesCmp: 12 });
    const hi = rec({ passes: 2000, passesCmp: 1800, longPasses: 200, longPassesCmp: 140, keyPasses: 60, throughBalls: 10, crosses: 60, crossesCmp: 24 });
    for (const a of [A.passing, A.longPassing, A.vision, A.throughBalls, A.crossing]) expect(val([hi], P.MC, a), String(a)).toBeGreaterThan(val([lo], P.MC, a));
  });

  it('bitiricilik: penaltı golleri ayrılır; penaltıyı ayrılamayan kayıt işaretlenir ve güveni düşer', () => {
    const open = rec({ goals: 12, pens: 0, penAtt: 0, shots: 70, npxg: 9 });
    const pens = rec({ goals: 12, pens: 6, penAtt: 6, shots: 76, npxg: 4.5 });
    // Aynı toplam gol: altısı penaltı olan oyuncunun bitiriciliği daha düşük, penaltı özelliği daha yüksek.
    expect(val([open], P.ST, A.finishing)).toBeGreaterThan(val([pens], P.ST, A.finishing));
    expect(ev([pens], P.ST, A.penalties)!.value).toBeGreaterThan(Math.round(ovrToCa(70)));
    const unknown = ev([rec({ goals: 12, shots: 70, npxg: 9 })], P.ST, A.finishing)!;
    expect(unknown.flags).toContain('pensUnknown');
    expect(unknown.conf).toBeLessThan(conf([open], P.ST, A.finishing));
    // Beklenen golün üstünde bitiren, aynı golü daha çok fırsatla atandan daha iyi bitiricidir.
    expect(val([rec({ goals: 12, pens: 0, shots: 70, npxg: 8 })], P.ST, A.finishing)).toBeGreaterThan(val([rec({ goals: 12, pens: 0, shots: 70, npxg: 14 })], P.ST, A.finishing));
  });

  it('hız: izleme ölçümü olmadan hesaplanmaz; en yüksek hız ölçülmüşse hesaplanır ve işaretlenir', () => {
    expect(fam([rec({ goals: 10, shots: 60, dribbles: 50, dribbleAtt: 80 })], P.ST, 'pace').status).toBe('estimateOnly');
    const fast = [rec({ topSpeed: 35.6 }, { min: 2000 })];
    const slow = [rec({ topSpeed: 31.2 }, { min: 2000 })];
    const e = ev(fast, P.ST, A.pace)!;
    expect(e.flags).toContain('tracking');
    expect(e.computed).toBe(true);
    expect(e.value).toBeGreaterThan(val(slow, P.ST, A.pace));
    // Hız mutlak ölçektir: lig düzeyi değiştirmez.
    expect(val([rec({ topSpeed: 35.6 }, { lvl: 50 })], P.ST, A.pace)).toBe(val([rec({ topSpeed: 35.6 }, { lvl: 85 })], P.ST, A.pace));
  });

  it('top sürme: başarılı çalım ve top kaybı; az top kaybı daha yüksek top kontrolü', () => {
    expect(val([rec({ dribbles: 70, dribbleAtt: 110 })], P.AMR, A.dribbling)).toBeGreaterThan(val([rec({ dribbles: 30, dribbleAtt: 80 })], P.AMR, A.dribbling));
    expect(val([rec({ touches: 1800, dispossessed: 40 })], P.AMR, A.ballControl)).toBeGreaterThan(val([rec({ touches: 1800, dispossessed: 110 })], P.AMR, A.ballControl));
    expect(val([rec({ touches: 1800, miscontrols: 20 })], P.AMR, A.firstTouch)).toBeGreaterThan(val([rec({ touches: 1800, miscontrols: 80 })], P.AMR, A.firstTouch));
  });

  it('savunma: top kapma, geçilme (az iyi) ve araya girme', () => {
    expect(val([rec({ tackles: 60, tackleAtt: 85 })], P.DC, A.tackling)).toBeGreaterThan(val([rec({ tackles: 25, tackleAtt: 60 })], P.DC, A.tackling));
    expect(val([rec({ dribbledPast: 8 })], P.DC, A.marking)).toBeGreaterThan(val([rec({ dribbledPast: 40 })], P.DC, A.marking));
    expect(val([rec({ interceptions: 60, blocks: 30 })], P.DC, A.positioning)).toBeGreaterThan(val([rec({ interceptions: 20, blocks: 10 })], P.DC, A.positioning));
  });

  it('fizik: ikili mücadeleden güç dolaylıdır (tahmin kalır); koşu mesafesi ölçülmüşse dayanıklılık hesaplanır', () => {
    const e = ev([rec({ duelsWon: 400, duelsLost: 200 }, { min: 6000 })], P.DM, A.strength)!;
    expect(e.flags).toContain('proxy');
    expect(e.conf).toBeLessThanOrEqual(PROXY_CAP);
    expect(e.computed).toBe(false);
    const run = ev([rec({ distance: 360 }, { min: 2700 })], P.MC, A.stamina)!;
    expect(run.computed).toBe(true);
    expect(run.value).toBeGreaterThan(val([rec({ distance: 300 }, { min: 2700 })], P.MC, A.stamina));
  });

  it('hava topu: kazanma oranı kafa vuruşunu belirler; sıçrama yalnızca dolaylı (tahmin kalır)', () => {
    const hi = [rec({ aerialWon: 120, aerialLost: 50 })];
    expect(val(hi, P.DC, A.heading)).toBeGreaterThan(val([rec({ aerialWon: 50, aerialLost: 120 })], P.DC, A.heading));
    expect(ev(hi, P.DC, A.heading)!.computed).toBe(true);
    expect(ev(hi, P.DC, A.jumping)!.computed).toBe(false);
    // Kaleci için saha oyuncusu ölçütü kullanılmaz.
    expect(ev(hi, P.GK, A.heading)).toBeUndefined();
  });

  it('kalecilik: kurtarış oranı (beklenen kurtarış verilmişse ona göre), yüksek top, kale önünü terk etme, uzun pas, penaltı', () => {
    expect(val([rec({ shotsFaced: 110, saves: 85 })], P.GK, A.reflexes)).toBeGreaterThan(val([rec({ shotsFaced: 110, saves: 70 })], P.GK, A.reflexes));
    // Aynı kurtarış oranı, daha zor şutlara karşı (beklenen kurtarış daha düşük) daha değerlidir.
    expect(val([rec({ shotsFaced: 110, saves: 77, psxg: 40 })], P.GK, A.reflexes)).toBeGreaterThan(val([rec({ shotsFaced: 110, saves: 77, psxg: 25 })], P.GK, A.reflexes));
    expect(val([rec({ claims: 50, punches: 10 })], P.GK, A.commandCrosses)).toBeGreaterThan(val([rec({ claims: 15 })], P.GK, A.commandCrosses));
    expect(val([rec({ sweeps: 40 })], P.GK, A.rushingOut)).toBeGreaterThan(val([rec({ sweeps: 5 })], P.GK, A.rushingOut));
    expect(val([rec({ gkLongPasses: 300, gkLongPassesCmp: 180 })], P.GK, A.distribution)).toBeGreaterThan(val([rec({ gkLongPasses: 300, gkLongPassesCmp: 110 })], P.GK, A.distribution));
    expect(val([rec({ penFaced: 8, penSaved: 4 })], P.GK, A.penaltySaving)).toBeGreaterThan(val([rec({ penFaced: 8, penSaved: 0 })], P.GK, A.penaltySaving));
    // Saha oyuncusunun kurtarış sayısı kalecilik üretmez.
    expect(ev([rec({ shotsFaced: 5, saves: 5 })], P.ST, A.reflexes)).toBeUndefined();
  });

  it('zihinsel: pres + top kazanma çalışkanlık, araya girme önsezi, faul ve kart disiplin, baskı altında pas soğukkanlılık', () => {
    expect(val([rec({ pressures: 700, recoveries: 200 })], P.MC, A.workRate)).toBeGreaterThan(val([rec({ pressures: 350, recoveries: 120 })], P.MC, A.workRate));
    expect(val([rec({ interceptions: 50, recoveries: 220 })], P.MC, A.anticipation)).toBeGreaterThan(val([rec({ interceptions: 15, recoveries: 120 })], P.MC, A.anticipation));
    expect(val([rec({ fouls: 20, yellows: 2 })], P.MC, A.discipline)).toBeGreaterThan(val([rec({ fouls: 55, yellows: 10, reds: 1 })], P.MC, A.discipline));
    expect(val([rec({ passesPress: 400, passesPressCmp: 330 })], P.MC, A.composure)).toBeGreaterThan(val([rec({ passesPress: 400, passesPressCmp: 260 })], P.MC, A.composure));
  });

  it('piyasa değeri ve güç girdi değildir: aynı istatistik her zaman aynı kanıtı verir', () => {
    // Yöntem yalnız sezon kayıtlarını ve mevkiyi alır; imzası değer, ücret ya da güç kabul etmez.
    expect(statEvidence.length).toBe(3);
    const r = [rec({ goals: 10, pens: 1, shots: 60 })];
    expect(statEvidence(r, P.ST)).toEqual(statEvidence(JSON.parse(JSON.stringify(r)) as PackSeasonStats[], P.ST));
  });
});

/**
 * V4.1 V1b — kanıtla ölçeklenen çekme sınırı ve başlangıç sezonuna göre yakınlık. Sayılar uydurmadır.
 */
describe('istatistikten özellik — çekme sınırı (V1b)', () => {
  const size = (minutes: number, seasons: number, over: Partial<Parameters<typeof pullCap>[0]> = {}) => ({
    minutes, seasons, noLevelShare: 0, appsShare: 0, countsOnly: false, ...over,
  });

  it('sınır kanıt kademesine göre büyür (iç ölçek; ekranda /10)', () => {
    const S = BALANCE.statEvidence;
    expect(pullCap(size(0, 0))).toBe(0);
    expect(pullCap(size(1000, 1))).toBeCloseTo(6, 6);
    expect(pullCap(size(2000, 1))).toBeCloseTo(12, 6);
    expect(pullCap(size(4000, 2))).toBeCloseTo((S.pullMax * 4000 * 0.85) / 6000, 6);
    expect(pullCap(size(9000, 3))).toBe(S.pullMax);
    expect(pullCap(size(9000, 5))).toBe(S.pullMax);
    expect(pullCap(size(9000, 3, { noLevelShare: 1 }))).toBeCloseTo(42, 6);
    expect(pullCap(size(9000, 3, { appsShare: 1 }))).toBeCloseTo(30, 6);
    // Yalnız maç + gol: üç tam sezon ve bilinen düzeyle bile en çok 1,2 ekran puanı.
    expect(pullCap(size(9000, 3, { appsShare: 1, countsOnly: true }))).toBeCloseTo(12, 6);
    expect(pullCap(size(2500, 1, { appsShare: 1, countsOnly: true }))).toBeCloseTo(3, 6);
    // Tekdüze: daha çok dakika ya da sezon sınırı küçültmez.
    for (let m = 0; m <= 9000; m += 500) for (let n = 1; n < 4; n++) {
      expect(pullCap(size(m + 500, n))).toBeGreaterThanOrEqual(pullCap(size(m, n)));
      expect(pullCap(size(m, n + 1))).toBeGreaterThanOrEqual(pullCap(size(m, n)));
    }
  });

  it('pulledValue çekmeyi sınırda keser ve tam sayı döndürür', () => {
    expect(pulledValue(120, { raw: 60, conf: 100, cap: 12 })).toBe(108);
    expect(pulledValue(120, { raw: 200, conf: 50, cap: 12 })).toBe(132);
    expect(pulledValue(120, { raw: 126, conf: 50, cap: 12 })).toBe(123);
    expect(pulledValue(120, { raw: 20, conf: 80, cap: 0 })).toBe(120);
  });

  it('V1 açığı: 1.000–2.000 dakikalık tek kayıt bir özelliği 1,2 ekran puanından fazla oynatamaz', () => {
    // Kilit pası hiç olmayan orta saha (ham değer çok düşük), 1.500 dakika, tek sezon.
    const short = ev([rec({ keyPasses: 0, passes: 900, passesCmp: 600 }, { min: 1500 })], P.MC, A.vision)!;
    expect(short.raw).toBeLessThan(short.prior - 40);
    expect(short.cap).toBeLessThanOrEqual(12);
    expect(Math.abs(short.value - short.prior)).toBeLessThanOrEqual(12);
    // Aynı oranla üç tam sezon (ölçülmüş dakika, düzey biliniyor) daha çok çekebilir.
    const long = ev([2023, 2024, 2025].map((season) => rec({ keyPasses: 0, passes: 1800, passesCmp: 1200 }, { min: 3000, season })), P.MC, A.vision)!;
    expect(long.cap).toBeGreaterThan(short.cap);
    expect(short.value - long.value).toBeGreaterThan(0);
  });

  it('yalnız maç + gol: yalnız hücum mevkisinde bitiricilik, küçük çekme, hiçbir zaman "hesaplandı" değil', () => {
    const counts = [2023, 2024, 2025].map((season) => rec({ apps: 34, goals: 25 }, { min: undefined, season, poss: undefined }));
    for (const pos of [P.ST, P.AMC, P.AML]) {
      const out = statEvidence(counts, pos);
      expect(out.map((e) => e.attr), String(pos)).toEqual([A.finishing]);
      const e = out[0]!;
      expect(e.flags).toEqual(expect.arrayContaining(['countsOnly', 'minutesFromApps', 'pensUnknown']));
      expect(e.computed).toBe(false);
      expect(e.conf).toBeLessThanOrEqual(BALANCE.statEvidence.countsOnlyConfCap);
      expect(e.cap).toBeLessThanOrEqual(12);
      expect(e.value).toBeGreaterThan(e.prior);
      expect(e.value - e.prior).toBeLessThanOrEqual(12);
    }
    // Stoper, ön libero, merkez orta saha, bek, kaleci: maç/gol sayısı hiçbir özelliğe kanıt değildir.
    for (const pos of [P.DC, P.DM, P.MC, P.DL, P.GK]) expect(statEvidence(counts, pos), String(pos)).toEqual([]);
    // Pas, hız, top sürme, savunma, fizik, hava, kalecilik, zihinsel aileleri boş kalır.
    for (const f of statFamilies(counts, P.ST)) if (f.family !== 'finishing') expect(f.attrs, f.family).toEqual([]);
    // Olay verisi taşıyan kayıt (şut sayısı var) yalnız-sayı sayılmaz.
    const withShots = ev([rec({ apps: 34, goals: 25, shots: 110 }, { min: undefined })], P.ST, A.finishing)!;
    expect(withShots.flags).not.toContain('countsOnly');
  });

  it('yakınlık başlangıç sezonundan ölçülür: tek başına kalan eski sezon yeni sayılmaz', () => {
    expect(refSeasonFor(START_YEAR)).toBe(DEFAULT_REF_SEASON);
    const m = { passes: 2400, passesCmp: 2100 };
    const recent = ev([rec(m, { season: 2025 })], P.MC, A.passing)!;
    const old = ev([rec(m, { season: 2022 })], P.MC, A.passing)!;
    expect(old.conf).toBeLessThan(recent.conf);
    expect(old.cap).toBe(recent.cap);
    // Başlangıçtan beş sezon önceki kayıt hiç kullanılmaz (eskiden en yeni kayıt olduğu için tam ağırlık alırdı).
    expect(statEvidence([rec(m, { season: 2020 })], P.MC)).toEqual([]);
    // Başka başlangıç yılında aynı kayıt farklı ağırlık alır.
    expect(ev([rec(m, { season: 2022 })], P.MC, A.passing)!.conf).toBeLessThan(statEvidence([rec(m, { season: 2022 })], P.MC, 2022).find((e) => e.attr === A.passing)!.conf);
    // Sürmekte olan sezon (başlangıç yılı) en yeni sayılır.
    expect(ev([rec(m, { season: 2026 })], P.MC, A.passing)!.conf).toBe(recent.conf);
  });
});
