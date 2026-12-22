import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { H } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { coolHeat, executeTransfer, feedHeat } from '../transfer/market';
import { groupOf } from './groups';
import { BREAKDOWN_KEYS, comparableHeat, injuryFactor, marketContext, marketValue, valueBreakdown } from './value';

const E = BALANCE.economy;
const P = BALANCE.transfer.pricing;

function sell(g: GameState, p: Player, toId: number, ratio: number): void {
  const fee = Math.round(p.value * ratio);
  const to = g.clubs[toId]!;
  to.fin.balance += fee * 2;
  to.fin.transferBudget += fee * 2;
  executeTransfer(g, p, to, cashDeal(fee), standardTerms(g, p, to, 3));
}

describe('piyasa değeri: emsal, geniş grup ve görünen sakatlık (V4 B4)', () => {
  it('tek uç transfer ligi sürüklemez: forvet grubunda değer %1 altı oynar, öbür mevkiler hiç oynamaz', () => {
    const g = newGame('emsal-uc', 0);
    const ctx0 = marketContext(g);
    const watched = g.players.filter((p) => p.clubId !== null && p.clubId > 2 && !p.loan).slice(0, 120);
    const before = watched.map((p) => marketValue(p, g.today, ctx0));
    const star = g.players.find((p) => p.clubId === 1 && groupOf(p) === 5 && !p.loan)!;
    // Değerinin on katına satış: oran kırpılır, adım sınırlı, tek emsal grubu geniş gruba (nötr) yaklaşır.
    sell(g, star, 2, 10);
    const ctx1 = marketContext(g);
    expect(ctx1.heat[5]!).toBeGreaterThan(1);
    expect(ctx1.heat[5]!).toBeLessThan(1 + (E.heatAlpha * (P.heatClip[1]! - 1)) / (1 + P.heatShrink) + 1e-9);
    watched.forEach((p, i) => {
      if (p.id === star.id) return;
      const after = marketValue(p, g.today, ctx1);
      if (groupOf(p) === 5) {
        // Yuvarlanmamış ölçüm: değer para adımına yuvarlanır (1 M'un hemen üstünde adım 50 bin, yani %5'e kadar); oynama
        // yuvarlanmış değerden değil, talep payından (ln × 1000) okunur. Talep dışındaki bileşenler hiç oynamaz
        // (`saturation` yuvarlamayı da taşır).
        const b = valueBreakdown(p, g.today, ctx0).ln;
        const a = valueBreakdown(p, g.today, ctx1).ln;
        BREAKDOWN_KEYS.forEach((key, k) => {
          // %2,6 sınırı: 1000 × ln(1,026) = 25,7 (paylar tam sayı).
          if (key === 'demand') expect(Math.abs(a[k]! - b[k]!)).toBeLessThanOrEqual(25);
          else if (key !== 'saturation') expect(a[k], key).toBe(b[k]);
        });
      } else expect(after).toBe(before[i]);
    });
  });

  it('az emsalli grup geniş gruba yaklaşır, çok emsalli grup kendi çarpanını taşır; emsal sayısı söner', () => {
    const heat = [1, 1.2, 1, 1, 1, 1];
    expect(comparableHeat(heat, [0, 0, 0, 0, 0, 0])[1]).toBe(1);
    expect(comparableHeat(heat, [0, P.heatShrink, 0, 0, 0, 0])[1]).toBeCloseTo(1.1, 9);
    expect(comparableHeat(heat, [0, 600, 0, 0, 0, 0])[1]).toBeGreaterThan(1.19);
    // Emsal sayısı bilinmeyen (eski) kayıtta çarpan aynen kullanılır.
    expect(comparableHeat(heat, undefined)).toEqual(heat);
    const g = newGame('emsal-say', 0);
    const p = g.players.find((x) => x.clubId === 3 && groupOf(x) === 2)!;
    for (let i = 0; i < 5; i++) feedHeat(g, p, p.value);
    expect(g.transfers.heatN![2]).toBe(5);
    for (let w = 0; w < 20; w++) coolHeat(g);
    expect(g.transfers.heatN![2]!).toBeLessThan(2.5);
  });

  it('süren uzun sakatlık ve yakın dönüş değeri düşürür; gizli sakatlık yatkınlığı değeri değiştirmez', () => {
    const g = newGame('emsal-sakat', 0);
    const p = g.players.find((x) => x.clubId === 4 && x.injury === null && !x.loan)!;
    p.back = 0;
    const healthy = marketValue(p, g.today);
    p.hidden[H.injuryProne] = 20;
    expect(marketValue(p, g.today)).toBe(healthy);
    p.injury = { kind: 0, until: g.today + P.injuryDays * 2 };
    expect(injuryFactor(p, g.today)).toBeCloseTo(1 - P.injuryMax, 9);
    expect(marketValue(p, g.today)).toBeLessThan(healthy * (1 - P.injuryMax * 0.8));
    p.injury = { kind: 0, until: g.today + 10 };
    const short = marketValue(p, g.today);
    expect(short).toBeLessThan(healthy);
    expect(short).toBeGreaterThan(healthy * 0.95);
    p.injury = null;
    p.back = g.today - 5;
    expect(injuryFactor(p, g.today)).toBeCloseTo(1 - P.injuryBackCut, 9);
    p.back = g.today - P.injuryBack - 1;
    expect(injuryFactor(p, g.today)).toBe(1);
  });
});
