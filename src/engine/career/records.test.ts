import { describe, expect, it } from 'vitest';
import { runQuery } from '../sim/queries';
import { newGame, play, playUntilSeason } from '../testkit';
import { takeJob } from './jobs';
import { monthAward, updateRecords, writeCareerLine } from './records';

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
    expect(state.user.history[0]).toMatchObject({ club: 0, titles: 0 });
    const count = state.monthAwards.length;
    monthAward(state, 7);
    expect(state.monthAwards).toHaveLength(count);
  }, 60000);
});
