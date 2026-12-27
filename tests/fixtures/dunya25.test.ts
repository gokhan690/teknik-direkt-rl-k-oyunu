/**
 * v24 → v25: milli takım hocalığı (görev, teklif, geçmiş, son rapor) ve üç turlu Avrupa ön elemesi.
 * Eski kayıtta görev yoktur, süren kupa eski düzenini sürdürür, yeni düzen bir sonraki sezonda kurulur. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { advance, decodeSaveFile, deserializeGame, hashGame, runQuery, serializeGame, stateProblems, type GameState } from '../../src/engine';
import { startNational } from '../../src/engine/intl/job';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { resolveStop } from '../../src/engine/testkit';

type Raw = Record<string, unknown>;
const read = (name: string) => readFileSync(path.resolve(__dirname, 'saves', name));
const sample = (version: number) => decodeSaveFile(read(`v${version}.json`).toString('utf8'));
const world = () => deserializeGame(decodeSaveFile(gunzipSync(read('v15-world.json.gz')).toString('utf8')));

function play(game: GameState, done: () => boolean, onStop?: (stop: string) => void): void {
  for (let guard = 0; guard < 900 && !done(); guard++) {
    // Sınanan kupa düzeni ve milli görevdir: hoca kovulup yolu değiştirmesin.
    game.clubs[game.user.clubId]!.board.confidence = 60;
    const { stop } = advance(game, { maxDays: 7 });
    onStop?.(stop);
    resolveStop(game, stop);
  }
  expect(done()).toBe(true);
}

describe('v24 → v25 (milli takım hocalığı, üçüncü ön eleme turu)', () => {
  it('göç yalnız milli takım bölümüne boş görev alanlarını ekler, girdiyi değiştirmez', () => {
    const envelope = sample(24);
    expect(envelope.schemaVersion).toBe(24);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[24 - MIN_SUPPORTED_VERSION]!(envelope.chunks) as unknown as Raw;
    expect(JSON.stringify(envelope.chunks)).toBe(before);
    const old = envelope.chunks as unknown as Raw;
    expect(out.intl).toEqual({ ...(old.intl as Raw), job: null, offer: null, quiet: 0, past: [], report: null });
    for (const key of Object.keys(old)) if (key !== 'intl') expect(out[key]).toBe(old[key]);
  });

  it('v24 kaydı açılır: milli görev ve teklif yoktur, ekranı boş durumu gösterir', () => {
    const game = deserializeGame(sample(24));
    expect(stateProblems(game)).toEqual([]);
    expect(runQuery(game, 'national')).toMatchObject({ job: null, offer: null, past: [], report: false });
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });

  it('altı ülkeli eski kariyerde milli görev alınabilir: milli maçta durulur, kayıt açılıp kapanır', () => {
    const game = world();
    startNational(game, 0);
    let stops = 0;
    play(game, () => stops > 0 && game.intl.job!.p > 0, (stop) => {
      if (stop !== 'intl') return;
      stops++;
      const again = deserializeGame(serializeGame(game));
      expect(hashGame(again)).toBe(hashGame(game));
      expect(runQuery(again, 'home').national).not.toBeNull();
    });
    expect(stateProblems(game)).toEqual([]);
    expect(runQuery(game, 'national').report).toBe(true);
  }, 120_000);

  it('süren kupa eski düzeninde biter; ön turların yol ve hedef bilgisi yalnız yeni sezonun kupasında bulunabilir', () => {
    const game = world();
    const continental = () => game.cups.filter((c) => c.nation < 0);
    expect(continental().length).toBeGreaterThan(0);
    for (const cup of continental()) {
      for (const round of cup.pre ?? []) {
        expect(round.to).toBeUndefined();
        expect(round.path).toBeUndefined();
      }
      expect(() => runQuery(game, 'cup', { id: cup.id })).not.toThrow();
    }
    const season = game.season;
    play(game, () => game.season > season);
    expect(stateProblems(game)).toEqual([]);
    const archive = game.archive[game.archive.length - 1]!.cups.filter((c) => c.nation < 0);
    expect(archive.length).toBeGreaterThan(0);
    for (const cup of archive) expect(cup.winner).toBeGreaterThanOrEqual(0);
    for (const cup of continental()) expect(() => runQuery(game, 'cup', { id: cup.id })).not.toThrow();
  }, 120_000);
});
