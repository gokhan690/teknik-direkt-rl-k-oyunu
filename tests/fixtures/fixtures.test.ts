/**
 * Kayıt örnekleri: her şema sürümünden bir kayıt dosyası depoda durur ve güncel motorla
 * açılabildiği burada doğrulanır. Şema sürümü artınca yeni örnek şu komutla üretilir:
 *
 *   WRITE_FIXTURE=1 npx vitest run tests/fixtures
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  advance, createGame, decodeSaveFile, deserializeGame, encodeSaveFile, hashGame, markInboxRead, SCHEMA_VERSION,
  serializeGame,
} from '../../src/engine';

const dir = path.resolve(__dirname, 'saves');
const fileFor = (version: number) => path.join(dir, `v${version}.json`);

/** Örnek kayıt: birkaç hafta oynanmış, gelen kutusunda okunmuş ve okunmamış kayıtlar olan oyun. */
function buildSample() {
  const game = createGame({ seed: 'ornek-kayit', managerName: 'Örnek Menajer' });
  for (let i = 0; i < 6; i++) advance(game, { maxDays: 7 });
  markInboxRead(game, 1);
  advance(game, { maxDays: 3 });
  return game;
}

describe('kayıt örnekleri', () => {
  it.runIf(process.env.WRITE_FIXTURE)('güncel şema sürümünün örneğini yazar', () => {
    const file = fileFor(SCHEMA_VERSION);
    if (existsSync(file)) throw new Error(`${file} zaten var; var olan örnek asla değiştirilmez.`);
    writeFileSync(file, encodeSaveFile(serializeGame(buildSample())) + '\n');
  });

  it('her şema sürümü için bir örnek dosya var', () => {
    const versions = readdirSync(dir)
      .map((name) => /^v(\d+)\.json$/.exec(name)?.[1])
      .filter((v): v is string => v !== undefined)
      .map(Number)
      .sort((a, b) => a - b);
    expect(versions).toEqual(Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1));
  });

  it.each(Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1))('v%i örneği güncel motorla açılır ve oynanır', (version) => {
    const envelope = decodeSaveFile(readFileSync(fileFor(version), 'utf8'));
    expect(envelope.schemaVersion).toBe(version);
    const game = deserializeGame(envelope);
    expect(game.meta).toMatchObject({ seed: 'ornek-kayit', managerName: 'Örnek Menajer' });
    expect(game.inbox.length).toBeGreaterThan(0);

    // Yüklenen oyun ilerletilebilir ve yeniden kaydedilebilir.
    const result = advance(game, { maxDays: 30 });
    expect(result.daysAdvanced).toBeGreaterThan(0);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  });

  it('güncel sürümün örneği, bugün üretilen kayıtla birebir aynı', () => {
    // Bu test kırılırsa durum şekli değişmiş demektir: SCHEMA_VERSION artırılmalı ve migration yazılmalı.
    const stored = readFileSync(fileFor(SCHEMA_VERSION), 'utf8').trimEnd();
    expect(encodeSaveFile(serializeGame(buildSample()))).toBe(stored);
  });
});
