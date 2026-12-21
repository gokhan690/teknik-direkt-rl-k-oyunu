/** v18 → v19 (C6/C8): menajerin anlayışı + rövanş hafızası ve kulübün transfer/altyapı kimliği varsayılanla dolar. */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame } from '../../src/engine';
import { coachStyle } from '../../src/engine/career/coach';

const file = path.resolve(__dirname, 'saves', 'v18.json');

describe('v18 kaydı — hoca anlayışı ve kulüp kimliği', () => {
  it('eski kayıttaki menajer ve kulüp, yeni oyundakiyle aynı kuralla anlayış ve kimlik kazanır', () => {
    const g = deserializeGame(decodeSaveFile(readFileSync(file, 'utf8')));
    expect(g.managers.length).toBeGreaterThan(0);
    for (const m of g.managers) {
      expect({ alt: m.alt, line: m.line, youth: m.youth, rotation: m.rotation, subs: m.subs }).toEqual(coachStyle(g.meta.seed, m.id, m.formation));
      expect(m.memo).toEqual([]);
      expect(m.subMins).toEqual([]);
    }
    for (const c of g.clubs) {
      expect(c.ident.transfer).toBeGreaterThanOrEqual(0);
      expect(c.ident.youth).toBeGreaterThanOrEqual(1);
    }
    expect(g.transfers.light).toEqual([]);
    // Aynı kayıt iki kez açılınca aynı değerler (kararlı).
    const again = deserializeGame(decodeSaveFile(readFileSync(file, 'utf8')));
    expect(again.clubs.map((c) => c.ident)).toEqual(g.clubs.map((c) => c.ident));
  });
});
