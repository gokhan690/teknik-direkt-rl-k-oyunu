/**
 * v25 → v26: Avrupa dışı ligler. Dünya bilgisine boş `outer` listesi gelir; süren kariyere yeni lig eklenmez (yalnız yeni oyunda seçilir).
 * Aynı sürümde oyuncunun sayı listeleri kayıtta kısa metne geçti; eski kayıtların liste biçimi okunmaya devam eder.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { advance, decodeSaveFile, deserializeGame, encodeSaveFile, hashGame, runQuery, serializeGame, stateProblems } from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { resolveStop } from '../../src/engine/testkit';

type Raw = Record<string, unknown>;
const read = (name: string) => readFileSync(path.resolve(__dirname, 'saves', name));
const sample = (version: number) => decodeSaveFile(read(`v${version}.json`).toString('utf8'));

describe('v25 → v26 (Avrupa dışı ligler)', () => {
  it('göç yalnız dünya bilgisine boş listeyi ekler, girdiyi değiştirmez', () => {
    const envelope = sample(25);
    expect(envelope.schemaVersion).toBe(25);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[25 - MIN_SUPPORTED_VERSION]!(envelope.chunks) as unknown as Raw;
    expect(JSON.stringify(envelope.chunks)).toBe(before);
    const old = envelope.chunks as unknown as Raw;
    expect(out.world).toEqual({ ...(old.world as Raw), outer: [] });
    for (const key of Object.keys(old)) if (key !== 'world') expect(out[key]).toBe(old[key]);
  });

  it('v25 kaydının oyuncu listeleri birebir açılır ve yeni biçimde yazılınca küçülür', () => {
    const envelope = sample(25);
    const raw = envelope.chunks.players as unknown[][];
    const game = deserializeGame(envelope);
    expect(stateProblems(game)).toEqual([]);
    // Satırın 8, 9 ve 10. alanları: özellikler, mevkiler, gizli özellikler.
    for (const [i, p] of game.players.entries()) expect([p.attrs, p.pos, p.hidden]).toEqual(raw[i]!.slice(8, 11));
    const again = serializeGame(game);
    expect((again.chunks.players as unknown[][]).every((r) => r.slice(8, 11).every((x) => typeof x === 'string'))).toBe(true);
    expect(JSON.stringify(again.chunks.players).length).toBeLessThan(0.9 * JSON.stringify(raw).length);
    const restored = deserializeGame(decodeSaveFile(encodeSaveFile(again)));
    expect(restored).toEqual(game);
    expect(hashGame(restored)).toBe(hashGame(game));
  });

  it('altı ülkeli eski kariyer oynanmaya devam eder: yeni lig, kulüp ya da kupa eklenmez', () => {
    const game = deserializeGame(decodeSaveFile(gunzipSync(read('v15-world.json.gz')).toString('utf8')));
    expect(game.world.outer).toEqual([]);
    const clubs = game.clubs.length;
    const nations = new Set(game.comps.map((c) => c.nation));
    const season = game.season;
    for (let guard = 0; guard < 900 && game.season === season; guard++) {
      game.clubs[game.user.clubId]!.board.confidence = 60;
      resolveStop(game, advance(game, { maxDays: 7 }).stop);
    }
    expect(game.season).toBe(season + 1);
    expect(game.world.outer).toEqual([]);
    expect(game.clubs).toHaveLength(clubs);
    expect(new Set(game.comps.map((c) => c.nation))).toEqual(nations);
    expect(stateProblems(game)).toEqual([]);
    expect(() => runQuery(game, 'home')).not.toThrow();
  }, 120_000);
});
