/** Oyuncunun kendi piyasa payı, liglerin piyasa payı ve transferden sonra kademeli geçiş (`player/value.ts`). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { exp, ln } from '../core/detMath';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { OUTER_ALL, withOuter } from '../datapack/outer';
import { P } from '../model/attrs';
import type { Player, PlayerDeal } from '../model/state';
import { createPlayer } from './generate';
import {
  BREAKDOWN_KEYS, leagueMarketLn, marketValue, rawOf, setWorth, valueBreakdown, valueParts, type MarketContext,
} from './value';

const TODAY = fromYmd(2026, 7, 1);
const VM = BALANCE.valueModel;
const LM = VM.leagueMarket;
/** Üç kulüp: 0 pahalı lig, 1 ucuz lig, 2 pahalı lig (başka kulüp). */
const SHARE = [ln(1.45), ln(0.2), ln(1.45)];
const CTX: MarketContext = { played: [0], total: [34], heat: [], season: 2026, leagueOf: (c) => SHARE[Number(c)] };
const FLAT: MarketContext = { ...CTX, leagueOf: () => 0 };

function make(age: number, ca: number, club: number | null = 0): Player {
  const p = createPlayer(deriveRng(`pay-${age}-${ca}`, 'test'), { id: 1, first: 'Aa', last: 'Bb', nation: 0, pos: P.MC, age, ca, pa: ca + 10, today: TODAY });
  return { ...p, clubId: club, deals: [] };
}
const deal = (day: number, from: number | null, to: number | null, kind: PlayerDeal['kind'] = 'transfer'): PlayerDeal =>
  ({ day, from, to, fee: 0, kind, value: 0 }) as PlayerDeal;
const ratio = (p: Player, day = TODAY): number => marketValue(p, day, CTX) / marketValue(p, day, FLAT);

describe('oyuncunun kendi piyasa payı (`worth`)', () => {
  it('yazılınca piyasa değeri tam verilen değer olur (yuvarlama payı içinde); pahalıda da ucuzda da', () => {
    for (const [age, ca] of [[19, 110], [24, 140], [28, 155], [34, 137], [22, 95]] as const) {
      for (const value of [100_000, 1_500_000, 12_000_000, 45_000_000, 140_000_000, 250_000_000]) {
        const p = make(age, ca);
        setWorth(p, value, TODAY, CTX);
        expect(Math.abs(marketValue(p, TODAY, CTX) - value) / value, `${age}/${ca}/${value}`).toBeLessThanOrEqual(0.03);
        expect(p.worth![1]).toBe(p.ca);
        // İkinci kez yazmak ilk payın üstüne binmez.
        const first = [...p.worth!];
        setWorth(p, value, TODAY, CTX);
        expect(p.worth).toEqual(first);
      }
    }
  });

  it('kendiliğinden silinmez, güç düşünce de kalır; oyuncu güçlendikçe azalır ve `worthFade` sonunda biter', () => {
    const p = make(24, 120);
    setWorth(p, marketValue(p, TODAY, CTX) * 3, TODAY, CTX);
    const own = (q: Player, day = TODAY): number => valueBreakdown(q, day, CTX).ln[BREAKDOWN_KEYS.indexOf('own')]!;
    const full = own(p);
    expect(full).toBeGreaterThan(900);
    expect(own(p, TODAY + 700)).toBe(full);
    expect(own({ ...p, ca: 110 })).toBe(full);
    const half = own({ ...p, ca: p.ca + VM.worthFade / 2 });
    expect(half).toBeGreaterThan(full * 0.45);
    expect(half).toBeLessThan(full * 0.55);
    expect(own({ ...p, ca: p.ca + VM.worthFade })).toBe(0);
    expect(own({ ...p, ca: p.ca + VM.worthFade + 20 })).toBe(0);
    expect(own({ ...p, worth: undefined })).toBe(0);
  });

  it('ucuz başlayan oyuncu güçlendikçe değeri hiçbir adımda düşmez', () => {
    for (const k of [0.1, 0.3, 3]) {
      const p = make(24, 115);
      setWorth(p, marketValue(p, TODAY, CTX) * k, TODAY, CTX);
      let prev = 0;
      for (let ca = 115; ca <= 145; ca++) {
        const v = marketValue({ ...p, ca, pa: 150 }, TODAY, CTX);
        expect(v, `${k}/${ca}`).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });

  it('döküm ve bileşenler payla da değeri verir', () => {
    const p = make(27, 135);
    setWorth(p, 9_000_000, TODAY, CTX);
    const b = valueBreakdown(p, TODAY, CTX);
    expect(b.value).toBe(marketValue(p, TODAY, CTX));
    expect(Math.abs(b.ln.reduce((a, x) => a + x, 0) - Math.round(1000 * ln(b.value)))).toBeLessThanOrEqual(BREAKDOWN_KEYS.length);
    const parts = valueParts(p, TODAY, CTX);
    expect(parts.value).toBe(b.value);
  });

  it('`rawOf` doyumun tersidir', () => {
    expect(rawOf(1_000_000)).toBeGreaterThan(1_000_000);
    expect(rawOf(1_000_000)).toBeLessThan(1_010_000);
    expect(rawOf(200_000_000)).toBeGreaterThan(rawOf(150_000_000) * 1.5);
  });
});

describe('liglerin piyasa payı', () => {
  it('ülke ve kademe tablosu: alt kademe son satırı kullanır; ölçümü olmayan ülke 1, hafif ülke `light`', () => {
    expect(exp(leagueMarketLn('ENG', 1, false))).toBeCloseTo(LM.table.ENG[0]!, 9);
    expect(leagueMarketLn('ENG', 4, false)).toBe(leagueMarketLn('ENG', 2, false));
    expect(leagueMarketLn('ZZZ', 1, false)).toBe(0);
    expect(exp(leagueMarketLn('ZZZ', 1, true))).toBeCloseTo(LM.light, 9);
    for (const row of Object.values(LM.table)) for (const x of row) {
      expect(x).toBeGreaterThan(0.1);
      expect(x).toBeLessThan(2);
    }
  });

  it('güçleri düzey adımından geçmiş dünyanın kendi tablosu vardır: ikinci ligler güçlendiği için payları iner, küçük liglerinki artar', () => {
    const [K, L] = [LM, LM.levelled];
    expect(exp(leagueMarketLn('ENG', 2, false, true))).toBeCloseTo(L.table.ENG[1]!, 9);
    expect(exp(leagueMarketLn('ZZZ', 1, true, true))).toBeCloseTo(L.light, 9);
    expect(leagueMarketLn('ZZZ', 1, false, true)).toBe(0);
    expect(Object.keys(L.table).sort()).toEqual(Object.keys(K.table).sort());
    for (const [code, row] of Object.entries(L.table)) {
      const once = (K.table as Record<string, readonly number[]>)[code]!;
      expect(row, code).toHaveLength(once.length);
      if (row.length === 2) expect(row[1]!, code).toBeLessThan(once[1]!);
      expect(row.every((x) => x > 0.1 && x < 2), code).toBe(true);
    }
    // Avrupa dışı liglerin ve kıta kupası havuzunun güçleri pakete baştan bu ölçekte yazılmıştır, düzey adımından geçmezler: payları iki tabloda birebir aynıdır.
    const disKod = OUTER_ALL.map((n) => withOuter(OUTER_ALL).nations[n]!.code);
    expect(disKod).toHaveLength(13);
    for (const code of disKod) expect((L.table as Record<string, readonly number[]>)[code], code).toEqual((K.table as Record<string, readonly number[]>)[code]);
    const hafif = Object.entries(L.table).filter(([code, row]) => row.length === 1 && !disKod.includes(code));
    expect(hafif.length).toBeGreaterThanOrEqual(27);
    expect(hafif.filter(([code, row]) => row[0]! > (K.table as Record<string, readonly number[]>)[code]![0]!).length).toBeGreaterThan(hafif.length * 0.9);
  });

  it('kulüp değiştirmeyen oyuncu kendi liginin payını taşır; kiralık oyuncu sahibinin ligindedir', () => {
    expect(ratio(make(26, 120, 0))).toBeCloseTo(1.45, 1);
    expect(ratio(make(26, 120, 1))).toBeCloseTo(0.2, 1);
    const loaned = { ...make(26, 120, 1), loan: { from: 0, owner: null, until: TODAY + 100, share: 50, option: 0 } } as Player;
    expect(ratio(loaned)).toBeCloseTo(1.45, 1);
    // Sahibi yüklü dünyanın dışındaysa adıyla aranır; o da bilinmiyorsa oynadığı kulübün ligi sayılır.
    const named: MarketContext = { ...CTX, leagueOf: (c) => (c === 'Uzak SK' ? ln(1.45) : typeof c === 'string' ? undefined : SHARE[c]) };
    const at = (owner: string | null): number => {
      const p = { ...make(26, 120, 1), loan: { from: -1, owner, until: TODAY + 100, share: 50, option: 0 } } as Player;
      return marketValue(p, TODAY, named) / marketValue(p, TODAY, FLAT);
    };
    expect(at('Uzak SK')).toBeCloseTo(1.45, 1);
    expect(at('Bilinmeyen SK')).toBeCloseTo(0.2, 1);
    expect(at(null)).toBeCloseTo(0.2, 1);
  });

  it('transfer günü değer sıçramaz; pay yeni lige yıllar içinde yaklaşır, geri dönüş de kademelidir', () => {
    const p = { ...make(24, 130, 0), deals: [deal(TODAY, 1, 0)] };
    expect(ratio(p)).toBeCloseTo(0.2, 1);
    const at = [0, 90, 365, 730, 1460].map((d) => ln(ratio(p, TODAY + d)));
    for (let i = 1; i < at.length; i++) expect(at[i]!).toBeGreaterThan(at[i - 1]!);
    // Bir yılda farkın %40–50'si kapanır, dört yılda onda birinden azı kalır.
    const gap = SHARE[0]! - SHARE[1]!;
    expect((SHARE[0]! - at[2]!) / gap).toBeGreaterThan(0.5);
    expect((SHARE[0]! - at[2]!) / gap).toBeLessThan(0.6);
    expect((SHARE[0]! - at[4]!) / gap).toBeLessThan(0.12);
    // Aynı gün geri dönen oyuncunun payı değişmez.
    const back = { ...make(24, 130, 1), deals: [deal(TODAY, 1, 0), deal(TODAY, 0, 1)] };
    expect(ratio(back)).toBeCloseTo(0.2, 1);
    // Aynı düzeydeki lige geçiş payı değiştirmez; kiralık işlemi sayılmaz.
    expect(ratio({ ...make(24, 130, 2), deals: [deal(TODAY - 300, 0, 2)] })).toBeCloseTo(1.45, 1);
    expect(ratio({ ...make(24, 130, 0), deals: [deal(TODAY - 300, 1, 0, 'loan')] })).toBeCloseTo(1.45, 1);
  });

  it('serbest kalan oyuncu son payını korur; bağlamda lig bilgisi yoksa pay 1dir', () => {
    expect(ratio({ ...make(24, 130, null), deals: [deal(TODAY, 1, null, 'release')] })).toBeCloseTo(0.2, 1);
    const p = make(24, 130, 1);
    const none: MarketContext = { ...CTX, leagueOf: undefined };
    expect(marketValue(p, TODAY, none)).toBeGreaterThan(marketValue(p, TODAY, CTX) * 3);
  });
});
