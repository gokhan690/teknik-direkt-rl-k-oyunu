import { describe, expect, it } from 'vitest';
import { deriveRng, Rng } from './rng';

describe('Rng', () => {
  it('dondurulmuş altın değerleri üretir (değişirse eski kayıtlar ve tohumlar bozulur)', () => {
    const rng = Rng.fromSeed('teknik-direktor');
    expect(Array.from({ length: 5 }, () => rng.u32())).toEqual([
      3960906647, 1823748382, 2269816238, 1667327893, 2010409270,
    ]);
    expect(rng.getState()).toEqual([3126864637, 197389278, 2241106699, 3524800978]);
    const derived = deriveRng('teknik-direktor', 'match', 42);
    expect(Array.from({ length: 3 }, () => derived.u32())).toEqual([970541622, 1494738926, 1429020940]);
  });

  it('aynı tohum aynı diziyi, farklı tohum farklı diziyi verir', () => {
    const a = Rng.fromSeed('x');
    const b = Rng.fromSeed('x');
    const c = Rng.fromSeed('y');
    const seqA = Array.from({ length: 50 }, () => a.u32());
    expect(Array.from({ length: 50 }, () => b.u32())).toEqual(seqA);
    expect(Array.from({ length: 50 }, () => c.u32())).not.toEqual(seqA);
  });

  it('durum kaydedilip yüklenince kaldığı yerden devam eder', () => {
    const a = Rng.fromSeed('devam');
    for (let i = 0; i < 17; i++) a.u32();
    const b = Rng.fromState(a.getState());
    expect(Array.from({ length: 20 }, () => b.float())).toEqual(Array.from({ length: 20 }, () => a.float()));
  });

  it('adlandırılmış akışlar birbirinden bağımsızdır', () => {
    const match1 = deriveRng('s', 'match', 1);
    const first = match1.u32();
    // Başka bir akıştan istediğimiz kadar sayı çekmek 'match 1' akışını etkilemez.
    const other = deriveRng('s', 'transfer', 1);
    for (let i = 0; i < 1000; i++) other.u32();
    expect(deriveRng('s', 'match', 1).u32()).toBe(first);
    expect(deriveRng('s', 'match', 2).u32()).not.toBe(first);
    expect(deriveRng('s', 'match1').u32()).not.toBe(first);
  });

  it('fork ana üreteci ilerletmez ve anahtara göre ayrışır', () => {
    const parent = Rng.fromSeed('ana');
    const before = parent.getState();
    const childA = parent.fork('a');
    const childB = parent.fork('b');
    expect(parent.getState()).toEqual(before);
    expect(childA.u32()).not.toBe(childB.u32());
    expect(parent.fork('a').u32()).toBe(Rng.fromState(before).fork('a').u32());
  });

  it('float [0,1) aralığında ve ortalaması 0,5 civarında', () => {
    const rng = Rng.fromSeed('float');
    let sum = 0;
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const x = rng.float();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      sum += x;
    }
    expect(sum / n).toBeCloseTo(0.5, 2);
  });

  it('int uçları dahil eder ve düzgün dağılır', () => {
    const rng = Rng.fromSeed('int');
    const counts = new Array<number>(6).fill(0);
    const n = 120_000;
    for (let i = 0; i < n; i++) counts[rng.int(1, 6) - 1]!++;
    for (const c of counts) expect(Math.abs(c - n / 6)).toBeLessThan(n * 0.01);
    expect(rng.int(5, 5)).toBe(5);
    expect(() => rng.int(3, 2)).toThrow(RangeError);
    expect(() => rng.int(0.5, 2)).toThrow(RangeError);
    for (let i = 0; i < 1000; i++) {
      const x = rng.int(-3, 3);
      expect(x).toBeGreaterThanOrEqual(-3);
      expect(x).toBeLessThanOrEqual(3);
    }
  });

  it('chance olasılığa uyar', () => {
    const rng = Rng.fromSeed('chance');
    let hits = 0;
    for (let i = 0; i < 100_000; i++) if (rng.chance(0.3)) hits++;
    expect(hits / 100_000).toBeCloseTo(0.3, 2);
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });

  it('shuffle bir permütasyon üretir ve deterministiktir', () => {
    const base = Array.from({ length: 30 }, (_, i) => i);
    const a = Rng.fromSeed('k').shuffle([...base]);
    const b = Rng.fromSeed('k').shuffle([...base]);
    expect(a).toEqual(b);
    expect(a).not.toEqual(base);
    expect([...a].sort((x, y) => x - y)).toEqual(base);
  });

  it('pick boş dizide hata verir', () => {
    const rng = Rng.fromSeed('pick');
    expect(() => rng.pick([])).toThrow(RangeError);
    expect(['a', 'b']).toContain(rng.pick(['a', 'b']));
  });

  it('weightedIndex ağırlıklara orantılıdır, sıfır ve negatif ağırlığı seçmez', () => {
    const rng = Rng.fromSeed('w');
    const counts = [0, 0, 0, 0];
    const n = 100_000;
    for (let i = 0; i < n; i++) counts[rng.weightedIndex([1, 0, 3, -5])]!++;
    expect(counts[1]).toBe(0);
    expect(counts[3]).toBe(0);
    expect(counts[0]! / n).toBeCloseTo(0.25, 2);
    expect(counts[2]! / n).toBeCloseTo(0.75, 2);
    expect(() => rng.weightedIndex([0, 0])).toThrow(RangeError);
  });

  it('normal istenen ortalama ve sapmaya yakındır', () => {
    const rng = Rng.fromSeed('n');
    const n = 100_000;
    let sum = 0;
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const x = rng.normal(10, 2);
      sum += x;
      sq += x * x;
    }
    const mean = sum / n;
    expect(mean).toBeCloseTo(10, 1);
    expect(Math.sqrt(sq / n - mean * mean)).toBeCloseTo(2, 1);
  });
});
