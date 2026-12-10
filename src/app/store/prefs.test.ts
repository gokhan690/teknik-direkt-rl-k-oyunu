import { describe, expect, it } from 'vitest';
import { sanitizePrefs } from './prefs';

describe('tercihler', () => {
  it('bozuk ya da eksik değerler varsayılana döner', () => {
    expect(sanitizePrefs(null)).toEqual({ language: 'tr', zoom: 0, palette: 'default', guideSeen: false, usePack: false });
    expect(sanitizePrefs({ language: 'de', zoom: 9, palette: 'x', guideSeen: 'evet', usePack: 1 })).toEqual({
      language: 'tr', zoom: 0, palette: 'default', guideSeen: false, usePack: false,
    });
  });

  it('geçerli değerler korunur', () => {
    expect(sanitizePrefs({ language: 'en', zoom: 2, palette: 'cb', guideSeen: true, usePack: true })).toEqual({
      language: 'en', zoom: 2, palette: 'cb', guideSeen: true, usePack: true,
    });
  });
});
