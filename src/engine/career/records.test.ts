import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { runQuery } from '../sim/queries';
import { advance } from '../sim/advance';
import { acknowledgeSeasonEnd, finishUserMatch } from '../sim/userMatch';
import { newGame, play, playUntilSeason } from '../testkit';
import { takeJob } from './jobs';
import { cupsWon, monthAward, updateRecords, writeCareerLine } from './records';

describe('kariyer kayıtları', () => {
  it('sezon sonunda kariyer satırı, rekorlar ve sezonun menajeri yazılır', () => {
    const state = newGame('kariyer', 0);
    playUntilSeason(state, state.season + 1);
    expect(state.user.history).toHaveLength(1);
    const line = state.user.history[0]!;
    expect(line).toMatchObject({ season: state.season - 1, club: 0 });
    expect(line.pos).toBeGreaterThan(0);
    for (const key of ['seasonGoals', 'seasonAssists', 'seasonPoints', 'fee']) expect(state.records.some((r) => r.key === key && r.value > 0)).toBe(true);
    const archive = state.archive[state.archive.length - 1]!;
    expect(archive.awards.filter((a) => a.kind === 'bestManager')).toHaveLength(state.comps.length);
    expect(state.monthAwards.length).toBeGreaterThanOrEqual(8);
    expect(state.news.some((n) => n.key === 'news.playerOfMonth')).toBe(true);
    const view = runQuery(state, 'records');
    expect(view.seasons).toBe(1);
    expect(view.history[0]!.clubName).toBe(state.clubs[0]!.name);
    expect(view.records.length).toBeGreaterThanOrEqual(4);
    // Rekor yalnızca daha iyi bir değerle değişir.
    const before = state.records.find((r) => r.key === 'seasonGoals')!.value;
    updateRecords(state);
    expect(state.records.find((r) => r.key === 'seasonGoals')!.value).toBe(before);
    // Aynı sezon için ikinci satır ve aynı ay için ikinci ödül yazılmaz.
    state.user.history = [];
    writeCareerLine(state);
    writeCareerLine(state);
    expect(state.user.history).toHaveLength(1);
  }, 120000);

  it('sezon içinde kulüp değiştirince eski kulübün satırı yazılır', () => {
    const state = newGame('gecis', 0);
    play(state, 120);
    const seat = state.clubs.find((c) => c.id !== 0 && c.rep <= state.user.rep)!;
    seat.manager = null;
    for (const m of state.managers) if (m.clubId === seat.id) m.clubId = null;
    state.jobs.push({ club: seat.id, day: state.today });
    takeJob(state, seat.id);
    expect(state.user.history).toHaveLength(1);
    expect(state.user.history[0]).toMatchObject({ club: 0 });
    const count = state.monthAwards.length;
    monthAward(state, 7);
    expect(state.monthAwards).toHaveLength(count);
  }, 60000);

  /** Kullanıcıyı boş koltuklu başka bir kulübün başına geçirir. */
  const move = (state: GameState, clubId: number): void => {
    const seat = state.clubs[clubId]!;
    state.user.rep = 10000;
    seat.manager = null;
    for (const m of state.managers) if (m.clubId === clubId) m.clubId = null;
    state.jobs.push({ club: clubId, day: state.today });
    takeJob(state, clubId);
  };

  it('aynı sezonda iki kulüp çalıştıran hocanın iki satırı olur; sezon sayısı bir kalır', () => {
    const state = newGame('iki-kulup', 0);
    play(state, 120);
    move(state, 4);
    writeCareerLine(state);
    writeCareerLine(state);
    expect(state.user.history.map((h) => [h.season, h.club])).toEqual([[state.season, 0], [state.season, 4]]);
    expect(runQuery(state, 'records').seasons).toBe(1);
  }, 60000);

  it('hiç lig maçı oynamadan ayrılan hocaya o kulüpte sezon satırı yazılmaz', () => {
    const state = newGame('macsiz', 0);
    move(state, 4);
    expect(state.user.history).toEqual([]);
  });

  it('sezon içinde kazanılan kupa kariyer sayfasında hemen sayılır; göreve gelmeden önce oynanmış final sayılmaz', () => {
    const state = newGame('kupa-sayisi', 0);
    play(state, 120);
    for (const c of state.cups) if (c.winner === 0) c.winner = 1;
    expect(runQuery(state, 'records').titles).toBe(0);
    const cup = state.cups.find((c) => c.kind !== 5 && state.fixtures.some((f) => f.cup === c.id && f.played))!;
    cup.winner = 0;
    const last = Math.max(...state.fixtures.filter((f) => f.cup === cup.id && f.played).map((f) => f.day));
    state.user.since = last;
    expect(cupsWon(state)).toBe(1);
    expect(runQuery(state, 'records').titles).toBe(1);
    state.user.since = last + 1;
    expect(cupsWon(state)).toBe(0);
    state.user.since = state.meta.startDay;
    // Kulüpten ayrılınca kupa satıra geçer, aynı kupa ikinci kez sayılmaz.
    move(state, 4);
    expect(state.user.history[0]!.titles).toBe(1);
    expect(runQuery(state, 'records').titles).toBe(1);
  }, 60000);

  it('sezon içinde eski kulübüne dönen hocanın tek satırı kalır: sıra ve puan tazelenir, iki dönemin kupaları toplanır', () => {
    const state = newGame('donus', 0);
    play(state, 100);
    for (const c of state.cups) if (c.winner === 0) c.winner = 1;
    const cup = state.cups.find((c) => c.kind !== 5 && state.fixtures.some((f) => f.cup === c.id && f.played))!;
    cup.winner = 0;
    state.user.since = Math.max(...state.fixtures.filter((f) => f.cup === cup.id && f.played).map((f) => f.day));
    move(state, 4);
    expect(state.user.history.map((h) => [h.club, h.titles])).toEqual([[0, 1]]);
    const before = state.user.history[0]!.pts;
    play(state, 60);
    move(state, 0);
    play(state, 30);
    move(state, 4);
    const lines = state.user.history.filter((h) => h.club === 0);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.titles).toBe(1);
    const row = state.comps[state.clubs[0]!.comp]!.table.find((r) => r.club === 0)!;
    expect(row.pts).toBeGreaterThan(before);
    expect(lines[0]!.pts).toBe(row.pts);
  }, 60000);

  it('sezon bittikten sonra geçilen kulübe o sezon için satır yazılmaz; şampiyonluğu da geçene yazılmaz', () => {
    const state = newGame('yaz-gecisi', 0);
    while (state.pending?.kind !== 'seasonEnd') {
      state.clubs[0]!.board.confidence = 100;
      const r = advance(state, { maxDays: 30 });
      if (r.stop === 'match') finishUserMatch(state);
    }
    expect(state.user.history.map((h) => h.club)).toEqual([0]);
    acknowledgeSeasonEnd(state);
    const champion = state.comps[state.clubs[0]!.comp]!.table.map((r) => r.club).find((id) => id !== 0)!;
    move(state, champion);
    move(state, state.clubs.find((c) => c.id !== 0 && c.id !== champion && c.comp === state.clubs[champion]!.comp)!.id);
    expect(state.user.history.map((h) => h.club)).toEqual([0]);
    // Son lig maçı oynandıktan sonra, sezon kapanmadan gelen hocaya da şampiyonluk yazılmaz.
    state.archive.pop();
    state.user.clubId = champion;
    state.user.since = state.today;
    state.comps[state.clubs[champion]!.comp]!.table.sort((a, b) => Number(b.club === champion) - Number(a.club === champion));
    for (const c of state.cups) if (c.winner === champion) c.winner = 0;
    writeCareerLine(state);
    expect(state.user.history.at(-1)).toMatchObject({ club: champion, pos: 1, titles: 0 });
  }, 120000);
});
