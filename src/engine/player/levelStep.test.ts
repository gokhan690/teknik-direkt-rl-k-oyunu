import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { createGame } from '../sim/newGame';
import { packNation } from '../world/pack';
import { leagueShiftCa, levelTarget, lightShiftCa, startPotential } from './levelStep';
import { caToOvr, ovrToCa } from './scale';

const L = BALANCE.levelStep;
const LEAGUES = Object.keys(L.shift);
/** Oyuncunun güç puanı → adımdan sonraki güç puanı. */
const after = (points: number, age: number, worth: number | undefined, league: string) => caToOvr(levelTarget(Math.round(ovrToCa(points)), age, worth, league));

describe('düzey adımı (`levelTarget`)', () => {
  it('üst altı ligde ligin payı sıfırdır, ikinci liglerde artı, ölçülen ve ölçülmeyen küçük liglerde eksi', () => {
    for (const code of ['TUR', 'ENG', 'ESP', 'ITA', 'GER', 'FRA']) {
      expect(leagueShiftCa(`${code}1`)).toBe(0);
      expect(leagueShiftCa(`${code}2`)).toBeGreaterThanOrEqual(5);
    }
    for (const league of LEAGUES.filter((l) => l.endsWith('h'))) expect(leagueShiftCa(league)).toBeLessThanOrEqual(0);
    expect(leagueShiftCa('XYZh')).toBe(Math.round(L.other * BALANCE.world.ovrSlope));
    expect(leagueShiftCa('XYZh')).toBeLessThan(0);
  });

  it('`fade` üstündeki oyuncunun gücüne formül dokunmaz: yalnız liginin payı kadar kayar', () => {
    for (const league of LEAGUES) {
      const ca = Math.round(ovrToCa(L.fade[1])) - leagueShiftCa(league) + 1;
      for (const age of [18, 25, 34]) for (const worth of [undefined, 100_000, 150_000_000]) {
        expect(levelTarget(ca, age, worth, league)).toBe(ca + leagueShiftCa(league));
      }
    }
  });

  it('formülün payı en çok `max` puandır, `min` puandan küçükse hiç uygulanmaz', () => {
    let used = 0;
    for (const league of ['TUR1', 'TUR2', 'ENG1', 'ESP2', 'NEDh']) for (let points = 45; points <= 86; points++) {
      for (const age of [17, 20, 23, 26, 29, 32, 36]) for (const worth of [undefined, 50_000, 1_000_000, 20_000_000, 120_000_000]) {
        const ca = Math.round(ovrToCa(points));
        const own = levelTarget(ca, age, worth, league) - ca - leagueShiftCa(league);
        // Yuvarlama payı: güç tam sayı CA'dır.
        expect(Math.abs(own)).toBeLessThanOrEqual(L.max * BALANCE.world.ovrSlope + 0.5);
        if (own !== 0) {
          used++;
          expect(Math.abs(own)).toBeGreaterThanOrEqual(L.min * BALANCE.world.ovrSlope - 0.5);
        }
      }
    }
    expect(used).toBeGreaterThan(500);
  });

  it('değeri yüksek olan yükselir, düşük olan iner; aynı değerde yaşlı oyuncu gençten güçlüdür', () => {
    expect(after(66, 25, 15_000_000, 'TUR1')).toBeGreaterThan(66);
    expect(after(70, 25, 300_000, 'TUR1')).toBeLessThan(70);
    expect(after(68, 33, 2_000_000, 'TUR1')).toBeGreaterThan(after(68, 19, 2_000_000, 'TUR1'));
    // Sıra korunur: aynı yaş, değer ve ligde güçlü olan güçlü kalır (`min` altındaki düzeltme uygulanmadığı için en çok o kadar yaklaşır).
    for (let points = 46; points <= 86; points++) {
      expect(after(points, 26, 3_000_000, 'ENG2')).toBeGreaterThanOrEqual(after(points - 1, 26, 3_000_000, 'ENG2') - L.min);
      expect(after(points, 26, 3_000_000, 'ENG2')).toBeGreaterThan(after(points - 4, 26, 3_000_000, 'ENG2'));
    }
  });
});

describe('başlangıç potansiyelinin aralığı (`startPotential`)', () => {
  const Q = L.potential;
  /** Güç ve potansiyel puanı → kuraldan sonraki potansiyel puanı. */
  const pot = (power: number, potential: number, age: number, value: number, known = true) => caToOvr(startPotential(Math.round(ovrToCa(power)), Math.round(ovrToCa(potential)), age, value, known));

  it('gençte: gücüne ve potansiyeline bakmadan yaşının ve değerinin olağan aralığına gelir', () => {
    for (const age of [16, 18, 20, 23]) for (const value of [200_000, 2_000_000, 20_000_000]) {
      const low = pot(45, 46, age, value);
      const high = pot(45, 99, age, value);
      expect(high - low).toBeGreaterThan(Q.above + Q.below - 1);
      expect(high - low).toBeLessThan(Q.above + Q.below + 1);
      // Aralığın içindeki potansiyel yerinde kalır.
      expect(pot(45, (low + high) / 2, age, value)).toBeCloseTo((low + high) / 2, 0);
    }
    // Aynı yaşta değerli olanın aralığı daha yukarıdadır.
    for (const age of [17, 21]) expect(pot(45, 46, age, 20_000_000)).toBeGreaterThan(pot(45, 46, age, 1_000_000) + 5);
  });

  it('gençte değeri bilinmiyorsa yalnız üst sınır işler: potansiyel hiç yükselmez', () => {
    for (const age of [16, 19, 23]) for (const value of [50_000, 1_000_000, 10_000_000]) {
      expect(startPotential(80, 85, age, value, false)).toBe(85);
      expect(pot(45, 99, age, value, false)).toBeGreaterThan(pot(45, 99, age, value));
      expect(pot(45, 99, age, value, false)).toBeLessThan(99);
    }
  });

  it('sınır yaşlardan sonra: potansiyel gücün en çok yaş grubunun payı kadar üstündedir, hiç yükselmez', () => {
    const groups: [number, number][] = [[Q.youngMax + 1, 6], [25, 6], [26, 4], [27, 4], [28, 3], [29, 3], [30, 2], [31, 2], [32, 1], [38, 1]];
    for (const [age, room] of groups) for (const known of [true, false]) {
      // Potansiyel tam sayı CA'dır: en çok yarım CA yuvarlama payı.
      expect(Math.abs(startPotential(113, 163, age, 5_000_000, known) - 113 - room * BALANCE.world.ovrSlope)).toBeLessThanOrEqual(0.5);
      expect(startPotential(113, 113, age, 80_000_000, known)).toBe(113);
    }
  });

  it('her koşulda gücün altına inmez, tavanı aşmaz ve `min` puandan küçük değişiklik yapmaz', () => {
    let kept = 0;
    let moved = 0;
    for (let age = 15; age <= 40; age++) for (const ca of [60, 100, 140, 190, 200]) for (const room of [0, 5, 20, 60]) {
      const pa = Math.min(200, ca + room);
      for (const value of [0, 25_000, 3_000_000, 250_000_000]) for (const known of [true, false]) {
        const next = startPotential(ca, pa, age, value, known);
        expect(next).toBeGreaterThanOrEqual(ca);
        expect(next).toBeLessThanOrEqual(200);
        expect(Number.isInteger(next)).toBe(true);
        if (next === pa) kept++;
        else {
          moved++;
          expect(Math.abs(next - pa)).toBeGreaterThanOrEqual(Q.min * BALANCE.world.ovrSlope - 0.5);
        }
      }
    }
    expect(kept).toBeGreaterThan(300);
    expect(moved).toBeGreaterThan(300);
  });
});

describe('ligi oynanmayan ülkenin düzey payı (`lightShiftCa`)', () => {
  it('yalnız düzey adımıyla kurulmuş dünyada ve yalnız hafif ülkede işler', () => {
    const g = createGame({ seed: 'duzey-payi', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    const code = (nation: number) => `${packNation(g, nation).code}h`;
    const clubs = [g.clubs.find((c) => c.nation === 0)!, g.clubs.find((c) => g.world.light!.includes(c.nation) && leagueShiftCa(code(c.nation)) !== 0)!];
    expect(clubs.map((c) => lightShiftCa(g, c))).toEqual([0, 0]);
    g.transfers.leagues = 2;
    expect(clubs.map((c) => lightShiftCa(g, c))).toEqual([0, leagueShiftCa(code(clubs[1]!.nation))]);
    delete g.transfers.leagues;
    expect(clubs.map((c) => lightShiftCa(g, c))).toEqual([0, 0]);
  });
});
