import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { clubKey, playerKey } from '../datapack/localCalibration';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { hashGame } from '../sim/queries';
import { createGame, START_YEAR } from '../sim/newGame';

// Katman UYDURMA: gerçek paket kimliklerinden test anında kurulur; ad ve gerçek veri yok.
function squadLayer(kip: string, kadro: Record<string, string | null>, order: 'asc' | 'desc' = 'asc'): Record<string, unknown> {
  const keys = Object.keys(kadro).sort();
  if (order === 'desc') keys.reverse();
  return {
    surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, kip, oyuncular: {},
    kadro: Object.fromEntries(keys.map((id) => [playerKey(id), { kulup: kadro[id] }])),
  };
}
const make = (calibration?: unknown): GameState => createGame({ seed: 'kadro-1', managerName: 'Test Menajer', clubId: 0, ...(calibration === undefined ? {} : { calibration }) });

const g0 = make();
const code = (g: GameState, clubId: number): string => g.nations[g.clubs[clubId]!.nation]!.code;
const keyOf = (g: GameState, id: number): string => g.players.find((p) => p.id === id)!.data!.key;
/** Kulübün adlı (paket) oyuncuları, güçlüden zayıfa. */
const namedOf = (g: GameState, clubId: number) => g.clubs[clubId]!.squad.map((id) => g.players.find((p) => p.id === id)!).filter((p) => p.data?.key).sort((a, b) => b.ca - a.ca);

describe('güncel kadro kipi (kadro tablosu)', () => {
  const src = 3;
  const dst = 5;
  const mover = namedOf(g0, src)[0]!;
  const leaver = namedOf(g0, src)[1]!;
  const stayer = namedOf(g0, src)[2]!;
  const raw = squadLayer('guncel-2026-27', {
    [mover.data!.key]: clubKey(code(g0, dst), g0.clubs[dst]!.name),
    [leaver.data!.key]: null,
  });
  const g1 = make(raw);

  it('eşleşen oyuncu yeni kulübüne geçer; null olan oyun dünyasından çıkar; öteki aynı kalır', () => {
    const moved = g1.players.find((p) => p.data?.key === mover.data!.key)!;
    expect(moved.clubId).toBe(dst);
    expect(g1.clubs[dst]!.squad).toContain(moved.id);
    expect(g1.clubs[src]!.squad).not.toContain(moved.id);
    expect(g1.players.find((p) => p.data?.key === leaver.data!.key)).toBeUndefined();
    expect(g1.players.find((p) => p.data?.key === stayer.data!.key)!.clubId).toBe(src);
    expect(g1.meta.calib?.kip).toBe('guncel-2026-27');
  });

  it('boşalan yer tohumdan üretilen oyuncuyla dolar: kulüp kadro boyu korunur, hedef kulüp planı aşmaz', () => {
    // Boşalan yuva tohumdan üretilen oyuncuyla dolar; kadro planı üstündeki yedekler (V4.1) boşalan yuvayı kapatır, plan altına inilmez.
    expect(g1.clubs[src]!.squad).toHaveLength(Math.max(BALANCE.world.squadSize, g0.clubs[src]!.squad.length - 2));
    expect(g1.clubs[dst]!.squad.length).toBeLessThanOrEqual(Math.max(g0.clubs[dst]!.squad.length, BALANCE.world.squadSize) + 1);
    expect(stateProblems(g1)).toEqual([]);
    // Başka kulüplerin adlı oyuncuları yerinde.
    for (const c of g0.clubs) {
      if (c.id === src || c.id === dst) continue;
      expect(namedOf(g1, c.id).map((p) => p.data!.key)).toEqual(namedOf(g0, c.id).map((p) => p.data!.key));
    }
  });

  it('deterministik: aynı katman = aynı özet; JSON sırası önemsiz; kip temmuz ise kadro yok sayılır', () => {
    expect(hashGame(make(squadLayer('guncel-2026-27', JSON.parse(JSON.stringify(Object.fromEntries(Object.entries({ [mover.data!.key]: clubKey(code(g0, dst), g0.clubs[dst]!.name), [leaver.data!.key]: null })))), 'desc')))).toBe(hashGame(g1));
    const asJuly = make({ ...raw, kip: 'temmuz-2026' });
    expect(asJuly.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(src);
    expect(asJuly.players.find((p) => p.data?.key === leaver.data!.key)).toBeDefined();
  });

  it('çözülemeyen kulüp başvurusu oyuncuyu yerinde bırakır (atlanır)', () => {
    const g = make(squadLayer('guncel-2026-27', { [mover.data!.key]: 'k0000000000000000' }));
    expect(g.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(src);
    expect(keyOf(g, mover.id)).toBe(mover.data!.key);
  });

  it('düz "ülke|kulüp" başvurusu da kabul edilir', () => {
    const g = make(squadLayer('guncel-2026-27', { [mover.data!.key]: `${code(g0, dst)}|${g0.clubs[dst]!.name}` }));
    expect(g.players.find((p) => p.data?.key === mover.data!.key)!.clubId).toBe(dst);
  });
});
