/**
 * Ligler (talimat 11): v16 kaydı güncel şemaya taşınır. Depodaki v16 örneği değiştirilmez; okunur ve göçten geçirilir.
 * Yeni alan: `world.light` (kıta havuzu ülkeleri). Eski kayıtta havuz yoktur: liste boş gelir, kıta kupaları eski
 * düzende sürer; millî takım döngüsünün türü (kıta / dünya turnuvası) kayıtta tutulmaz, döngünün başladığı sezondan
 * hesaplanır.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, runQuery, SCHEMA_VERSION, serializeGame, stateProblems } from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';

type Raw = Record<string, unknown>;
const v16 = () => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', 'v16.json'), 'utf8'));
const v16to17 = MIGRATIONS[16 - MIN_SUPPORTED_VERSION]!;

describe('v16 → v17 (ligler: kıta havuzu)', () => {
  it('eski kayıtta kıta havuzu alanı yoktur; göç boş listeyle ekler ve girdiyi değiştirmez', () => {
    const envelope = v16();
    expect(envelope.schemaVersion).toBe(16);
    const world = (envelope.chunks as unknown as Raw).world as Raw;
    expect(world.light).toBeUndefined();
    const out = v16to17(envelope.chunks) as unknown as Raw;
    expect((out.world as Raw).light).toEqual([]);
    expect((out.world as Raw).background).toEqual(world.background);
    expect(world.light).toBeUndefined();
  });

  it('v16 örneği açılır, oynanır ve güncel sürümle yeniden kaydedilir', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const game = deserializeGame(v16());
    expect(game.world.light).toEqual([]);
    expect(stateProblems(game)).toEqual([]);
    // Lig kurallarında düşme play-off'u alanı yoktur (süren sezon eski kuralla biter).
    expect(game.comps.every((c) => c.rules.relPlayoff === undefined)).toBe(true);
    const table = runQuery(game, 'table', {});
    expect(table.relPlayoff).toBe(0);
    expect(table.playoffVsUpper).toBe(false);
    // Millî takım döngüsünün türü kayıtsız hesaplanır.
    const intl = runQuery(game, 'intl', {});
    expect([0, 1]).toContain(intl.cycle.kind);
    expect([0, 1, 2]).toContain(intl.cycle.summer);
    const again = deserializeGame(serializeGame(game));
    expect(again.world).toEqual(game.world);
    expect(serializeGame(game).schemaVersion).toBe(SCHEMA_VERSION);
  });
});
