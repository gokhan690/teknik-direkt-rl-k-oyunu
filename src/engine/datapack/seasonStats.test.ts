import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { checkSeasons, decodeSeasonLines, encodeSeasonLines, packSeasons, SEASON_DECIMAL, SEASON_METRICS, seasonLineFits, type PackSeasonStats } from './seasonStats';
import { PACK_POSITIONS } from './schema';

/** V4.1 V1 — sezon kaydı doğrulaması (sentetik). */

const fail = (path: string): never => {
  throw new EngineError('pack.invalid', { path });
};
const check = (raw: unknown) => checkSeasons(raw, 'p.seasons', PACK_POSITIONS, fail);
const base = { season: 2025, comp: 'lig', min: 1800, src: 'syn', date: '2026-06-30', conf: 3 };
const pathOf = (raw: unknown): string | null => {
  try {
    check(raw);
    return null;
  } catch (e) {
    return ((e as EngineError).params as { path: string }).path;
  }
};

describe('sezon kayıtları', () => {
  it('geçerli kayıt kopyalanır; ondalık yalnızca beklenen gol, hız ve mesafede', () => {
    const out = check([{ ...base, lvl: 72, poss: 55.5, pos: 'ST', m: { goals: 10, pens: 2, penAtt: 3, shots: 60, npxg: 7.35, topSpeed: 34.1 } }]);
    expect(out[0]!.m).toEqual({ goals: 10, pens: 2, penAtt: 3, shots: 60, npxg: 7.35, topSpeed: 34.1 });
    expect([...SEASON_DECIMAL]).toEqual(['npxg', 'psxg', 'topSpeed', 'distance']);
    expect(pathOf([{ ...base, m: { goals: 1.5 } }])).toBe('p.seasons.0.m.goals');
    expect(SEASON_METRICS.length).toBe(new Set(SEASON_METRICS).size);
  });

  it('bilinmeyen ölçüt, alan, mevki ya da aralık dışı değer reddedilir', () => {
    expect(pathOf([{ ...base, m: { xg: 1 } }])).toBe('p.seasons.0.m.xg');
    expect(pathOf([{ ...base, gizli: 1, m: {} }])).toBe('p.seasons.0.gizli');
    expect(pathOf([{ ...base, pos: 'XX', m: {} }])).toBe('p.seasons.0.pos');
    expect(pathOf([{ ...base, poss: 90, m: {} }])).toBe('p.seasons.0.poss');
    expect(pathOf([{ ...base, comp: 'Lig A', m: {} }])).toBe('p.seasons.0.comp');
    expect(pathOf([{ ...base, m: { topSpeed: 60 } }])).toBe('p.seasons.0.m.topSpeed');
  });

  it('alt ölçüt üstünü aşamaz ve üstü olmadan verilemez; penaltı golü denemeyi aşamaz', () => {
    expect(pathOf([{ ...base, m: { passes: 100, passesCmp: 120 } }])).toBe('p.seasons.0.m.passesCmp');
    expect(pathOf([{ ...base, m: { passesCmp: 80 } }])).toBe('p.seasons.0.m.passesCmp');
    expect(pathOf([{ ...base, m: { goals: 5, pens: 2, penAtt: 1 } }])).toBe('p.seasons.0.m.pens');
    expect(pathOf([{ ...base, m: { goals: 5, pens: 2 } }])).toBeNull();
  });

  it('dakika ya da maç sayısı gerekir; aynı sezon ve yarışma iki kez verilemez', () => {
    const { min: _min, ...noMin } = base;
    expect(pathOf([{ ...noMin, m: { goals: 3 } }])).toBe('p.seasons.0.min');
    expect(pathOf([{ ...noMin, m: { apps: 20, goals: 3 } }])).toBeNull();
    expect(pathOf([{ ...base, m: {} }, { ...base, m: {} }])).toBe('p.seasons.1.comp');
    expect(pathOf([{ ...base, m: {} }, { ...base, comp: 'kupa', m: {} }])).toBeNull();
  });
});

/** V4.1 V3 — sıkıştırılmış sezon satırları (`sl`): kısa yazım, doğrulama ve okuma (sentetik). */
describe('sıkıştırılmış sezon satırları', () => {
  const rec = (season: number, apps: number, goals?: number, extra: Partial<PackSeasonStats> = {}): PackSeasonStats => ({
    season, comp: 'lig', src: 'kariyer', date: '2026-11-16', conf: 3, m: goals === undefined ? { apps } : { apps, goals }, ...extra,
  });
  const decode = (text: unknown) => decodeSeasonLines(text, 'p.sl', PACK_POSITIONS, fail);
  const slPath = (text: unknown): string | null => {
    try {
      decode(text);
      return null;
    } catch (e) {
      return ((e as EngineError).params as { path: string }).path;
    }
  };

  it('yalnız maç/gol kayıtları sıkıştırılır; açılınca aynı kayıtlar sezon sırasıyla gelir', () => {
    const recs = [rec(2025, 30, 4, { lvl: 69 }), rec(2024, 32, 0, { lvl: 69 }), rec(2023, 5), rec(2024, 3, 1, { comp: 'lig2', min: 200 })];
    const full = { ...rec(2022, 20, 2), min: 1500, m: { apps: 20, goals: 2, shots: 30 } };
    const { sl, rest } = encodeSeasonLines([...recs, full]);
    expect(sl).toBe('kariyer 2026-11-16 3;2023 lig 5 -;2024 lig 32 0 l69;2024 lig2 3 1 m200;2025 lig 30 4 l69');
    expect(rest).toEqual([full]);
    expect(decode(sl)).toEqual(checkSeasons([...recs].sort((a, b) => a.season - b.season || (a.comp < b.comp ? -1 : 1)), 'x', PACK_POSITIONS, fail));
    expect(seasonLineFits(full)).toBe(false);
    expect(seasonLineFits({ ...rec(2024, 3), pos: 'ST' })).toBe(false);
    // Başka künyeli kayıt açık biçimde kalır.
    expect(encodeSeasonLines([rec(2024, 3), { ...rec(2025, 4), src: 'baska' }]).rest.length).toBe(1);
    expect(encodeSeasonLines([full]).sl).toBeUndefined();
  });

  it('bozuk satır, sıra dışı ya da tekrarlı kayıt parça yoluyla reddedilir', () => {
    expect(slPath('kariyer 2026-11-16 3;2024 lig 32 0')).toBeNull();
    expect(slPath(5)).toBe('p.sl');
    expect(slPath('kariyer 2026-11-16 3')).toBe('p.sl.0');
    expect(slPath('Kariyer 2026-11-16 3;2024 lig 32 0')).toBe('p.sl.0');
    expect(slPath('kariyer 2026-11-16 4;2024 lig 32 0')).toBe('p.sl.0');
    expect(slPath('kariyer 2026-11-16 3;2024 lig 32')).toBe('p.sl.1');
    expect(slPath('kariyer 2026-11-16 3;2024 lig 32 0 x5')).toBe('p.sl.1');
    expect(slPath('kariyer 2026-11-16 3;2024 lig 32 0 l5 l6')).toBe('p.sl.1');
    expect(slPath('kariyer 2026-11-16 3;2025 lig 3 0;2024 lig 32 0')).toBe('p.sl.2');
    expect(slPath('kariyer 2026-11-16 3;2024 lig 3 0;2024 lig 32 0')).toBe('p.sl.2');
    // `checkSeasons` kuralları da geçerlidir; yol satır sırasına kaydırılır (gol maçtan bağımsız, düzey 1..99).
    expect(slPath('kariyer 2026-11-16 3;2024 lig 3 0;2025 lig 32 0 l120')).toBe('p.sl.2.lvl');
  });

  it('`packSeasons` açık ve sıkıştırılmış kayıtları birleştirir; önbellek alan değişince yenilenir', () => {
    const entry: { seasons?: PackSeasonStats[]; sl?: string } = { sl: 'kariyer 2026-11-16 3;2023 lig 5 -;2025 lig 30 4 l69' };
    const a = packSeasons(entry);
    expect(a.map((r) => r.season)).toEqual([2023, 2025]);
    expect(a).toEqual(decode(entry.sl));
    expect(packSeasons(entry)).toBe(a);
    entry.seasons = [{ ...rec(2024, 10), comp: 'kupa' }];
    const b = packSeasons(entry);
    expect(b.map((r) => `${r.season}${r.comp}`)).toEqual(['2023lig', '2024kupa', '2025lig']);
    entry.sl = 'kariyer 2026-11-16 3;2025 lig 31 4';
    expect(packSeasons(entry).map((r) => r.m.apps)).toEqual([10, 31]);
    expect(packSeasons({})).toEqual([]);
  });
});
