import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from './defaultPack';
import { syntheticPack } from './importSample';
import { distributionIssues, distributionPack, licenceDistributable, sourceLicence } from './licence';
import { packSquadTeams, validatePack, type DataPack, type PackSquadPlayer } from './schema';

/**
 * V4.1 V1 — kaynak kullanım koşulu katmanı. Sentetik paketle davranış, yerleşik paketle ölçüm (paket değişmez).
 */

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function players(pack: DataPack): PackSquadPlayer[] {
  return packSquadTeams(pack.nations).flatMap((t) => t.players);
}

describe('kullanım koşulu sınıfı', () => {
  it('kaynağın kendi sınıfı önce gelir; yoksa adres tablosu; tabloda olmayan ve adressiz kaynak bilinmiyor sayılır', () => {
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'federation', url: 'https://www.tff.org/Default.aspx?pageId=30' })).toBe('nonCommercial');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'kap', url: 'https://kap.org.tr/tr/Bildirim/1' })).toBe('unknown');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'press', url: 'https://en.wikipedia.org/w/index.php' })).toBe('attribution');
    for (const lang of ['de', 'es', 'fr', 'it', 'nl', 'pt']) {
      expect(sourceLicence({ id: 'a', name: 'a', kind: 'press', url: `https://${lang}.wikipedia.org` })).toBe('attribution');
    }
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'press', url: 'https://www.wikidata.org/wiki/Q1' })).toBe('open');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'provider', url: 'https://github.com/statsbomb/open-data' })).toBe('nonCommercial');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'press', url: 'https://ornek.invalid/x' })).toBe('unknown');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'press' })).toBe('unknown');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'estimate' })).toBe('open');
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'federation', url: 'https://www.tff.org/x', lic: 'open' })).toBe('open');
    // Benzer ama farklı alan adı eşleşmez.
    expect(sourceLicence({ id: 'a', name: 'a', kind: 'press', url: 'https://www.tff.org.example.invalid/x' })).toBe('unknown');
    expect(licenceDistributable('attribution')).toBe(true);
    expect(licenceDistributable('unknown')).toBe(false);
  });

  it('pakette `lic` alanı doğrulanır', () => {
    const pack = clone(syntheticPack());
    pack.sources![0]!.lic = 'open';
    expect(validatePack(pack).sources![0]!.lic).toBe('open');
    (pack.sources![0] as unknown as Record<string, unknown>).lic = 'serbest';
    expect(() => validatePack(pack)).toThrow();
  });
});

describe('dağıtıma uygun paket', () => {
  it('kısıtlı kaynağın sözleşmesi, künye işareti, değeri ve sezon kaydı çıkar; açık kaynaklı kayıt kalır; girdi değişmez', () => {
    const pack = clone(syntheticPack());
    pack.sources!.push({ id: 'syn-acik', name: 'Sentetik açık kaynak', kind: 'press', lic: 'open' });
    const all = players(pack);
    const a = all.find((p) => p.id === 'syn-p01' || p.id === 'syn:p01')!;
    a.facts = { born: { src: 'syn-kap', date: '2026-06-01' }, club: { src: 'syn-kap', date: '2026-06-01' } };
    a.seasons = [
      { season: 2025, comp: 'lig', min: 1800, src: 'syn-kap', date: '2026-06-30', conf: 3, m: { goals: 5 } },
      { season: 2024, comp: 'lig', min: 1500, src: 'syn-acik', date: '2025-06-30', conf: 2, m: { goals: 3 } },
    ];
    const b = all.find((p) => p.id === 'syn:p02')!;
    b.facts = { born: { src: 'syn-acik', date: '2026-06-01' } };
    const input = validatePack(pack);
    const before = JSON.stringify(input);
    const { pack: out, report } = distributionPack(input);
    expect(JSON.stringify(input)).toBe(before);
    const oa = players(out).find((p) => p.id === a.id)!;
    const ob = players(out).find((p) => p.id === b.id)!;
    const ib = players(input).find((p) => p.id === b.id)!;
    expect(oa.facts).toBeUndefined();
    expect(oa.born).toBeUndefined();
    expect(oa.bd).toBeUndefined();
    expect(oa.seasons!.map((s) => s.src)).toEqual(['syn-acik']);
    // Açık lisanslı kaynağın resmî işareti ve değeri olduğu gibi kalır.
    expect(ob.facts).toEqual(ib.facts);
    expect(ob.born).toBe(ib.born);
    expect(players(out).some((p) => p.deal !== undefined)).toBe(false);
    expect(report.removed.seasons).toBe(1);
    expect(report.removed.factValues.born).toBe(1);
    expect(report.removed.deals).toBeGreaterThan(0);
    expect(distributionIssues(out)).toEqual([]);
    expect(distributionIssues(input)).toContain('syn-kap');
  });

  it('yerleşik paket ölçümü: dağıtım paketi geçerlidir; TFF ve KAP kaynaklı kayıtlar sınıflandırılır ve sayılır', () => {
    const { pack: out, report } = distributionPack(DEFAULT_PACK);
    expect(validatePack(out)).toBeTruthy();
    expect(report.sources.nonCommercial).toBeGreaterThan(0);
    expect(report.sources.unknown).toBeGreaterThan(0);
    expect(report.removed.deals).toBeGreaterThan(0);
    // Yerleşik paket değişmez (bu görevde uygulanmaz).
    expect(players(DEFAULT_PACK).some((p) => p.deal !== undefined)).toBe(true);
  });
});
