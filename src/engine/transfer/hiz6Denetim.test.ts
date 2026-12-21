import { describe, expect, it } from 'vitest';
import { newWorldGame, play } from '../testkit';
import { radarAudit } from './ai';

/** Hız turu 6: yıldız radarı kısa listesi (günler arası kalıcı; bellekten gelen her liste baştan taramayla karşılaştırılır). */
describe('hız turu 6: yıldız radarı', () => {
  it('çok ülkeli dünyada 120 gün boyunca baştan taramayla aynı liste; kısa liste gerçekten kullanılır', () => {
    const g = newWorldGame('radar-tohum', 0, [0, 1, 2], [0]);
    expect(g.players.length).toBeGreaterThan(1200);
    radarAudit.on = true;
    radarAudit.hits = 0;
    radarAudit.short = 0;
    try {
      play(g, 120);
      expect(radarAudit.hits).toBeGreaterThan(20);
      expect(radarAudit.short).toBeGreaterThan(20);
    } finally {
      radarAudit.on = false;
    }
  });
});
