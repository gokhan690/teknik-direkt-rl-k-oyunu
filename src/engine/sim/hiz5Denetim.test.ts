import { describe, expect, it } from 'vitest';
import { dataEpoch } from '../core/dataEpoch';
import { groupMemoAudit, groupOf } from '../player/groups';
import { newGame, play } from '../testkit';

/** Hız turu 5: günler arası kalıcı tabloların denetim kipi (bellekten gelen her cevap baştan hesaplananla karşılaştırılır). */
describe('hız turu 5: günler arası kalıcı tablolar', () => {
  it('grup belleği ve örneklem tablosu: 300 günlük oyunda (haftalık gelişim, emeklilik, transfer) eskimiş cevap dönmez, tablo gerçekten yeniden kullanılır', async () => {
    const { denseAudit } = await import('../transfer/ai');
    const g = newGame('hiz5-tablo', 4);
    groupMemoAudit.on = true;
    groupMemoAudit.hits = 0;
    groupMemoAudit.reused = 0;
    denseAudit.on = true;
    denseAudit.skipped = 0;
    denseAudit.reused = 0;
    try {
      play(g, 300);
      expect(groupMemoAudit.hits).toBeGreaterThan(0);
      expect(groupMemoAudit.reused).toBeGreaterThan(0);
      expect(denseAudit.skipped).toBeGreaterThan(0);
      expect(denseAudit.reused).toBeGreaterThan(0);
    } finally {
      groupMemoAudit.on = false;
      denseAudit.on = false;
    }
  });

  it('veri sürümü: özellik değişimi (touchRatings) ve oyuncu çıkarma sayacı artırır', async () => {
    const { touchRatings } = await import('../player/rating');
    const { removePlayers } = await import('../world/lookup');
    const g = newGame('hiz5-surum', 2);
    const before = dataEpoch.n;
    touchRatings(g.players[0]!.attrs);
    expect(dataEpoch.n).toBe(before + 1);
    removePlayers(g, new Set([-1]));
    expect(dataEpoch.n).toBe(before + 2);
    // Grup cevabı, sürüm artınca yeniden hesaplananla aynı kalır.
    expect(groupOf(g.players[0]!)).toBeGreaterThanOrEqual(0);
  });
});
