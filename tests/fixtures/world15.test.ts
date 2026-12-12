/**
 * v15 dünya kaydı: altı ülke yüklü (ülke başına 8 + 4 kulüp), sezonun 20. günü; kıta kupalarının ön elemesi
 * sürüyor. Dosya, v15 şemasının son commit'indeki motorla üretildi (eski katılım düzeni: 20 / 16 / 8 kulüp,
 * lig aşaması 16 takım × 6 maç). Var olan örnek asla değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, decodeSaveFile, deserializeGame, finishUserMatch, hashGame, serializeGame, stateProblems, type GameState,
} from '../../src/engine';

function play(game: GameState, days: number): void {
  const target = game.today + days;
  while (game.today < target) {
    const result = advance(game, { maxDays: target - game.today });
    if (result.stop === 'match') finishUserMatch(game);
    else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
  }
}

describe('v15 dünya kaydı (eski kıta kupası katılımı)', () => {
  it('açılır; süren sezon eski düzende biter, yeni sezon 2026/27 katılım düzeniyle kurulur', () => {
    const envelope = decodeSaveFile(gunzipSync(readFileSync(path.resolve(__dirname, 'saves', 'v15-world.json.gz'))).toString('utf8'));
    expect(envelope.schemaVersion).toBe(15);
    const game = deserializeGame(envelope);
    expect(game.meta).toMatchObject({ seed: 'ornek-dunya-v15', managerName: 'Örnek Menajer' });
    // Yeni alanlar boş gelir: arka plan ülkesi yok; süren kariyerde paketin önceki sezon kaydı kullanılmaz.
    expect(game.world).toEqual({ active: [0], background: [], prev: [] });
    expect(stateProblems(game)).toEqual([]);
    // Süren sezonun lig kurallarında zincir alanı yoktur: eşitlik eski `h2h` alanıyla bozulmaya devam eder.
    expect(game.comps.every((c) => c.rules.tie === undefined)).toBe(true);
    const continental = () => game.cups.filter((c) => c.nation < 0);
    const nation = (club: number) => game.clubs[club]!.nation;
    expect(continental().map((c) => [c.clubs.length, c.groupRounds, c.qual?.ties.length ?? 0])).toEqual([[20, 6, 4], [16, 6, 4], [8, 6, 0]]);

    const season = game.season;
    while (game.pending?.kind !== 'seasonEnd') {
      const result = advance(game, { maxDays: 7 });
      if (result.stop === 'match') finishUserMatch(game);
      expect(game.season).toBe(season);
    }
    // Eski düzen korunur: 16 / 16 / 12 takımlı lig aşaması, altışar maç; kupalar şampiyonunu bulur.
    expect(continental().map((c) => [c.groups[0]!.clubs.length, c.groupRounds])).toEqual([[16, 6], [16, 6], [12, 6]]);
    for (const cup of continental()) expect(cup.winner).toBeGreaterThanOrEqual(0);
    expect(game.fixtures.every((f) => f.played && f.home >= 0 && f.away >= 0)).toBe(true);
    expect(stateProblems(game)).toEqual([]);

    acknowledgeSeasonEnd(game);
    while (game.season === season) play(game, 7);
    // Yeni sezon: kariyer sonuçları ve katsayıyla, yeni katılım düzeni (8 / 8 / 6 maç; ön elemede aynı ülke eşleşmez).
    expect(continental().map((c) => c.groupRounds)).toEqual([8, 8, 6]);
    const archive = game.archive[game.archive.length - 1]!;
    for (const comp of game.comps.filter((c) => c.tier === 1)) {
      expect(continental()[0]!.clubs).toContain(archive.comps.find((s) => s.comp === comp.id)!.order[0]);
    }
    for (const cup of continental()) for (const tie of cup.qual?.ties ?? []) expect(nation(tie.home)).not.toBe(nation(tie.away));
    // Kayıttaki paket eski biçimdedir (zincir alanı yok): yeni sezonun kuralı `h2h` alanından türetilir.
    expect(game.comps.every((c) => c.rules.tie === (c.rules.h2h ? 1 : 0))).toBe(true);
    play(game, 120);
    expect(continental().map((c) => c.groups[0]!.clubs.length)).toEqual([22, 12, 10]);
    expect(stateProblems(game)).toEqual([]);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 240000);
});
