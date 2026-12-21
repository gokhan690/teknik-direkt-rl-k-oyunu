/**
 * V4.1 AD, İş 3: araştırma verisi ↔ dağıtım verisi ayrımı. İki profilde (araştırma = `DEFAULT_PACK`, dağıtım =
 * `distributionPack(DEFAULT_PACK)`) paketteki her kaynaklı kaydın lisans sınıfını sayar:
 *   açık (open) · atıflı (attribution) · ticari olmayan (nonCommercial) · bilinmeyen (unknown) · kaynaksız (üretilen/tahmin).
 * Amaç: dağıtım profilinde kısıtlı (nonCommercial/unknown) kaynaklı kayıt kalmaması. Bugün kalan kayıtlar türleriyle sayılır ve
 * "çıpa" olarak sabitlenir: sayı ARTAMAZ (yeni kısıtlı kaynaklı kayıt dağıtım profiline sızamaz). `DAGITIM_KATI=1` verilirse
 * sıfır beklenir (çıkarma adımları eklendikten sonra açılacak kapı).
 *
 * Rapor: `DAGITIM_AYRIM_RAPOR=<dosya.json>` verilirse sayımlar oraya yazılır (gerçek ad içermez).
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { distributionIssues, distributionPack, licenceDistributable, sourceLicence } from '../../src/engine/datapack/licence';
import { PACK_FACTS, packBase, type DataPack, type PackLicence, type PackSource, type PackSquadPlayer, type PackSquadSource } from '../../src/engine/datapack/schema';

interface TeamLike {
  players?: PackSquadPlayer[];
  squad?: PackSquadSource;
  ground?: string;
  president?: string;
}

type Cls = PackLicence | 'none' | 'dangling';
type Counts = Record<string, Record<Cls, number>>;

const blank = (): Record<Cls, number> => ({ open: 0, attribution: 0, nonCommercial: 0, unknown: 0, none: 0, dangling: 0 });

function classify(input: DataPack): Counts {
  const pack = packBase(input);
  const lic = new Map<string, PackLicence>();
  const sources = new Map<string, PackSource>();
  for (const s of pack.sources ?? []) {
    lic.set(s.id, sourceLicence(s));
    sources.set(s.id, s);
  }
  const out: Counts = {};
  const add = (type: string, src: string | undefined): void => {
    const row = (out[type] ??= blank());
    if (src === undefined) row.none++;
    else row[lic.get(src) ?? 'dangling']++;
  };
  const head = (t: string): string => (t.indexOf(' ') < 0 ? t : t.slice(0, t.indexOf(' ')));
  // sid (kaynak kimliği) hangi kaynağın kaydıdır: kimlik öneki ("tff:123" -> "tff-…" kaynakları, anahtarsız ve `item` taşıyan).
  const sidSource = (sid: string): string | undefined => (pack.sources ?? []).find((s) => s.item !== undefined && s.key === undefined && sid.startsWith(`${s.id.split('-')[0]}:`))?.id;
  const teams: TeamLike[] = [];
  for (const n of pack.nations) {
    for (const l of n.leagues) for (const t of l.teams ?? []) teams.push(t);
    for (const t of n.light?.teams ?? []) teams.push(t);
    if (n.prev) add('ulke.prev', n.prev.src);
    for (const l of n.leagues) if (l.official) add('lig.official', l.official.src);
    if (n.light) add('ulke.light', n.light.src);
  }
  for (const t of teams) {
    if (t.squad) add('kulup.squad', t.squad.src);
    // Kaynağı/lisansı hiç tutulmayan gerçek dünya künyeleri (stadyum adı, başkan adı): `none` sütununda görünür.
    if (t.ground !== undefined) add('kulup.ground(kaynaksız)', undefined);
    if (t.president !== undefined) add('kulup.president(kaynaksız)', undefined);
    for (const p of t.players ?? []) {
      for (const f of PACK_FACTS) if (p.facts?.[f]) add(`oyuncu.facts.${f}`, p.facts[f]!.src);
      if (p.deal) add('oyuncu.deal', p.deal.src);
      if (p.link) add('oyuncu.link', p.link.src);
      if (p.move) add('oyuncu.move', p.move.src);
      if (p.loan) add('oyuncu.loan', p.loan.src);
      if (p.left) add('oyuncu.left', p.left.src);
      if (p.prof) add('oyuncu.prof', p.prof.src);
      if (p.bio) add('oyuncu.bio', p.bio.src);
      for (const mark of Object.values(p.imp ?? {})) if (mark) add('oyuncu.imp', mark.src);
      for (const s of p.seasons ?? []) add('oyuncu.seasons', s.src);
      if (p.sl !== undefined) add('oyuncu.sl', head(p.sl));
      if (p.ct !== undefined) add('oyuncu.ct', head(p.ct));
      if (p.sid !== undefined) add('oyuncu.sid', sidSource(p.sid));
      // Kaynaksız (üretilen / editör tahmini) temel değerler.
      add('oyuncu.temel(kaynaksız)', undefined);
    }
  }
  return out;
}

/** Kısıtlı (dağıtıma uygun olmayan) kaynaklı kayıt sayısı, türe göre. */
function restrictedByType(c: Counts): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [type, row] of Object.entries(c)) {
    const n = row.nonCommercial + row.unknown + row.dangling;
    if (n > 0) out[type] = n;
  }
  return out;
}

describe('araştırma ↔ dağıtım profili', () => {
  const full = classify(DEFAULT_PACK);
  const { pack: dist } = distributionPack(DEFAULT_PACK);
  const slim = classify(dist);

  it('her kaynak göndermesi pakette tanımlı bir kaynağa çıkar (sarkan kimlik yok)', () => {
    for (const [type, row] of Object.entries(full)) expect(row.dangling, type).toBe(0);
    for (const [type, row] of Object.entries(slim)) expect(row.dangling, type).toBe(0);
  });

  it('araştırma profili hiçbir şeyi çıkarmaz: dağıtım profilinin her sayısı araştırmadan küçük ya da eşit', () => {
    for (const [type, row] of Object.entries(slim)) {
      const base = full[type];
      expect(base, type).toBeDefined();
      for (const k of ['open', 'attribution', 'nonCommercial', 'unknown', 'none'] as const) expect(row[k], `${type}.${k}`).toBeLessThanOrEqual(base![k]);
    }
  });

  it('dağıtım profilinde kısıtlı kaynaklı kayıtlar ARTAMAZ (çıpa); tür başına sayı raporlanır', () => {
    const left = restrictedByType(slim);
    const before = restrictedByType(full);
    if (process.env.DAGITIM_AYRIM_RAPOR) {
      writeFileSync(
        process.env.DAGITIM_AYRIM_RAPOR,
        `${JSON.stringify({ arastirma: full, dagitim: slim, kisitliArastirma: before, kisitliDagitim: left, kalanKaynakKimlikleri: distributionIssues(dist) }, null, 1)}\n`,
      );
    }
    // Çıpa: bugünkü kalan yapısal kayıt türleri. Yeni tür ya da daha büyük sayı olursa dağıtım profili sızdırıyor demektir.
    const ANCHOR: Record<string, number> = ANCHOR_NOW;
    for (const [type, n] of Object.entries(left)) expect(n, `dağıtım profilinde kısıtlı kayıt: ${type}`).toBeLessThanOrEqual(ANCHOR[type] ?? 0);
    // Çıkarma çalışıyor: kısıtlı kaynaklı değer kayıtları araştırma profilinden belirgin azalır.
    const sum = (r: Record<string, number>): number => Object.values(r).reduce((a, b) => a + b, 0);
    expect(sum(left)).toBeLessThan(sum(before));
  });

  it.runIf(Boolean(process.env.DAGITIM_KATI))('DAGITIM_KATI: dağıtım profilinde kısıtlı kaynaklı tek kayıt ve tek kaynak kimliği kalmaz', () => {
    expect(restrictedByType(slim)).toEqual({});
    expect(distributionIssues(dist)).toEqual([]);
  });

  it('lisans sınıfı olan her kaynak için dağıtılabilirlik tutarlı (open/attribution dağıtılabilir, ötekiler değil)', () => {
    for (const s of DEFAULT_PACK.sources ?? []) {
      const l = sourceLicence(s);
      expect(licenceDistributable(l)).toBe(l === 'open' || l === 'attribution');
    }
  });
});

/**
 * Çıpa: 2026-12-18 ölçümü (dağıtım profilinde kalan kısıtlı kaynaklı kayıtlar). Çıkarma adımları eklendikçe bu sayılar
 * küçültülür; sıfıra inince `DAGITIM_KATI` varsayılan olur.
 */
const ANCHOR_NOW: Record<string, number> = {
  'oyuncu.move': 128,
  'oyuncu.loan': 21,
  'oyuncu.sid': 679,
  'ulke.prev': 6,
  'lig.official': 6,
  'ulke.light': 27,
};
