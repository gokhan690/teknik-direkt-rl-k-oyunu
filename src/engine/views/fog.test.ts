import { describe, expect, it } from 'vitest';
import { newGame } from '../testkit';
import { fogFor, knownOf } from './fog';

/** Bilgi sisi aralığı (V4 A2.4): gerçek değeri içerir, ölçeğin uçlarında da tek değere inmez. */
describe('bilgi sisi aralığı', () => {
  const g = newGame('sis');
  const strangers = g.players.filter((p) => p.clubId !== null && p.clubId !== g.user.clubId && knownOf(g, p) < 40).slice(0, 60);

  it('her değer için aralık gerçek değeri içerir ve genişliği, ölçek izin verdiği sürece, tam w kadardır', () => {
    expect(strangers.length).toBe(60);
    for (const p of strangers) {
      const fog = fogFor(g, p, 'test');
      expect(fog.width).toBeGreaterThan(0);
      for (let value = 1; value <= 20; value++) {
        const [lo, hi] = fog.range(value, fog.width, 1, 20);
        expect(lo).toBeLessThanOrEqual(value);
        expect(hi).toBeGreaterThanOrEqual(value);
        expect(hi - lo).toBe(Math.min(fog.width, 19));
      }
    }
  });

  it('ölçeğin en üst değeri (20) hiçbir oyuncuda [20, 20] olarak görünmez', () => {
    for (const p of strangers) {
      const fog = fogFor(g, p, 'attrs');
      const [lo, hi] = fog.range(20, fog.width, 1, 20);
      expect([lo, hi]).not.toEqual([20, 20]);
    }
  });

  it('kendi oyuncusu kesin bilinir', () => {
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    expect(fogFor(g, own, 'attrs').range(17, 0, 1, 20)).toEqual([17, 17]);
  });
});
