import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, validatePack, type DataPack, type PackPlayerStats, type PackSquadPlayer } from '../datapack/schema';
import { A, P } from '../model/attrs';
import { EngineError } from '../model/errors';
import type { GameState, Player } from '../model/state';
import { bestPosition, ratingAt } from '../player/rating';
import { ovrToCa, shownOverall } from '../player/scale';
import { createGame } from '../sim/newGame';
import { STAT_MEASURED, statAttrs, statMeasured, statWeights } from './statAttrs';

/**
 * A3: istatistik dakikaya, mevkiye, role ve rakip düzeyine göre yorumlanır; az dakikalı sonuç tahmin kalır.
 */

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const start = (pack: unknown): GameState => createGame({ seed: 'istatistik', managerName: 'Test Menajer', clubId: 0, pack });
const valueOf = (stats: PackPlayerStats, pos: number, attr: number): number => statAttrs(stats, pos).find((x) => x.attr === attr)!.value;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

/** İlk takımın ilk forveti ve kalecisi üzerinde değişiklik yapıp oyunu kurar. */
function build(edit: (striker: PackSquadPlayer, keeper: PackSquadPlayer) => void): { g: GameState; striker: Player; keeper: Player } {
  const pack = clone();
  const players = pack.nations[0]!.leagues[0]!.teams![0]!.players;
  const striker = players.find((p) => p.p === 'ST')!;
  const keeper = players.find((p) => p.pos === 'G')!;
  // Tek bloklu istatistik yalnız sezon kaydı yokken kullanılır: yerleşik paketin kariyer tablosu kayıtları (V4.1 V3) çıkarılır.
  for (const e of [striker, keeper]) {
    delete e.sl;
    delete e.seasons;
  }
  edit(striker, keeper);
  const keys = packKeys(pack);
  const g = start(pack);
  const find = (e: PackSquadPlayer) => g.players.find((p) => p.data?.key === keys.get(e))!;
  return { g, striker: find(striker), keeper: find(keeper) };
}

describe('A3 — istatistikten özellik', () => {
  it('dakika: aynı 90 dakika üretimi aynı değeri verir, ama az dakikalı örnek ölçüm sayılmaz', () => {
    const short: PackPlayerStats = { min: 300, goals: 2 };
    const long: PackPlayerStats = { min: 2700, goals: 18 };
    expect(valueOf(short, P.ST, A.finishing)).toBe(valueOf(long, P.ST, A.finishing));
    expect(statWeights(short)[0]!.weight).toBeCloseTo(0.25, 9);
    expect(statWeights(long)[0]!.weight).toBeCloseTo(0.75, 9);
    expect(statMeasured(short)).toEqual([]);
    expect(statMeasured(long)).toEqual([A.finishing]);
    // Toplam sayı değil oran okunur: 18 gol 2.700 dakikada, 5.400 dakikadaki 18 golden iyidir.
    expect(valueOf(long, P.ST, A.finishing)).toBeGreaterThan(valueOf({ min: 5400, goals: 18 }, P.ST, A.finishing));
  });

  it('mevki: aynı gol sayısı forvet için olağan, stoper için olağanüstüdür', () => {
    const stats: PackPlayerStats = { min: 2700, goals: 12, tackles: 60 };
    expect(valueOf(stats, P.DC, A.finishing)).toBeGreaterThan(valueOf(stats, P.ST, A.finishing) + 30);
    expect(valueOf(stats, P.ST, A.tackling)).toBeGreaterThan(valueOf(stats, P.DM, A.tackling) + 20);
    // Mevkiye uymayan istatistik okunmaz.
    expect(statAttrs({ min: 2700, goals: 1, savePct: 75 }, P.GK).map((x) => x.attr)).toEqual([A.reflexes]);
    expect(statAttrs({ min: 2700, savePct: 75, claims: 20 }, P.ST)).toEqual([]);
  });

  it('rol: işi rolü gereği sık yapan oyuncunun aynı sayısı daha az şey söyler', () => {
    const stats: PackPlayerStats = { min: 2700, crosses: 36, shots: 60 };
    const winger = { ...stats, role: 'winger' };
    const inside = { ...stats, role: 'insideForward' };
    expect(valueOf(inside, P.AML, A.crossing)).toBeGreaterThan(valueOf(stats, P.AML, A.crossing));
    expect(valueOf(stats, P.AML, A.crossing)).toBeGreaterThan(valueOf(winger, P.AML, A.crossing));
    expect(valueOf(winger, P.AML, A.offTheBall)).toBeGreaterThan(valueOf(inside, P.AML, A.offTheBall));
  });

  it('rakip düzeyi: ligin olağan üretimi o ligin olağan özelliğidir; güçlü ligde aynı üretim daha değerlidir', () => {
    // 2.700 dakikada 12,6 gol forvet için olağandır (0,42 / 90 dk).
    for (const lvl of [58, 68, 78]) {
      const typical = Math.round(ovrToCa(lvl));
      expect(valueOf({ min: 9000, goals: 42, lvl }, P.ST, A.finishing)).toBe(typical);
      expect(valueOf({ min: 3000, aerialWon: 50, aerialLost: 50, lvl }, P.ST, A.heading)).toBe(typical);
      expect(valueOf({ min: 3000, passPct: 72, lvl }, P.ST, A.passing)).toBe(typical);
    }
    const stats: PackPlayerStats = { min: 2700, goals: 20, keyPasses: 40 };
    expect(valueOf({ ...stats, lvl: 78 }, P.ST, A.finishing)).toBe(valueOf({ ...stats, lvl: 60 }, P.ST, A.finishing) + 45);
    expect(valueOf({ ...stats, lvl: 78 }, P.ST, A.vision)).toBeGreaterThan(valueOf({ ...stats, lvl: 60 }, P.ST, A.vision));
    // Değer her zaman 1–20 aralığında kalır.
    expect(valueOf({ min: 900, goals: 60, lvl: 99 }, P.ST, A.finishing)).toBe(200);
    expect(valueOf({ min: 9000, goals: 0, lvl: 20 }, P.ST, A.finishing)).toBe(10);
  });

  it('oyunda: yeterli dakikalı istatistik ölçülmüş işaretlenir ve aynen kullanılır; genel güç paket puanında kalır', () => {
    const stats: PackPlayerStats = { min: 2700, goals: 21, aerialWon: 90, aerialLost: 45, lvl: 70 };
    const plain = build(() => undefined);
    const withStats = build((s, k) => {
      s.stats = stats;
      k.stats = { min: 2700, savePct: 76, claims: 30 };
    });
    const p = withStats.striker;
    const pos = bestPosition(p.attrs, p.pos);
    expect(p.data!.measured).toEqual([A.finishing, A.heading].sort((a, b) => a - b));
    // Ağırlık 0,75: profil tahmini ile istatistiğin gösterdiği değer arasında, istatistiğe yakın.
    for (const attr of [A.finishing, A.heading]) {
      const told = valueOf(stats, pos, attr);
      const got = p.attrs[attr]!;
      const before = plain.striker.attrs[attr]!;
      expect(Math.abs(got - told)).toBeLessThanOrEqual(Math.abs(before - told) * 0.5 + 12);
    }
    expect(Math.abs(shownOverall(ratingAt(p.attrs, p.pos, pos)) - shownOverall(ratingAt(plain.striker.attrs, plain.striker.pos, pos)))).toBeLessThanOrEqual(1);
    expect(withStats.keeper.data!.measured).toEqual([A.reflexes, A.aerial].sort((a, b) => a - b));
    // İstatistik oyuncunun kimliğini ve başka oyuncuları değiştirmez.
    for (const f of ['birth', 'height', 'foot', 'hidden', 'pa'] as const) expect(p[f]).toEqual(plain.striker[f]);
    const others = (g: GameState, skip: number[]) => g.players.filter((x) => x.data && !skip.includes(x.id)).map((x) => [x.data!.key, x.attrs, x.ca, x.birth]);
    expect(others(withStats.g, [p.id, withStats.keeper.id])).toEqual(others(plain.g, [plain.striker.id, plain.keeper.id]));
  });

  it('oyunda: az dakikalı istatistik tahmini yalnızca çeker ve tahmin kalır; doğrudan verilen özellik önce gelir', () => {
    const few = build((s) => void (s.stats = { min: 300, goals: 7 }));
    expect(few.striker.data!.measured).toEqual([]);
    const both = build((s) => {
      s.stats = { min: 2700, goals: 30, dribbles: 80 };
      s.attrs = { finishing: 9 };
    });
    expect(both.striker.attrs[A.finishing]).toBe(90);
    expect(both.striker.data!.measured).toEqual([A.finishing, A.dribbling].sort((a, b) => a - b));
    expect(STAT_MEASURED).toBe(0.5);
  });

  it('şema: istatistik alanları denetlenir', () => {
    const at = (stats: unknown): string => {
      const pack = clone();
      (pack.nations[0]!.leagues[0]!.teams![0]!.players[0] as unknown as { stats: unknown }).stats = stats;
      return pathOf(pack);
    };
    const base = 'nations[0].leagues[0].teams[0].players[0].stats';
    expect(at({ min: 1800, lvl: 72, role: 'targetMan', goals: 9, passPct: 71.5 })).toBe('');
    expect(at({ goals: 9 })).toBe(`${base}.min`);
    expect(at({ min: 0 })).toBe(`${base}.min`);
    expect(at({ min: 900, assists: 4 })).toBe(`${base}.assists`);
    expect(at({ min: 900, role: 'libero' })).toBe(`${base}.role`);
    expect(at({ min: 900, passPct: 101 })).toBe(`${base}.passPct`);
    expect(at({ min: 900, goals: 2.5 })).toBe(`${base}.goals`);
    expect(at({ min: 900, lvl: 100 })).toBe(`${base}.lvl`);
  });
});
