import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ln } from '../core/detMath';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import type { Player } from '../model/state';
import type { PackSquadPlayer } from '../datapack/schema';
import { createPlayer } from './generate';
import { priorRecordOf } from './priorRecord';
import {
  ageCurve, BREAKDOWN_KEYS, marketValue, perceivedGrowthOf, valueBand, valueBreakdown, valueConfidence, youthShare, type MarketContext,
} from './value';

const TODAY = fromYmd(2026, 7, 1);
const VM = BALANCE.valueModel;
/** Bağlamın sezonu: 2026 yazı = 2025 sezonu bitti, yeni sezon (2026) başlıyor. */
const CTX: MarketContext = { played: [0], total: [34], heat: [], season: 2026 };

function make(pos: number, age: number, ca: number, pa = ca, seed = 'v8') {
  return createPlayer(deriveRng(`${seed}-${pos}-${age}-${ca}`, 'test'), { id: 1, first: 'Aa', last: 'Bb', nation: 0, pos, age, ca, pa, today: TODAY });
}

/** Düz üçlü kayıt: [sezon, dakika, maç] (en yeni önce). */
function withRec(p: Player, rec: number[] | undefined): Player {
  return { ...p, clubId: 0, rec, history: [], stats: { ...p.stats, apps: 0, mins: 0, rated: 0, ratingSum: 0 } };
}

describe('piyasa değeri V8: eksik veri sıfır dakika değildir', () => {
  it('kaydı olmayan oyuncu, "oynamadı" diye kayıtlı oyuncudan değerlidir (bilinmeyen ≠ sıfır)', () => {
    const base = make(P.MC, 27, 130);
    const unknown = marketValue(withRec(base, undefined), TODAY, CTX);
    const benched = marketValue(withRec(base, [2025, 0, 0, 2024, 0, 0, 2023, 0, 0]), TODAY, CTX);
    const regular = marketValue(withRec(base, [2025, 2900, 33, 2024, 2800, 32, 2023, 2700, 31]), TODAY, CTX);
    expect(unknown).toBeGreaterThan(benched);
    // Bilinmeyen, tarafsız orta değerdedir: düzenli oynayanla süresiz oynayan arasında.
    expect(unknown).toBeLessThanOrEqual(regular);
    expect(unknown).toBeGreaterThan(benched * 1.02);
  });

  it('atlanan yıl sıfır sayılmaz: iki sezonluk kayıt, ortadaki yılı 0 dakikayla dolduran kayıttan değerlidir', () => {
    const base = make(P.MC, 27, 130);
    const gap = marketValue(withRec(base, [2025, 2800, 32, 2023, 2800, 32]), TODAY, CTX);
    const zero = marketValue(withRec(base, [2025, 2800, 32, 2024, 0, 0, 2023, 2800, 32]), TODAY, CTX);
    expect(gap).toBeGreaterThan(zero);
  });

  it('güven (dakikaGuveni): bilinen sezon sayısıyla artar, yalnız maç sayısı bilinen kayıt dakikası bilinenden azdır', () => {
    const base = make(P.MC, 27, 130);
    const c = (rec: number[] | undefined) => valueConfidence(withRec(base, rec), TODAY, CTX);
    const none = c(undefined);
    const one = c([2025, 2800, 32]);
    const three = c([2025, 2800, 32, 2024, 2800, 32, 2023, 2800, 32]);
    const old = c([2023, 2800, 32]);
    const appsOnly = c([2025, -1, 32]);
    expect(none).toBe(0);
    expect(one).toBeGreaterThan(none);
    expect(three).toBeGreaterThan(one);
    expect(old).toBeLessThan(one);
    expect(appsOnly).toBeLessThan(one);
    for (const x of [none, one, three, old, appsOnly]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
    }
  });

  it('eski/eksik kayıt değeri akran ortalamasına çeker: tek eski sezonun uç dakikası düzenli kayıt kadar etkili olmaz', () => {
    const base = make(P.MC, 27, 130);
    // Dakika etkeni dökümden okunur: ekrana çıkan değer yuvarlak paradır, küçük farkı eşit gösterebilir.
    const minutes = (rec: number[] | undefined) => valueBreakdown(withRec(base, rec), TODAY, CTX).ln[BREAKDOWN_KEYS.indexOf('minutes')]!;
    const neutral = minutes(undefined);
    const oldBench = minutes([2023, 0, 0]);
    const freshBench = minutes([2025, 0, 0]);
    expect(Math.abs(oldBench - neutral)).toBeLessThan(Math.abs(freshBench - neutral));
  });
});

describe('piyasa değeri V8: gizli potansiyel okunmaz, gelişme beklentisi görünenden gelir', () => {
  it('PA değişince değer, aralık, algılanan gelişme ve güven aynı kalır', () => {
    for (const age of [17, 19, 21, 23, 29]) {
      for (const pos of [P.GK, P.DC, P.AMR, P.ST]) {
        const flat = withRec(make(pos, age, 110, 110, 'pa'), [2025, 900, 12]);
        const gem: Player = { ...flat, pa: 190 };
        expect(marketValue(gem, TODAY, CTX)).toBe(marketValue(flat, TODAY, CTX));
        expect(perceivedGrowthOf(gem, TODAY, CTX)).toBe(perceivedGrowthOf(flat, TODAY, CTX));
        expect(valueConfidence(gem, TODAY, CTX)).toBe(valueConfidence(flat, TODAY, CTX));
        expect(valueBand(gem, TODAY, CTX)).toEqual(valueBand(flat, TODAY, CTX));
        expect(valueBreakdown(gem, TODAY, CTX).ln).toEqual(valueBreakdown(flat, TODAY, CTX).ln);
      }
    }
  });

  it('29 yaşında algılanan gelişme sıfırdır; potansiyel bileşeni değere katkı vermez', () => {
    const p = withRec(make(P.AMR, 29, 133), [2023, 2000, 25]);
    expect(perceivedGrowthOf(p, TODAY, CTX)).toBe(0);
    const b = valueBreakdown(p, TODAY, CTX);
    expect(b.ln[BREAKDOWN_KEYS.indexOf('potential')]).toBe(0);
  });

  it('genç oyuncuda gelişme beklentisi yaşla azalır ve tavana yaklaşan CA ile daralır', () => {
    const g = (age: number, ca: number) => perceivedGrowthOf(make(P.MC, age, ca), TODAY, CTX);
    expect(g(18, 100)).toBeGreaterThan(g(21, 100));
    expect(g(21, 100)).toBeGreaterThan(g(24, 100));
    expect(g(19, 100)).toBeGreaterThan(g(19, 150));
  });
});

describe('piyasa değeri V8: mevkiye özel yaş eğrisi, her etken tek yerde', () => {
  it('kaleci ve stoper geç, kanat erken düşer; başlangıç yaşında eğri 1, sonra tekdüze azalır', () => {
    const at = (age: number) => [0, 1, 2, 3, 4, 5].map((g) => ageCurve(age, g));
    const c32 = at(32);
    expect(c32[0]).toBeGreaterThan(c32[1]!);
    expect(c32[1]).toBeGreaterThan(c32[3]!);
    expect(c32[3]).toBeGreaterThan(c32[4]!);
    for (let g = 0; g < 6; g++) {
      expect(ageCurve(VM.ageCurve.start[g]!, g)).toBe(1);
      let prev = 1;
      for (let a = 24; a <= 40; a += 0.5) {
        const x = ageCurve(a, g);
        expect(x).toBeLessThanOrEqual(prev);
        prev = x;
      }
    }
  });

  it('eğri yalnız düşüşü taşır: gençlik beklentisi yaş eğrisinde değil potansiyel bileşenindedir', () => {
    for (let g = 0; g < 6; g++) expect(ageCurve(19, g)).toBe(1);
    expect(youthShare(19)).toBe(1);
    expect(youthShare(24)).toBe(0);
    const young = valueBreakdown(withRec(make(P.MC, 19, 100), [2025, 1500, 20]), TODAY, CTX);
    expect(young.ln[BREAKDOWN_KEYS.indexOf('age')]).toBe(0);
    expect(young.ln[BREAKDOWN_KEYS.indexOf('potential')]).toBeGreaterThan(0);
  });

  it('döküm: € katkıları değeri verir, ln katkıları ln(değer)i verir; süre ve form farklı satırlardadır', () => {
    for (const [pos, age, ca] of [[P.AMR, 28, 133], [P.DC, 23, 126], [P.DC, 19, 118], [P.GK, 33, 120]] as const) {
      const p = withRec(make(pos, age, ca), [2025, 1500, 20, 2024, 2000, 26]);
      const b = valueBreakdown(p, TODAY, CTX);
      expect(b.value).toBe(marketValue(p, TODAY, CTX));
      expect(b.ln).toHaveLength(BREAKDOWN_KEYS.length);
      expect(b.eur).toHaveLength(BREAKDOWN_KEYS.length);
      const eurSum = b.eur.reduce((a, x) => a + x, 0);
      expect(Math.abs(eurSum - b.value)).toBeLessThanOrEqual(BREAKDOWN_KEYS.length);
      const lnSum = b.ln.reduce((a, x) => a + x, 0);
      expect(Math.abs(lnSum - Math.round(1000 * ln(b.value)))).toBeLessThanOrEqual(BREAKDOWN_KEYS.length);
    }
  });

  it('süre, yetişkinde doğrudan süre bileşenine, gençte potansiyel kanalına gider (iki kez cezalandırılmaz)', () => {
    const idx = (k: (typeof BREAKDOWN_KEYS)[number]) => BREAKDOWN_KEYS.indexOf(k);
    const adultBench = valueBreakdown(withRec(make(P.MC, 28, 120), [2025, 0, 0, 2024, 0, 0, 2023, 0, 0]), TODAY, CTX);
    const adultReg = valueBreakdown(withRec(make(P.MC, 28, 120), [2025, 2900, 33, 2024, 2900, 33, 2023, 2900, 33]), TODAY, CTX);
    expect(adultBench.ln[idx('minutes')]).toBeLessThan(adultReg.ln[idx('minutes')]!);
    expect(adultBench.ln[idx('potential')]).toBe(adultReg.ln[idx('potential')]);
    const kidBench = valueBreakdown(withRec(make(P.MC, 18, 110), [2025, 0, 0]), TODAY, CTX);
    const kidReg = valueBreakdown(withRec(make(P.MC, 18, 110), [2025, 2500, 30]), TODAY, CTX);
    expect(kidBench.ln[idx('minutes')]).toBe(kidReg.ln[idx('minutes')]);
    expect(kidBench.ln[idx('potential')]).toBeLessThan(kidReg.ln[idx('potential')]!);
  });
});

describe('oyun öncesi süre kaydı (priorRecordOf)', () => {
  const row = (season: number, comp: string, min: number | undefined, apps: number) => ({
    season, comp, src: 'x', date: '2026-01-01', conf: 2, ...(min === undefined ? {} : { min }), m: { apps },
  });
  const entry = (seasons: unknown[]): PackSquadPlayer => ({ first: 'Aa', last: 'Bb', pos: 'M', seasons }) as unknown as PackSquadPlayer;

  it('satırı olmayan sezon kayda girmez; kupa satırı lig kaydına karışmaz; sonraki sezon (2026) okunmaz', () => {
    const e = entry([row(2025, 'lig', 2700, 30), row(2025, 'kupa', 400, 5), row(2023, 'lig', 1200, 15), row(2026, 'lig', 90, 1)]);
    expect(priorRecordOf(e, 2026)).toEqual([2025, 2700, 30, 2023, 1200, 15]);
  });

  it('dakikası olmayan satır bilinmiyor (−1) olur, dakikaya çevrilmez; 0 maç doğrulanmış sıfırdır; hiç satır yoksa alan yazılmaz', () => {
    expect(priorRecordOf(entry([row(2025, 'lig', undefined, 20)]), 2026)).toEqual([2025, -1, 20]);
    expect(priorRecordOf(entry([row(2025, 'lig', undefined, 0)]), 2026)).toEqual([2025, 0, 0]);
    expect(priorRecordOf(entry([]), 2026)).toBeUndefined();
    expect(priorRecordOf(entry([row(2026, 'lig', 90, 1)]), 2026)).toBeUndefined();
  });
});
