import { describe, expect, it } from 'vitest';
import { fromYmd, toYmd, weekdayOf } from '../core/gameDate';
import { Rng } from '../core/rng';
import { doubleRoundRobin, roundDays } from './schedule';

const teams = (n: number) => Array.from({ length: n }, (_, i) => i + 100);

describe('doubleRoundRobin', () => {
  it.each([4, 10, 18, 20])('%i takım: herkes herkesle iki kez, ev/deplasman dengeli', (n) => {
    const pairs = doubleRoundRobin(teams(n), Rng.fromSeed(`fikstur-${n}`));
    expect(pairs).toHaveLength(n * (n - 1));
    const seen = new Set<string>();
    for (const p of pairs) {
      expect(p.home).not.toBe(p.away);
      const key = `${p.home}-${p.away}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    for (const t of teams(n)) {
      const mine = pairs.filter((p) => p.home === t || p.away === t);
      expect(mine).toHaveLength((n - 1) * 2);
      expect(mine.filter((p) => p.home === t)).toHaveLength(n - 1);
      // Her turda tam bir maç.
      expect(new Set(mine.map((p) => p.round)).size).toBe((n - 1) * 2);
    }
  });

  it('18 takımda kimse art arda ikiden fazla iç saha veya deplasman maçı oynamaz', () => {
    const pairs = doubleRoundRobin(teams(18), Rng.fromSeed('seri'));
    let worst = 0;
    for (const t of teams(18)) {
      const venues = pairs
        .filter((p) => p.home === t || p.away === t)
        .sort((a, b) => a.round - b.round)
        .map((p) => p.home === t);
      let run = 1;
      for (let i = 1; i < venues.length; i++) {
        run = venues[i] === venues[i - 1] ? run + 1 : 1;
        worst = Math.max(worst, run);
      }
    }
    expect(worst).toBeLessThanOrEqual(2);
  });

  it('aynı tohum aynı fikstürü verir, tek sayıda takım reddedilir', () => {
    expect(doubleRoundRobin(teams(18), Rng.fromSeed('a'))).toEqual(doubleRoundRobin(teams(18), Rng.fromSeed('a')));
    expect(() => doubleRoundRobin(teams(5), Rng.fromSeed('a'))).toThrow();
  });
});

describe('roundDays', () => {
  it.each([[34, 5], [34, 6], [38, 5], [30, 6]])('%i tur, gün %i: artan, doğru günde, sezon içinde', (rounds, weekday) => {
    const days = roundDays(2026, weekday, rounds);
    expect(days).toHaveLength(rounds);
    for (let i = 0; i < days.length; i++) {
      expect(weekdayOf(days[i]!)).toBe(weekday);
      if (i > 0) expect(days[i]! - days[i - 1]!).toBeGreaterThanOrEqual(7);
    }
    expect(days[0]!).toBeGreaterThanOrEqual(fromYmd(2026, 8, 14));
    expect(days[rounds - 1]!).toBeLessThanOrEqual(fromYmd(2027, 5, 31));
  });

  it('34 turluk ligde devre arası vardır ve sezon mayısta biter', () => {
    const days = roundDays(2026, 5, 34);
    expect(days[17]! - days[16]!).toBeGreaterThanOrEqual(21);
    expect(toYmd(days[33]!).month).toBe(5);
  });
});
