import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { stateProblems } from '../model/integrity';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newGame, play, playToFirstMatch } from '../testkit';
import { finishUserMatch } from '../sim/userMatch';
import { deserializeGame, serializeGame } from '../save/save';
import { answerPress, pressEffect, PRESS_TOPICS } from './press';

const P = BALANCE.press;

describe('basın toplantısı', () => {
  it('maç günü iki soruluk maç önü toplantısı açılır', () => {
    const state = newGame('basin', 0);
    expect(state.press).toBeNull();
    playToFirstMatch(state);
    expect(state.press).toMatchObject({ phase: 0, promised: 0 });
    expect(state.press!.topics).toHaveLength(2);
    expect(state.press!.topics.every((t) => t >= 0 && t < 3)).toBe(true);
    const view = runQuery(state, 'press')!;
    expect(view.fixture.id).toBe(state.press!.fixture);
    expect(view.tones).toBe(3);
  });

  it('ton morali tekdüze etkiler; sakin yanıt hiçbir şeyi değiştirmez', () => {
    const state = newGame('ton', 0);
    playToFirstMatch(state);
    const effect = (tone: number) => pressEffect(state, [tone, tone]).morale;
    expect(effect(0)).toBeLessThanOrEqual(effect(1));
    expect(effect(1)).toBeLessThan(effect(2));
    expect(pressEffect(state, [1, 1])).toEqual({ morale: 0, board: 0, promised: 0 });

    const before = state.players.filter((p) => p.clubId === 0).map((p) => p.morale);
    const outcome = answerPress(state, [2, 2]);
    expect(outcome.promised).toBe(2);
    const after = state.players.filter((p) => p.clubId === 0).map((p) => p.morale);
    after.forEach((m, i) => expect(m).toBe(Math.min(100, before[i]! + outcome.morale)));
    // Yanıtlanan toplantı ikinci kez yanıtlanamaz.
    expect(() => answerPress(state, [1, 1])).toThrow();
    expect(runQuery(state, 'press')!.topics).toEqual([]);
  });

  it('iddialı söz maçtan sonra hesaplaşır ve maç sonu toplantısı açılır', () => {
    const state = newGame('soz', 0);
    playToFirstMatch(state);
    answerPress(state, [2, 2]);
    const board = state.clubs[0]!.board;
    const before = board.confidence;
    const fixture = state.fixtures[state.press!.fixture]!;
    finishUserMatch(state);
    const won = (fixture.home === 0 ? fixture.hg > fixture.ag : fixture.ag > fixture.hg);
    expect(board.confidence).toBe(before + 2 * (won ? P.promiseKept : P.promiseBroken));
    expect(state.press).toMatchObject({ phase: 1, fixture: fixture.id, promised: 0 });
    expect(state.press!.topics.every((t) => t >= 3 && t < PRESS_TOPICS)).toBe(true);

    const result = runQuery(state, 'press')!.result;
    const outcome = answerPress(state, [0, 2]);
    expect(outcome.morale).toBe(P.postMorale[0]![result]! + P.postMorale[2]![result]!);
    expect(state.press).toBeNull();
  });

  it('geçersiz yanıt reddedilir; yanıtlanmayan toplantı ertesi gün kapanır', () => {
    const state = newGame('gecersiz', 0);
    playToFirstMatch(state);
    expect(() => answerPress(state, [1])).toThrow();
    expect(() => answerPress(state, [1, 3])).toThrow();
    finishUserMatch(state);
    expect(state.press?.phase).toBe(1);
    const copy = deserializeGame(serializeGame(state));
    expect(copy.press).toEqual(state.press);
    advance(state, { maxDays: 1 });
    expect(state.press === null || state.press.phase === 0).toBe(true);
    expect(stateProblems(state, 5)).toEqual([]);
  });
});

describe('haber akışı', () => {
  it('sezon içinde transfer, menajer ve kupa haberleri birikir; sınır aşılmaz', () => {
    const state = newGame('haber', 0);
    play(state, 340);
    const keys = new Set(state.news.map((n) => n.key));
    expect(keys.has('news.champion')).toBe(true);
    expect(keys.has('news.cupWinner')).toBe(true);
    expect(state.news.length).toBeLessThanOrEqual(120);
    expect(new Set(state.news.map((n) => n.id)).size).toBe(state.news.length);
    const view = runQuery(state, 'news');
    expect(view[0]!.id).toBe(state.news[state.news.length - 1]!.id);
    for (const n of state.news) for (const v of Object.values(n.params)) expect(['string', 'number']).toContain(typeof v);
  }, 60_000);
});
