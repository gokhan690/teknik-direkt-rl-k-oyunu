/**
 * B7 + C13: v15 kaydı güncel şemaya taşınır. Depodaki v15 örneği değiştirilmez; okunur, eski şekliyle birkaç
 * basın kaydı ve bir sezon ödülü eklenir, sonra göçten geçirilir.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, runQuery, serializeGame, stateProblems } from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';

type Raw = Record<string, unknown>;
const v15 = () => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', 'v15.json'), 'utf8'));
const v15to16 = MIGRATIONS[15 - MIN_SUPPORTED_VERSION]!;

describe('v15 → v16 (B7 istatistik/ödül/kart, C13 basın/yönetim)', () => {
  it('eski kayıtta B7 alanları yoktur; göç doldurur', () => {
    const envelope = v15();
    expect(envelope.schemaVersion).toBe(15);
    const chunks = envelope.chunks as unknown as Raw;
    const players = chunks.players as Raw[];
    expect(players.every((p) => p.suspRed === undefined)).toBe(true);
    const withHistory = players.find((p) => (p.history as Raw[]).length > 0);
    // Eski sezon ödülü: tek kulüp biliniyor (ya da oyuncu serbest: null).
    const archive = [...(chunks.archive as Raw[]), { season: 2024, awards: [{ kind: 0, player: 1, club: 3, value: 25 }, { kind: 1, player: 2, club: null, value: 9 }] }];
    const out = v15to16({ ...envelope.chunks, archive } as never) as unknown as Raw;
    for (const p of out.players as Raw[]) {
      expect(p.suspRed).toEqual([0, 0, 0]);
      for (const h of p.history as Raw[]) expect(h).toMatchObject({ comp: -1, mins: -1, starts: -1 });
    }
    for (const c of out.clubs as Raw[]) for (const p of c.u19 as Raw[]) expect(p.suspRed).toEqual([0, 0, 0]);
    const awards = (out.archive as Raw[]).at(-1)!.awards as Raw[];
    expect(awards.map((w) => w.clubs)).toEqual([[3], []]);
    expect(awards.map((w) => w.club)).toEqual([3, null]);
    // Göç saftır: girdi değişmez.
    expect(players.every((p) => p.suspRed === undefined)).toBe(true);
    if (withHistory) expect((withHistory.history as Raw[])[0]!.comp).toBeUndefined();
  });

  it('eski kayıtta C13 alanları yoktur; göç basın hafızasını ve yönetim hedeflerini doldurur', () => {
    const envelope = v15();
    const chunks = envelope.chunks as unknown as Raw;
    const sim = chunks.sim as Raw;
    const user = (sim.user as Raw).clubId as number;
    const today = sim.today as number;
    const mine = (chunks.players as Raw[]).filter((p) => p.clubId === user).map((p) => p.id as number);
    const media = sim.media as Raw;
    expect((chunks.clubs as Raw[]).every((c) => (c.board as Raw).notes === undefined && (c.board as Raw).euroGoal === undefined)).toBe(true);
    // Eski şekil: söz (erteleme nedeni yok), hafıza kaydı (maç/kulüp/kapanış yok), bekleyen "aynı muhabir sorar".
    media.pledges = [{ player: mine[0], journalist: 0, made: today - 3, due: today + 4, missed: 0 }];
    media.log = [
      { day: today - 3, journalist: 0, topic: 6, player: mine[0], tone: 2, pledge: 0 },
      { day: today - 20, journalist: 0, topic: 6, player: mine[1], tone: 2, pledge: 2 },
      { day: today - 9, journalist: 1, topic: 9, player: -1, tone: 1, pledge: -1 },
    ];
    media.follow = [
      { day: today - 20, journalist: 0, topic: 6, player: mine[1], tone: 2, pledge: 2 },
      { day: today - 25, journalist: 0, topic: 6, player: mine[2], tone: 2, pledge: 1 },
    ];
    const game = deserializeGame(envelope);
    expect(stateProblems(game)).toEqual([]);
    expect(game.media.pledges).toEqual([{ player: mine[0], journalist: 0, made: today - 3, due: today + 4, missed: 0, excuse: -1 }]);
    expect(game.media.log.map((m) => [m.fixture, m.ref, m.at - m.day])).toEqual([[-1, -1, 0], [-1, -1, 0], [-1, -1, 0]]);
    // Bekleyen soru artık sözün sonucunu konu olarak taşır: tutulmayan 8, tutulan 7.
    expect(game.media.follow.map((m) => [m.topic, m.player, m.fixture, m.ref])).toEqual([[8, mine[1], -1, -1], [7, mine[2], -1, -1]]);
    for (const club of game.clubs) {
      expect(club.board).toMatchObject({ euroCup: -1, euroGoal: -1, wageGoal: club.fin.wageBudget, notes: [] });
    }
    // Görünümler eski kayıtla çalışır: Avrupa hedefi yok, maaş hedefi bugünkü bütçe, gerekçe listesi boş.
    const career = runQuery(game, 'career').board;
    expect(career.europe).toBeNull();
    expect(career.wages!.goal).toBe(game.clubs[user]!.fin.wageBudget);
    expect(career.notes).toEqual([]);
    const memory = runQuery(game, 'media');
    expect(memory.pledges[0]).toMatchObject({ excuse: -1 });
    expect(memory.memory.every((m) => m.club === '' || m.club === null || m.club === undefined)).toBe(true);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  });
});
