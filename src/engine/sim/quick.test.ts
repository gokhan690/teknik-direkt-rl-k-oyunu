import { describe, expect, it } from 'vitest';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { newWorldGame, playUntilSeason } from '../testkit';
import { advance } from './advance';
import { quickSide } from './quick';
import { finishUserMatch } from './userMatch';

/** İki ülkeli oyun: Türkiye tam motorla, İngiltere hızlı sonuçla. Bir sezon oynanır (testler paylaşır). */
let cached: GameState | null = null;
function played(): GameState {
  if (!cached) {
    cached = newWorldGame('hizli', 0, [0, 1]);
    playUntilSeason(cached, cached.season + 1);
  }
  return cached;
}

describe('hızlı sonuç modeli', () => {
  it('kadro seçimi: bir kaleci, 11 oyuncu, sakatlar dışarıda', () => {
    const g = newWorldGame('hizli-kadro', 0, [0, 1]);
    const club = g.clubs.find((c) => c.nation === 1)!;
    const side = quickSide(g, club);
    expect(side.eleven).toHaveLength(11);
    expect(side.eleven.filter((p) => p.pos[0]! >= 15)).toHaveLength(1);
    const star = side.eleven[1]!;
    star.injury = { kind: 0, until: g.today + 20 };
    expect(quickSide(g, club).eleven).not.toContain(star);
    expect(quickSide(g, club).strength).toBeLessThanOrEqual(side.strength);
  });

  it('yalnızca etkin olmayan ülkenin maçları hızlı oynanır; dünya tutarlı kalır', () => {
    const g = played();
    expect(g.world.active).toEqual([0]);
    expect(g.comps.map((c) => c.nation)).toEqual([0, 0, 1, 1]);
    expect(stateProblems(g)).toEqual([]);
    const archive = g.archive[g.archive.length - 1]!;
    expect(archive).toBeDefined();
  }, 120000);

  it('gol, ev sahibi ve beraberlik oranları tam motorun hedef aralıklarına yakındır; güçlü takım üstte bitirir', () => {
    const g = newWorldGame('s3', 0, [0, 1]);
    const strength = new Map(g.clubs.map((c) => [c.id, quickSide(g, c).strength]));
    const season = g.season;
    // Sezon devrinden hemen önce dur: fikstür ve tablo o sezona aittir.
    while (g.season === season && g.pending?.kind !== 'seasonEnd') {
      // Kullanıcının kovulması sezonu yarıda keser; bu test lig oranlarını ölçer, yönetim güveni sabit tutulur.
      g.clubs[g.user.clubId!]!.board.confidence = 100;
      playUntilPending(g);
    }
    const english = new Set(g.comps.filter((c) => c.nation === 1).map((c) => c.id));
    const matches = g.fixtures.filter((f) => english.has(f.comp) && f.played);
    expect(matches).toHaveLength(2 * 18 * 17);
    const goals = matches.reduce((s, f) => s + f.hg + f.ag, 0) / matches.length;
    const home = matches.filter((f) => f.hg > f.ag).length / matches.length;
    const draw = matches.filter((f) => f.hg === f.ag).length / matches.length;
    expect(goals).toBeGreaterThan(2.4);
    expect(goals).toBeLessThan(3.0);
    expect(home).toBeGreaterThan(0.41);
    expect(home).toBeLessThan(0.5);
    expect(draw).toBeGreaterThan(0.21);
    expect(draw).toBeLessThan(0.3);
    const top = g.comps.find((c) => c.nation === 1 && c.tier === 1)!;
    const table = [...top.table].sort((a, b) => b.pts - a.pts);
    const upper = table.slice(0, 6).reduce((s, r) => s + strength.get(r.club)!, 0);
    const lower = table.slice(-6).reduce((s, r) => s + strength.get(r.club)!, 0);
    expect(upper).toBeGreaterThan(lower);
    expect(table[0]!.pts / 34).toBeGreaterThan(1.9);
    expect(table[0]!.pts / 34).toBeLessThan(2.6);
    expect(table[17]!.pts / 34).toBeGreaterThan(0.4);
    expect(table[17]!.pts / 34).toBeLessThan(1.05);
    // Oyunculara maç ve gol dağıtılmıştır.
    const players = g.players.filter((p) => p.clubId !== null && g.clubs[p.clubId]!.nation === 1);
    // (Sezon içinde ülke değiştiren oyuncular yüzünden toplam birebir tutmaz.)
    const scored = players.reduce((s, p) => s + p.stats.goals, 0);
    const total = matches.reduce((s, f) => s + f.hg + f.ag, 0);
    expect(scored).toBeGreaterThan(total * 0.85);
    expect(scored).toBeLessThan(total * 1.15);
    expect(Math.max(...players.map((p) => p.stats.goals))).toBeLessThan(45);
    const rated = players.filter((p) => p.stats.rated > 10);
    const avg = rated.reduce((s, p) => s + p.stats.ratingSum / p.stats.rated, 0) / rated.length;
    expect(avg).toBeGreaterThan(62);
    expect(avg).toBeLessThan(70);
  }, 120000);
});

/** Bir adım ilerler; maçları hızlı geçer ama sezon sonu onayında durur. */
function playUntilPending(g: GameState): void {
  const result = advance(g, { maxDays: 30 });
  if (result.stop === 'match') finishUserMatch(g);
}
