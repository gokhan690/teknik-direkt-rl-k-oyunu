/**
 * v21 → v22: top rakipteyken ikinci diziliş (`Tactic.defShape`) ve gün gün antrenman programı (`Club.regime`: `week`, `assist`, `done`).
 * Eski kayıtta ikisi de kapalı açılır: tek diziliş ve haftalık düzen, yani kariyer bıraktığı gibi sürer. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  decodeSaveFile, deserializeGame, hashGame, runQuery, serializeGame, setProgram, setUserSecond, stateProblems, type GameState, type Tactic,
} from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';

const sample = (version: number) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', `v${version}.json`), 'utf8'));
const mine = (game: GameState) => game.clubs[game.user.clubId]!;

describe('v21 → v22 (iki diziliş ve antrenman programı)', () => {
  it('göç yalnız yeni alanları boş değerleriyle ekler, girdiyi değiştirmez', () => {
    const envelope = sample(21);
    expect(envelope.schemaVersion).toBe(21);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[21 - MIN_SUPPORTED_VERSION]!(envelope.chunks);
    expect(JSON.stringify(envelope.chunks)).toBe(before);
    type Club = { tactic: Record<string, unknown>; regime: Record<string, unknown> };
    const old = envelope.chunks.clubs as Club[];
    (out.clubs as Club[]).forEach((club, i) => {
      expect(club.tactic).toEqual({ ...old[i]!.tactic, defShape: null });
      expect(club.regime).toEqual({ ...old[i]!.regime, week: [], assist: false, done: [] });
    });
    const presets = (out.sim as { user: { presets: (Tactic | null)[] } }).user.presets;
    expect(presets.some((p) => p !== null)).toBe(true);
    for (const preset of presets) if (preset) expect(preset.defShape).toBeNull();
    for (const key of Object.keys(envelope.chunks)) {
      if (key !== 'clubs' && key !== 'sim' && key !== 'live') expect((out as Record<string, unknown>)[key]).toBe((envelope.chunks as Record<string, unknown>)[key]);
    }
  });

  it('v21 kaydı tek diziliş ve haftalık düzenle açılır; ikisi de eski kariyerde açılabilir', () => {
    const game = deserializeGame(sample(21));
    expect(stateProblems(game)).toEqual([]);
    expect(game.clubs.every((c) => c.tactic.defShape === null && c.regime.week.length === 0 && !c.regime.assist)).toBe(true);
    expect(runQuery(game, 'training').program).toEqual({ mode: 0, days: [] });
    setUserSecond(game, mine(game).tactic.formation === 0 ? 12 : 0);
    setProgram(game, 2);
    expect(mine(game).tactic.defShape!.map).toHaveLength(11);
    expect(runQuery(game, 'training').program.days).toHaveLength(7);
    expect(stateProblems(game)).toEqual([]);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });

  it('v22 örneğindeki ikinci diziliş ve program açılınca korunur', () => {
    const envelope = sample(22);
    expect(envelope.schemaVersion).toBe(22);
    const game = deserializeGame(envelope);
    const club = mine(game);
    expect(club.tactic.defShape!.map[0]).toBe(0);
    expect(game.user.presets[0]!.defShape).toEqual(club.tactic.defShape);
    expect(club.regime.week).toHaveLength(7);
    expect(club.regime.done).toEqual([1, 0]);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });
});
