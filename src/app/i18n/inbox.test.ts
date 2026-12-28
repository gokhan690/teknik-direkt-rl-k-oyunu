import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import en from './en.json';
import { transferWhyText } from './inbox';
import tr from './tr.json';

describe('transfer gerekçesi', () => {
  beforeAll(async () => {
    await i18next.init({ lng: 'tr', resources: { tr: { translation: tr }, en: { translation: en } }, interpolation: { escapeValue: false } });
  });

  it('Türkçe gerekçe mevkiyle başlasa da büyük harfle başlar', () => {
    const t = i18next.getFixedT('tr');
    let seen = 0;
    for (const code of Object.keys(tr.transferWhy).map((key) => Number(key.split('_')[0]))) {
      const text = transferWhyText(t, code, 2);
      if (text === '') continue;
      seen++;
      expect(text).not.toContain('transferWhy');
      expect(text.charAt(0), text).toBe(text.charAt(0).toLocaleUpperCase('tr'));
    }
    expect(seen).toBeGreaterThan(5);
  });
});
