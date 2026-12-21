/**
 * V8 değer araçları: `dakikaGuveni` motorla aynı sayıdır; atlanan yıl sıfır dakika sayılmaz; önce/sonra (V7/V8) sütunları ve V8 dökümü ayrıştırılır.
 * Sentetik veri; gerçek ad ve API verisi yok.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/engine/balance';
import { fromYmd } from '../../src/engine/core/gameDate';
import { deriveRng } from '../../src/engine/core/rng';
import { P } from '../../src/engine/model/attrs';
import { createPlayer } from '../../src/engine/player/generate';
import { valueConfidence, type MarketContext } from '../../src/engine/player/value';
import { yukle } from './araclar';

const TODAY = fromYmd(2026, 7, 1);
const CTX: MarketContext = { played: [0], total: [34], heat: [], season: 2026 };
const oyuncu = (rec: number[] | undefined) => ({ ...createPlayer(deriveRng('dg', 'test'), { id: 1, first: 'Aa', last: 'Bb', nation: 0, pos: P.MC, age: 27, ca: 120, pa: 120, today: TODAY }), clubId: 0, rec });
const satir = (sezon: number, min: number | undefined) => ({ sezon, tur: 'lig', ham: { min } });

describe('dakikaGuveni: araç = motor', () => {
  it('katsayılar motorla aynıdır (balance.valueModel.confidence)', async () => {
    const R = await yukle('reyting');
    expect(R.DAKIKA_GUVENI.sezon).toEqual(BALANCE.valueModel.confidence.season.slice(0, 3));
    expect(R.DAKIKA_GUVENI.maca).toBe(BALANCE.valueModel.confidence.apps);
  });

  it('aynı sezon kümesi için araç güveni, motorun valueConfidence değerine eşittir (kariyer başı)', async () => {
    const R = await yukle('reyting');
    const durumlar: [number[], number[] | undefined][] = [
      [[], undefined],
      [[2025], [2025, 2800, 32]],
      [[2023], [2023, 683, 12]],
      [[2025, 2024, 2023], [2025, 2800, 32, 2024, 2000, 25, 2023, 1500, 20]],
      [[2025, 2023], [2025, 2800, 32, 2023, 683, 12]],
    ];
    for (const [yillar, rec] of durumlar) {
      const arac = R.dakikaGuveniHesapla(yillar.map((y) => satir(y, 1000)), 2026).deger;
      expect(arac).toBeCloseTo(valueConfidence(oyuncu(rec), TODAY, CTX), 2);
    }
  });

  it('yalnız maç sayısı bilinen sezon yarım kanıttır; satırı olmayan yıl "eksik" listelenir, sıfır dakika sayılmaz', async () => {
    const R = await yukle('reyting');
    const tam = R.dakikaGuveniHesapla([satir(2025, 2000)], 2026);
    const maca = R.dakikaGuveniHesapla([satir(2025, undefined)], 2026);
    expect(maca.deger).toBeLessThan(tam.deger);
    expect(maca.deger).toBeGreaterThan(0);
    const bosluk = R.dakikaGuveniHesapla([satir(2025, 2000), satir(2023, 2000)], 2026);
    expect(bosluk.eksik).toEqual([2024]);
    // Atlanan yıl güveni düşürür ama dakikayı sıfırlamaz: üç sezon tam kaydın güveni, boşluklu kayıttan yüksektir.
    expect(R.dakikaGuveniHesapla([2025, 2024, 2023].map((y) => satir(y, 2000)), 2026).deger).toBeGreaterThan(bosluk.deger);
    // Kariyer sonrası sezon (2026) ve kupa satırı güveni etkilemez.
    expect(R.dakikaGuveniHesapla([satir(2026, 900), { sezon: 2025, tur: 'kupa', ham: { min: 500 } }], 2026)).toEqual({ deger: 0, eksik: [2025, 2024, 2023] });
  });
});

describe('V7/V8 önce-sonra ve ayrıştırma', () => {
  const esit = { gridDelta: [-1, 1], valueBreakdownKeys: ['base', 'age', 'potential', 'minutes'] };
  const g = { gridV: [90, 100, 112], gridV7: [95, 110, 125], gridW: [1, 1, 1], wage: 5, wageKaynak: 'tahmin', vBreak: { ln: [16000, -100, 700, -20], eur: [1, 2, 3, 4], guven: 0.35, gelisme: 3.2 } };

  it('tahmin hem V8 hem V7 önce/sonra değerini ve güveni taşır; motor değeri `deger.once/sonra` kalır', async () => {
    const D = await yukle('deger-tahmin');
    const t = D.degerMaasTahmini(g, 121, esit, 120);
    expect(t.deger).toMatchObject({ once: 100, sonra: 112, v7Once: 110, v7Sonra: 125, v8Once: 100, v8Sonra: 112, dakikaGuveni: 0.35 });
    // V7 dökümü olmayan eski döküm de çalışır.
    const eski = D.degerMaasTahmini({ ...g, gridV7: undefined, vBreak: undefined }, 121, esit, 120);
    expect(eski.deger.v7Once).toBeNull();
    expect(eski.deger.dakikaGuveni).toBeNull();
  });

  it('denetim, V8 bileşenlerini adıyla ayırır; "development" kalemi büyüme olarak sunulmaz', async () => {
    const D = await yukle('deger-denetim');
    const a = D.degerAyrisimi(g, esit, 120, 121);
    expect(a.v8Ln).toEqual({ base: 16000, age: -100, potential: 700, minutes: -20 });
    expect(a.degerV7Once).toBe(110);
    expect(a.dakikaGuveni).toBe(0.35);
    expect(a.algilananGelisme).toBe(3.2);
  });
});
