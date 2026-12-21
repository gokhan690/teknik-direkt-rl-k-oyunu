/**
 * V8'in isteğe bağlı oyuncu alanları (`rec`, `caLog`, `dev`, `trend`) ve `transfers.scarcity`: v18 kaydı bunlarsız açılır. Yokluk motorda
 * nötrdür (süre kaydı yok = nötr, kıtlık yok = 1, gelişim profili kimlikten sabit) ve açılıp oynanan iki oturum aynı sonucu verir;
 * oyunun ortasında kaydedip yüklemek, kesintisiz oynamayla aynı durumu verir. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, decodeSaveFile, deserializeGame, finishUserMatch, hashGame, serializeGame, stateProblems, type GameState,
} from '../../src/engine';

const file = path.resolve(__dirname, 'saves', 'v18.json');
const open = (): GameState => deserializeGame(decodeSaveFile(readFileSync(file, 'utf8')));

function play(game: GameState, days: number): void {
  const target = game.today + days;
  while (game.today < target) {
    const result = advance(game, { maxDays: target - game.today });
    if (result.stop === 'match') finishUserMatch(game);
    else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
  }
}

describe('v18 kaydı: V8 alanlarının yokluğu nötr ve belirleyicidir', () => {
  it('açılışta yeni alanlar yoktur (uydurma varsayılan yazılmaz) ve durum tutarlıdır', () => {
    const game = open();
    expect(game.transfers.scarcity).toBeUndefined();
    for (const p of game.players) {
      expect(p.rec).toBeUndefined();
      expect(p.caLog).toBeUndefined();
      expect(p.dev).toBeUndefined();
      expect(p.trend).toBeUndefined();
    }
    expect(stateProblems(game)).toEqual([]);
  });

  it('aynı v18 kaydını açıp oynayan iki oturum aynı durum özetini verir; gelişim profili ve kıtlık oynarken kurulur', () => {
    const a = open();
    const b = open();
    play(a, 90);
    play(b, 90);
    expect(hashGame(a)).toBe(hashGame(b));
    expect(a.players.some((p) => p.dev !== undefined)).toBe(true);
    expect(a.transfers.scarcity).toBeDefined();
    for (const p of a.players) {
      const q = b.players.find((x) => x.id === p.id)!;
      expect(q.dev).toBe(p.dev);
    }
    expect(stateProblems(a)).toEqual([]);
  }, 120_000);

  it('oyunun ortasında kaydedip yüklemek, kesintisiz oynamayla aynı durumu verir', () => {
    const straight = open();
    play(straight, 120);
    const split = open();
    play(split, 60);
    const reloaded = deserializeGame(serializeGame(split));
    play(reloaded, 60);
    expect(hashGame(reloaded)).toBe(hashGame(straight));
  }, 240_000);
});
