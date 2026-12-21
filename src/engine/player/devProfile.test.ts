import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { durabilityOf, legacyDev, observedGrowth, reachOf, rollDev, spurtOf, timingOf } from './devProfile';

const PR = BALANCE.develop.profile;

describe('gizli gelişim profili', () => {
  it('aynı akış = aynı profil; kodlama alanları sınırlar içinde', () => {
    for (let id = 0; id < 400; id++) {
      const dev = rollDev(deriveRng('profil', 'a', id));
      expect(rollDev(deriveRng('profil', 'a', id))).toBe(dev);
      expect(timingOf(dev)).toBeGreaterThanOrEqual(-2);
      expect(timingOf(dev)).toBeLessThanOrEqual(3);
      expect(reachOf(dev)).toBeGreaterThanOrEqual(PR.reachMin);
      expect(reachOf(dev)).toBeLessThanOrEqual(PR.reachMin + 31 * PR.reachStep + 1e-9);
      expect(Number.isInteger(dev)).toBe(true);
    }
  });

  it('dağılım: çoğu normal, erken ve geç olgunlaşan ayrı oranda; ulaşma eğilimi ortalama 1 çevresinde ve geniş', () => {
    const counts = new Map<number, number>();
    let reach = 0;
    const reaches: number[] = [];
    const n = 4000;
    for (let id = 0; id < n; id++) {
      const dev = rollDev(deriveRng('profil', 'b', id));
      counts.set(timingOf(dev), (counts.get(timingOf(dev)) ?? 0) + 1);
      reach += reachOf(dev);
      reaches.push(reachOf(dev));
    }
    const share = (t: number) => (counts.get(t) ?? 0) / n;
    expect(share(0)).toBeGreaterThan(0.4);
    expect(share(0)).toBeLessThan(0.65);
    expect(share(-2) + share(-1)).toBeGreaterThan(0.2);
    expect(share(1) + share(2) + share(3)).toBeGreaterThan(0.2);
    expect(reach / n).toBeGreaterThan(PR.reachMean - 0.07);
    expect(reach / n).toBeLessThan(PR.reachMean + 0.07);
    reaches.sort((a, b) => a - b);
    expect(reaches[Math.floor(n * 0.1)]!).toBeLessThan(0.65);
    expect(reaches[Math.floor(n * 0.9)]!).toBeGreaterThan(1.4);
  });

  it('eski kayıt varsayılanı (kimlikten) sabit ve yaklaşık aynı dağılımda', () => {
    expect(legacyDev(77)).toBe(legacyDev(77));
    let reach = 0;
    let early = 0;
    let late = 0;
    const n = 4000;
    for (let id = 1; id <= n; id++) {
      const dev = legacyDev(id);
      reach += reachOf(dev);
      if (timingOf(dev) < 0) early++;
      if (timingOf(dev) > 0) late++;
    }
    expect(reach / n).toBeGreaterThan(PR.reachMean - 0.07);
    expect(reach / n).toBeLessThan(PR.reachMean + 0.07);
    expect(early / n).toBeGreaterThan(0.2);
    expect(late / n).toBeGreaterThan(0.2);
  });

  it('yıllık sıçrama ve dayanıklılık aralıkta, yıldan yıla değişir ve ortalama 1 civarında', () => {
    const dev = rollDev(deriveRng('profil', 'c', 1));
    const years = new Set<number>();
    for (let y = 0; y < 30; y++) {
      const s = spurtOf(dev, y);
      expect(s).toBeGreaterThanOrEqual(PR.spurt[0]!);
      expect(s).toBeLessThanOrEqual(PR.spurt[1]!);
      years.add(Math.round(s * 1000));
    }
    expect(years.size).toBeGreaterThan(20);
    let sum = 0;
    for (let id = 0; id < 2000; id++) sum += spurtOf(rollDev(deriveRng('profil', 'd', id)), 7);
    expect(sum / 2000).toBeGreaterThan(0.95);
    expect(sum / 2000).toBeLessThan(1.05);
    expect(durabilityOf(dev)).toBeGreaterThanOrEqual(PR.durability[0]!);
    expect(durabilityOf(dev)).toBeLessThanOrEqual(PR.durability[1]!);
  });

  it('gözlenebilir eğilim: yoksa 0; değer ×10 tam sayıdan puana çevrilir', () => {
    expect(observedGrowth(undefined)).toBe(0);
    expect(observedGrowth(55)).toBe(5.5);
  });
});
