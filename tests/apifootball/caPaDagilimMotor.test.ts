/** `ca-pa-dagilim` aracının B kuralı, motorun `potentialPlan` / `evidenceStrength` / `ageOn` işlemleriyle birebir aynı olmalı (sentetik girdiler). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/engine/balance';
import { ageOn } from '../../src/engine/core/gameDate';
import { evidenceStrength, performanceFactor, potentialPlan } from '../../src/engine/datapack/localCalibration';
import { groupOf } from '../../src/engine/player/groups';
import { createGame } from '../../src/engine/sim/newGame';
import type { Player } from '../../src/engine/model/state';
import { yukle } from './araclar';

const REC: Record<string, number[] | undefined> = {
  yok: undefined,
  bos: [],
  duzenli: [2025, 2800, 32, 2024, 2800, 32, 2023, 2800, 32],
  orta: [2025, 1500, 25, 2024, 1300, 20, 2023, 900, 15],
  tekSezon: [2025, 3000, 34],
  bilinmeyen: [2025, -1, 30, 2024, -1, 30, 2023, -1, 30],
  karisik: [2025, 2600, 30, 2024, -1, 28, 2023, 2000, 25],
  uzun: [2025, 2700, 30, 2024, 2700, 30, 2023, 2700, 30, 2022, 2700, 30],
};

/** Katman `sure` alanı: dörtlüler [sezon, dakika, maç, reyting×1000] (en yeni önce). Dakika kaynağı önceliği, reyting düzeyi/kararlılığı ve nötr durumlar. */
const SURE: Record<string, number[] | undefined> = {
  yok: undefined,
  duzenliKusursuz: [2025, 2800, 32, 7000, 2024, 2800, 32, 7000, 2023, 2800, 32, 7000],
  duzenliOrta: [2025, 2800, 32, 6600, 2024, 2700, 32, 6600, 2023, 2700, 32, 6600],
  duzenliDusuk: [2025, 2800, 32, 6200, 2024, 2800, 32, 6200, 2023, 2800, 32, 6200],
  dalgali: [2025, 2800, 32, 7000, 2024, 2800, 32, 6200, 2023, 2800, 32, 6900],
  reytingYok: [2025, 2800, 32, -1, 2024, 2800, 32, -1, 2023, 2800, 32, -1],
  tekReyting: [2025, 2800, 32, 7000, 2024, 2800, 32, -1],
  azDakikaReyting: [2025, 2800, 32, 7000, 2024, 800, 12, 6200, 2023, 700, 10, 6200],
  tekSezon: [2025, 3000, 34, 6900],
  hepsiBilinmiyor: [2025, -1, -1, 6900, 2024, -1, -1, 6900],
  karisik: [2025, 2600, 30, 6800, 2024, -1, 28, 6700, 2023, 2000, 25, 6900],
  orta: [2025, 1500, 25, 6900, 2024, 1300, 20, 6900, 2023, 900, 15, 6900],
};

describe('ca-pa-dagilim: B kuralı motorla aynı', () => {
  it('katsayılar BALANCE.calibPotential ve develop.keeperAgeShift ile birebir eşit', async () => {
    const M = await yukle('ca-pa-dagilim');
    expect(M.B_KATSAYI).toEqual({ ...BALANCE.calibPotential, room: [...BALANCE.calibPotential.room], seasonWeights: [...BALANCE.calibPotential.seasonWeights] });
    expect(Object.keys(M.B_KATSAYI).sort()).toEqual(Object.keys(BALANCE.calibPotential).sort());
    expect(M.KALECI_YAS_KAYMASI).toBe(BALANCE.develop.keeperAgeShift);
  });

  it('kanitGucu = evidenceStrength (kayıt × kazanç ızgarası)', async () => {
    const M = await yukle('ca-pa-dagilim');
    for (const [ad, rec] of Object.entries(REC)) {
      for (let kazanc = -3; kazanc <= 20; kazanc++) {
        expect(M.kanitGucu(rec ?? null, kazanc), `${ad} kazanç ${kazanc}`).toBe(evidenceStrength(rec, kazanc));
      }
    }
  });

  it('yasHesapla = ageOn (29 Şubat ve yıl dönümü dahil)', async () => {
    const M = await yukle('ca-pa-dagilim');
    const bugunler = [M.oyunGunu(2026, 7, 1), M.oyunGunu(2027, 2, 28), M.oyunGunu(2028, 2, 29), M.oyunGunu(2027, 3, 1)];
    for (const bugun of bugunler) {
      for (let d = -9000; d <= -4500; d += 37) expect(M.yasHesapla(bugun + d, bugun)).toBe(ageOn(bugun + d, bugun));
      for (const dogum of [M.oyunGunu(2004, 2, 29), M.oyunGunu(2008, 2, 29), M.oyunGunu(2003, 7, 1), M.oyunGunu(2003, 6, 30), M.oyunGunu(2003, 7, 2)]) {
        expect(M.yasHesapla(dogum, bugun)).toBe(ageOn(dogum, bugun));
      }
    }
  });

  it('potansiyelPlani = potentialPlan: genç güçlü kanıt, genç zayıf kanıt, ≥24, kaleci, yaş bilinmiyor', async () => {
    const M = await yukle('ca-pa-dagilim');
    const g = createGame({ seed: 'ca-pa-motor', managerName: 'Test Menajer', clubId: 0 });
    const kaleci = g.players.find((p) => groupOf(p) === 0)!;
    const saha = g.players.find((p) => groupOf(p) === 4)!;
    const gruplar: [Player, number][] = [[kaleci, 0], [saha, 4]];
    let guclu = 0; let zayif = 0; let yasli = 0; let artis = 0; let sayi = 0;
    for (const [oyuncu, grup] of gruplar) {
      expect(groupOf(oyuncu)).toBe(grup);
      for (const [ad, rec] of Object.entries(REC)) {
        for (let yas = 15; yas <= 30; yas++) {
          for (const ca0 of [60, 100, 140]) {
            for (const alan of [0, 2, 10, 30, 60]) {
              for (const kazanc of [-5, 0, 3, 8, 20]) {
                const pa0 = ca0 + alan;
                const caTam = ca0 + kazanc;
                const motor = potentialPlan({ id: oyuncu.id, pos: oyuncu.pos, attrs: oyuncu.attrs, ...(rec === undefined ? {} : { rec }) }, ca0, pa0, caTam, yas);
                const arac = M.potansiyelPlani({ rec: rec ?? null, g: grup, ca0, pa0, caTam, yas });
                expect(arac, `${ad} yaş ${yas} ca ${ca0} alan ${alan} kazanç ${kazanc} grup ${grup}`).toEqual({ limit: motor.limit, pa: motor.pa, guc: motor.strength });
                sayi++;
                if (yas > 23) yasli++;
                else if (motor.strength >= BALANCE.calibPotential.strongMin) guclu++;
                else zayif++;
                if (motor.pa > pa0) artis++;
                expect(motor.pa).toBeGreaterThanOrEqual(pa0); // PA düşmez
                if (yas > 23) expect(motor.pa).toBe(pa0); // ≥24 yaşta PA sabit
              }
            }
          }
        }
      }
    }
    // Izgara üç durumu da gerçekten kapsıyor (boş bir karşılaştırma değil).
    expect(guclu).toBeGreaterThan(50);
    expect(zayif).toBeGreaterThan(50);
    expect(yasli).toBeGreaterThan(50);
    expect(artis).toBeGreaterThan(20);
    expect(sayi).toBeGreaterThan(1000);
    // Kaleci etkin yaşı kayar: aynı yaşta kalan alan sahadakinden büyüktür (zayıf kanıt, PA − limit).
    const k = M.potansiyelPlani({ rec: null, g: 0, ca0: 100, pa0: 140, caTam: 105, yas: 20 });
    const s = M.potansiyelPlani({ rec: null, g: 4, ca0: 100, pa0: 140, caTam: 105, yas: 20 });
    expect(140 - k.limit).toBeGreaterThan(140 - s.limit);
  }, 120_000);
  it('kanitGucu = evidenceStrength: `sure` önceliği ve reyting sürekliliği dalı (rec × sure × kazanç ızgarası)', async () => {
    const M = await yukle('ca-pa-dagilim');
    let surdenGelen = 0; let carpanli = 0;
    for (const [rAd, rec] of Object.entries(REC)) {
      for (const [sAd, sure] of Object.entries(SURE)) {
        for (let kazanc = -3; kazanc <= 20; kazanc++) {
          const motor = evidenceStrength(rec, kazanc, sure);
          expect(M.kanitGucu(rec ?? null, kazanc, sure ?? null), `rec ${rAd} sure ${sAd} kazanç ${kazanc}`).toBe(motor);
          if (sure && motor > 0 && motor !== evidenceStrength(rec, kazanc)) surdenGelen++;
          if (sure && motor !== evidenceStrength(undefined, kazanc, sure.map((v, i) => (i % 4 === 3 ? -1 : v)))) carpanli++;
        }
      }
    }
    // Izgara `sure` dalını ve reyting çarpanını gerçekten sınıyor (boş karşılaştırma değil).
    expect(surdenGelen).toBeGreaterThan(100);
    expect(carpanli).toBeGreaterThan(100);
  });

  it('performansCarpani = performanceFactor ve ±katsayı sınırında', async () => {
    const M = await yukle('ca-pa-dagilim');
    for (const [ad, sure] of Object.entries(SURE)) {
      if (!sure) continue;
      expect(M.performansCarpani(sure), ad).toBe(performanceFactor(sure));
    }
    for (let r = 5800; r <= 7600; r += 100) for (let d = 0; d <= 900; d += 150) {
      const sure = [2025, 2800, 30, r, 2024, 2800, 30, r + d, 2023, 2800, 30, r - d];
      expect(M.performansCarpani(sure), `${r}/${d}`).toBe(performanceFactor(sure));
    }
  });

  it('potansiyelPlani = potentialPlan `sure` ile: genç/yaşlı, kaleci/saha, rec × sure ızgarası', async () => {
    const M = await yukle('ca-pa-dagilim');
    const g = createGame({ seed: 'ca-pa-motor-sure', managerName: 'Test Menajer', clubId: 0 });
    const gruplar: [Player, number][] = [[g.players.find((p) => groupOf(p) === 0)!, 0], [g.players.find((p) => groupOf(p) === 4)!, 4]];
    let artis = 0; let sayi = 0; let sureYuzunden = 0;
    for (const [oyuncu, grup] of gruplar) {
      for (const [rAd, rec] of Object.entries(REC)) {
        for (const [sAd, sure] of Object.entries(SURE)) {
          for (const yas of [17, 19, 21, 23, 24, 28]) {
            for (const alan of [0, 5, 30]) {
              for (const kazanc of [0, 3, 4, 8, 20]) {
                const ca0 = 100; const pa0 = ca0 + alan; const caTam = ca0 + kazanc;
                const motor = potentialPlan({ id: oyuncu.id, pos: oyuncu.pos, attrs: oyuncu.attrs, ...(rec === undefined ? {} : { rec }) }, ca0, pa0, caTam, yas, sure);
                const arac = M.potansiyelPlani({ rec: rec ?? null, sure: sure ?? null, g: grup, ca0, pa0, caTam, yas });
                expect(arac, `rec ${rAd} sure ${sAd} yaş ${yas} alan ${alan} kazanç ${kazanc} grup ${grup}`).toEqual({ limit: motor.limit, pa: motor.pa, guc: motor.strength });
                expect(motor.pa).toBeGreaterThanOrEqual(pa0);
                if (yas > 23) expect(motor.pa).toBe(pa0);
                sayi++;
                if (motor.pa > pa0) artis++;
                const sade = potentialPlan({ id: oyuncu.id, pos: oyuncu.pos, attrs: oyuncu.attrs, ...(rec === undefined ? {} : { rec }) }, ca0, pa0, caTam, yas);
                if (motor.pa > sade.pa) sureYuzunden++;
              }
            }
          }
        }
      }
    }
    expect(sayi).toBeGreaterThan(5000);
    expect(artis).toBeGreaterThan(100);
    expect(sureYuzunden).toBeGreaterThan(50); // `sure` rec'in vermediği PA artışını gerçekten açıyor
  }, 120_000);

  it('satirlariCikar: katmanda `sure` varsa satıra taşınır (kimlik özetiyle eşleşir), yoksa null; dagilimKur `sure` olan oyuncuda dakika kaydı var sayar', async () => {
    const M = await yukle('ca-pa-dagilim');
    const { kimlikAnahtari } = await yukle('katman-oku');
    const oyuncu = (key: string, ca: number, pa: number) => ({ key, game: { ca, pa, birth: M.oyunGunu(2005, 3, 3), bestPos: 'MC' } });
    const dok = { startDay: { year: 2026, month: 7, day: 1 }, nations: [{ leagues: [{ clubs: [{ players: [oyuncu('a:1', 100, 100), oyuncu('b:2', 100, 100)] }] }] }] };
    const sonuc = [{ oyunKimlik: 'a:1', reyting: { durum: 'tamam' }, yeni: { caYeni: 114 } }, { oyunKimlik: 'b:2', reyting: { durum: 'tamam' }, yeni: { caYeni: 114 } }];
    const sure = SURE.duzenliKusursuz!;
    const katman = { oyuncular: { [kimlikAnahtari('a:1')]: { sure } } };
    const satirlar = M.satirlariCikar({ dok, sonuc, katman });
    expect(satirlar[0].sure).toEqual(sure);
    expect(satirlar[1].sure).toBeNull();
    expect(M.satirlariCikar({ dok, sonuc })[0].sure).toBeNull(); // katman yok: eski davranış
    const tablo = M.dagilimKur(satirlar);
    const b = tablo.find((t: { durum: string; yas: string; mevki: string }) => t.durum === 'b-kurali' && t.yas === '21-23' && t.mevki === 'Tümü');
    expect(b.n).toBe(2);
    expect(b.recVar).toBe(1);
    expect(b.recYok).toBe(1);
    expect(b.sureVar).toBe(1);
    expect(b.paArtan).toBe(1); // yalnız `sure`si olan oyuncunun PA'sı artar
  });
});
