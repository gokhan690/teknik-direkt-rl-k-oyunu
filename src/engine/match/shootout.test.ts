import { describe, expect, it } from 'vitest';
import { deriveRng } from '../core/rng';
import { A, ATTR_COUNT } from '../model/attrs';
import type { GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { setupMatch } from '../sim/matchday';
import { hashGame } from '../sim/queries';
import { finishUserMatch, startUserMatch } from '../sim/userMatch';
import { findSeed, newGame, playToFirstMatch } from '../testkit';
import { playToEnd, stepMatch, substitute } from './engine';
import { penChance, penKeeperSkill, penSideOfMatch, penTakerSkill, runShootout, type PenSide } from './shootout';
import type { MatchState } from './types';

function fresh(seed: string, fixture = 0): { g: GameState; ms: MatchState } {
  const g = newGame(seed);
  const ms = setupMatch(g, g.fixtures[fixture]!, false, [true, true]);
  return { g, ms };
}

const side = (skill: number, keeper: number, n = 11): PenSide => ({
  takers: Array.from({ length: n }, (_, i) => ({ id: i, skill })),
  keeper: { id: 99, skill: keeper },
});

/** Çok sayıda atış serisinde ev sahibinin kazanma oranı. */
function winRate(home: PenSide, away: PenSide, runs = 3000): number {
  let wins = 0;
  for (let i = 0; i < runs; i++) {
    const s = runShootout(deriveRng('pen-test', 'pens', 1, i), [home, away]).score;
    if (s[0] > s[1]) wins++;
  }
  return wins / runs;
}

describe('penaltı atışları', () => {
  it('belirlenimcidir, kazananı vardır ve skor vuruşlarla tutarlıdır', () => {
    const sides: [PenSide, PenSide] = [side(120, 110), side(120, 110)];
    for (let i = 0; i < 200; i++) {
      const a = runShootout(deriveRng('pen', 'pens', 1, i), sides);
      const b = runShootout(deriveRng('pen', 'pens', 1, i), sides);
      expect(a).toEqual(b);
      expect(a.score[0]).not.toBe(a.score[1]);
      expect(a.kicks.filter((k) => k.ok && k.s === 0)).toHaveLength(a.score[0]);
      expect(a.kicks.filter((k) => k.ok && k.s === 1)).toHaveLength(a.score[1]);
      // İlk beşte sonuç belli olunca seri kesilir: en çok on vuruş; seri sonunda vuruş sayıları eşittir.
      const taken = [a.kicks.filter((k) => k.s === 0).length, a.kicks.filter((k) => k.s === 1).length];
      if (taken[0]! > 5) expect(taken[0]).toBe(taken[1]);
      else expect(a.kicks.length).toBeLessThanOrEqual(10);
    }
  });

  it('tek vuruşun olasılığı atana ve kaleciye bağlıdır', () => {
    const keeper = { id: 1, skill: 110 };
    expect(penChance({ id: 0, skill: 170 }, keeper)).toBeGreaterThan(penChance({ id: 0, skill: 120 }, keeper));
    expect(penChance({ id: 0, skill: 120 }, keeper)).toBeGreaterThan(penChance({ id: 0, skill: 70 }, keeper));
    expect(penChance({ id: 0, skill: 120 }, { id: 1, skill: 170 })).toBeLessThan(penChance({ id: 0, skill: 120 }, keeper));
    // Kaleye geçen saha oyuncusu (kaleci özellikleri düşük) ya da boş kale atıcının işini kolaylaştırır.
    expect(penChance({ id: 0, skill: 120 }, { id: 1, skill: 30 })).toBeGreaterThan(penChance({ id: 0, skill: 120 }, keeper));
    expect(penChance({ id: 0, skill: 120 }, null)).toBeGreaterThan(penChance({ id: 0, skill: 120 }, { id: 1, skill: 30 }));
    // Yorgun oyuncunun becerisi düşer.
    const attrs = new Array<number>(ATTR_COUNT).fill(120);
    expect(penTakerSkill(attrs, 40)).toBeLessThan(penTakerSkill(attrs, 100));
    expect(penKeeperSkill(attrs, 40)).toBeLessThan(penKeeperSkill(attrs, 100));
  });

  it('iyi atıcılar ve iyi kaleci seriyi kazanma olasılığını artırır', () => {
    const even = winRate(side(120, 110), side(120, 110));
    expect(even).toBeGreaterThan(0.42);
    expect(even).toBeLessThan(0.6);
    expect(winRate(side(165, 110), side(120, 110))).toBeGreaterThan(even + 0.08);
    expect(winRate(side(120, 170), side(120, 110))).toBeGreaterThan(even + 0.08);
    // Kalecisi atılmış, kaleye saha oyuncusu geçmiş takım belirgin biçimde geriler.
    expect(winRate(side(120, 30), side(120, 110))).toBeLessThan(even - 0.1);
  });

  it('atıcılar maçı bitiren oyunculardır: oyundan alınan penaltıcı atamaz', () => {
    const { ms } = fresh('pen-atici', 3);
    const team = ms.teams[0]!;
    // Takımın en iyi penaltıcısını bul, penaltıcı olarak ata ve oyundan al.
    let slot = 1;
    for (let s = 2; s < team.xi.length; s++) {
      const skill = (x: number) => penTakerSkill(ms.players[team.xi[x]!]!.attrs, 100);
      if (skill(s) > skill(slot)) slot = s;
    }
    const star = ms.players[team.xi[slot]!]!;
    team.tactic.pens = star.id;
    expect(penSideOfMatch(ms, 0).takers[0]!.id).toBe(star.id);
    stepMatch(ms, 2700 + 1800);
    const stillOn = team.xi.indexOf(ms.players.indexOf(star));
    if (stillOn >= 0) {
      const sub = ms.players.findIndex((p) => p.side === 0 && p.slot === -1 && p.fam[0]! < 15);
      expect(substitute(ms, 0, stillOn, sub)).toBe(true);
    }
    playToEnd(ms);
    const takers = penSideOfMatch(ms, 0).takers;
    expect(takers.some((t) => t.id === star.id)).toBe(false);
    // Atanların hepsi düdük çaldığında sahadadır; oyundan çıkan ya da hiç girmeyen kimse yoktur.
    const onPitch = new Set(ms.players.filter((p) => p.side === 0 && p.slot >= 0).map((p) => p.id));
    expect(takers.length).toBe(onPitch.size);
    for (const t of takers) expect(onPitch.has(t.id)).toBe(true);
    // Sıra: beceriye göre azalan, kaledeki oyuncu en sonda.
    const keeperId = ms.players[team.xi[0]!]!.id;
    expect(takers[takers.length - 1]!.id).toBe(keeperId);
    for (let i = 1; i < takers.length - 1; i++) expect(takers[i - 1]!.skill).toBeGreaterThanOrEqual(takers[i]!.skill);
  });

  it('kaleyi maçı bitiren kaleci korur: son dakikada kaleci değişirse beceri de değişir', () => {
    const { ms } = fresh('pen-kaleci', 4);
    stepMatch(ms, 2700 + 2400);
    const team = ms.teams[1]!;
    const first = ms.players[team.xi[0]!]!;
    const benchIndex = ms.players.findIndex((p) => p.side === 1 && p.slot === -1 && p.fam[0]! >= 15);
    expect(benchIndex).toBeGreaterThanOrEqual(0);
    const bench = ms.players[benchIndex]!;
    // Yedek kaleciyi belirgin biçimde iyi bir penaltı kalecisi yap: değişikliğin etkisi ölçülebilsin.
    bench.attrs[A.reflexes] = 190;
    bench.attrs[A.oneOnOnes] = 190;
    bench.attrs[A.agility] = 190;
    const before = penSideOfMatch(ms, 1).keeper!;
    expect(before.id).toBe(first.id);
    expect(substitute(ms, 1, 0, benchIndex)).toBe(true);
    playToEnd(ms);
    const after = penSideOfMatch(ms, 1).keeper!;
    expect(after.id).toBe(bench.id);
    expect(after.skill).toBeGreaterThan(before.skill);
    // Rakibin her vuruşu artık yeni kaleciye karşıdır.
    const taker = penSideOfMatch(ms, 0).takers[0]!;
    expect(penChance(taker, after)).toBeLessThan(penChance(taker, before));
  });

  it('kupa maçında normal skor, atış skoru ve tur atlayan ayrı saklanır; rapor atışları taşır', () => {
    // Kayıtlı senaryo: kullanıcının ilk maçı süper kupa finalidir ve 90 dakikada berabere biter. Maç,
    // kullanıcı tarafı da YZ'ye bırakılarak sonuna kadar oynatılır.
    const open = (seed: string) => {
      const game = newGame(seed, 0);
      playToFirstMatch(game);
      const live = startUserMatch(game);
      live.auto = [true, true];
      return { game, live };
    };
    const seed = findSeed('penalti-final', (s) => {
      const { game, live } = open(s);
      if (game.fixtures[live.fixture]!.cup < 0) return false;
      playToEnd(live);
      return live.score[0] === live.score[1];
    });
    const { game: g, live: ms } = open(seed);
    const fixture = g.fixtures[ms.fixture]!;
    const cup = g.cups[fixture.cup]!;
    const tie = cup.rounds[0]!.ties[0]!;
    playToEnd(ms);
    expect(ms.score[0]).toBe(ms.score[1]);
    const finishers = new Set(ms.players.filter((p) => p.slot >= 0).map((p) => p.id));
    const keepers = [ms.players[ms.teams[0].xi[0]!]!.id, ms.players[ms.teams[1].xi[0]!]!.id];
    const report = finishUserMatch(g);
    expect([fixture.hg, fixture.ag]).toEqual([ms.score[0], ms.score[1]]);
    expect(report.score).toEqual([fixture.hg, fixture.ag]);
    expect(report.shootout).not.toBeNull();
    const pens = report.shootout!;
    expect(tie.pens).toEqual([pens.score[0], pens.score[1]]);
    expect(pens.score[0]).not.toBe(pens.score[1]);
    expect(tie.winner).toBe(pens.score[0] > pens.score[1] ? fixture.home : fixture.away);
    expect(cup.winner).toBe(tie.winner);
    // Her vuruşu maçı bitiren bir oyuncu atar; karşısında rakibin maçı bitiren kalecisi vardır.
    for (const kick of pens.kicks) {
      expect(finishers.has(kick.p)).toBe(true);
      expect(kick.k).toBe(keepers[1 - kick.s]!);
    }
    // Haber, finalin penaltılarla bittiğini söyler; kayıt açılıp kapanınca rapor aynen durur.
    const news = g.news[g.news.length - 1]!;
    expect(news.key).toBe('news.cupWinnerPens');
    expect(news.params).toMatchObject({ won: Math.max(...pens.score), lost: Math.min(...pens.score) });
    const again = deserializeGame(serializeGame(g));
    expect(again.lastMatch!.shootout).toEqual(pens);
    expect(hashGame(again)).toBe(hashGame(g));
  });
});
