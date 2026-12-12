import { describe, expect, it } from 'vitest';
import type { Fixture, GameState, Player, PlayerStats } from '../model/state';
import { applyMatchResult, setupMatch, simulateFixture } from '../sim/matchday';
import { quickFixture } from '../sim/quick';
import { newGame, playUntilSeason } from '../testkit';
import { statsView } from '../views/comp';
import { playerView } from '../views/squad';
import { playerRow } from '../views/common';
import { squadOf } from '../world/lookup';
import { emptyStats } from './generate';
import { activeBan, addStats, fixtureDisc, recordMatch, statLine, SCOPE_LEAGUE } from './stats';

const income = () => 1;

/** Kullanıcının oynamadığı ilk lig ve ilk ulusal kupa maçı. */
function fixturesOf(g: GameState): { league: Fixture; cup: Fixture } {
  const free = (f: Fixture) => !f.played && f.home !== g.user.clubId && f.away !== g.user.clubId;
  const cup = g.fixtures.find((f) => free(f) && f.cup >= 0 && g.cups[f.cup]!.kind === 0)!;
  const league = g.fixtures.find((f) => free(f) && f.cup < 0 && (f.home === cup.home || f.away === cup.home))!;
  return { league, cup };
}

function starter(g: GameState, clubId: number, slot: number): Player {
  const club = g.clubs[clubId]!;
  return squadOf(g, club).find((p) => p.id === club.tactic.slots[slot]!.player)!;
}

describe('istatistik yarışmaya ve kulübe göre ayrılır', () => {
  it('10 lig + 8 kupa golü atan oyuncu gol krallığında 10 golle görünür', () => {
    const g = newGame('on-lig-sekiz-kupa', 0);
    const p = squadOf(g, g.clubs[3]!)[10]!;
    const comp = g.clubs[3]!.comp;
    const write = (scope: number, compId: number, goals: number) => {
      for (const st of [p.stats, statLine(p, 3, scope, compId)]) recordMatch(st, true, 90, goals, 0, goals, 0, false, 80, false);
    };
    for (let i = 0; i < 5; i++) write(SCOPE_LEAGUE, comp, 2);
    for (let i = 0; i < 4; i++) write(1, 0, 2);
    expect(p.stats.goals).toBe(18);
    const top = statsView(g, comp).goals[0]!;
    expect(top.player).toBe(p.id);
    expect(top.value).toBe(10);
    expect(top.apps).toBe(5);
    const view = playerView(g, p.id);
    expect(view.stats.goals).toBe(18);
    expect(view.lines.map((l) => [l.scope, l.stats.goals])).toEqual([[0, 10], [1, 8]]);
    expect(view.lines[0]!.name).toBe(g.comps[comp]!.name);
  });

  it('oynanan sezonda her oyuncunun satırları sezon toplamını verir; kupada oynayanın kupa satırı vardır', () => {
    const g = newGame('satir-toplami', 0);
    playUntilSeason(g, g.season + 1);
    // Sezon dönmeden hemen önceki hali değil, dönmüş hali: geçmiş satırları yarışmaya göre ayrılmış olmalı.
    const withCup = g.players.filter((p) => p.history.some((h) => h.scope === 1));
    expect(withCup.length).toBeGreaterThan(50);
    for (const p of g.players) {
      expect(p.lines).toEqual([]);
      // B7: sezon devrinde sarı kart birikimi ve birikimden gelen ceza silinir; yalnız kırmızı karttan kalan ceza taşınır.
      expect(p.yellowAcc).toEqual([0, 0, 0]);
      expect(p.susp).toEqual(p.suspRed);
      for (const h of p.history) expect(h.scope).toBeGreaterThanOrEqual(0);
    }
    const sample = withCup[0]!;
    const season = sample.history[sample.history.length - 1]!.season;
    const scopes = sample.history.filter((h) => h.season === season).map((h) => h.scope);
    expect(scopes).toContain(0);
    expect(scopes).toContain(1);
  }, 120000);

  it('sezon içinde satırların toplamı oyuncunun sezon toplamına eşittir (tam motor ve hızlı sonuç)', () => {
    const g = newGame('satir-ici', 0);
    const { league, cup } = fixturesOf(g);
    g.today = league.day;
    simulateFixture(g, league, income);
    g.today = cup.day;
    quickFixture(g, cup, income);
    let cupLines = 0;
    for (const p of g.players) {
      const sum: PlayerStats = emptyStats();
      for (const line of p.lines) {
        addStats(sum, line.stats);
        if (line.scope === 1) cupLines++;
      }
      expect(sum).toEqual(p.stats);
    }
    expect(cupLines).toBeGreaterThanOrEqual(22);
  });
});

describe('kart cezası yarışmaya göredir', () => {
  it('ligde cezalı oyuncu kupada oynar, cezası lig maçında düşer', () => {
    const g = newGame('ceza-kapsami', 0);
    const { league, cup } = fixturesOf(g);
    const p = starter(g, cup.home, 9);
    p.susp[0] = 1;
    expect(fixtureDisc(g, cup)).toBe(1);
    g.today = cup.day;
    const ms = setupMatch(g, cup, false, [true, true]);
    expect(ms.players.some((mp) => mp.id === p.id)).toBe(true);
    applyMatchResult(g, cup, ms, income);
    // Kupa maçı lig cezasını eritmez.
    expect(p.susp[0]).toBe(1);
    g.today = league.day;
    const lm = setupMatch(g, league, false, [true, true]);
    expect(lm.players.some((mp) => mp.id === p.id)).toBe(false);
    applyMatchResult(g, league, lm, income);
    expect(p.susp[0]).toBe(0);
  });

  it('kupada cezalı oyuncu ligde oynar; görünümde ceza sıradaki maça göre okunur', () => {
    const g = newGame('ceza-kapsami', 0);
    const { league, cup } = fixturesOf(g);
    const p = starter(g, cup.home, 9);
    p.susp[1] = 1;
    // Kulübün sıradaki maçı lig maçı: listede cezalı görünmez, oyuncu sayfası kupa cezasını ayrıca gösterir.
    expect(league.day).toBeLessThan(cup.day);
    expect(activeBan(g, p)).toBe(0);
    expect(playerRow(g, p).susp).toBe(0);
    expect(playerView(g, p.id).bans).toEqual([0, 1, 0]);
    g.today = league.day;
    const lm = setupMatch(g, league, false, [true, true]);
    expect(lm.players.some((mp) => mp.id === p.id)).toBe(true);
    applyMatchResult(g, league, lm, income);
    expect(p.susp[1]).toBe(1);
    // Hızlı sonuçla oynanan kupa maçında kadroya alınmaz ve cezası düşer.
    for (const f of g.fixtures) if (!f.played && f.day < cup.day && (f.home === cup.home || f.away === cup.home)) f.played = true;
    expect(activeBan(g, p)).toBe(1);
    g.today = cup.day;
    const before = p.stats.apps + p.stats.subs;
    quickFixture(g, cup, income);
    expect(p.stats.apps + p.stats.subs).toBe(before);
    expect(p.susp[1]).toBe(0);
  });

  it('kupada sarı kart sınırı ligden farklıdır ve kartlar ayrı birikir', () => {
    const g = newGame('kupa-sari', 0);
    const { cup } = fixturesOf(g);
    expect(g.cups[cup.cup]!.yellowLimit).toBe(2);
    expect(g.comps[0]!.rules.yellowLimit).toBe(4);
    g.today = cup.day;
    const ms = setupMatch(g, cup, false, [true, true]);
    const mp = ms.players[3]!;
    const p = squadOf(g, g.clubs[cup.home]!).find((x) => x.id === mp.id)!;
    p.yellowAcc[0] = 3;
    p.yellowAcc[1] = 1;
    ms.period = 4;
    ms.elapsed = 5400;
    mp.yellow = 1;
    applyMatchResult(g, cup, ms, income);
    // Kupadaki ikinci sarı kupada bir maç ceza getirir; ligdeki üç sarıya dokunmaz.
    expect(p.susp).toEqual([0, 1, 0]);
    expect(p.yellowAcc).toEqual([3, 0, 0]);
  });
});
