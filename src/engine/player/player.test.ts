import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { A, ATTR_COUNT, ATTR_MAX, ATTR_MIN, P, POS_COUNT, POS_NATURAL } from '../model/attrs';
import { developPlayer, retirementChance } from './develop';
import { createPlayer, generateAttrs } from './generate';
import { INJURIES, injuryDays, pickInjuryKind } from './injury';
import { bestPosition, computeCa, familiarity, naturalPositions, positionRating, ratingAt } from './rating';
import { marketValue, roundMoney, wageDemand } from './value';

const TODAY = fromYmd(2026, 7, 1);
const rngOf = (text: string) => deriveRng(text, 'test');

function make(pos: number, age: number, ca: number, pa = ca, seed = 'p') {
  return createPlayer(rngOf(`${seed}-${pos}-${age}-${ca}`), { id: 1, first: 'A', last: 'B', nation: 0, pos, age, ca, pa, today: TODAY });
}

describe('mevki puanı', () => {
  it('bütün özellikler aynıysa puan o değerdir', () => {
    const attrs = new Array<number>(ATTR_COUNT).fill(120);
    for (let pos = 0; pos < POS_COUNT; pos++) expect(positionRating(attrs, pos)).toBeCloseTo(120, 6);
  });

  it('yatkınlık düştükçe etkin puan düşer, doğal mevkide tamdır', () => {
    expect(familiarity(POS_NATURAL)).toBeGreaterThan(0.95);
    expect(familiarity(20)).toBe(1);
    expect(familiarity(0)).toBeCloseTo(BALANCE.player.familiarityFloor, 6);
    expect(familiarity(10)).toBeGreaterThan(familiarity(5));
    const p = make(P.ST, 25, 120);
    expect(ratingAt(p.attrs, p.pos, P.ST)).toBeGreaterThan(ratingAt(p.attrs, p.pos, P.DC));
  });

  it('üretilen oyuncunun en iyi mevkisi doğal mevkisidir ve CA hedefe yakındır', () => {
    for (let pos = 0; pos < POS_COUNT; pos++) {
      const p = make(pos, 25, 110);
      expect(naturalPositions(p.pos)).toContain(pos);
      expect(p.pos[bestPosition(p.attrs, p.pos)]!).toBeGreaterThanOrEqual(POS_NATURAL);
      expect(Math.abs(p.ca - 110)).toBeLessThanOrEqual(3);
      expect(p.ca).toBe(computeCa(p.attrs, p.pos));
    }
  });
});

describe('oyuncu üretimi', () => {
  it('özellikler sınırlar içinde ve tam sayıdır; aynı tohum aynı oyuncuyu verir', () => {
    const a = make(P.MC, 22, 95, 130);
    const b = make(P.MC, 22, 95, 130);
    expect(a).toEqual(b);
    for (const v of a.attrs) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(ATTR_MIN);
      expect(v).toBeLessThanOrEqual(ATTR_MAX);
    }
    expect(a.pa).toBeGreaterThanOrEqual(a.ca);
    expect(a.hidden).toHaveLength(8);
  });

  it('yaş, doğum gününden bağımsız olarak istenen değerdir', () => {
    for (let age = 16; age <= 36; age += 4) {
      const p = make(P.DC, age, 100, 100, `yas${age}`);
      const born = p.birth;
      expect(TODAY - born).toBeGreaterThanOrEqual(age * 365);
      expect(TODAY - born).toBeLessThan((age + 1) * 366);
    }
  });

  it('kaleci kaleci özelliklerinde, forvet bitiricilikte güçlüdür', () => {
    const gk = generateAttrs(rngOf('gk'), P.GK, 120);
    const st = generateAttrs(rngOf('st'), P.ST, 120);
    expect(gk[A.reflexes]!).toBeGreaterThan(st[A.reflexes]!);
    expect(st[A.finishing]!).toBeGreaterThan(gk[A.finishing]!);
  });
});

describe('değer ve maaş', () => {
  it('roundMoney iki anlamlı basamağa yuvarlar', () => {
    expect(roundMoney(0)).toBe(0);
    expect(roundMoney(1234)).toBe(1250);
    expect(roundMoney(987654)).toBe(990000);
    expect(roundMoney(43)).toBe(43);
  });

  it('değer ve maaş yetenekle artar', () => {
    let lastValue = 0;
    let lastWage = 0;
    for (const ca of [70, 90, 110, 130, 150]) {
      const p = make(P.MC, 26, ca, ca, 'deger');
      const value = marketValue(p, TODAY);
      const wage = wageDemand(p, TODAY);
      expect(value).toBeGreaterThan(lastValue);
      expect(wage).toBeGreaterThan(lastWage);
      lastValue = value;
      lastWage = wage;
    }
  });

  it('yaşlı oyuncu daha ucuz, potansiyelli genç daha pahalıdır', () => {
    expect(marketValue(make(P.ST, 33, 120), TODAY)).toBeLessThan(marketValue(make(P.ST, 26, 120), TODAY));
    const flat = make(P.ST, 19, 100, 100, 'genc');
    const talent = { ...flat, pa: 150 };
    expect(marketValue(talent, TODAY)).toBeGreaterThan(marketValue(flat, TODAY));
  });
});

describe('gelişim', () => {
  it('genç oyuncu potansiyeline doğru gelişir, potansiyeli aşmaz', () => {
    const p = make(P.MC, 18, 80, 140, 'gelis');
    const rng = rngOf('gelisim');
    for (let week = 0; week < 52 * 4; week++) developPlayer(rng, p, TODAY + week * 7, 6);
    expect(p.ca).toBeGreaterThan(95);
    expect(p.ca).toBeLessThanOrEqual(p.pa);
    expect(p.ca).toBe(computeCa(p.attrs, p.pos));
  });

  it('yaşlı oyuncu geriler; önce fiziksel özellikler düşer', () => {
    const p = make(P.MC, 34, 120, 120, 'yasli');
    const before = [...p.attrs];
    const rng = rngOf('dusus');
    for (let week = 0; week < 52 * 2; week++) developPlayer(rng, p, TODAY + week * 7, 6);
    expect(p.ca).toBeLessThan(120);
    const drop = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i <= to; i++) sum += before[i]! - p.attrs[i]!;
      return sum / (to - from + 1);
    };
    expect(drop(A.pace, A.agility)).toBeGreaterThan(drop(A.decisions, A.aggression));
  });

  it('emeklilik olasılığı yaşla artar; kaleci daha geç bırakır', () => {
    expect(retirementChance(30, false)).toBe(0);
    expect(retirementChance(35, false)).toBeGreaterThan(retirementChance(33, false));
    expect(retirementChance(34, true)).toBeLessThan(retirementChance(34, false));
    expect(retirementChance(45, false)).toBe(1);
  });
});

describe('sakatlık', () => {
  it('tür ve süre tablo sınırları içindedir', () => {
    const rng = rngOf('sakat');
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const kind = pickInjuryKind(rng);
      seen.add(kind);
      const days = injuryDays(rng, kind);
      expect(days).toBeGreaterThanOrEqual(INJURIES[kind]!.min);
      expect(days).toBeLessThanOrEqual(INJURIES[kind]!.max);
    }
    expect(seen.size).toBeGreaterThan(5);
  });
});
