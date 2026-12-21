import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import { ATTR_KEYS } from '../model/attrs';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { entryLabels } from '../datapack/provenance';
import { computedAttrs, entryPos, statEvidence } from '../datapack/statMethods';
import { syntheticPack } from '../datapack/importSample';
import type { DataPack, PackSquadPlayer } from '../datapack/schema';
import { createNamedPlayer } from './packPlayer';
import { measuredAttrs, playerDataOf, prevSeasonOf } from './packData';

/**
 * V4.1 V1 — sezon kayıtlarının oyuncu üretimine bağlanması. Veriler sentetiktir; gerçek kişi ya da kaynak yoktur.
 */

const spec = { id: 1, nation: 0, today: fromYmd(2026, 7, 1), startYear: 2026, levelCa: 120 };
const base: PackSquadPlayer = { first: 'Örnek', last: 'Bir', pos: 'F', p: 'ST', born: 2000, ovr: 72, id: 'syn:p01' };
const season = {
  season: 2025, comp: 'lig', min: 2700, lvl: 72, poss: 50, src: 'syn-olcum', date: '2026-06-30', conf: 3,
  m: { apps: 32, shots: 95, shotsOn: 42, goals: 16, pens: 3, penAtt: 4, npxg: 12.5, passes: 700, passesCmp: 560, aerialWon: 60, aerialLost: 50 },
};

function allPlayers(pack: DataPack): PackSquadPlayer[] {
  const out: PackSquadPlayer[] = [];
  for (const n of pack.nations) {
    for (const l of n.leagues) for (const t of l.teams ?? []) out.push(...(t.players ?? []));
    for (const t of n.light?.teams ?? []) out.push(...(t.players ?? []));
  }
  return out;
}

describe('sezon kaydı → oyuncu üretimi', () => {
  it('istatistiksiz kayıt değişmez: boş sezon listesi alanın hiç olmamasıyla aynı oyuncuyu verir', () => {
    const plain = createNamedPlayer(base, 'syn:p01', spec);
    const empty = createNamedPlayer({ ...base, seasons: [] }, 'syn:p01', spec);
    expect(empty).toEqual(plain);
    expect(measuredAttrs({ ...base, seasons: [] })).toEqual(measuredAttrs(base));
  });

  it('yerleşik paket sezon kaydı taşımaz (bu görevde uygulanmaz); oyuncuları eskisi gibi üretilir', () => {
    expect(allPlayers(DEFAULT_PACK).some((p) => p.seasons !== undefined)).toBe(false);
  });

  it('sezon kaydı özellikleri çeker; yalnız yeterli kanıtlı olanlar hesaplanmış etiketi alır ve kilitlenir', () => {
    const plain = createNamedPlayer(base, 'syn:p01', spec).player;
    const withStats = createNamedPlayer({ ...base, seasons: [season] }, 'syn:p01', spec).player;
    expect(withStats.attrs).not.toEqual(plain.attrs);
    const computed = computedAttrs([season], entryPos('ST', 'F'));
    expect(computed.length).toBeGreaterThan(0);
    expect(computed).toContain(ATTR_KEYS.indexOf('finishing'));
    expect(computed).not.toContain(ATTR_KEYS.indexOf('strength'));
    expect(measuredAttrs({ ...base, seasons: [season] })).toEqual(computed);
    const pack = syntheticPack();
    const labels = entryLabels(pack, { ...base, seasons: [season] }).attrs;
    for (let i = 0; i < ATTR_KEYS.length; i++) expect(labels[i], ATTR_KEYS[i]).toBe(computed.includes(i) ? 'computed' : 'model');
  });

  it('aynı kayıt aynı oyuncuyu verir (belirlenimci)', () => {
    const a = createNamedPlayer({ ...base, seasons: [season] }, 'syn:p01', spec);
    const b = createNamedPlayer(JSON.parse(JSON.stringify({ ...base, seasons: [season] })) as PackSquadPlayer, 'syn:p01', spec);
    expect(a).toEqual(b);
  });

  it('V1b: önceki sezon lig satırı yalnız paket kaydından gelir; dakika ve gol yoksa bilinmiyor kalır', () => {
    const pack = syntheticPack();
    const lig = (season: number, comp: string, m: Record<string, number>, over: Record<string, unknown> = {}) => ({ season, comp, src: 'syn-olcum', date: '2026-11-30', conf: 3, m, ...over });
    const entry: PackSquadPlayer = {
      ...base,
      seasons: [lig(2025, 'lig', { apps: 20, goals: 4 }), lig(2025, 'lig2', { apps: 9, goals: 1 }, { conf: 2, date: '2026-12-01' }), lig(2025, 'kupa', { apps: 3, goals: 2 }), lig(2024, 'lig', { apps: 30, goals: 9 })],
    };
    expect(prevSeasonOf(pack, entry, 2025)).toEqual({ season: 2025, apps: 29, goals: 5, mins: null, source: 'syn-olcum', date: '2026-12-01', conf: 2 });
    expect(prevSeasonOf(pack, entry, 2023)).toBeNull();
    expect(prevSeasonOf(pack, { ...entry, seasons: [lig(2025, 'lig', { apps: 20 })] }, 2025)!.goals).toBeNull();
    expect(prevSeasonOf(pack, { ...entry, seasons: [lig(2025, 'lig', { apps: 20, goals: 2 }, { min: 1500 })] }, 2025)!.mins).toBe(1500);
    // V3: satır oyuncu künyesine (kayda) yazılmaz; görünüm sorgu anında paketten okur (`views/data.ts` `packPrevSeason`).
    expect('prev' in playerDataOf(pack, entry, '2026-07-01', 2026)).toBe(false);
  });

  it('V1b: yalnız maç/gol kaydı forvetin bitiriciliğini en çok çekme sınırı kadar oynatır, başka özelliği kilitlemez', () => {
    const counts = [2023, 2024, 2025].map((season) => ({ season, comp: 'lig', lvl: 72, src: 'syn-olcum', date: '2026-11-30', conf: 3, m: { apps: 34, goals: 30 } }));
    const ev = statEvidence(counts, entryPos('ST', 'F'), 2025);
    expect(ev.map((e) => e.attr)).toEqual([ATTR_KEYS.indexOf('finishing')]);
    expect(measuredAttrs({ ...base, seasons: counts })).toEqual([]);
    const plain = createNamedPlayer(base, 'syn:p01', spec).player;
    const withCounts = createNamedPlayer({ ...base, seasons: counts }, 'syn:p01', spec).player;
    expect(Math.abs(withCounts.attrs[ATTR_KEYS.indexOf('finishing')]! - plain.attrs[ATTR_KEYS.indexOf('finishing')]!)).toBeLessThanOrEqual(Math.ceil(ev[0]!.cap) + 2);
  });
});
