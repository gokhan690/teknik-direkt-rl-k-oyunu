/**
 * v20 → v21: oyuncunun kendi piyasa payı (`Player.worth`) ve lig piyasa payı işareti (`transfers.leagues`). İkisi de yalnız kariyer kurulurken
 * yazılır: süren kariyerde alanlar yok kalır, göç hiçbir şeyi değiştirmez ve değerlemeye lig payı girmez. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, SCHEMA_VERSION, serializeGame, stateProblems } from '../../src/engine';
import { marketContext, marketValue } from '../../src/engine/player/value';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';

const sample = (version: number) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', `v${version}.json`), 'utf8'));

describe('v20 → v21 (gerçek piyasa değerleri)', () => {
  it('göç hiçbir alanı değiştirmez ve eklemez', () => {
    const envelope = sample(20);
    expect(envelope.schemaVersion).toBe(20);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[20 - MIN_SUPPORTED_VERSION]!(envelope.chunks);
    expect(JSON.stringify(out)).toBe(before);
    expect(JSON.stringify(envelope.chunks)).toBe(before);
  });

  it('v20 kaydı açılır: oyuncularda kendi payı, dünyada lig payı yoktur', () => {
    const game = deserializeGame(sample(20));
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(21);
    expect(stateProblems(game)).toEqual([]);
    expect(game.transfers.leagues).toBeUndefined();
    expect(marketContext(game).leagueOf).toBeUndefined();
    expect(game.players.every((p) => p.worth === undefined)).toBe(true);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });

  it('v21 örneğindeki pay ve işaret açılınca korunur, değeri etkiler', () => {
    const envelope = sample(21);
    expect(envelope.schemaVersion).toBe(21);
    const game = deserializeGame(envelope);
    expect(game.transfers.leagues).toBe(1);
    const p = game.players.find((x) => x.worth !== undefined)!;
    expect(p.worth![0]).toBe(-350);
    const ctx = marketContext(game);
    const own = marketValue(p, game.today, ctx);
    const plain = marketValue({ ...p, worth: undefined }, game.today, ctx);
    expect(own / plain).toBeGreaterThan(0.6);
    expect(own / plain).toBeLessThan(0.85);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });
});
