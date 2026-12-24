import { describe, expect, it } from 'vitest';
import { newGame, play } from '../testkit';
import { availability, marketContext, marketValue, trackRecord, valueParts } from './value';

/** Hız turu 5: değerlemede nesne kurmayan yollar eski (dizi kuran) hesapla aynı sonucu verir. */
describe('değerleme: nesnesiz yollar', () => {
  it('availability: kulüp dönemi kaydı olmayan oyuncuda [-∞,∞) sayımı, açık dönem listesi ile aynı; marketValue valueParts ile uyumlu', () => {
    const g = newGame('hiz5-deger', 6);
    play(g, 120);
    const ctx = marketContext(g);
    let counted = 0;
    let moved = 0;
    for (let i = 0; i < g.players.length; i += 3) {
      const p = g.players[i]!;
      expect(marketValue(p, g.today, ctx)).toBe(valueParts(p, g.today, ctx).value);
      const t = trackRecord(p, ctx);
      const t2 = trackRecord(p, ctx);
      expect(t).toEqual(t2);
      // Sezon içinde kulüp değiştiren ya da sonradan imzalayan oyuncunun dönem kaydı vardır: onun sayımı yalnız kulüpte bulunduğu
      // günleridir, [-∞,∞) başvurusu ona uymaz (serbest oyuncular sezon içinde de imzalar; önceden örneğe hiç düşmüyordu).
      if (ctx.stints?.has(p.id)) {
        moved++;
        continue;
      }
      const fast = availability(p, ctx);
      // Başvuru: oyuncu dönemi açıkça [{ club, from: -∞ }] listesi olarak verilir (eski yol).
      const explicit = new Map([[p.id, [{ club: p.clubId, from: -Infinity }]]]);
      const slow = availability(p, { ...ctx, stints: explicit });
      expect(fast).toEqual(slow);
      counted++;
    }
    expect(counted).toBeGreaterThan(100);
    // Dönem kaydı olanlar örneğin küçük bir bölümüdür: süzgeç testi boşaltmaz.
    expect(moved).toBeLessThan(counted / 4);
  });
});
