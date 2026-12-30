/**
 * v26 → v27: Avrupa dışı kıta kupaları. Durumun biçimi değişmez; süren kariyere kupa, ülke ya da kulüp eklenmez (yalnız yeni oyunda gelir).
 * `v26-dis.json.gz`, v26 şemasının son commit'indeki motorla üretildi: Suudi ligi açık, 75. gün.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { advance, decodeSaveFile, deserializeGame, hashGame, OUTER_NATIONS, runQuery, serializeGame, stateProblems } from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { resolveStop } from '../../src/engine/testkit';

type Raw = Record<string, unknown>;
const read = (name: string) => readFileSync(path.resolve(__dirname, 'saves', name));

describe('v26 → v27 (kıta kupaları)', () => {
  it('göç hiçbir alana dokunmaz ve girdiyi değiştirmez', () => {
    const envelope = decodeSaveFile(read('v26.json').toString('utf8'));
    expect(envelope.schemaVersion).toBe(26);
    const out = MIGRATIONS[26 - MIN_SUPPORTED_VERSION]!(envelope.chunks) as unknown as Raw;
    const old = envelope.chunks as unknown as Raw;
    expect(Object.keys(out)).toEqual(Object.keys(old));
    for (const key of Object.keys(old)) expect(out[key]).toBe(old[key]);
  });

  it('v26’da Suudi ligiyle başlayan kariyer aynı kulüplerle, kıta kupası olmadan sürer', () => {
    const envelope = decodeSaveFile(gunzipSync(read('v26-dis.json.gz')).toString('utf8'));
    expect(envelope.schemaVersion).toBe(26);
    const game = deserializeGame(envelope);
    expect(game.world).toMatchObject({ outer: [OUTER_NATIONS[2]], light: [], background: [] });
    const names = game.clubs.map((c) => c.name);
    const season = game.season;
    for (let guard = 0; guard < 900 && game.season === season; guard++) {
      game.clubs[game.user.clubId]!.board.confidence = 70;
      resolveStop(game, advance(game, { maxDays: 7 }).stop);
    }
    expect(game.season).toBe(season + 1);
    expect(game.clubs.map((c) => c.name)).toEqual(names);
    expect(game.world.outer).toEqual([OUTER_NATIONS[2]]);
    expect(game.cups.filter((c) => c.nation < 0)).toEqual([]);
    expect(stateProblems(game)).toEqual([]);
    for (const view of ['home', 'career', 'records'] as const) expect(() => runQuery(game, view)).not.toThrow();
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 60_000);
});
