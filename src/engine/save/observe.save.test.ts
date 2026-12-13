/** v15 → v16 (C10): kulüplerin sahada gösterdiği oyun geçmişi ve süren maçtaki gözlem alanları. */

import { describe, expect, it } from 'vitest';
import { stateProblems } from '../model/integrity';
import { advance } from '../sim/advance';
import { hashGame } from '../sim/queries';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { newGame, play, playToFirstMatch } from '../testkit';
import { deserializeGame, expandPlayerRows, serializeGame, type SaveEnvelope } from './save';

describe('v15 kaydı — gözlem alanları', () => {
  it('kulüpler boş gösterilen oyun geçmişiyle, süren maç sıfırdan sayan gözlemle açılır; oyun kaldığı yerden sürer', () => {
    const g = newGame('kayıt-v15-gözlem', 4);
    playToFirstMatch(g);
    play(g, 21);
    while (g.pending === null) advance(g, { maxDays: 30 });
    expect(g.clubs.some((c) => c.shown.length > 0)).toBe(true);
    startUserMatch(g);
    stepUserMatch(g, 1500);
    const envelope = serializeGame(g);
    type Raw = Record<string, unknown>;
    const drop = (value: Raw, keys: string[]): Raw => {
      const copy = { ...value };
      for (const key of keys) delete copy[key];
      return copy;
    };
    // v15 kaydında oyuncu alt kayıtları nesne biçimindedir (anahtarsız dizi biçimi şema 18 ile geldi).
    const chunks = expandPlayerRows(envelope.chunks);
    const live = chunks.live as Raw & { teams: Raw[] };
    const old: SaveEnvelope = {
      ...envelope,
      schemaVersion: 15,
      chunks: {
        ...chunks,
        clubs: (chunks.clubs as Raw[]).map((c) => drop(c, ['shown'])),
        live: { ...live, teams: live.teams.map((t) => drop(t, ['longs', 'read', 'log'])) },
      },
    };
    const loaded = deserializeGame(old);
    expect(stateProblems(loaded)).toEqual([]);
    for (const club of loaded.clubs) expect(club.shown).toEqual([]);
    for (const team of loaded.live!.teams) {
      expect(team.longs).toBe(0);
      expect(team.read).toEqual([0, 0, 0, 0]);
      expect(team.log).toEqual([]);
    }
    // Gözlem alanları dışında kayıt aynıdır.
    expect(loaded.managers).toEqual(g.managers);
    expect(loaded.live!.score).toEqual(g.live!.score);
    expect(finishUserMatch(loaded).players.length).toBeGreaterThan(0);
    // Biten maç iki kulübün de geçmişine yazılır; oyun sürer ve yeniden kaydedilir.
    expect(loaded.clubs.filter((c) => c.shown.length === 3)).toHaveLength(2);
    play(loaded, 20);
    expect(stateProblems(loaded)).toEqual([]);
    expect(hashGame(deserializeGame(serializeGame(loaded)))).toBe(hashGame(loaded));
  });
});
