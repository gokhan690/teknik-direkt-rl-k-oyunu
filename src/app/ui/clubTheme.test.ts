import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../engine';
import { clubTheme, contrast, distance, kindOf, MIN_CONTRAST, MIN_DISTANCE, over, TOKENS, WHITE } from './clubTheme';

type Pair = readonly [string, string];

function packPairs(): Pair[] {
  const out = new Map<string, Pair>();
  const add = (c: readonly string[] | undefined): void => {
    if (c && c.length >= 2) out.set(`${c[0]}|${c[1]}`, [c[0]!.toLowerCase(), c[1]!.toLowerCase()]);
  };
  for (const nation of DEFAULT_PACK.nations) {
    for (const t of [...nation.leagues.flatMap((l) => l.teams ?? []), ...(nation.light?.teams ?? [])]) add(t.colors);
    for (const c of nation.colors ?? []) add(c);
  }
  return [...out.values()];
}

/** Belirlenimci renk çiftleri: paketi düzenleyen kullanıcı herhangi bir rengi yazabilir. */
function gridPairs(): Pair[] {
  const steps = ['00', '3f', '7f', 'bf', 'ff'];
  const all = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  return all.flatMap((a, i) => [1, 7, 31, 62, 99].map((k) => [a, all[(i + k) % all.length]!] as const));
}

const check = (pair: Pair): string[] => {
  const th = clubTheme(pair);
  const bad: string[] = [];
  const need = (label: string, value: number, min: number): void => {
    if (!(value >= min)) bad.push(`${pair.join('+')} ${label} ${value.toFixed(2)}`);
  };
  for (const ground of [TOKENS.bg, TOKENS.surface, TOKENS.surface2]) need(`vurgu/${ground}`, contrast(th.accent, ground), MIN_CONTRAST);
  need('vurgu/soluk zemin', contrast(th.accent, over(th.accent, TOKENS.surface2, 0.2)), MIN_CONTRAST);
  need('vurgu üstünde yazı', contrast(th.onAccent, th.accent), MIN_CONTRAST);
  need('basılı vurgu üstünde yazı', contrast(th.onAccent, th.accentStrong), MIN_CONTRAST);
  need('şerit yazısı', contrast(th.onBand, th.band), MIN_CONTRAST);
  need('şerit ikincil yazısı', contrast(over(th.onBand, th.band, 0.8), th.band), MIN_CONTRAST);
  need('ana düğme yazısı', contrast(th.onCta, th.cta), MIN_CONTRAST);
  need('basılı ana düğme yazısı', contrast(th.onCta, th.ctaStrong), MIN_CONTRAST);
  need('tehlikeden uzaklık', distance(th.accent, TOKENS.danger), MIN_DISTANCE);
  need('uyarıdan uzaklık', distance(th.accent, TOKENS.warn), MIN_DISTANCE);
  return bad;
};

describe('kulüp rengiyle görünüm', () => {
  it('paketteki bütün kulüp renklerinde yazılar okunur, vurgu tehlike ve uyarıdan ayrılır', () => {
    const pairs = packPairs();
    expect(pairs.length).toBeGreaterThan(200);
    expect(pairs.flatMap(check)).toEqual([]);
  });

  it('kullanıcının yazabileceği her renk çiftinde de geçerlidir', () => {
    expect(gridPairs().flatMap(check)).toEqual([]);
  });

  it('kırmızı ve turuncu vurgu olmaz; vurgusu beyaz kalan renkli kulüpte ana düğme şeridin rengindedir', () => {
    const red = clubTheme(['#c8102e', '#ffffff']);
    expect(red.accent).toBe(WHITE);
    expect(kindOf(red.band)).toBe('warm');
    expect(red.cta).toBe(red.band);
    expect(red.onCta).toBe(WHITE);
    const blackWhite = clubTheme(['#000000', '#ffffff']);
    expect(blackWhite.accent).toBe(WHITE);
    expect(blackWhite.cta).toBe(WHITE);
  });

  it('dört büyüklerin renkleri beklenen gibidir', () => {
    const pick = (pair: Pair) => {
      const th = clubTheme(pair);
      return [kindOf(th.accent), kindOf(th.band), th.cta === th.accent];
    };
    expect(pick(['#fff200', '#00235d'])).toEqual(['gold', 'hue', true]); // sarı vurgu, lacivert şerit
    expect(pick(['#a90432', '#fdb912'])).toEqual(['gold', 'warm', true]); // sarı vurgu, kırmızı şerit
    expect(pick(['#7b1e3c', '#5cb8e6'])).toEqual(['hue', 'warm', true]); // mavi vurgu, bordo şerit
    expect(pick(['#000000', '#ffffff'])).toEqual(['white', 'dark', true]); // beyaz vurgu, siyah şerit
  });
});
