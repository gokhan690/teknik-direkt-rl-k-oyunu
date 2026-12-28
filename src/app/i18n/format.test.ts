import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import i18n, { initI18n } from './index';
import { formatPercent } from './format';

describe('sayı biçimi', () => {
  beforeAll(async () => {
    await initI18n();
  });
  afterAll(async () => {
    await i18n.changeLanguage('tr');
  });

  it('yüzde işareti Türkçede başta, İngilizcede sondadır', async () => {
    await i18n.changeLanguage('tr');
    expect(formatPercent(46)).toBe('%46');
    await i18n.changeLanguage('en');
    expect(formatPercent(46)).toBe('46%');
  });

  it('ekranlarda elle yazılmış yüzde işareti yoktur', () => {
    const files = import.meta.glob('../{screens,ui}/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(40);
    const bad = Object.entries(files).filter(([, text]) => /[>· ]%\$?\{[a-z]/.test(text));
    expect(bad.map(([name]) => name)).toEqual([]);
  });
});
