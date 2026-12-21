/**
 * V4.1 V3 — dokuz özellik ailesinin dayanak kapsamı, yalnızca yerleşik paketin kendisinden ("veritabanının ne kadarı
 * gerçek?"). Her oyuncu × aile tek sınıfa girer (öncelik sırasıyla):
 *  - `direct`: pakette o ailenin bir özelliği doğrudan sayı olarak yazılı (resmî ya da editör);
 *  - `computed`: (a) istatistikten hesaplandı (sezon kayıtlarından aile yöntemi "computed", ya da tek bloklu istatistik
 *    ölçüm eşiğini geçti);
 *  - `weak`: (b) istatistikle zayıf destekli (kanıt var ama eşiğin altında; kariyer tablosunun maç/gol sayısı yalnız
 *    hücum oyuncusunun bitiriciliğine küçük bir çekme verir) — SAYI DEĞİLDİR;
 *  - `cited`: (c) yönü kaynakta yazılı (oyun tarzı metninde güçlü/zayıf yön) — SAYI DEĞİLDİR, yalnız yön;
 *  - `estimate`: (d) yalnız tahmin (güçten, mevkiden ve tohumdan üretilir).
 * Ayrıca öncelikten bağımsız: `citedAny` (yönü kaynakta yazılı, başka sınıfta sayılsa da), `weakAndCited`.
 * Sezon kaydı olan oyuncu, oyuncu başına sezon sayısı ve geçen sezon (başlangıçtan önceki son sezon) lig satırı olan
 * oyuncu da sayılır. Ligler paketteki yerine göredir (ülke kodu + kademe; hafif kıta kulüpleri `POOL`).
 * Rapor: `AILE_RAPOR=docs/v4-olcum/aile-kapsam.json npx vitest run tests/veri/aileKapsam.test.ts` (`npm run audit:style`).
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { citedFamily, packCited } from '../../src/engine/datapack/citedTraits';
import { type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { packSeasons } from '../../src/engine/datapack/seasonStats';
import { entryPos, familyAttrs, refSeasonFor, statFamilies, STAT_FAMILIES } from '../../src/engine/datapack/statMethods';
import { ATTR_KEYS } from '../../src/engine/model/attrs';
import { START_YEAR } from '../../src/engine/sim/newGame';
import { prevSeasonOf } from '../../src/engine/world/packData';
import { STAT_MEASURED, statWeights } from '../../src/engine/world/statAttrs';

const OUT = process.env.AILE_RAPOR;
const CLASSES = ['direct', 'computed', 'weak', 'cited', 'estimate'] as const;
type Cls = (typeof CLASSES)[number];
const GROUPS = ['TUR1', 'ENG1', 'GER1', 'ESP1', 'ITA1', 'FRA1', 'TOP6', 'TIER2', 'POOL', 'ALL'] as const;

function placed(): { p: PackSquadPlayer; league: string }[] {
  const out: { p: PackSquadPlayer; league: string }[] = [];
  for (const nation of DEFAULT_PACK.nations) {
    nation.leagues.forEach((league, i) => {
      for (const team of league.teams ?? []) for (const p of team.players) out.push({ p, league: `${nation.code}${i + 1}` });
    });
    for (const team of nation.light?.teams ?? []) for (const p of team.players ?? []) out.push({ p, league: 'POOL' });
  }
  return out;
}

const groupsOf = (league: string): string[] => {
  const out = ['ALL'];
  if (league === 'POOL') out.push('POOL');
  else if (league.endsWith('1')) out.push(league, 'TOP6');
  else out.push('TIER2');
  return out;
};

/** Oyuncunun ailelerinin sınıfı (`STAT_FAMILIES` sırasıyla) ve yönü kaynakta yazılı aileler. */
function classify(p: PackSquadPlayer): { cls: Cls[]; cited: boolean[]; weak: boolean[] } {
  const pos = entryPos(p.p, p.pos);
  const keeper = p.pos === 'G';
  const seasons = packSeasons(p);
  const fam = seasons.length > 0 ? statFamilies(seasons, pos, refSeasonFor(START_YEAR)) : null;
  const old = seasons.length === 0 && p.stats ? statWeights(p.stats) : [];
  const ct = packCited(p);
  const citedFams = new Set<string>();
  for (const w of [...(ct?.plus ?? []), ...(ct?.minus ?? [])]) {
    const f = citedFamily(w, keeper);
    if (f) citedFams.add(f);
  }
  const cls: Cls[] = [];
  const cited: boolean[] = [];
  const weak: boolean[] = [];
  STAT_FAMILIES.forEach((family, i) => {
    const attrs = familyAttrs(family);
    const direct = attrs.some((a) => p.attrs?.[ATTR_KEYS[a]!] !== undefined);
    const status = fam?.[i]!.status;
    const oldHits = old.filter((x) => attrs.includes(x.attr));
    const computed = status === 'computed' || oldHits.some((x) => x.weight >= STAT_MEASURED);
    const isWeak = status === 'weak' || (oldHits.length > 0 && !computed);
    const isCited = citedFams.has(family);
    cited.push(isCited);
    weak.push(isWeak);
    cls.push(direct ? 'direct' : computed ? 'computed' : isWeak ? 'weak' : isCited ? 'cited' : 'estimate');
  });
  return { cls, cited, weak };
}

interface FamilyRow {
  direct: number;
  computed: number;
  weak: number;
  cited: number;
  estimate: number;
  citedAny: number;
  weakAndCited: number;
}

describe('dokuz ailenin dayanak kapsamı (paketten, V4.1 V3)', () => {
  const list = placed();
  const table = new Map<string, { players: number; withSeasons: number; seasonsHist: Record<string, number>; withPrev: number; withCited: number; families: Record<string, FamilyRow> }>();
  for (const g of GROUPS) {
    table.set(g, {
      players: 0, withSeasons: 0, seasonsHist: {}, withPrev: 0, withCited: 0,
      families: Object.fromEntries(STAT_FAMILIES.map((f) => [f, { direct: 0, computed: 0, weak: 0, cited: 0, estimate: 0, citedAny: 0, weakAndCited: 0 }])),
    });
  }
  for (const { p, league } of list) {
    const { cls, cited, weak } = classify(p);
    const seasons = new Set(packSeasons(p).map((r) => r.season)).size;
    const prev = prevSeasonOf(DEFAULT_PACK, p, START_YEAR - 1) !== null;
    for (const g of groupsOf(league)) {
      const row = table.get(g)!;
      row.players++;
      if (seasons > 0) {
        row.withSeasons++;
        row.seasonsHist[String(seasons)] = (row.seasonsHist[String(seasons)] ?? 0) + 1;
      }
      if (prev) row.withPrev++;
      if (p.ct !== undefined) row.withCited++;
      STAT_FAMILIES.forEach((f, i) => {
        const r = row.families[f]!;
        r[cls[i]!]++;
        if (cited[i]) r.citedAny++;
        if (cited[i] && weak[i]) r.weakAndCited++;
      });
    }
  }

  it('her oyuncu × aile tam bir sınıfta; toplamlar tutarlı', () => {
    const all = table.get('ALL')!;
    expect(all.players).toBe(list.length);
    for (const g of GROUPS) {
      const row = table.get(g)!;
      for (const f of STAT_FAMILIES) {
        const r = row.families[f]!;
        expect(CLASSES.reduce((s, c) => s + r[c], 0), `${g}.${f}`).toBe(row.players);
        expect(r.cited).toBeLessThanOrEqual(r.citedAny);
      }
    }
    // Hız ailesi istatistikten hesaplanamaz (izleme verisi yok): hiçbir oyuncuda "hesaplandı" değildir.
    expect(all.families.pace!.computed).toBe(0);
    // Kariyer tablosu (maç/gol) yalnız bitiriciliğe zayıf destek verir; öbür ailelerde zayıf destek yoktur.
    for (const f of STAT_FAMILIES) if (f !== 'finishing') expect(all.families[f]!.weak, f).toBe(0);
    expect(all.families.finishing!.weak).toBeGreaterThan(1000);
    // Sezon kaydı ve kaynaklı yön, paketin kendisinde sayılır (`apply` raporuyla aynı).
    expect(all.withSeasons).toBe(4984);
    expect(all.withCited).toBe(2017);
  });

  it('rapor', () => {
    if (!OUT) return;
    const groups = Object.fromEntries([...table.entries()]);
    writeFileSync(OUT, `${JSON.stringify({
      pack: { id: DEFAULT_PACK.id, version: DEFAULT_PACK.dataVersion, date: DEFAULT_PACK.dataDate },
      classes: CLASSES, families: STAT_FAMILIES, refSeason: refSeasonFor(START_YEAR), groups,
      note: 'weak ve cited gerçek özellik değeri değildir: weak = maç/gol sayısından küçük çekme, cited = yalnız yön (sayı tahmin).',
    }, null, 1)}\n`);
    // Okunabilir tablo: her hücre "hesaplandı / zayıf / yön kaynakta / yalnız tahmin" (doğrudan değer varsa önce).
    const lines = [
      '# Dokuz ailenin dayanak kapsamı (yerleşik paketten)',
      '',
      'Üretim: `npm run audit:style` (`tests/veri/aileKapsam.test.ts`). Hücre: a hesaplandı / b zayıf (maç-gol) / c yönü kaynakta / d yalnız tahmin',
      '(doğrudan sayı yazılı olan varsa başta `D+`). b ve c gerçek özellik değeri DEĞİLDİR: b küçük bir çekmedir, c yalnız yöndür.',
      '',
      `| Grup | Oyuncu | Sezon kaydı | Geçen sezon satırı | Kaynaklı yön | ${STAT_FAMILIES.join(' | ')} |`,
      `|---|---:|---:|---:|---:|${STAT_FAMILIES.map(() => '---').join('|')}|`,
    ];
    for (const g of GROUPS) {
      const row = table.get(g)!;
      const cells = STAT_FAMILIES.map((f) => {
        const r = row.families[f]!;
        return `${r.direct > 0 ? `D${r.direct}+` : ''}${r.computed}/${r.weak}/${r.cited}/${r.estimate}`;
      });
      lines.push(`| ${g} | ${row.players} | ${row.withSeasons} | ${row.withPrev} | ${row.withCited} | ${cells.join(' | ')} |`);
    }
    lines.push('', 'Öncelikten bağımsız "yönü kaynakta" (zayıf destekli olanlar dahil), ALL: ' +
      STAT_FAMILIES.map((f) => `${f} ${table.get('ALL')!.families[f]!.citedAny}`).join(', ') + '.', '');
    lines.push(`Oyuncu başına sezon sayısı (ALL): ${JSON.stringify(table.get('ALL')!.seasonsHist)}.`, '');
    writeFileSync(OUT.replace(/\.json$/, '.md'), lines.join('\n'));
  });
});
