/**
 * v19 → v20: uzun vadeli borç (`fin.longDebt`), sahibin kararındaki borca yatırılan tutar (`ownerNote.repaid`) ve defterin iki
 * yeni kalemi (borç anaparası, çekilen kredi). Eski kariyerde hepsi 0'dır; başka hiçbir alan değişmez ve paketteki borç süren
 * kariyere yazılmaz. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, runQuery, SCHEMA_VERSION, serializeGame, stateProblems } from '../../src/engine';
import { L, LEDGER_KEYS } from '../../src/engine/finance/ledger';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';

type Raw = Record<string, unknown>;
const sample = (version: number) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', `v${version}.json`), 'utf8'));
const v19 = () => sample(19);
const v19to20 = MIGRATIONS[19 - MIN_SUPPORTED_VERSION]!;

describe('v19 → v20 (uzun vadeli borç)', () => {
  it('göç yalnız bu alanları ekler, girdiyi değiştirmez', () => {
    const envelope = v19();
    expect(envelope.schemaVersion).toBe(19);
    const clubs = envelope.chunks.clubs as Raw[];
    expect(clubs.every((c) => (c.fin as Raw).longDebt === undefined)).toBe(true);
    // Sahibin eski kararı olan bir kulüp de denensin.
    const note = { season: 2026, take: 5, kept: 1, reasons: [0] };
    const input = clubs.map((c, i) => (i === 0 ? { ...c, fin: { ...(c.fin as Raw), ownerNote: note } } : c));
    const before = JSON.stringify(input);
    const out = v19to20({ ...envelope.chunks, clubs: input });
    expect(JSON.stringify(input)).toBe(before);
    const next = out.clubs as Raw[];
    expect((next[0]!.fin as Raw).ownerNote).toEqual({ ...note, repaid: 0 });
    next.forEach((c, i) => {
      const fin = { ...(c.fin as Raw) };
      expect(fin.longDebt).toBe(0);
      delete fin.longDebt;
      // Transfer bütçesinden maaşa kaydırılan tutar da v20'nin alanıdır (`budgetShift.ts`): 0 gelir.
      expect(fin.wageShift).toBe(0);
      delete fin.wageShift;
      expect(fin.shiftCovered).toBe(0);
      delete fin.shiftCovered;
      // Defterler sondan iki 0 ile uzar, var olan tutarlar yerinde kalır.
      for (const key of ['ledger', 'prev']) {
        const list = fin[key] as number[];
        expect(list.slice(-2)).toEqual([0, 0]);
        fin[key] = list.slice(0, -2);
      }
      // Süren sezonun hedefi tehlike bölgesinde kalamaz (`kucukKulup.test.ts`): öbür hedefler aynıdır.
      const comp = (envelope.chunks.comps as Raw[]).find((x) => x.id === c.comp)!;
      const was = (input[i] as Raw).board as Raw;
      expect((c.board as Raw).target).toBe(Math.min(was.target as number, (comp.clubs as number[]).length - 1));
      expect({ ...c, board: { ...(c.board as Raw), target: was.target }, fin: i === 0 ? { ...fin, ownerNote: note } : fin }).toEqual(input[i]);
    });
    for (const key of Object.keys(envelope.chunks)) if (key !== 'clubs') expect(out[key]).toBe(envelope.chunks[key]);
  });

  it('v19 kaydı açılır: borç 0, mali ekran çalışır, yeniden kaydedilince aynı durum', () => {
    const game = deserializeGame(v19());
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(20);
    expect(stateProblems(game)).toEqual([]);
    expect(game.clubs.every((c) => c.fin.longDebt === 0)).toBe(true);
    expect(runQuery(game, 'finance')).toMatchObject({ longDebt: 0, longInterest: 0, longPrincipal: 0, longAdded: 0, longYear: 0 });
    expect(game.clubs.every((c) => c.fin.ledger.length === LEDGER_KEYS.length && c.fin.prev.length === LEDGER_KEYS.length)).toBe(true);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });

  it('v20 örneğindeki uzun vadeli borç, sahibin yatırdığı tutar ve yeni defter kalemleri açılınca korunur', () => {
    // Tutarlar örnek üreticisinde elle yazılır (`fixtures.test.ts` buildSample). İleride bir göç bunları sıfırlarsa burada görülür.
    const envelope = sample(20);
    expect(envelope.schemaVersion).toBe(20);
    const fin = deserializeGame(envelope).clubs[2]!.fin;
    expect(fin.longDebt).toBe(1_234_567);
    expect(fin.ownerNote).toMatchObject({ take: 0, repaid: 76_543 });
    expect([fin.ledger[L.principal], fin.ledger[L.loan], fin.prev[L.principal]]).toEqual([4_321, 60_000, 76_543]);
  });
});
