import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../core/sha256';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK } from './defaultPack';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { licenceDistributable, sourceLicence } from './licence';
import { isVerifiedSource, packNamesIn, packRecordRef, packRecordUrl, packSource, sourceStatus, validatePack, type DataPack, type PackSource } from './schema';

/**
 * K1 — kaynak adresleri nötr ve kalıcı kimliklere çevrildi: kişi ya da kulüp adı geçen bağlantı paketlenmez, yerine
 * özgün bağlantının SHA-256 parmak izi (`fp`) tutulur; kulüp sitesi bağlantısı Vikiveri Q numarasına işaret eder.
 * Eşleme (kimlik → özgün bağlantı) depoda yoktur; `scripts/verify-sources.mjs` ile dışarıdan denetlenir.
 */

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

/** Adı Türkçe harfli (aksanlı) bir engel listesi girdisi ve onun aksansız bağlantı biçimi. */
function accented(pack: DataPack): { name: string; ascii: string } {
  for (const nation of pack.nations) {
    for (const name of nation.blockedClubs) {
      const ascii = name.toLowerCase().replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u');
      if (ascii !== name.toLowerCase() && /^[a-z ]+$/.test(ascii) && ascii.replace(/ /g, '').length >= 6) return { name, ascii: ascii.replace(/ /g, '-') };
    }
  }
  throw new Error('aksanlı engel adı yok');
}

const sources = (pack: DataPack): PackSource[] => pack.sources ?? [];

describe('kaynak adreslerinin nötr kimliği (K1)', () => {
  it('yerleşik paket geçerlidir; hiçbir kaynak alanı engel listesindeki adı içermez', () => {
    expect(pathOf(clone())).toBe('');
    for (const s of sources(DEFAULT_PACK)) {
      for (const [key, value] of Object.entries(s)) {
        if (typeof value === 'string') expect(packNamesIn(DEFAULT_PACK, value), `${s.id}.${key}`).toBe(false);
      }
    }
  });

  it('engel listesindeki bir ad kaynağın bağlantısında, kimliğinde, adında ya da dış kimliğinde geçerse paket reddedilir', () => {
    const club = accented(DEFAULT_PACK);
    const person = DEFAULT_PACK.nations.flatMap((n) => n.blockedNames).find((n) => n.includes(' ') && n.length > 8)!;
    const personSlug = person.toLowerCase().replace(/[^a-z]+/g, '-');
    const index = sources(DEFAULT_PACK).findIndex((s) => s.kind === 'press' && s.url === undefined && s.fp !== undefined);
    expect(index).toBeGreaterThan(0);
    const cases: [string, (s: Record<string, unknown>) => void][] = [
      ['url (alan adı)', (s) => { s.url = `https://${club.ascii.replace(/-/g, '')}.example.org/x`; s.fp = undefined; }],
      ['url (yol, aksansız biçim)', (s) => { s.url = `https://example.org/haber/${club.ascii}-kadro`; }],
      ['url (kişi adı yolda)', (s) => { s.url = `https://example.org/${personSlug}-joins`; }],
      ['ad (aksanlı)', (s) => { s.name = `Haber: ${club.name}`; }],
      ['ad (büyük harf)', (s) => { s.name = `HABER ${club.name.toUpperCase()}`; }],
      ['dış kimlik', (s) => { s.ref = club.ascii.replace(/-/g, '').slice(0, 40); }],
      ['kimlik', (s) => { s.id = `kulup-${club.ascii.replace(/-/g, '')}`.slice(0, 24); }],
    ];
    for (const [label, edit] of cases) {
      const pack = clone();
      edit(pack.sources![index] as unknown as Record<string, unknown>);
      expect(pathOf(pack), label).toBe(`sources[${index}]${label.startsWith('url') ? '.url' : label === 'ad (aksanlı)' || label.startsWith('ad ') ? '.name' : label === 'dış kimlik' ? '.ref' : '.id'}`);
    }
  });

  it('yerleşik pakette bağlantısı olan her kaynak adsız kimlikli bir alan adındandır; adres ya da parmak izi ikisi birden eksik olamaz', () => {
    const hosts = new Set<string>();
    for (const s of sources(DEFAULT_PACK)) {
      if (s.url !== undefined) hosts.add(/^https:\/\/([^/?#]+)/.exec(s.url)![1]!);
      if (s.kind === 'kap' || s.kind === 'club' || s.kind === 'federation' || s.kind === 'provider') expect(s.url !== undefined || s.fp !== undefined, s.id).toBe(true);
    }
    const allowed = /^(www\.tff\.org|kap\.org\.tr|www\.uefa\.com|documents\.uefa\.com|inside\.fifa\.com|www\.ecb\.europa\.eu|www\.wikidata\.org|(www|[a-z]{2})\.wikipedia\.org)$/;
    for (const h of hosts) expect(h, h).toMatch(allowed);
  });

  it('parmak izi 64 haneli küçük harfli onaltılıktır; bozuk parmak izi reddedilir', () => {
    const withFp = sources(DEFAULT_PACK).filter((s) => s.fp !== undefined);
    expect(withFp).toHaveLength(39); // 15 kadro ve sözleşme kaynağı + 23 borç kaynağı + lig yönetiminin oyuncu sayfaları
    for (const s of withFp) expect(s.fp, s.id).toMatch(/^[0-9a-f]{64}$/);
    const bad = clone();
    const i = bad.sources!.findIndex((s) => s.fp !== undefined);
    bad.sources![i]!.fp = 'ABC';
    expect(pathOf(bad)).toBe(`sources[${i}].fp`);
  });

  it('kullanım koşulu sınıfı açık yazılıdır ve eski sınıfla aynıdır (hepsi bilinmiyor)', () => {
    for (const s of sources(DEFAULT_PACK).filter((x) => x.fp !== undefined)) {
      expect(s.lic, s.id).toBe('unknown');
      expect(sourceLicence(s)).toBe('unknown');
      expect(licenceDistributable(sourceLicence(s))).toBe(false);
      // Vikiveri adresi tabloya göre serbest görünürdü: açık sınıf, adres tablosunun yerine geçer.
      expect(sourceLicence({ ...s, lic: undefined })).toBe(s.url?.startsWith('https://www.wikidata.org/') ? 'open' : 'unknown');
    }
  });

  it('parmak izli kaynak eskisi gibi doğrulanmış ya da basın sayılır; adressiz kaynağın kaydı künye olarak çözülür', () => {
    for (const s of sources(DEFAULT_PACK).filter((x) => x.fp !== undefined)) {
      expect(isVerifiedSource(DEFAULT_PACK, s.id), s.id).toBe(s.kind === 'club');
      expect(sourceStatus(DEFAULT_PACK, s.id), s.id).toBe(s.kind === 'club' ? 'official' : s.kind === 'unreached' ? 'unreached' : 'press');
      const ref = packRecordRef(DEFAULT_PACK, s.id);
      expect(ref).toEqual({ id: s.id, fp: s.fp!.slice(0, 12) });
      if (s.url === undefined) expect(packRecordUrl(DEFAULT_PACK, s.id, undefined)).toBeNull();
    }
    expect(packRecordRef(DEFAULT_PACK, 'kap-1470783')).toBeNull();
  });

  it('eski kaynak kimliği eşlemesi özetle kurulur: anahtarlar 16 haneli özet, değerler pakette çözülür', () => {
    // Eski kimlikler kişi adı taşıdığı için depoda yazılı değildir; gerçek eski kimliklerle çözümleme
    // `tests/fixtures/kaynakAdsiz.test.ts` içinde, değiştirilmeyen örnek kayıtlardan okunarak sınanır.
    expect(sha256Hex('kap-1470783')).toHaveLength(64);
    expect(packSource(DEFAULT_PACK, 'kap-1470783')?.id).toBe('kap-1470783');
    expect(packSource(DEFAULT_PACK, 'yok-boyle-kaynak')).toBeNull();
  });

  it('kaynak göndermesi (src, kısa yazım kaynakları) boşta kalmaz: her biri pakette çözülür', () => {
    const missing = new Set<string>();
    let refs = 0;
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) {
        for (const v of value) visit(v);
        return;
      }
      if (typeof value !== 'object' || value === null) return;
      for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
        if ((key === 'src') && typeof v === 'string') {
          refs++;
          if (!packSource(DEFAULT_PACK, v)) missing.add(v);
        } else if ((key === 'sl' || key === 'ct') && typeof v === 'string') {
          refs++;
          const head = v.slice(0, v.indexOf(' ') < 0 ? undefined : v.indexOf(' '));
          if (!packSource(DEFAULT_PACK, head)) missing.add(head);
        } else visit(v);
      }
    };
    visit(DEFAULT_PACK.nations);
    expect(refs).toBeGreaterThan(10000);
    expect([...missing]).toEqual([]);
  });

  it('yeni kariyerde oyuncu künyesi nötr kaydı taşır; görünümde adlı bağlantı yoktur', () => {
    const game = createGame({ seed: 'kaynak-adsiz', managerName: 'Test Menajer', clubId: 0 });
    const fps = new Map(sources(DEFAULT_PACK).filter((s) => s.fp !== undefined).map((s) => [s.id, s.fp!] as const));
    const marked = game.players.filter((p) => p.data?.facts.some((f) => f.rec !== undefined));
    expect(marked.length).toBeGreaterThan(30);
    for (const p of marked) {
      for (const f of p.data!.facts) {
        if (f.rec === undefined) continue;
        expect(f.fp, `${p.id}.${f.field}`).toBe(fps.get(f.rec)!.slice(0, 12));
        expect(f.kind).toBe('club');
        if (f.url !== undefined) expect(f.url).toMatch(/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/);
      }
    }
    const view = runQuery(game, 'player', { id: marked[0]!.id }).data!;
    const shown = view.verified.filter((f) => f.rec !== undefined);
    expect(shown.length).toBeGreaterThan(0);
    for (const f of shown) {
      expect(f.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(packNamesIn(DEFAULT_PACK, `${f.source} ${f.url ?? ''} ${f.rec}`)).toBe(false);
    }
  });
});
