import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { resolveStop } from '../testkit';

/** Kulüplerin sezondaki ilk resmî maç günü. */
function firstFixtureDays(g: GameState): Map<number, number> {
  const first = new Map<number, number>();
  for (const f of g.fixtures) {
    for (const club of [f.home, f.away]) if (club >= 0 && (first.get(club) ?? Infinity) > f.day) first.set(club, f.day);
  }
  return first;
}

describe('millî görevden dönen oyuncuların sezon öncesi dinlenmesi', () => {
  it('turnuva yazlarında (2028, 2030) izin ilk resmî maçtan en az iki hafta önce biter; oyuncu tam kondisyonla başlar', () => {
    // Yalnız Türkiye + arka planda Avrupa rakipleri: altı millî takımın oyuncuları da dünyadadır.
    const g = createGame({ seed: 'E2E-KUPA', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    const summers: { season: number; onLeave: number; late: number; gap: number; cond: number; still: number }[] = [];
    let season = g.season;
    let watch: number[] = [];
    let watchDay = -1;
    for (let guard = 0; guard < 366 * 4 + 80 && g.season <= 2030; guard++) {
      resolveStop(g, advance(g, { maxDays: 1 }).stop);
      if (watch.length > 0 && g.today >= watchDay) {
        // İlk resmî maçtan önceki gün: dönen oyuncuların kondisyonu ve hâlâ izinde olanlar.
        const back = g.players.filter((p) => watch.includes(p.id));
        const row = summers[summers.length - 1]!;
        row.cond = Math.min(...back.map((p) => p.cond));
        row.still = back.filter((p) => p.away > g.today).length;
        watch = [];
      }
      if (g.season === season) continue;
      season = g.season;
      const first = firstFixtureDays(g);
      const leave = g.players.filter((p) => p.away > g.today);
      let late = 0;
      let gap = Infinity;
      for (const p of leave) {
        const day = p.clubId === null ? undefined : first.get(p.clubId);
        if (day === undefined) continue;
        if (p.away > day) late++;
        gap = Math.min(gap, day - p.away);
      }
      summers.push({ season, onLeave: leave.length, late, gap, cond: -1, still: -1 });
      watch = leave.map((p) => p.id);
      watchDay = Math.min(...first.values()) - 1;
      if (season === 2030 && watch.length === 0) break;
    }
    expect(summers.map((s) => s.season)).toEqual([2027, 2028, 2029, 2030]);
    // Eleme yazları (haziran başında iki maç): sezon devrinde izinde kimse kalmaz.
    expect(summers.filter((s) => s.season % 2 === 1).map((s) => s.onLeave)).toEqual([0, 0]);
    // Turnuva yazları (final 21 Haziran'da): dönenler izne çıkar, izin ilk resmî maçtan haftalar önce biter.
    for (const summer of summers.filter((s) => s.season % 2 === 0)) {
      expect(summer.onLeave, String(summer.season)).toBeGreaterThan(20);
      expect(summer.late, String(summer.season)).toBe(0);
      expect(summer.gap, String(summer.season)).toBeGreaterThanOrEqual(14);
      expect(summer.still, String(summer.season)).toBe(0);
      expect(summer.cond, String(summer.season)).toBeGreaterThanOrEqual(95);
    }
  }, 240000);
});
