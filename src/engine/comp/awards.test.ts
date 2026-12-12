/**
 * B7: ödül, istatistik listesi ve sezon arşivi oyuncunun o ligde oynadığı döneme bağlıdır (bugünkü kulübüne değil).
 * Buradaki testler oyunun kendi transfer / serbest bırakma / sezon sonu fonksiyonlarını kullanır; tam sezon akışı
 * `awardsFlow.test.ts` içindedir.
 */
import { describe, expect, it } from 'vitest';
import { P } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { recordMatch, SCOPE_LEAGUE, statLine } from '../player/stats';
import { newGame } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer, releasePlayer } from '../transfer/market';
import { playerView } from '../views/squad';
import { seasonSummaryView, statsView } from '../views/comp';
import { updateRecords } from '../career/records';
import { endSeason, startSeason } from './season';

/** Oyuncuya `club` formasıyla `games` maç yazar (maç motorunun yazdığı yoldan: sezon toplamı + kulüp/yarışma satırı). */
function give(p: Player, club: number, scope: number, comp: number, games: number, goals: number, assists = 0, rating = 72): void {
  const line = statLine(p, club, scope, comp);
  for (let i = 0; i < games; i++) {
    const g = i < goals ? 1 : 0;
    const a = i < assists ? 1 : 0;
    recordMatch(p.stats, true, 90, g, a, 3, 0, false, rating, false);
    recordMatch(line, true, 90, g, a, 3, 0, false, rating, false);
  }
}

const striker = (g: GameState, club: number): Player =>
  g.players.find((p) => p.clubId === club && p.pos[P.ST]! >= 15) ?? g.players.find((p) => p.clubId === club)!;

const move = (g: GameState, p: Player, to: number): void =>
  executeTransfer(g, p, g.clubs[to]!, cashDeal(1_000_000), standardTerms(g, p, g.clubs[to]!, 3));

const award = (g: GameState, kind: string, comp: number) =>
  g.archive[g.archive.length - 1]!.awards.find((a) => a.kind === kind && a.comp === comp);

describe('lig ödülü oyuncunun o ligde oynadığı döneme bağlıdır', () => {
  it('25 golle lider oyuncu başka lige geçince eski lig ödülünde ve listesinde eski kulübü görünür', () => {
    const g = newGame('odul');
    const [first, second] = [g.comps[0]!, g.comps[1]!];
    const a = first.clubs[3]!;
    const b = second.clubs[2]!;
    const p = striker(g, a);
    give(p, a, SCOPE_LEAGUE, first.id, 25, 25);
    move(g, p, b);
    give(p, b, SCOPE_LEAGUE, second.id, 5, 2);
    expect(p.clubId).toBe(b);
    const line = statsView(g, first.id).goals[0]!;
    expect(line).toMatchObject({ player: p.id, value: 25 });
    expect(line.club?.id).toBe(a);
    expect(line.clubs.map((c) => c.id)).toEqual([a]);
    // Yeni ligindeki listede yalnızca orada attıkları ve yeni kulübü.
    const there = statsView(g, second.id).goals.find((x) => x.player === p.id)!;
    expect(there).toMatchObject({ value: 2 });
    expect(there.clubs.map((c) => c.id)).toEqual([b]);
    endSeason(g);
    expect(award(g, 'topScorer', first.id)).toMatchObject({ player: p.id, value: 25, club: a, clubs: [a] });
    expect(seasonSummaryView(g)!.awards.find((x) => x.kind === 'topScorer' && x.comp === first.id)!.clubName).toBe(g.clubs[a]!.name);
  });

  it('sezon içinde serbest kalan lider ödülü yine kazanır (gol, asist ve maç puanı)', () => {
    const g = newGame('odul');
    const first = g.comps[0]!;
    const a = first.clubs[3]!;
    const p = striker(g, a);
    give(p, a, SCOPE_LEAGUE, first.id, 25, 25, 20, 95);
    releasePlayer(g, p);
    expect(p.clubId).toBeNull();
    const view = statsView(g, first.id);
    for (const list of [view.goals, view.assists, view.ratings]) {
      expect(list[0]).toMatchObject({ player: p.id });
      expect(list[0]!.club?.id).toBe(a);
    }
    endSeason(g);
    expect(award(g, 'topScorer', first.id)).toMatchObject({ player: p.id, value: 25, club: a, clubs: [a] });
    expect(award(g, 'topAssist', first.id)).toMatchObject({ player: p.id, value: 20, club: a });
    expect(award(g, 'bestPlayer', first.id)).toMatchObject({ player: p.id, value: 95, club: a });
    expect(stateProblems(g)).toEqual([]);
  });

  it('aynı ligde iki kulüpte oynayanın toplamı doğrudur; ödülde, listede ve geçmişte iki kulüp de görünür', () => {
    const g = newGame('odul');
    const first = g.comps[0]!;
    const a = first.clubs[3]!;
    const b = first.clubs[5]!;
    const p = striker(g, a);
    give(p, a, SCOPE_LEAGUE, first.id, 14, 14);
    move(g, p, b);
    give(p, b, SCOPE_LEAGUE, first.id, 11, 11);
    const line = statsView(g, first.id).goals[0]!;
    expect(line).toMatchObject({ player: p.id, value: 25, apps: 25 });
    expect(line.clubs.map((c) => c.id)).toEqual([a, b]);
    expect(line.club?.id).toBe(b);
    endSeason(g);
    expect(award(g, 'topScorer', first.id)).toMatchObject({ player: p.id, value: 25, club: b, clubs: [a, b] });
    expect(seasonSummaryView(g)!.awards.find((x) => x.kind === 'topScorer' && x.comp === first.id)!.clubName)
      .toBe(`${g.clubs[a]!.name} / ${g.clubs[b]!.name}`);
    const ended = g.season;
    startSeason(g);
    const lines = p.history.filter((h) => h.season === ended);
    expect(lines.map((h) => [h.clubId, h.scope, h.comp, h.apps, h.goals, h.mins, h.starts])).toEqual([
      [a, SCOPE_LEAGUE, first.id, 14, 14, 14 * 90, 14],
      [b, SCOPE_LEAGUE, first.id, 11, 11, 11 * 90, 11],
    ]);
    const shown = playerView(g, p.id).history.filter((h) => h.season === ended);
    expect(shown.map((h) => h.club).sort()).toEqual([g.clubs[a]!.name, g.clubs[b]!.name].sort());
  });

  it('ligde 10, kupada 8 gol atanın lig hanesi 10 kalır; sezon rekoru forma giydiği kulüple yazılır', () => {
    const g = newGame('odul');
    const first = g.comps[0]!;
    const a = first.clubs[7]!;
    const p = striker(g, a);
    give(p, a, SCOPE_LEAGUE, first.id, 20, 10);
    give(p, a, 1, 0, 8, 8);
    expect(p.stats.goals).toBe(18);
    expect(statsView(g, first.id).goals.find((x) => x.player === p.id)).toMatchObject({ value: 10, apps: 20 });
    releasePlayer(g, p);
    updateRecords(g);
    expect(g.records.find((r) => r.key === 'seasonGoals')).toMatchObject({ value: 18, club: g.clubs[a]!.name });
    endSeason(g);
    expect(award(g, 'topScorer', first.id)).toMatchObject({ player: p.id, value: 10, club: a });
  });
});
