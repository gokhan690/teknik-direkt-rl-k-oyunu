import { describe, expect, it } from 'vitest';
import type { GameState, Player } from '../model/state';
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
    const summers: { season: number; onLeave: number; late: number; gap: number; cond: number; fit: number; still: number }[] = [];
    let season = g.season;
    let watch: number[] = [];
    let watchDay = -1;
    // Dört sezonun millî maç dökümü: forma sayısı, maçta gelen sakatlık, maç sonrası ve bir hafta sonraki kondisyon (toplam).
    const tally = { matches: 0, apps: 0, injuries: 0, condAfter: 0, clash: 0, recovered: 0, recoveredOf: 0 };
    const seen = new Set<string>();
    const recovering: { day: number; ids: number[] }[] = [];
    for (let guard = 0; guard < 366 * 4 + 80 && g.season <= 2030; guard++) {
      const hurt = new Set(g.players.filter((p) => p.injury !== null).map((p) => p.id));
      resolveStop(g, advance(g, { maxDays: 1 }).stop);
      for (const f of g.intl.fixtures) {
        const key = `${g.intl.season}:${f.id}`;
        // Dökülen dört sezon: 2026/27 – 2029/30 (döngünün devamındaki maçlar sayılmaz).
        if (!f.played || seen.has(key) || g.intl.season > 2029) continue;
        seen.add(key);
        tally.matches++;
        // Takvim çakışması: millî maç günü, oynayan ülkelerin oyuncularının kulübü maç yapmaz.
        if (g.fixtures.some((x) => x.day === f.day)) tally.clash++;
        const squads = new Set([...g.intl.squads[f.home]!, ...g.intl.squads[f.away]!]);
        const xi = g.players.filter((p) => squads.has(p.id) && p.played === f.day);
        tally.apps += xi.length;
        tally.injuries += xi.filter((p) => p.injury !== null && !hurt.has(p.id)).length;
        tally.condAfter += xi.reduce((sum, p) => sum + p.cond, 0);
        recovering.push({ day: f.day + 7, ids: xi.filter((p) => p.injury === null).map((p) => p.id) });
      }
      while (recovering.length > 0 && recovering[0]!.day <= g.today) {
        const entry = recovering.shift()!;
        const ids = new Set(entry.ids);
        const f0 = entry.day - 7;
        for (const p of g.players) {
          // Arada kulüp maçı oynayan ya da sakatlanan sayılmaz: ölçülen, millî maçın yorgunluğunun geçmesidir.
          if (!ids.has(p.id) || p.injury !== null || p.played > f0) continue;
          tally.recoveredOf++;
          tally.recovered += p.cond;
        }
      }
      if (watch.length > 0 && g.today >= watchDay) {
        // İlk resmî maçtan önceki gün: dönen oyuncuların kondisyonu ve hâlâ izinde olanlar.
        // Sakat ya da hasta olan ve hastalıktan yeni dönen oyuncu ayrı tutulur: ilk maça çıkamaz, kondisyonunu izin değil sakatlık ya da
        // hastalık düşürür (hazırlık maçında sakatlanan yarı hızla toparlanır, `advance.ts`).
        const unfit = (p: Player) => p.injury !== null || (p.ill > 0 && g.today - p.ill < 10);
        const back = g.players.filter((p) => watch.includes(p.id));
        const fit = back.filter((p) => !unfit(p));
        const row = summers[summers.length - 1]!;
        row.fit = fit.length;
        row.cond = Math.min(...fit.map((p) => p.cond));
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
      summers.push({ season, onLeave: leave.length, late, gap, cond: -1, fit: -1, still: -1 });
      watch = leave.map((p) => p.id);
      watchDay = Math.min(...first.values()) - 1;
      if (season === 2030 && watch.length === 0) break;
    }
    expect(summers.map((s) => s.season)).toEqual([2027, 2028, 2029, 2030]);
    // Dört sezonda: iki eleme döngüsü (2 × 30 maç), kıta turnuvası (3 maç), dünya turnuvası (7 maç).
    expect(tally.matches).toBe(70);
    expect(tally.apps).toBe(70 * 22);
    expect(tally.clash).toBe(0);
    // Sakatlık seyrek ama var: forma başına oran ayarın (binde 6) çevresinde.
    expect(tally.injuries).toBeGreaterThan(0);
    expect(tally.injuries / tally.apps).toBeLessThan(0.015);
    // Yorgunluk: maçtan çıkan on bir yorulmuştur (ölçülen ortalama kondisyon 69).
    expect(tally.condAfter / tally.apps).toBeLessThan(97);
    expect(tally.condAfter / tally.apps).toBeGreaterThan(60);
    // Bir hafta sonra (arada kulüp maçı oynamayanlar) kondisyon yerine gelmiştir.
    expect(tally.recoveredOf).toBeGreaterThan(300);
    expect(tally.recovered / tally.recoveredOf).toBeGreaterThan(95);
    // Eleme yazları (haziran başında iki maç): sezon devrinde izinde kimse kalmaz.
    expect(summers.filter((s) => s.season % 2 === 1).map((s) => s.onLeave)).toEqual([0, 0]);
    // Turnuva yazları (final 21 Haziran'da): dönenler izne çıkar, izin ilk resmî maçtan haftalar önce biter.
    for (const summer of summers.filter((s) => s.season % 2 === 0)) {
      expect(summer.onLeave, String(summer.season)).toBeGreaterThan(20);
      expect(summer.late, String(summer.season)).toBe(0);
      expect(summer.gap, String(summer.season)).toBeGreaterThanOrEqual(14);
      expect(summer.still, String(summer.season)).toBe(0);
      expect(summer.fit, String(summer.season)).toBeGreaterThan(summer.onLeave * 0.8); // ayrı tutulan azınlıktır
      expect(summer.cond, String(summer.season)).toBeGreaterThanOrEqual(95);
    }
  }, 240000);
});
