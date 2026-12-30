import { beforeAll, describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { advance, advanceResult, beginAdvance, seasonStartsNext, stepAdvance } from '../sim/advance';
import { hashGame } from '../sim/queries';
import { saveSlices, saveTexts } from '../save/save';
import { newGame, playToFirstMatch } from '../testkit';
import { cloneSlices, cloneTree } from './clone';

/** Dilimli işi sonuna kadar sürer; sonucu ve kaç kez ara verdiğini döndürür. */
function drain<T>(work: Generator<undefined, T, undefined>): { value: T; pauses: number } {
  for (let pauses = 0; ; pauses++) {
    const step = work.next();
    if (step.done) return { value: step.value, pauses };
  }
}

let game: GameState;

beforeAll(() => {
  game = newGame('kopya', 0);
  playToFirstMatch(game);
});

describe('oyun durumunun kopyası', () => {
  it('tek seferde ve dilimli kopya aslıyla birebir aynıdır (alan sırası dahil)', () => {
    const text = JSON.stringify(game);
    const sliced = drain(cloneSlices(game));
    expect(JSON.stringify(cloneTree(game))).toBe(text);
    expect(JSON.stringify(sliced.value)).toBe(text);
    expect(sliced.value).toEqual(game);
    expect(sliced.pauses).toBeGreaterThan(5);
  });

  it('kopya asıldan bağımsızdır: hiçbir nesne paylaşılmaz', () => {
    const copy = drain(cloneSlices(game)).value;
    const shared: string[] = [];
    const walk = (a: unknown, b: unknown, path: string): void => {
      if (typeof a !== 'object' || a === null) return;
      if (a === b) shared.push(path);
      for (const key of Object.keys(a)) walk((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`);
    };
    walk(game, copy, 'durum');
    expect(shared).toEqual([]);
  });

  it('düz bayt dizisi de kopyalanır', () => {
    const source = { bytes: new Uint8Array([1, 2, 3]) };
    const copy = cloneTree(source);
    source.bytes[0] = 9;
    expect([...copy.bytes]).toEqual([1, 2, 3]);
  });
});

describe('dilimli işler tek seferlik işle aynı sonucu verir', () => {
  it('kayıt metinleri', () => {
    const sliced = drain(saveSlices(game));
    expect(sliced.value).toEqual(saveTexts(game));
    expect(sliced.pauses).toBeGreaterThan(3);
  });

  it('gün gün ilerleme', () => {
    const whole = newGame('gun-gun', 1);
    const steps = cloneTree(whole);
    const days: string[] = [];
    const expected = advance(whole, { maxDays: 7, onDay: (done, total) => days.push(`${done}/${total}`) });
    const run = beginAdvance(steps, 7);
    const seen: string[] = [];
    while (stepAdvance(run, { onDay: (done, total) => seen.push(`${done}/${total}`) }));
    expect(advanceResult(run)).toEqual(expected);
    expect(hashGame(steps)).toBe(hashGame(whole));
    expect(seen).toEqual(days);
    // Durmuş ilerleme yeniden çağrılınca gün geçirmez.
    expect(stepAdvance(run)).toBe(false);
    expect(advanceResult(run)).toEqual(expected);
  });

  it('sezonu kuran gün önceden bilinir', () => {
    const g = newGame('sezon-gunu', 0);
    expect(seasonStartsNext(g)).toBe(false);
    g.queue.push({ day: g.today + 1, priority: 0, seq: 0, type: 'newSeason', arg: 0 });
    expect(seasonStartsNext(g)).toBe(true);
  });
});
