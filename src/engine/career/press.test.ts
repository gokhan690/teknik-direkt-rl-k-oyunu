import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { stateProblems } from '../model/integrity';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { findSeed, newGame, play, playToFirstMatch } from '../testkit';
import { finishUserMatch } from '../sim/userMatch';
import { deserializeGame, serializeGame } from '../save/save';
import { fixtureOutcome } from '../comp/cup';
import { BOARD_NOTE } from './board';
import { answerPress, pressEffect } from './press';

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
    expect(pressEffect(state, [1, 1])).toEqual({ morale: 0, board: 0, promised: 0, reactions: [], pledge: null });

    const squad = state.players.filter((p) => p.clubId === 0);
    const before = squad.map((p) => p.morale);
    const outcome = answerPress(state, [2, 2]);
    expect(outcome.promised).toBe(2);
    // Ton herkese aynı payı verir; üstüne yalnızca açıklamayı kendi gözüyle dinleyenlerin (yeni transfer, kadro
    // dışı kalan yıldız, genç) kişisel tepkisi biner.
    const own = new Map(outcome.reactions.map((r) => [r.player, r.delta]));
    squad.forEach((p, i) => expect(p.morale).toBe(Math.max(0, Math.min(100, before[i]! + outcome.morale + (own.get(p.id) ?? 0)))));
    expect(outcome.reactions.every((r) => r.group >= 0)).toBe(true);
    // Yanıtlanan toplantı ikinci kez yanıtlanamaz.
    expect(() => answerPress(state, [1, 1])).toThrow();
    expect(runQuery(state, 'press')!.topics).toEqual([]);
  });

  it('iddialı söz maçtan sonra hesaplaşır ve maç sonu toplantısı açılır', () => {
    const state = newGame('soz-3', 0);
    playToFirstMatch(state);
    answerPress(state, [2, 2]);
    const board = state.clubs[0]!.board;
    const before = board.confidence;
    const fixture = state.fixtures[state.press!.fixture]!;
    finishUserMatch(state);
    // Söz, maçın sonucuna göre hesaplaşır (kupada penaltılarla tur atlamak da kazanmaktır).
    const result = fixtureOutcome(state, fixture, 0);
    expect(board.confidence).toBe(before + 2 * (result === 2 ? P.promiseKept : P.promiseBroken));
    expect(runQuery(state, 'press')!.result).toBe(result);
    expect(state.press).toMatchObject({ phase: 1, fixture: fixture.id, promised: 0 });
    // Maç sonu konuları maçın olaylarına göre değişir (olay konusu düşebilir); ton etkisi konuya göre farklıdır. Senaryo
    // maçın gidişatından bağımsız olsun diye konular elle iki genel konuya kurulur (M3b).
    expect(state.press!.topics.length).toBeGreaterThan(0);
    expect(state.press!.topics.every((t) => t >= 0)).toBe(true);
    state.press!.topics = [3, 4];

    const outcome = answerPress(state, [0, 2]);
    expect(outcome.morale).toBe(P.postMorale[0]![result]! + P.postMorale[2]![result]!);
    expect(state.press).toBeNull();
  });

  it('kupa finalini penaltılarla kazanmak basın ve yönetim için galibiyettir', () => {
    // Kayıtlı senaryo: kullanıcının ilk maçı kupa finali, 90 dakika berabere, atışları kullanıcı kazanır.
    const run = (seed: string) => {
      const state = newGame(seed, 0);
      playToFirstMatch(state);
      answerPress(state, [2, 2]);
      const before = state.clubs[0]!.board.confidence;
      const fixture = state.fixtures[state.press!.fixture]!;
      const promised = state.press!.promised;
      finishUserMatch(state);
      const tie = fixture.cup >= 0 ? state.cups[fixture.cup]!.rounds[0]?.ties.find((t) => t.fixture === fixture.id) : undefined;
      return { state, before, fixture, tie, promised };
    };
    const seed = findSeed('soz', (s) => {
      const r = run(s);
      return r.fixture.hg === r.fixture.ag && r.tie !== undefined && r.tie.winner === 0;
    });
    const { state, before, fixture, tie, promised } = run(seed);
    expect(fixture.hg).toBe(fixture.ag);
    expect(tie!.pens).toHaveLength(2);
    expect(tie!.winner).toBe(0);
    // Normal skor berabere olsa da söz tutulmuş, basın açısından maç kazanılmış sayılır.
    // Güven toplamı maçın başka yönetim kalemlerini de taşır (maç sonucu, kupa); söz payı kendi kaleminden okunur (M3b).
    const note = state.clubs[0]!.board.notes.filter((n) => n.kind === BOARD_NOTE.promise);
    expect(note).toHaveLength(1);
    expect(promised).toBeGreaterThan(0);
    expect(note[0]!.delta).toBe(promised * P.promiseKept);
    expect(state.clubs[0]!.board.confidence).toBeGreaterThan(before);
    expect(runQuery(state, 'press')!.result).toBe(2);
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
    // Final penaltılarla biterse haber anahtarı ayrıdır.
    expect(keys.has('news.cupWinner') || keys.has('news.cupWinnerPens')).toBe(true);
    expect(state.news.length).toBeLessThanOrEqual(120);
    expect(new Set(state.news.map((n) => n.id)).size).toBe(state.news.length);
    const view = runQuery(state, 'news');
    expect(view[0]!.id).toBe(state.news[state.news.length - 1]!.id);
    for (const n of state.news) for (const v of Object.values(n.params)) expect(['string', 'number']).toContain(typeof v);
  }, 60_000);
});
