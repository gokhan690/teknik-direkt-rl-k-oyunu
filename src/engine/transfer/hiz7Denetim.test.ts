import { describe, expect, it } from 'vitest';
import { newWorldGame, play } from '../testkit';
import { buyPrefilterAudit } from './ai';

/**
 * Hız turu 7: `aiBuy` aday taramasında ucuz ön eleme. Denetim açıkken her aday hem eski sırayla (ön elemesiz) hem yeni sırayla
 * değerlendirilir; en iyi aday, puanı, bedeli ve aday listesi aynı olmalıdır (aksi hâlde hata fırlatılır). Ret veren adayların
 * sayısı da sayılır: ön eleme gerçekten işe yarayan adayları yakalıyor, yani kural hiç tetiklenmeyen ölü kod değil.
 */
describe('hız turu 7: alım adayı ön elemesi', () => {
  it('çok ülkeli dünyada 400 gün boyunca eski yolla aynı sonuç; elenen aday gerçekten ret alır', () => {
    const g = newWorldGame('on-eleme-tohum', 0, [0, 1, 2], [0]);
    buyPrefilterAudit.on = true;
    buyPrefilterAudit.checked = 0;
    buyPrefilterAudit.rejected = 0;
    buyPrefilterAudit.byRule = [0, 0];
    try {
      play(g, 400);
      expect(buyPrefilterAudit.checked).toBeGreaterThan(500);
      expect(buyPrefilterAudit.rejected).toBeGreaterThan(300);
      // Her kural gerçekten tetiklenir (ve denetimden geçer).
      expect(buyPrefilterAudit.byRule[0]).toBeGreaterThan(100);
      expect(buyPrefilterAudit.byRule[1]).toBeGreaterThan(5);
    } finally {
      buyPrefilterAudit.on = false;
    }
    // 400 günlük denetimli koşu tek başına ~20 s sürer; yüklü makinede (paralel test dosyaları) varsayılan 30 s yetmez.
  }, 180_000);

  it('denetim kapalıyken sayaç artmaz', () => {
    const g = newWorldGame('on-eleme-tohum-2', 0, [0], [0]);
    buyPrefilterAudit.checked = 0;
    play(g, 20);
    expect(buyPrefilterAudit.checked).toBe(0);
  });
});
