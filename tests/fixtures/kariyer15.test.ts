/**
 * v15 kariyer kaydı: a957239 motoruyla (v15 şemasının son hali) oynanmış gerçek bir kariyer. Kulüp 5 ile başlanır,
 * kullanıcı maçlarını kendisi bitirir; menajer sezon içinde kovulup 17 numaralı kulübe geçer; 2026/27 sezonu kapanır,
 * kayıt 15 Eylül 2027'de alınır. Var olan örnek asla değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, autoPickUserLineup, decodeSaveFile, deserializeGame, finishUserMatch, hashGame, serializeGame,
  stateProblems, takeJob, type GameState,
} from '../../src/engine';

const load = () => deserializeGame(decodeSaveFile(gunzipSync(readFileSync(path.resolve(__dirname, 'saves', 'v15-kariyer.json.gz'))).toString('utf8')));

function play(game: GameState, days: number): void {
  const target = game.today + days;
  while (game.today < target) {
    const result = advance(game, { maxDays: target - game.today });
    if (result.stop === 'match') {
      autoPickUserLineup(game);
      finishUserMatch(game);
    } else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
    else if (result.stop === 'fired') takeJob(game, game.user.offers[0]!);
  }
}

describe('v15 kariyer kaydı (eski motorla oynanmış)', () => {
  it('açılır, eski geçmiş satırları yeni biçime taşınır ve kayıt bozulmadan oynanır', () => {
    const game = load();
    expect(game.meta).toMatchObject({ seed: 'kariyer-v15', managerName: 'Kariyer Menajer' });
    expect(game.user.clubId).toBe(17);
    expect(game.season).toBe(2027);
    expect(game.archive).toHaveLength(1);
    expect(stateProblems(game)).toEqual([]);
    // Eski satırlarda yarışma, dakika ve ilk on bir bilgisi yoktur: bilinmiyor (-1) olarak gelir.
    const lines = game.players.flatMap((p) => p.history);
    expect(lines.length).toBeGreaterThan(700);
    expect(lines.every((h) => h.season === 2026 && h.comp === -1 && h.mins === -1 && h.starts === -1)).toBe(true);

    // Sezon devrini de geçerek oynanır; yeni sezonun satırları yarışma ve dakikayla yazılır.
    while (game.season === 2027) play(game, 30);
    expect(stateProblems(game)).toEqual([]);
    const fresh = game.players.flatMap((p) => p.history).filter((h) => h.season === 2027);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((h) => h.comp >= 0 && h.mins >= 0)).toBe(true);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 120000);

  it('aynı kayıt aynı kararlarla aynı sonucu verir', () => {
    const a = load();
    const b = load();
    play(a, 45);
    play(b, 45);
    expect(hashGame(a)).toBe(hashGame(b));
  }, 60000);
});
