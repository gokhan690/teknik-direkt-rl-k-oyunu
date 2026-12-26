import { describe, expect, it } from 'vitest';
import { sanitizePrefs } from './prefs';

describe('tercihler', () => {
  it('bozuk ya da eksik değerler varsayılana döner', () => {
    expect(sanitizePrefs(null)).toEqual({ language: 'tr', zoom: 0, palette: 'default', guideSeen: false, usePack: false, matchSpeed: 1, matchFeed: 'key', matchSound: true });
    expect(sanitizePrefs({ language: 'de', zoom: 9, palette: 'x', guideSeen: 'evet', usePack: 1, matchSpeed: 3, matchFeed: 'x' })).toEqual({
      language: 'tr', zoom: 0, palette: 'default', guideSeen: false, usePack: false, matchSpeed: 1, matchFeed: 'key', matchSound: true,
    });
  });

  it('geçerli değerler korunur', () => {
    expect(sanitizePrefs({ language: 'en', zoom: 2, palette: 'cb', guideSeen: true, usePack: true, matchSpeed: 4, matchFeed: 'all', matchSound: false })).toEqual({
      language: 'en', zoom: 2, palette: 'cb', guideSeen: true, usePack: true, matchSpeed: 4, matchFeed: 'all', matchSound: false,
    });
  });

  it('eski tercih dosyası (maç alanları yokken) aynen okunur, yeni alanlar varsayılana düşer', () => {
    expect(sanitizePrefs({ language: 'en', zoom: 1, palette: 'cb', guideSeen: true, usePack: false })).toEqual({
      language: 'en', zoom: 1, palette: 'cb', guideSeen: true, usePack: false, matchSpeed: 1, matchFeed: 'key', matchSound: true,
    });
  });
});
