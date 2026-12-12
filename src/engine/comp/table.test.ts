import { describe, expect, it } from 'vitest';
import type { LeagueRules } from '../model/state';
import { applyResult, createTable, positionOf } from './table';

const rules: LeagueRules = { pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 1, subs: 5, bench: 9, yellowLimit: 4, h2h: false, playoff: 0, cards: { redBan: [1, 2], carryRed: true, wipeAfterTies: 0, wipeAfterQual: false } };

describe('puan durumu', () => {
  it('sonuçları işler: puan, averaj, form', () => {
    const table = createTable([1, 2, 3, 4]);
    applyResult(table, rules, 1, 2, 2, 0);
    applyResult(table, rules, 3, 4, 1, 1);
    applyResult(table, rules, 2, 3, 3, 1);
    expect(table.map((r) => r.club)).toEqual([1, 2, 4, 3]);
    const two = table.find((r) => r.club === 2)!;
    expect(two).toMatchObject({ p: 2, w: 1, d: 0, l: 1, gf: 3, ga: 3, pts: 3, form: [0, 3] });
    expect(positionOf(table, 4)).toBe(3);
    expect(positionOf(table, 99)).toBe(0);
  });

  it('eşit puanda averaj, sonra atılan gol, sonra galibiyet belirler', () => {
    const table = createTable([1, 2, 3, 4]);
    applyResult(table, rules, 1, 4, 3, 0); // 1: +3
    applyResult(table, rules, 2, 3, 1, 0); // 2: +1
    expect(table.map((r) => r.club)).toEqual([1, 2, 3, 4]);
    applyResult(table, rules, 3, 4, 4, 2); // 3: 3 puan, +1, 4 gol → 2'nin önüne (atılan gol)
    expect(table.map((r) => r.club)).toEqual([1, 3, 2, 4]);
  });

  it('form en fazla son 5 maçı tutar', () => {
    const table = createTable([1, 2]);
    for (let i = 0; i < 7; i++) applyResult(table, rules, 1, 2, i % 2, 0);
    expect(table.find((r) => r.club === 1)!.form).toHaveLength(5);
  });

  it('tabloda olmayan kulüp hatadır', () => {
    expect(() => applyResult(createTable([1, 2]), rules, 1, 9, 0, 0)).toThrow();
  });
});
