/**
 * Eski kayıtlarda U19 gençlerinin milli sayaçları (W1b): v13 göçü eskiden yalnız `players` listesine `caps`/`intGoals`
 * ekliyor, U19 kadrolarını (v5'ten beri) atlıyordu; terfi eden gencin değeri NaN oluyordu. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { acknowledgeSeasonEnd, advance, decodeSaveFile, deserializeGame, finishUserMatch, type GameState } from '../../src/engine';

const fileFor = (version: number) => path.resolve(__dirname, 'saves', `v${version}.json`);

function nonFinite(game: GameState): string[] {
  const bad: string[] = [];
  const check = (p: GameState['players'][number], where: string) => {
    if (!Number.isFinite(p.value) || !Number.isFinite(p.caps) || !Number.isFinite(p.intGoals)) bad.push(`${where}:${p.id}`);
    if (p.contract && !Number.isFinite(p.contract.wage)) bad.push(`${where}:${p.id}:wage`);
  };
  for (const p of game.players) check(p, 'players');
  for (const c of game.clubs) for (const y of c.u19) check(y, `u19/${c.id}`);
  return bad;
}

describe('eski kayıt: U19 milli sayaçları', () => {
  it('v5 örneği açılır, sezon devrinden geçer; hiçbir oyuncunun değeri, ücreti ya da milli sayacı sonsuz/NaN değil', () => {
    const game = deserializeGame(decodeSaveFile(readFileSync(fileFor(5), 'utf8')));
    expect(game.clubs.some((c) => c.u19.length > 0)).toBe(true);
    expect(nonFinite(game)).toEqual([]);
    const season = game.season;
    while (game.season === season) {
      const result = advance(game, { maxDays: 30 });
      if (result.stop === 'match') finishUserMatch(game);
      else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
    }
    expect(nonFinite(game)).toEqual([]);
  }, 60000);

  it('v18 kaydında eksik kalmış U19 sayacı açılışta 0 olur', () => {
    const envelope = decodeSaveFile(readFileSync(fileFor(18), 'utf8'));
    const clubs = envelope.chunks.clubs as { u19: Record<string, unknown>[] }[];
    const youth = clubs.find((c) => c.u19.length > 0)!.u19[0]!;
    delete youth.caps;
    delete youth.intGoals;
    const game = deserializeGame(envelope);
    expect(nonFinite(game)).toEqual([]);
    const id = youth.id as number;
    const found = game.clubs.flatMap((c) => c.u19).find((y) => y.id === id);
    expect(found?.caps).toBe(0);
    expect(found?.intGoals).toBe(0);
  });
});
