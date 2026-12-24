import { beforeEach, describe, expect, it } from 'vitest';
import type { PlayerRow } from '../../engine';
import { ANY_POSITION, fitsPositions } from '../ui/PositionFilter';
import { keep, keepScroll, keptScroll, keptStore, resetKept } from './kept';

describe('ekranların hatırladıkları', () => {
  beforeEach(() => resetKept());

  it('değer anahtarıyla durur, başka anahtarı etkilemez', () => {
    const filters = { sort: 'age' };
    keep('search/filters', filters);
    keep('search/text', 'ab');
    expect(keptStore.getState().values).toEqual({ 'search/filters': filters, 'search/text': 'ab' });
    // Öteki alan değişince nesne aynı kalır: ona bakan ekran yeniden çizilmez.
    keep('search/text', 'abc');
    expect(keptStore.getState().values['search/filters']).toBe(filters);
  });

  it('kaydırma konumu adres başınadır; bilinmeyen adres baştan başlar', () => {
    keepScroll('/game/transfers', 640);
    keepScroll('/game/squad', 120);
    expect(keptScroll('/game/transfers')).toBe(640);
    expect(keptScroll('/game/squad')).toBe(120);
    expect(keptScroll('/game/home')).toBe(0);
  });

  it('sıfırlama hepsini boşaltır', () => {
    keep('squad/filters', { sort: 'ovr' });
    keepScroll('/game/squad', 120);
    resetKept();
    expect(keptStore.getState().values).toEqual({});
    expect(keptScroll('/game/squad')).toBe(0);
  });
});

describe('kadro mevki süzgeci (aramadaki motor süzgeciyle aynı kural)', () => {
  const row = (best: number, also: number[]): Pick<PlayerRow, 'positions' | 'also'> => ({ positions: [best], also });

  it('seçim yoksa herkes; varsa asıl mevki, istenirse oynayabildikleri', () => {
    expect(fitsPositions(row(8, [6]), ANY_POSITION)).toBe(true);
    expect(fitsPositions(row(8, [6]), { positions: [8, 11], playable: false })).toBe(true);
    expect(fitsPositions(row(8, [6]), { positions: [6], playable: false })).toBe(false);
    expect(fitsPositions(row(8, [6]), { positions: [6], playable: true })).toBe(true);
    expect(fitsPositions(row(8, [6]), { positions: [1], playable: true })).toBe(false);
  });
});
