/** v16 → v17 (veri): kiralık kaydına sahibin adı (`Loan.owner`) eklendi; künyenin yeni alanları isteğe bağlıdır. */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { advance, decodeSaveFile, deserializeGame, hashGame, SCHEMA_VERSION, serializeGame, stateProblems } from '../../src/engine';

/** `EXTERNAL_OWNER` (model/state): sahibi dünyada olmayan kiralığın `from` değeri. */
const EXTERNAL_OWNER = -1;

const file = path.resolve(__dirname, 'saves', 'v16.json');
const v16 = (): ReturnType<typeof decodeSaveFile> => decodeSaveFile(readFileSync(file, 'utf8'));

/** Künyenin açıklanan sözleşme dışındaki alanları (sözleşme göçü açıklanan sözleşmeye kur bilgisi ekler). */
function stripDeal(data: unknown): Record<string, unknown> {
  const { deal: _deal, ...rest } = data as Record<string, unknown>;
  return rest;
}

describe('v16 kaydı — kiralık sahibi ve veri künyesi', () => {
  it('eski kiralıkların sahibi dünyadadır: ad boş gelir, kayıt tutarlıdır', () => {
    const envelope = v16();
    expect(envelope.schemaVersion).toBe(16);
    const raw = (envelope.chunks.players as { id: number; loan: Record<string, unknown> | null }[]).filter((p) => p.loan !== null);
    expect(raw.length).toBeGreaterThan(0);
    for (const p of raw) expect('owner' in p.loan!).toBe(false);
    const game = deserializeGame(envelope);
    expect(stateProblems(game)).toEqual([]);
    const loaned = game.players.filter((p) => p.loan !== null);
    expect(loaned.map((p) => p.id)).toEqual(raw.map((p) => p.id));
    for (const p of loaned) {
      expect(p.loan!.owner).toBeNull();
      expect(p.loan!.from).not.toBe(EXTERNAL_OWNER);
      // Kiralamanın öbür alanları aynen taşınır.
      const before = raw.find((r) => r.id === p.id)!.loan!;
      expect({ from: p.loan!.from, until: p.loan!.until, share: p.loan!.share, option: p.loan!.option }).toEqual(before);
    }
  });

  it('künyeye kaynak alanı uydurulmaz; eski kariyerin oyuncuları olduğu gibi kalır', () => {
    const envelope = v16();
    const raw = envelope.chunks.players as { id: number; birth: number; contract: unknown; value: number; data?: unknown }[];
    const game = deserializeGame(envelope);
    for (const p of game.players) {
      const before = raw.find((r) => r.id === p.id)!;
      expect(p.birth).toBe(before.birth);
      // Sözleşmenin eski alanları aynen kalır (ücret hariç: sözleşme göçü açıklanmış tarifeyi kaydın sezonuna
      // atayabilir). Sözleşme göçünün eklediği alanlar (tarife, menajer payı, opsiyon, kur) bu testin konusu değildir.
      if (before.contract === null) expect(p.contract).toBeNull();
      else {
        const { wage: _wage, ...terms } = before.contract as Record<string, unknown>;
        expect(p.contract).toMatchObject(terms);
      }
      expect(p.value).toBe(before.value);
      if (before.data) expect(p.data).toMatchObject(stripDeal(before.data));
      else expect(p.data ?? null).toBeNull();
      expect(p.data?.sid).toBeUndefined();
    }
  });

  it('yüklenen kayıt oynanır ve güncel sürümle yeniden kaydedilir', () => {
    const game = deserializeGame(v16());
    for (let i = 0; i < 20 && game.pending === null; i++) advance(game, { maxDays: 1 });
    expect(stateProblems(game)).toEqual([]);
    const again = serializeGame(game);
    expect(again.schemaVersion).toBe(SCHEMA_VERSION);
    expect(hashGame(deserializeGame(again))).toBe(hashGame(game));
  });
});
