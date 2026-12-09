import { describe, expect, it } from 'vitest';
import { poisson } from './dist';
import { deriveRng } from './rng';

describe('poisson', () => {
  it('ortalaması beklenen değere yakındır, aynı akış aynı sayıları verir', () => {
    for (const mean of [0.4, 1.3, 2.6]) {
      const rng = deriveRng('dagilim', 'poisson', mean * 10);
      let sum = 0;
      let zero = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) {
        const k = poisson(rng, mean);
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThanOrEqual(9);
        sum += k;
        if (k === 0) zero++;
      }
      expect(Math.abs(sum / n - mean)).toBeLessThan(0.05);
      expect(zero).toBeGreaterThan(0);
    }
    const a = deriveRng('dagilim', 'tekrar');
    const b = deriveRng('dagilim', 'tekrar');
    expect(Array.from({ length: 20 }, () => poisson(a, 1.5))).toEqual(Array.from({ length: 20 }, () => poisson(b, 1.5)));
  });
});
