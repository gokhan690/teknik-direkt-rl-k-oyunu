/**
 * Maaş / gelir ayrıştırmasının kendi denetimi (uzun koşuyla birlikte `npm run long` içinde çalışır; kısa sürer).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/engine/testkit';
import { wageBreakdown } from './wageBreakdown';

describe('maaş / gelir ayrıştırması', () => {
  it('gruplar tutarlı: ülkeler, kademeler ve gelir çeyrekleri ligin toplamını verir; kökenler ücret toplamını', () => {
    const g = newGame('ayristirma', 0);
    const { groups, memo } = wageBreakdown(g, null);
    const of = (k: string) => groups.find((x) => x.key === k)!;
    const league = of('league');
    expect(league.bill).toBeGreaterThan(0);
    const sum = (prefix: RegExp, field: 'bill' | 'income') => groups.filter((x) => prefix.test(x.key)).reduce((s, x) => s + x[field], 0);
    expect(sum(/^tier\d$/, 'bill')).toBe(league.bill);
    expect(sum(/^q\d$/, 'bill')).toBe(league.bill);
    expect(sum(/^q\d$/, 'income')).toBe(league.income);
    for (const x of groups) {
      expect(x.inherited + x.renewed + x.signed + x.youth).toBe(x.bill);
      expect(x.leavers).toBeNull();
      expect(x.wageGrowth).toBeNull();
    }
    // Kariyerin ilk günündeki sözleşmeler devreden sayılır.
    expect(league.inherited).toBe(league.bill);
    expect(league.fromStart).toBe(league.bill);

    // Bir oyuncu sözleşmesiz kalınca ertesi ölçümde ayrılan ücret olarak görünür.
    const p = g.players.find((x) => x.contract && x.loan === null && x.clubId !== null)!;
    const wage = p.contract!.wage * 52;
    p.contract = null;
    const next = wageBreakdown(g, memo).groups.find((x) => x.key === 'league')!;
    expect(next.leavers).toBe(wage);
    expect(next.billGrowth).toBeLessThan(0);
  });
});
