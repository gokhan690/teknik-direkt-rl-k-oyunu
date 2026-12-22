import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, over, TOKENS } from '../../src/app/ui/clubTheme';

const css = readFileSync(new URL('../../src/app/styles.css', import.meta.url), 'utf8');
/** Bir bloktaki renk: `@theme` (varsayılan palet) ya da renk körü paleti. */
const token = (name: string, block = '@theme'): string => {
  const start = css.indexOf(block);
  const body = css.slice(start, css.indexOf('\n}', start));
  return new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(body)?.[1] ?? '';
};
const CB = "html[data-palette='cb']";

describe('renk jetonları (styles.css)', () => {
  it('kulüp rengi hesabının dayandığı zemin ve durum renkleri styles.css ile aynıdır', () => {
    expect(TOKENS).toEqual({ bg: token('bg'), surface: token('surface'), surface2: token('surface-2'), danger: token('danger'), warn: token('warn') });
  });

  it('yazı olarak kullanılan sabit renkler iki palette de bütün zeminlerde okunur', () => {
    const grounds = [TOKENS.bg, TOKENS.surface, TOKENS.surface2];
    for (const block of ['@theme', CB]) {
      for (const name of ['good', 'danger', 'warn', 'accent']) {
        const color = token(name, block);
        expect(color, `${block} ${name}`).toMatch(/^#/);
        for (const ground of grounds) expect(contrast(color, ground), `${block} ${name} / ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
      // Küçük etiket: `bg-good/15 text-good`.
      for (const ground of grounds) expect(contrast(token('good', block), over(token('good', block), ground, 0.15)), `${block} good etiketi`).toBeGreaterThanOrEqual(4.5);
      // Dolu rozet: `bg-danger text-bg`.
      expect(contrast(TOKENS.bg, token('danger', block))).toBeGreaterThanOrEqual(4.5);
    }
    for (const name of ['ink', 'muted']) for (const ground of grounds) expect(contrast(token(name), ground), name).toBeGreaterThanOrEqual(4.5);
  });
});
