/**
 * v22 → v23: rakibe özel talimat (`Tactic.watch`) ve duran top düzeni (`Tactic.pieces`); süren maça hava ve video hakem (isteğe bağlı).
 * Eski kayıtta talimat boş, düzen karışık açılır, yani takım bıraktığı gibi oynar. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, serializeGame, stateProblems, type GameState, type Tactic } from '../../src/engine';
import { playToEnd } from '../../src/engine/match/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { setupMatch } from '../../src/engine/sim/matchday';

const sample = (version: number) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', `v${version}.json`), 'utf8'));
const mine = (game: GameState) => game.clubs[game.user.clubId]!;
const MIXED = { att: 0, def: 0, men: 0, fk: 0 };

describe('v22 → v23 (rakibe özel talimat ve duran top düzeni)', () => {
  it('göç yalnız yeni alanları boş değerleriyle ekler, girdiyi değiştirmez', () => {
    const envelope = sample(22);
    expect(envelope.schemaVersion).toBe(22);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[22 - MIN_SUPPORTED_VERSION]!(envelope.chunks);
    expect(JSON.stringify(envelope.chunks)).toBe(before);
    type Club = { tactic: Record<string, unknown> };
    const old = envelope.chunks.clubs as Club[];
    (out.clubs as Club[]).forEach((club, i) => expect(club.tactic).toEqual({ ...old[i]!.tactic, watch: [], pieces: MIXED }));
    const presets = (out.sim as { user: { presets: (Tactic | null)[] } }).user.presets;
    expect(presets.some((p) => p !== null)).toBe(true);
    for (const preset of presets) if (preset) expect([preset.watch, preset.pieces]).toEqual([[], MIXED]);
    for (const key of Object.keys(envelope.chunks)) {
      if (key !== 'clubs' && key !== 'sim' && key !== 'live') expect((out as Record<string, unknown>)[key]).toBe((envelope.chunks as Record<string, unknown>)[key]);
    }
  });

  it('süren maç da taşınır: iki takımın taktiği tamamlanır, maç açık havada ve VAR\'sız biter', () => {
    const game = deserializeGame(sample(22));
    const fixture = game.fixtures.find((f) => !f.played && f.cup < 0 && (f.home === game.user.clubId || f.away === game.user.clubId))!;
    const live = JSON.parse(JSON.stringify(setupMatch(game, fixture, true, [false, true]))) as Record<string, unknown> & { teams: { tactic: Record<string, unknown> }[] };
    delete live.weather;
    delete live.varRng;
    for (const team of live.teams) {
      delete team.tactic.watch;
      delete team.tactic.pieces;
    }
    const out = MIGRATIONS[22 - MIN_SUPPORTED_VERSION]!({ ...sample(22).chunks, live }) as unknown as { live: GameState['live'] };
    const ms = out.live!;
    for (const team of ms.teams) expect([team.tactic.watch, team.tactic.pieces]).toEqual([[], MIXED]);
    playToEnd(ms);
    expect(ms.period).toBe(4);
    expect([ms.weather, ms.varRng]).toEqual([undefined, undefined]);
  });

  it('v22 kaydı eski düzenle açılır; talimat ve düzen eski kariyerde verilebilir', () => {
    const game = deserializeGame(sample(22));
    expect(stateProblems(game)).toEqual([]);
    expect(game.clubs.every((c) => c.tactic.watch.length === 0 && JSON.stringify(c.tactic.pieces) === JSON.stringify(MIXED))).toBe(true);
    mine(game).tactic.pieces = { att: 2, def: 1, men: 2, fk: 1 };
    expect(stateProblems(game)).toEqual([]);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });

  it('v23 örneğindeki talimat ve duran top düzeni açılınca korunur', () => {
    const envelope = sample(23);
    expect(envelope.schemaVersion).toBe(23);
    const game = deserializeGame(envelope);
    const { watch, pieces } = mine(game).tactic;
    expect(watch).toHaveLength(1);
    expect(pieces).toEqual({ att: 1, def: 2, men: 1, fk: 2 });
    expect(game.user.presets[0]).toMatchObject({ watch, pieces });
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });
});
