import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MatchEvent } from '../../engine';
import { catalogView } from '../../engine/views/tacticView';
import { describeEvent, goalSide, isKeyEvent, scorers, scorerText, surname } from './commentary';
import tr from './tr.json';

const catalog = catalogView();
const t = i18next.getFixedT('tr');
const names = new Map([[1, 'Mayson Grinvud'], [2, 'Kevin De Broyne'], [3, 'Pepo']]);
const clubs = [
  { id: 1, name: 'A', short: 'A', code: 'A', colors: ['#ffffff', '#000000'] },
  { id: 2, name: 'B', short: 'B', code: 'B', colors: ['#ffffff', '#000000'] },
] as unknown as Parameters<typeof describeEvent>[5];
const ev = (kind: string, patch: Partial<MatchEvent> = {}): MatchEvent => ({ m: 34, a: 0, t: catalog.events.indexOf(kind), s: 0, p: 1, q: -1, z: 0, x: 0, ...patch });

describe('anlatım', () => {
  beforeAll(async () => {
    await i18next.init({ lng: 'tr', resources: { tr: { translation: tr } } });
  });

  it('önemli anlar: sıradan olaylar gizlenir, sonucu etkileyenler kalır', () => {
    const hidden = catalog.events.filter((kind) => !isKeyEvent(kind));
    expect([...hidden].sort()).toEqual(['attack', 'claim', 'cover', 'entry', 'foul', 'tackle']);
    for (const kind of ['goal', 'ownGoal', 'shotSaved', 'post', 'red', 'injury', 'sub', 'halfTime']) expect(catalog.events).toContain(kind);
  });

  it('kendi kalesine gol rakibin hanesine yazılır', () => {
    expect(goalSide('goal', 1)).toBe(1);
    expect(goalSide('ownGoal', 1)).toBe(0);
    expect(goalSide('shotSaved', 1)).toBe(-1);
    expect(describeEvent(t, catalog, ev('ownGoal', { s: 0 }), 0, names, clubs).side).toBe(1);
    expect(describeEvent(t, catalog, ev('goal', { s: 0 }), 0, names, clubs)).toMatchObject({ side: 0, tone: 'goal', minute: "34'" });
  });

  it('değişiklik: sakatlıktan boşalan yere girende çıkan yoktur; cümlede boş ad kalmaz', () => {
    for (let i = 0; i < 4; i++) {
      const gap = describeEvent(t, catalog, ev('sub', { p: 2, q: -1 }), i, names, clubs).text;
      expect(gap).toContain('Kevin De Broyne');
      expect(gap).toContain('sakatlanan');
      const swap = describeEvent(t, catalog, ev('sub', { p: 2, q: 3 }), i, names, clubs).text;
      expect(swap).toContain('Pepo');
      for (const text of [gap, swap]) expect(text).not.toMatch(/ {2}|, ,|\{\{/);
    }
  });

  it('golcüler: aynı oyuncu toplanır, penaltı ve k.k. işaretlenir', () => {
    const pen = catalog.shots.indexOf('penalty');
    const [home, away] = scorers(catalog, [
      ev('goal'), ev('shotSaved'), ev('goal', { m: 45, a: 2, x: pen }), ev('ownGoal', { p: 3, m: 60 }), ev('goal', { s: 1, p: 2, m: 71 }),
    ], names);
    expect(home.map((s) => scorerText(t, s))).toEqual(["Grinvud 34', 45+2' (P)"]);
    expect(away.map((s) => scorerText(t, s))).toEqual(["Pepo 60' (k.k.)", "De Broyne 71'"]);
  });

  it('kısa ad: soyadı kalır, tek ad ve Jr bölünmez', () => {
    expect(surname('Mayson Grinvud')).toBe('Grinvud');
    expect(surname('Virgil van Dayk')).toBe('van Dayk');
    expect(surname('Pepo')).toBe('Pepo');
    expect(surname('Vinícios Júnior')).toBe('Vinícios Júnior');
  });
});
