import { describe, expect, it } from 'vitest';
import { ageOn, toYmd } from '../core/gameDate';
import { familiarity, familiarityFast, ratingAudit } from '../player/rating';
import { marketContext, marketValue, valueOf } from '../player/value';
import { newGame, play } from '../testkit';
import { xiMemoAudit } from '../transfer/readiness';

/** Hız turu önbelleklerinin denetim kipi: bellekten gelen her sonuç baştan hesaplananla karşılaştırılır. */
describe('hız önbellekleri: denetim kipi', () => {
  it('özellik/ilk 11 belleği: 220 günlük oyunda (transfer penceresi dahil) eskimiş sonuç dönmez', () => {
    const g = newGame('hiz-denetim', 3);
    ratingAudit.on = true;
    ratingAudit.skipped = 0;
    xiMemoAudit.on = true;
    xiMemoAudit.hits = 0;
    try {
      play(g, 220);
      expect(ratingAudit.skipped).toBeGreaterThan(0);
      expect(xiMemoAudit.hits).toBeGreaterThan(0);
    } finally {
      ratingAudit.on = false;
      xiMemoAudit.on = false;
    }
  });

  it('valueOf (yalnız oyuncunun kulübü için bağlam) tam bağlamlı hesapla aynı', () => {
    const g = newGame('hiz-deger', 5);
    play(g, 20);
    const ctx = marketContext(g);
    for (let i = 0; i < g.players.length; i += 7) {
      const p = g.players[i]!;
      expect(valueOf(g, p)).toBe(marketValue(p, g.today, ctx));
    }
  });

  it('ageOn tablosu doğrudan hesapla aynı (aralık dışı doğum günü dahil)', () => {
    const naive = (birth: number, today: number): number => {
      const b = toYmd(birth);
      const t = toYmd(today);
      let age = t.year - b.year;
      if (t.month < b.month || (t.month === b.month && t.day < b.day)) age--;
      return age;
    };
    const g = newGame('hiz-yas', 1);
    for (const today of [g.today, g.today + 200, g.today + 365 * 3 + 1]) {
      for (let i = 0; i < g.players.length; i += 5) {
        const p = g.players[i]!;
        expect(ageOn(p.birth, today)).toBe(naive(p.birth, today));
      }
    }
    for (const birth of [-60000, -50001, 49999, 70000]) expect(ageOn(birth, g.today)).toBe(naive(birth, g.today));
  });

  it('familiarityFast tablo değerlerinde ve tablo dışında familiarity ile aynı', () => {
    for (let v = 0; v <= 100; v++) expect(familiarityFast(v)).toBe(familiarity(v));
    for (const v of [-1, 100.5, 37.25, 250]) expect(familiarityFast(v)).toBe(familiarity(v));
  });
});

describe('hız turu 3 önbellekleri: denetim kipi', () => {
  it('satış belleği, kadro planı belleği, aile uzaklığı ve rakip talip sırası: 260 günlük oyunda eskimiş sonuç dönmez', async () => {
    const { sellMemoAudit, planMemoAudit, denseAudit } = await import('../transfer/ai');
    const { familyAudit } = await import('../career/shapeChoice');
    const g = newGame('hiz-denetim-3', 4);
    denseAudit.on = true;
    denseAudit.skipped = 0;
    sellMemoAudit.on = true;
    sellMemoAudit.checks = 0;
    planMemoAudit.on = true;
    planMemoAudit.hits = 0;
    familyAudit.on = true;
    familyAudit.hits = 0;
    try {
      play(g, 260);
      expect(sellMemoAudit.checks).toBeGreaterThan(0);
      expect(denseAudit.skipped).toBeGreaterThan(0);
      expect(planMemoAudit.hits).toBeGreaterThan(0);
      expect(familyAudit.hits).toBeGreaterThan(0);
    } finally {
      denseAudit.on = false;
      sellMemoAudit.on = false;
      planMemoAudit.on = false;
      familyAudit.on = false;
    }
  });

  it('aiWeeklyLoad kısa yolu termsCost(...).weeklyLoad ile aynı', async () => {
    const { aiWeeklyLoad, termsCost } = await import('../transfer/contractCost');
    const { standardTerms } = await import('../transfer/contract');
    const g = newGame('hiz-yuk', 2);
    play(g, 15);
    for (let i = 0; i < g.players.length; i += 11) {
      const p = g.players[i]!;
      const club = g.clubs[(i * 7) % g.clubs.length]!;
      for (const years of [1, 3, 5]) {
        expect(aiWeeklyLoad(g, p, club, years)).toBe(termsCost(g, p, standardTerms(g, p, club, years)).weeklyLoad);
      }
    }
  });
});
