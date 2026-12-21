import { afterEach, describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { cupName, cupShort } from './cup';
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
});
