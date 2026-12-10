import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newGame, newWorldGame, play, playUntilSeason, resolveStop } from '../testkit';
import { callUp, missingLevel, roundRobin, STAGE } from './intl';

const I = BALANCE.intl;

describe('milli takımlar', () => {
  it('tek devreli lig: herkes herkesle bir kez oynar', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const rounds = roundRobin(n);
      const pairs = new Set<string>();
      for (const round of rounds) {
        const seen = new Set<number>();
        for (const [a, b] of round) {
          expect(seen.has(a) || seen.has(b)).toBe(false);
          seen.add(a);
          seen.add(b);
          pairs.add(a < b ? `${a}-${b}` : `${b}-${a}`);
        }
      }
      expect(pairs.size).toBe((n * (n - 1)) / 2);
    }
  });

  it('tek etkin ligli oyunda da ligi olan bütün ülkelerin milli takımı vardır; ligsiz ülkeler katılmaz', () => {
    const state = newGame('tek', 0);
    expect(state.nations.length).toBeGreaterThan(6);
    expect(state.intl.table).toHaveLength(6);
    expect(runQuery(state, 'intl', {}).table).toHaveLength(6);
    expect(runQuery(state, 'intl', {}).nations).toHaveLength(6);
  });

  it('ligi yüklenmemiş ülkenin eksik oyuncuları kendi üst liginin düzeyinden sayılır', () => {
    const g = newGame('milli-eksik');
    expect(missingLevel(g, 0)).toBe(BALANCE.intl.missingCa);
    for (let n = 1; n < 6; n++) {
      expect(missingLevel(g, n)).toBeGreaterThan(110);
      expect(missingLevel(g, n)).toBeLessThan(160);
    }
    const all = newWorldGame('milli-eksik', 0, [0, 1, 2, 3, 4, 5]);
    for (let n = 0; n < 6; n++) expect(missingLevel(all, n)).toBe(BALANCE.intl.missingCa);
  });

  it('altı ülke: fikstür kulüp maçlarıyla çakışmaz, aday kadro 23 kişidir', () => {
    const state = newWorldGame('milli', 0, [0, 1, 2, 3, 4, 5], [0]);
    const intl = state.intl;
    expect(intl.table).toHaveLength(6);
    expect(intl.fixtures.filter((f) => f.stage === STAGE.group)).toHaveLength(15);
    expect(intl.fixtures.filter((f) => f.stage === STAGE.semi)).toHaveLength(2);
    expect(intl.fixtures.filter((f) => f.stage === STAGE.final)).toHaveLength(1);
    const clubDays = new Set(state.fixtures.map((f) => f.day));
    for (const f of intl.fixtures) expect(clubDays.has(f.day)).toBe(false);
    // İki maç günü sezon içinde (milli ara), kalanı kulüp sezonu bittikten sonra.
    const lastClub = Math.max(...state.fixtures.map((f) => f.day));
    const days = [...new Set(intl.fixtures.map((f) => f.day))].sort((a, b) => a - b);
    expect(days.filter((d) => d < lastClub)).toHaveLength(I.breaks.length);
    expect(days).toHaveLength(7);
    for (let n = 0; n < 6; n++) {
      const squad = callUp(state, n);
      expect(squad).toHaveLength(I.squad);
      expect(squad.every((p) => p.nation === n && p.clubId !== null && p.injury === null)).toBe(true);
      expect(squad.filter((p) => p.pos[0]! >= 15)).toHaveLength(I.keepers);
    }
  });

  it('sezon boyunca oynanır: grup, yarı final, final, şampiyon; milli maçlar ve yorgunluk işlenir', () => {
    const state = newWorldGame('turnuva', 0, [0, 1, 2, 3, 4, 5], [0]);
    const first = state.intl.fixtures[0]!;
    while (state.today < first.day - 1) resolveStop(state, advance(state, { maxDays: first.day - 1 - state.today }).stop);
    const squad = callUp(state, first.home);
    for (const p of squad) p.cond = 100;
    play(state, 1);
    expect(state.intl.fixtures[0]!.played).toBe(true);
    expect(squad.filter((p) => p.caps === 1)).toHaveLength(11);
    expect(squad.filter((p) => p.cond < 100).length).toBeGreaterThanOrEqual(11);
    expect(state.intl.squads[first.home]).toHaveLength(I.squad);

    playUntilSeason(state, state.season + 1);
    const history = state.intl.history;
    expect(history).toHaveLength(1);
    expect(history[0]!.winner).not.toBe(history[0]!.runnerUp);
    expect(state.news.some((n) => n.key === 'news.intlChampion')).toBe(true);
    // Yeni sezonun fikstürü çıkmıştır; geçmiş korunur.
    expect(state.intl.season).toBe(state.season);
    expect(state.intl.fixtures.every((f) => !f.played)).toBe(true);
    const goals = state.players.reduce((n, p) => n + p.intGoals, 0);
    expect(goals).toBeGreaterThan(20);
    const view = runQuery(state, 'intl', { nation: 2 });
    expect(view.nation).toBe(2);
    expect(view.history[0]!.winner.id).toBe(history[0]!.winner);
    expect(view.squad).toHaveLength(I.squad);
    const loaded = deserializeGame(serializeGame(state));
    expect(loaded.intl).toEqual(state.intl);
    expect(stateProblems(state)).toEqual([]);
  }, 240000);
});
