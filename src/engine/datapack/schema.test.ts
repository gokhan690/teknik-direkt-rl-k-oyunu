import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK } from './defaultPack';
import { validatePack } from './schema';

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as typeof DEFAULT_PACK;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

describe('veri paketi', () => {
  it('yerleşik paket geçerlidir ve doğrulama onu değiştirmez', () => {
    expect(validatePack(clone())).toEqual(DEFAULT_PACK);
  });

  it('yerleşik paket: 18 + 18 takım, 3 düşer 3 çıkar', () => {
    const tr = DEFAULT_PACK.nations[0]!;
    expect(tr.code).toBe('TUR');
    expect(tr.leagues.map((l) => l.clubs)).toEqual([18, 18]);
    expect(tr.leagues[0]!.relegated).toBe(3);
    expect(tr.leagues[1]!.promoted).toBe(3);
  });

  it('yabancı sınırı: verilmezse 0 (sınırsız) sayılır, geçersiz değer reddedilir', () => {
    expect(DEFAULT_PACK.nations.map((n) => n.foreignLimit)).toEqual([14, 0, 0, 10, 12, 0]);
    const old = clone() as unknown as { nations: Record<string, unknown>[] };
    delete old.nations[0]!.foreignLimit;
    expect(validatePack(old).nations[0]!.foreignLimit).toBe(0);
    const bad = clone();
    bad.nations[0]!.foreignLimit = -1;
    expect(pathOf(bad)).toBe('nations[0].foreignLimit');
  });

  it('kulüp sözcükleri engelli gerçek kulüp adlarıyla çakışmaz', () => {
    const tr = DEFAULT_PACK.nations[0]!;
    const blocked = new Set(tr.blockedClubs.map((n) => n.toLocaleLowerCase('tr')));
    for (const city of tr.cities) {
      for (const word of tr.clubWords) {
        for (const pattern of tr.clubPatterns) {
          const name = pattern.replace('{city}', city.name).replace('{word}', word).toLocaleLowerCase('tr');
          expect(blocked.has(name), name).toBe(false);
        }
      }
    }
  });

  it('biçimi bozuk paketi yol bilgisiyle reddeder', () => {
    expect(pathOf(null)).toBe('format');
    expect(pathOf({ ...clone(), format: 'baska' })).toBe('format');
    expect(pathOf({ ...clone(), nations: [] })).toBe('nations');
    const oddClubs = clone();
    oddClubs.nations[0]!.leagues[0]!.clubs = 17;
    expect(pathOf(oddClubs)).toContain('leagues');
    const mismatch = clone();
    mismatch.nations[0]!.leagues[1]!.promoted = 2;
    expect(pathOf(mismatch)).toContain('leagues');
    const noNames = clone();
    noNames.nations[0]!.firstNames = [];
    expect(pathOf(noNames)).toContain('firstNames');
  });
});
