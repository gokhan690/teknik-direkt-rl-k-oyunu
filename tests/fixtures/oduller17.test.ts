/**
 * v16 → v17 (ödüller / kartlar bölümü): kart kuralları yarışmanın kendi kaydına taşınır (lig `rules.cards`, kupa
 * `cards`), oyuncuya hastalık dönüşü günü eklenir. Depodaki v16 örneği değiştirilmez; okunur ve göçten geçirilir.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, decodeSaveFile, deserializeGame, finishUserMatch, hashGame, serializeGame, stateProblems, type GameState,
} from '../../src/engine';
import { BALANCE } from '../../src/engine/balance';
import { MIGRATIONS, MIN_SUPPORTED_VERSION, SCHEMA_VERSION } from '../../src/engine/save/save';

type Raw = Record<string, unknown>;
const file = path.resolve(__dirname, 'saves', 'v16.json');
const v16 = () => decodeSaveFile(readFileSync(file, 'utf8'));
const v16to17 = MIGRATIONS[16 - MIN_SUPPORTED_VERSION]!;

function play(game: GameState, days: number): void {
  const target = game.today + days;
  while (game.today < target) {
    const result = advance(game, { maxDays: target - game.today });
    if (result.stop === 'match') finishUserMatch(game);
    else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
  }
}

describe('v16 → v17 (kart kuralları yarışmada, hastalık dönüşü oyuncuda)', () => {
  it('eski kayıtta yeni alanlar yoktur; göç eski sabitlerle doldurur ve girdiyi değiştirmez', () => {
    const before = readFileSync(file, 'utf8');
    const envelope = v16();
    expect(envelope.schemaVersion).toBe(16);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const chunks = envelope.chunks as unknown as Raw;
    const snapshot = JSON.stringify(chunks);
    const comps = chunks.comps as Raw[];
    const cups = chunks.cups as Raw[];
    const players = chunks.players as Raw[];
    expect(comps.every((c) => (c.rules as Raw).cards === undefined)).toBe(true);
    expect(cups.every((c) => c.cards === undefined)).toBe(true);
    expect(players.every((p) => p.ill === undefined)).toBe(true);

    const out = v16to17(envelope.chunks as never) as unknown as Raw;
    // Lig ve ulusal kupalar: eski sabitler (2. sarıdan 1, doğrudan kırmızıdan 2 maç; ceza taşınır; sezon içinde silme yok).
    for (const c of out.comps as Raw[]) {
      expect((c.rules as Raw).cards).toEqual({ redBan: [1, 2], carryRed: true, wipeAfterTies: 0, wipeAfterQual: false });
    }
    for (const c of out.cups as Raw[]) {
      const continental = (c.nation as number) < 0;
      expect(c.cards).toEqual({ redBan: [1, 2], carryRed: true, wipeAfterTies: continental ? 4 : 0, wipeAfterQual: continental });
    }
    for (const p of out.players as Raw[]) expect(p.ill).toBe(0);
    for (const c of out.clubs as Raw[]) for (const p of c.u19 as Raw[]) expect(p.ill).toBe(0);
    // Göç saftır: girdi ve depodaki dosya değişmez.
    expect(JSON.stringify(chunks)).toBe(snapshot);
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it('göç edilen kayıt açılır, oynanır ve yeniden kaydedilir; kurallar süren sezonda eski davranışı korur', () => {
    const game = deserializeGame(v16());
    expect(stateProblems(game)).toEqual([]);
    expect(game.comps.every((c) => c.rules.cards.redBan.join() === BALANCE.sim.redBan.join() && c.rules.cards.carryRed)).toBe(true);
    for (const cup of game.cups) expect(cup.cards.wipeAfterQual).toBe(cup.nation < 0);
    expect(game.players.every((p) => p.ill === 0)).toBe(true);
    play(game, 45);
    expect(stateProblems(game)).toEqual([]);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 240000);
});
