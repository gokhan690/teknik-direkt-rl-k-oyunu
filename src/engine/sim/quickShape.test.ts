import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import { HB } from '../model/habits';
import type { GameState } from '../model/state';
import { setSecond } from '../tactics/secondShape';
import { FORMATIONS } from '../tactics/formations';
import { changeFormation } from '../tactics/tactic';
import { newGame } from '../testkit';
import { playQuick, quickSide, shapeEffect, type QuickSide } from './quick';

const Q = BALANCE.quick;
const form = (key: string) => FORMATIONS.findIndex((f) => f.key === key);

function side(g: GameState, club: number, key: string): QuickSide {
  changeFormation(g.clubs[club]!.tactic, form(key));
  return quickSide(g, g.clubs[club]!);
}
/** `n` hızlı maçta [birinci takımın, ikinci takımın] gol ortalaması (saha avantajı yok). */
function goals(a: QuickSide, b: QuickSide, n = 3000): [number, number] {
  const sum = [0, 0];
  for (let i = 0; i < n; i++) {
    const m = playQuick(deriveRng('bosluk', 'quick', 1, i), [a, b], [null, null], 5, 0, null, 0);
    sum[0]! += m.goals[0].length;
    sum[1]! += m.goals[1].length;
  }
  return [sum[0]! / n, sum[1]! / n];
}

describe('Hızlı maç: sahadaki boşluklar', () => {
  it('beksiz kanat ve ön liberosuz merkez açık sayılır; dörtlü savunma ve çift ön libero kapatır', () => {
    const g = newGame('bosluk');
    const back4 = side(g, 2, '4-2-3-1').shape!;
    const back3 = side(g, 2, '3-4-3').shape!;
    const flat = side(g, 2, '4-4-2').shape!;
    expect(back3.gap[0]).toBeGreaterThan(back4.gap[0]);
    expect(back3.gap[2]).toBeGreaterThan(back4.gap[2]);
    expect(back4.gap[1]).toBe(0);
    expect(flat.gap[1]).toBeGreaterThan(0.4);
    expect(flat.front).toBe(2);
  });

  it('açık ancak rakip oradan geliyorsa bedel getirir: kanatsız rakibe karşı kanat açığı önemsizdir', () => {
    const g = newGame('bosluk');
    const open = side(g, 2, '3-4-3').shape!;
    const closed = { ...open, gap: [0, open.gap[1], 0] as const };
    const winger = side(g, 5, '4-3-3').shape!;
    const narrow = { ...winger, attack: [0, winger.attack[1], 0] as const };
    expect(shapeEffect(winger, open)).toBeGreaterThan(shapeEffect(winger, closed) + 0.05);
    expect(shapeEffect(narrow, open)).toBeCloseTo(shapeEffect(narrow, closed), 9);
    // Rakibin solu bizim sağımızdan gelir.
    const left = { ...winger, attack: [1, 0, 0] as const };
    expect(shapeEffect(left, { ...open, gap: [1, 0, 0] })).toBeCloseTo(shapeEffect(left, { ...open, gap: [0, 0, 0] }), 9);
    expect(shapeEffect(left, { ...open, gap: [0, 0, 1] })).toBeGreaterThan(shapeEffect(left, { ...open, gap: [0, 0, 0] }));
  });

  it('top rakipteyken ayrı dizilen takımın açığı o dizilişten okunur', () => {
    const g = newGame('bosluk');
    const tactic = g.clubs[2]!.tactic;
    changeFormation(tactic, form('4-3-1-2'));
    const one = quickSide(g, g.clubs[2]!).shape!;
    setSecond(tactic, { formation: form('4-2-3-1'), variant: 0 });
    const two = quickSide(g, g.clubs[2]!).shape!;
    expect(two.attack).toEqual(one.attack);
    expect(two.gap[1]).toBeLessThan(one.gap[1]);
  });

  it('mevkisini bilmeyen oyuncu orayı kapatmış sayılmaz', () => {
    const g = newGame('bosluk');
    const club = g.clubs[2]!;
    changeFormation(club.tactic, form('4-3-3'));
    const before = quickSide(g, club).shape!;
    for (const id of club.squad) {
      const p = g.players.find((x) => x.id === id)!;
      if (p.pos[P.DL]! >= 10) p.injury = { kind: 1, until: g.today + 30 };
    }
    expect(quickSide(g, club).shape!.gap[0]).toBeGreaterThan(before.gap[0]);
  });
});

describe('Hızlı maç: kaleci', () => {
  it('iyi kaleci yenen golü azaltır, kendi takımının golünü etkilemez', () => {
    const g = newGame('bosluk');
    const a = quickSide(g, g.clubs[2]!);
    const b = quickSide(g, g.clubs[5]!);
    const keeper = (d: number): QuickSide => ({ ...a, eleven: a.eleven.map((p, i) => (i === 0 ? { ...p, ca: Math.round(a.strength) + d } : p)) });
    const good = goals(keeper(30), b);
    const bad = goals(keeper(-30), b);
    expect(good[1]).toBeLessThan(bad[1] * 0.8);
    // Kendi golü yalnız on birde birlik güç payı kadar değişir.
    expect(Math.abs(good[0] / bad[0] - 1)).toBeLessThan(0.2);
  });

  it('süpürücü kaleci yalnız önde savunmada işe yarar', () => {
    const g = newGame('bosluk');
    const a = quickSide(g, g.clubs[2]!);
    const b = quickSide(g, g.clubs[5]!);
    const make = (line: number, sweeper: boolean): QuickSide => ({
      ...a, line,
      eleven: a.eleven.map((p, i) => (i === 0 ? { ...p, habits: sweeper ? [HB.sweeperKeeper] : [] } : p)),
    });
    expect(goals(make(3, true), b)[1]).toBeLessThan(goals(make(3, false), b)[1]);
    expect(goals(make(2, true), b, 300)).toEqual(goals(make(2, false), b, 300));
    expect(Q.keeper.sweeper[2]).toBeLessThan(0);
  });

  it('dizilişi verilmeyen taraf nötrdür', () => {
    const g = newGame('bosluk');
    const a = quickSide(g, g.clubs[2]!);
    const b = quickSide(g, g.clubs[5]!);
    const { shape: _s, ...bare } = a;
    const [x] = goals(bare, b, 300);
    expect(x).toBeGreaterThan(0);
  });
});
