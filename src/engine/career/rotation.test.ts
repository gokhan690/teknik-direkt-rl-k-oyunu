import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import type { GameState } from '../model/state';
import { fixtureDisc } from '../player/stats';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, chooseRotation, finishUserMatch } from '../sim/userMatch';
import { newGame, newWorldGame } from '../testkit';
import { findPlayer } from '../world/lookup';
import { xiStrength } from './matchPlan';
import { rotationOf, type Rotation } from './rotation';

/**
 * Kayıtlı senaryo: kullanıcı (kulüp 1) kıta kupasında oynar; hafta sonu lig maçından birkaç gün sonra kıta kupası
 * maçı vardır ve en güçlü 11'in bir kısmı o maça yorgun girecektir. Lig maçı bekleyen durumda durulur.
 */
const ALL = [0, 1, 2, 3, 4, 5];
const USER = 1;
const R = BALANCE.rotation;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

function toStop(g: GameState): void {
  for (let guard = 0; guard < 400 && g.pending === null; guard++) advance(g, { maxDays: 30 });
}

let cached: { g: GameState; rotation: Rotation } | null = null;
function dilemma(): { g: GameState; rotation: Rotation } {
  if (cached) return cached;
  const g = newWorldGame('rotasyon', USER, ALL, [0]);
  for (let guard = 0; guard < 80; guard++) {
    toStop(g);
    if (g.pending?.kind !== 'match') break;
    autoPickUserLineup(g);
    const rotation = rotationOf(g);
    if (rotation && rotation.continental > 0 && rotation.options[1]!.rest.length >= 2) {
      cached = { g, rotation };
      return cached;
    }
    finishUserMatch(g);
  }
  throw new Error('rotasyon senaryosu bulunamadı');
}

const xiOf = (g: GameState): number[] => g.clubs[USER]!.tactic.slots.map((s) => s.player!);

describe('rotasyon kararı', () => {
  it('yakın iki maç yoksa rotasyon tablosu da yoktur, komut reddedilir', () => {
    const g = newGame('rotasyon-yok');
    toStop(g);
    expect(rotationOf(g)).toBeNull();
    expect(runQuery(g, 'brief').rotation).toBeNull();
    expect(() => chooseRotation(g, 1)).toThrow(EngineError);
  });

  it('üç seçenek gerçek bir takastır: bugün güçlü çıkan, sonraki maça yorgun girer', () => {
    const { g, rotation } = dilemma();
    const [strong, rest, second] = rotation.options;
    expect(rotation.gap).toBeLessThanOrEqual(R.gapDays);
    expect([fixtureDisc(g, rotation.next), fixtureDisc(g, rotation.following)]).toContain(2);
    expect(strong).toMatchObject({ level: 0, rest: [], strength: 100 });
    // Bugünkü güç: en güçlü 11 > yorgunları dinlendir > ikinci 11.
    expect(rest!.strength).toBeLessThan(100);
    expect(second!.strength).toBeLessThan(rest!.strength);
    expect(second!.rest.length).toBeGreaterThan(rest!.rest.length);
    // Sonraki maç: dinlendirdikçe 11 daha diri girer.
    expect(strong!.tired).toBeGreaterThan(0);
    expect(rest!.nextCond).toBeGreaterThan(strong!.nextCond);
    expect(second!.nextCond).toBeGreaterThanOrEqual(rest!.nextCond);
    expect(rest!.tired).toBeLessThan(strong!.tired);
    // Dinlendirilenler: oynarsa yorgun girecek olanlar; her birinin yedeği vardır.
    for (const id of rest!.rest) {
      const row = rotation.rows.find((r) => r.id === id)!;
      expect(row.ifPlays).toBeLessThan(R.tiredAt);
      expect(row.ifRests).toBeGreaterThan(row.ifPlays);
      expect(row.cover).not.toBeNull();
    }
  });

  it('seçilen seçenek kadroya uygulanır: dinlendirilenler maç kadrosunda yoktur', () => {
    const { g, rotation } = dilemma();
    expect(rotation.current).toBe(0);
    for (const level of [1, 2]) {
      const c = clone(g);
      chooseRotation(c, level);
      const tactic = c.clubs[USER]!.tactic;
      const squad = new Set([...xiOf(c), ...tactic.bench]);
      for (const id of rotation.options[level]!.rest) expect(squad.has(id)).toBe(false);
      expect(new Set(xiOf(c)).size).toBe(11);
      expect(rotationOf(c)!.current).toBe(level);
      expect(xiStrength(c, tactic)).toBeLessThan(xiStrength(g, g.clubs[USER]!.tactic));
    }
    const view = runQuery(g, 'brief').rotation!;
    expect(view.options.map((o) => o.names.length)).toEqual(rotation.options.map((o) => o.rest.length));
    expect(view.rows.every((r) => r.name.length > 0)).toBe(true);
  });

  it('kayıtlı maçlar: tahmin edilen kondisyon, oynanan maçtan sonra gerçekleşenle örtüşür', () => {
    const { g, rotation } = dilemma();
    const outcome = (level: number) => {
      const c = clone(g);
      chooseRotation(c, level);
      const xi = new Set(xiOf(c));
      finishUserMatch(c);
      toStop(c);
      expect(c.pending).toMatchObject({ kind: 'match', fixture: rotation.following.id });
      let error = 0;
      let rested = 0;
      let restedCond = 0;
      for (const row of rotation.rows) {
        const actual = findPlayer(c, row.id)!.cond;
        if (xi.has(row.id)) error += Math.abs(actual - row.ifPlays);
        else {
          rested++;
          restedCond += actual;
          expect(Math.abs(actual - row.ifRests)).toBeLessThanOrEqual(2);
        }
      }
      // Sonraki maçın en iyi 11'i (o günün kondisyonuyla).
      autoPickUserLineup(c);
      let cond = 0;
      for (const id of xiOf(c)) cond += findPlayer(c, id)!.cond;
      return { error: error / Math.max(1, xi.size), rested, restedCond, nextCond: cond / 11 };
    };
    const strong = outcome(0);
    const second = outcome(2);
    // Oynayanlarda ortalama sapma birkaç puan (oyuncu değişikliği ve sakatlık tahminde yoktur).
    expect(strong.error).toBeLessThanOrEqual(5);
    expect(second.rested).toBe(rotation.options[2]!.rest.length);
    // Takasın öbür yüzü: ikinci 11'le çıkan, sonraki maça belirgin biçimde daha diri girer.
    expect(second.nextCond).toBeGreaterThan(strong.nextCond + 2);
    expect(Math.abs(strong.nextCond - rotation.options[0]!.nextCond)).toBeLessThanOrEqual(4);
    expect(Math.abs(second.nextCond - rotation.options[2]!.nextCond)).toBeLessThanOrEqual(4);
  });
});
