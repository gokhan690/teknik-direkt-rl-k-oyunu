import { afterEach, describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { cupName, cupRuleDiff, cupShort, cupTag, matchMeta } from './cup';
import tr from './tr.json';
import { setRealCupNames } from './realNames';

const t = ((key: string, opts?: { nation?: string }) => (opts?.nation !== undefined ? `${key}:${opts.nation}` : key)) as unknown as TFunction;

describe('kupa adı ve kısa etiketi: gerçek isim modu', () => {
  afterEach(() => setRealCupNames({}));

  it('gerçek ad yokken çeviri anahtarı (kurgusal), varken gerçek ad', () => {
    expect(cupName(t, { kind: 0, nationName: 'Ulke' })).toBe('cup.name.0:Ulke');
    expect(cupShort(t, 2)).toBe('cup.short.2');
    setRealCupNames({ '0|Ulke': 'Zq Ulusal', '2|': 'Zq Kıta', '1|Ulke': 'Zq Süper' });
    expect(cupName(t, { kind: 0, nationName: 'Ulke' })).toBe('Zq Ulusal');
    expect(cupName(t, { kind: 2, nationName: '' })).toBe('Zq Kıta');
    // Kıta kupasının kurgusal kısa adı gerçek adla değişir; ulusal/süper kısa etiket genel sözcüktür.
    expect(cupShort(t, 2)).toBe('Zq Kıta');
    expect(cupShort(t, 1)).toBe('cup.short.1');
    expect(cupShort(t, 3)).toBe('cup.short.3');
  });

  it('fikstür etiketi üç kıta kupasını ayırır: ortak baş ve son sözcük değil, ayırt eden sözcük yazılır', () => {
    setRealCupNames({ '2|': 'ZQKA Yıldız Ligi', '3|': 'ZQKA Kıta Ligi', '4|': 'ZQKA Kıta Dostluk Ligi', '0|Ulke': 'Zq Ulusal Kupası Uzun' });
    expect([2, 3, 4].map((kind) => cupTag(t, kind))).toEqual(['Yıldız', 'Kıta', 'Dostluk']);
    // Ulusal kupada genel sözcük, kurgusal adlarda kısa ad olduğu gibi kalır.
    expect(cupTag(t, 0)).toBe('cup.short.0');
    // Öbür kıtaların kupaları: ikinci sözcük; gerçek ad yoksa kurgusal kısa ad olduğu gibi.
    setRealCupNames({ '7|': 'ZQC Yıldız Ligi Üst', '8|': 'Kupa Zqtadores', '9|': 'ZQCACAF Yıldız Kupası' });
    expect([7, 8, 9].map((kind) => cupTag(t, kind))).toEqual(['Yıldız', 'Zqtadores', 'Yıldız']);
    expect(cupName(t, { kind: 8, nationName: '' })).toBe('Kupa Zqtadores');
    setRealCupNames({ '2|': 'Zq Kıta' });
    expect(cupTag(t, 7)).toBe('cup.short.7');
    expect(cupTag(t, 2)).toBe('Zq Kıta');
    expect(cupTag(t, 3)).toBe('cup.short.3');
  });
});

describe('kupa kuralının gerçekten farkı', () => {
  it('yalnız farklı uygulanan başlıkta cümle var; değer metni farkı zaten söylüyorsa yinelenmez', () => {
    expect(cupRuleDiff(t, { key: 'tie', variant: 'goalDiff', game: 1 })).toBe('cup.rules.diff.tie');
    expect(cupRuleDiff(t, { key: 'tie', variant: 'goalDiff', game: 0 })).toBeNull();
    expect(cupRuleDiff(t, { key: 'tie', variant: 'goalDiff', game: 2 })).toBeNull();
    expect(cupRuleDiff(t, { key: 'access', variant: 'ranking', game: 1 })).toBeNull();
  });
});

describe('maçın üst yazısı', () => {
  /** Gerçek Türkçe metinlerle küçük çeviri: noktalı anahtar + `{{ad}}` yer tutucuları. */
  const say = ((key: string, opts: Record<string, unknown> = {}) => {
    const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tr);
    return String(text).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(opts[name]));
  }) as unknown as TFunction;
  const cup = (left: number, extra: { leg?: number; first?: number[] } = {}, kind = 0) => ({ comp: '', round: 1, cup: { kind, nationName: 'Türkiye', left, ...extra } });

  it('hazırlık, lig ve kupa maçı ayrı yazılır; kupada kupanın adı ve turu, iki maçlı turda hangi maç olduğu söylenir', () => {
    expect(matchMeta(say, { friendly: true, comp: '', round: 0, cup: null })).toBe('Hazırlık maçı');
    expect(matchMeta(say, { comp: 'Lig', round: 5, cup: null })).toBe('Lig · 5. hafta');
    expect(matchMeta(say, cup(1, {}, 1))).toBe('Türkiye Süper Kupası · Final');
    expect(matchMeta(say, cup(4))).toBe('Türkiye Kupası · Çeyrek final');
    expect(matchMeta(say, cup(2, { leg: 1 }))).toMatch(/^Türkiye Kupası · Yarı final · \S/);
    expect(matchMeta(say, cup(2, { leg: 2, first: [1, 2] }))).toMatch(/^Türkiye Kupası · Yarı final · .*1.*2/);
  });
});
