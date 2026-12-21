import { describe, expect, it } from 'vitest';
import { A, ATTR_COUNT, ATTR_KEYS, HIDDEN_KEYS } from '../model/attrs';
import { EngineError } from '../model/errors';
import {
  CITED_MINUS_ONLY,
  CITED_TRAIT_ATTRS,
  CITED_TRAITS,
  CITED_UNMAPPED,
  CITED_VOCABULARY,
  citedAttrs,
  citedDirections,
  citedFamily,
  citedTraitAttrs,
  decodeCited,
  encodeCited,
  packCited,
} from './citedTraits';
import { STAT_FAMILIES } from './statMethods';

/** V4.1 V3 — kaynakta yazılı güçlü/zayıf yönlerin sözlüğü, oyun özelliği karşılığı ve kısa yazımı (sentetik). */

const fail = (path: string): never => {
  throw new EngineError('pack.invalid', { path });
};
const pathOf = (text: unknown, keeper = false): string | null => {
  try {
    decodeCited(text, keeper, 'p.ct', fail);
    return null;
  } catch (e) {
    return ((e as EngineError).params as { path: string }).path;
  }
};

describe('kaynaklı yön sözlüğü', () => {
  it('her sözcük ya bir oyun özelliğine karşılık gelir ya da bilerek karşılıksız bırakılmıştır', () => {
    for (const w of CITED_VOCABULARY) {
      const mapped = w in CITED_TRAIT_ATTRS;
      expect(mapped !== CITED_UNMAPPED.includes(w), w).toBe(true);
    }
    for (const w of Object.keys(CITED_TRAIT_ATTRS)) expect(CITED_VOCABULARY as readonly string[], w).toContain(w);
    expect(CITED_TRAITS.length + CITED_UNMAPPED.length).toBe(CITED_VOCABULARY.length);
    // Sakatlığa yatkınlık ve çok yönlülük gizli özelliktir; ayak bilgisi özellik değildir: yazılmaz.
    expect([...CITED_UNMAPPED].sort()).toEqual(['injuryProne', 'twoFooted', 'versatility']);
  });

  it('karşılıklar gizli özelliğe gitmez; her sözcük en az bir oyuncu türünde özelliğe gider', () => {
    // Gizli özellikler ayrı dizidedir (`HIDDEN_KEYS`); karşılıklar yalnız görünen özellik dizinidir.
    const hidden = new Set<string>(HIDDEN_KEYS);
    for (const w of CITED_TRAITS) {
      const [out, gk] = CITED_TRAIT_ATTRS[w]!;
      expect(out.length + gk.length, w).toBeGreaterThan(0);
      for (const a of [...out, ...gk]) {
        expect(a, w).toBeGreaterThanOrEqual(0);
        expect(a, w).toBeLessThan(ATTR_COUNT);
        expect(hidden.has(ATTR_KEYS[a]!), `${w} → ${ATTR_KEYS[a]}`).toBe(false);
      }
    }
  });

  it('karşılık tablosunun kilit satırları (oyuncu / kaleci)', () => {
    expect(citedTraitAttrs('pace', false)).toEqual([A.pace]);
    expect(citedTraitAttrs('aerial', false)).toEqual([A.heading, A.jumping]);
    expect(citedTraitAttrs('aerial', true)).toEqual([A.aerial, A.commandCrosses]);
    expect(citedTraitAttrs('passing', true)).toEqual([A.distribution]);
    expect(citedTraitAttrs('positioning', true)).toEqual([A.gkPositioning]);
    expect(citedTraitAttrs('freeKicks', false)).toEqual([A.setPieces]);
    expect(citedTraitAttrs('finishing', true)).toEqual([]);
    expect(citedTraitAttrs('reflexes', false)).toEqual([]);
    expect(citedTraitAttrs('injuryProne', false)).toEqual([]);
    expect(CITED_MINUS_ONLY).toEqual(['discipline']);
  });

  it('her sözcüğün kapsam raporu için bir özellik ailesi vardır', () => {
    for (const w of CITED_TRAITS) {
      for (const keeper of [false, true]) {
        const attrs = citedTraitAttrs(w, keeper);
        if (attrs.length === 0) continue;
        const fam = citedFamily(w, keeper);
        expect(STAT_FAMILIES as readonly string[], `${w}/${keeper}`).toContain(fam);
      }
    }
    expect(citedFamily('pace', false)).toBe('pace');
    expect(citedFamily('positioning', false)).toBe('defending');
    expect(citedFamily('positioning', true)).toBe('goalkeeping');
    expect(citedFamily('twoFooted', false)).toBeNull();
  });
});

describe('kaynaklı yön kısa yazımı', () => {
  const text = 'tarz-okuma 2026-12-01 2;+pace +aerial -passing -discipline;en:1001 tr:22';

  it('açılır, aynı metne geri yazılır; yön ve özellik listeleri doğru', () => {
    const ct = decodeCited(text, false, 'p.ct', fail);
    expect(ct).toEqual({ src: 'tarz-okuma', date: '2026-12-01', readers: 2, plus: ['pace', 'aerial'], minus: ['passing', 'discipline'], cite: [['en', 1001], ['tr', 22]] });
    expect(encodeCited(ct)).toBe(text);
    const at = citedAttrs(ct, false);
    expect(at.plus).toEqual([A.pace, A.heading, A.jumping]);
    expect(at.minus).toEqual([A.passing, A.discipline]);
    const dirs = citedDirections(ct, false, ATTR_COUNT);
    expect(dirs[A.pace]).toBe(1);
    expect(dirs[A.discipline]).toBe(-1);
    expect(dirs.filter((d) => d !== 0).length).toBe(5);
    expect(citedDirections(null, false, ATTR_COUNT).every((d) => d === 0)).toBe(true);
  });

  it('bozuk yazım yoluyla reddedilir', () => {
    expect(pathOf(text)).toBeNull();
    expect(pathOf(42)).toBe('p.ct');
    expect(pathOf('tarz-okuma 2026-12-01 2;+pace')).toBe('p.ct');
    expect(pathOf('Tarz 2026-12-01 2;+pace;en:1')).toBe('p.ct.head');
    expect(pathOf('tarz 2026-12-01 3;+pace;en:1')).toBe('p.ct.head');
    expect(pathOf('tarz 2026-12-01 1;+hiz;en:1')).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+pace -pace;en:1')).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+discipline;en:1')).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+injuryProne;en:1')).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+reflexes;en:1')).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+reflexes;en:1', true)).toBeNull();
    expect(pathOf('tarz 2026-12-01 1;+finishing;en:1', true)).toBe('p.ct.traits');
    expect(pathOf('tarz 2026-12-01 1;+pace;en:1 en:1')).toBe('p.ct.cite');
    expect(pathOf('tarz 2026-12-01 1;+pace;en:0')).toBe('p.ct.cite');
    expect(pathOf('tarz 2026-12-01 1;+pace;')).toBe('p.ct.cite');
  });

  it('paket oyuncusu için önbellekli açma; metin değişince yeniden açılır', () => {
    const entry = { pos: 'F', ct: 'tarz 2026-12-01 1;+pace;en:5' };
    const a = packCited(entry);
    expect(packCited(entry)).toBe(a);
    entry.ct = 'tarz 2026-12-01 1;-pace;en:5';
    expect(packCited(entry)!.minus).toEqual(['pace']);
    expect(packCited({ pos: 'F' })).toBeNull();
  });
});
