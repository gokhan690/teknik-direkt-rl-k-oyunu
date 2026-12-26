/**
 * Seçilen planın fiziksel maliyeti ertesi maçta hissedilir (normal akış). Aynı dünyanın iki kopyasında aynı maç
 * oynanır; tek fark kulübün planıdır (tempo, pres, karşı baskı: oyun planı özelliği gelene kadar yük bu taktik
 * alanlarından okunur). Yoğun planla oynayanlar maçı daha düşük kondisyonla bitirir, sonraki maça da daha yorgun
 * girer; yorgun giren kadro hızlı sonuçta da daha az verir.
 */
import { describe, expect, it } from 'vitest';
import { rotationOf } from '../career/rotation';
import { deriveRng } from '../core/rng';
import type { GameState, Tactic } from '../model/state';
import { newGame, newWorldGame, playToFirstMatch } from '../testkit';
import { condFactor, quickDrainFactor, tacticLoad } from './planLoad';
import { FORMATIONS } from '../tactics/formations';
import { setSecond } from '../tactics/secondShape';
import { playQuick, quickFixture, quickSide, quickStyle } from './quick';
import { finishUserMatch } from './userMatch';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const noIncome = () => 0;
const INTENSE = { tempo: 3, pressing: 3, counterPress: 1 } as const;
const LIGHT = { tempo: 1, pressing: 1, counterPress: 0 } as const;
const setPlan = (t: Tactic, plan: typeof INTENSE | typeof LIGHT): void => {
  t.tempo = plan.tempo;
  t.pressing = plan.pressing;
  t.counterPress = plan.counterPress;
};
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

describe('planın yükü', () => {
  it('dengeli plan 1; yoğun plan daha yorucu, hafif plan daha az; yorgun oyuncu maça daha az güçle girer', () => {
    expect(tacticLoad({ tempo: 2, pressing: 2, counterPress: 0 })).toBe(1);
    expect(tacticLoad(INTENSE)).toBeGreaterThan(1.3);
    expect(tacticLoad(LIGHT)).toBeLessThan(0.8);
    expect(condFactor(100)).toBe(1);
    expect(condFactor(70)).toBeLessThan(condFactor(90));
    const p = newGame('plan-yuku').players[0]!;
    expect(quickDrainFactor(p, INTENSE)).toBeGreaterThan(quickDrainFactor(p, LIGHT));
  });
});

describe('planın fiziksel maliyeti ertesi maçta hissedilir (normal akış)', () => {
  it('tam motor: kullanıcının maçı yoğun planla oynanınca ilk 11 maçı ve sonraki maçı daha düşük kondisyonla karşılar', () => {
    // Pazar–perşembe–pazar haftası: sıradaki maçtan birkaç gün sonra bir maç daha olan ilk kullanıcı maçı.
    const base = newWorldGame('plan-yuku', 0, [0, 1, 2, 3, 4, 5], [0]);
    playToFirstMatch(base);
    for (let guard = 0; guard < 60 && !rotationOf(base); guard++) {
      finishUserMatch(base);
      playToFirstMatch(base);
    }
    expect(base.pending?.kind).toBe('match');
    const gap = rotationOf(base)!.gap;
    expect(gap).toBeLessThanOrEqual(4);
    const runs = [INTENSE, LIGHT].map((plan) => {
      const g = clone(base);
      const club = g.clubs[g.user.clubId]!;
      setPlan(club.tactic, plan);
      const xi = club.tactic.slots.map((s) => s.player).filter((id): id is number => id !== null);
      const byId = (id: number) => g.players.find((p) => p.id === id)!;
      const fixture = g.pending!.kind === 'match' ? g.pending!.fixture : -1;
      // Yardımcı antrenörün tahmini de aynı yükle hesaplanır.
      expect(Math.sign(rotationOf(g)!.load)).toBe(plan === INTENSE ? 1 : -1);
      finishUserMatch(g);
      expect(g.fixtures[fixture]!.played).toBe(true);
      const after = xi.map((id) => byId(id).cond);
      // Yardımcı antrenörün tahmini de aynı yükle hesaplanır (yakın ikinci maç varsa tabloda gösterilir).
      playToFirstMatch(g);
      expect(g.today - g.fixtures[fixture]!.day).toBe(gap);
      const next = xi.map((id) => byId(id).cond);
      return { after, next, g };
    });
    const [intense, light] = runs;
    expect(mean(intense!.after)).toBeLessThan(mean(light!.after) - 3);
    expect(mean(intense!.next)).toBeLessThan(mean(light!.next));
  }, 120_000);

  it('hızlı sonuç: aynı maç, aynı çekilişler; yoğun planla oynayan her oyuncu maçı daha yorgun bitirir', () => {
    const world = newWorldGame('plan-yuku-hizli', 0, [0, 1], [0]);
    const fixture = world.fixtures.find((f) => f.cup < 0 && !f.played && world.clubs[f.home]!.nation === 1)!;
    const [intense, light] = [INTENSE, LIGHT].map((plan) => {
      const g = clone(world);
      setPlan(g.clubs[fixture.home]!.tactic, plan);
      quickFixture(g, g.fixtures[fixture.id]!, noIncome);
      return g;
    }) as [GameState, GameState];
    const played = intense.players.filter((p) => p.clubId === fixture.home && p.stats.apps + p.stats.subs > 0);
    expect(played.length).toBeGreaterThanOrEqual(11);
    let tighter = 0;
    for (const p of played) {
      const q = light.players.find((x) => x.id === p.id)!;
      expect(q.stats.mins).toBe(p.stats.mins);
      expect(p.cond).toBeLessThanOrEqual(q.cond);
      if (p.cond < q.cond) tighter++;
    }
    expect(tighter).toBeGreaterThanOrEqual(10);
    // Rakibin planı değişmedi: onun oyuncularının kondisyonu iki kopyada aynıdır.
    for (const p of intense.players.filter((x) => x.clubId === fixture.away)) {
      expect(p.cond).toBe(light.players.find((x) => x.id === p.id)!.cond);
    }
  });

  it('hızlı sonuç: iki diziliş yalnız yorar; güç, gol ve planın öbür etkileri tek dizilişle aynıdır', () => {
    const world = newWorldGame('plan-yuku-hizli', 0, [0, 1], [0]);
    const fixture = world.fixtures.find((f) => f.cup < 0 && !f.played && world.clubs[f.home]!.nation === 1)!;
    const [one, two] = [false, true].map((second) => {
      const g = clone(world);
      const club = g.clubs[fixture.home]!;
      // Yerleşimi asıl dizilişten farklı bir ikinci diziliş: en geride kurulan beşli savunma.
      if (second) setSecond(club.tactic, { formation: FORMATIONS.findIndex((f) => f.key === '5-4-1'), variant: 0 });
      const side = quickSide(g, club);
      const style = quickStyle(club.tactic);
      quickFixture(g, g.fixtures[fixture.id]!, noIncome);
      return { g, style, strength: side.strength };
    }) as [{ g: GameState; style: ReturnType<typeof quickStyle>; strength: number }, { g: GameState; style: ReturnType<typeof quickStyle>; strength: number }];
    const { shift, ...rest } = two.style;
    expect(one.style).toEqual(rest);
    expect(shift).toBeGreaterThan(0);
    expect(shift).toBeLessThanOrEqual(1);
    expect(two.strength).toBe(one.strength);
    expect([two.g.fixtures[fixture.id]!.hg, two.g.fixtures[fixture.id]!.ag]).toEqual([one.g.fixtures[fixture.id]!.hg, one.g.fixtures[fixture.id]!.ag]);
    const cond = (g: GameState) => mean(g.players.filter((p) => p.clubId === fixture.home && p.stats.apps + p.stats.subs > 0).map((p) => p.cond));
    expect(cond(two.g)).toBeLessThan(cond(one.g));
  });

  it('hızlı sonuç: yorgun giren kadro daha az atar, daha çok yer (tam motorun kondisyon çarpanıyla)', () => {
    const world = newWorldGame('plan-yuku-hizli', 0, [0, 1], [0]);
    const fixture = world.fixtures.find((f) => f.cup < 0 && !f.played && world.clubs[f.home]!.nation === 1)!;
    const goals = (cond: number): [number, number] => {
      const g = clone(world);
      for (const p of g.players) if (p.clubId === fixture.home) p.cond = cond;
      const sides = [quickSide(g, g.clubs[fixture.home]!), quickSide(g, g.clubs[fixture.away]!)] as const;
      const out: [number, number] = [0, 0];
      for (let i = 0; i < 400; i++) {
        const m = playQuick(deriveRng('plan-yuku', 'quick', i), sides, [null, null], 5, 0.13, null, g.today);
        out[0] += m.goals[0].length;
        out[1] += m.goals[1].length;
      }
      return out;
    };
    const fresh = goals(100);
    const tired = goals(65);
    expect(tired[0]).toBeLessThan(fresh[0] * 0.95);
    expect(tired[1]).toBeGreaterThan(fresh[1] * 1.03);
  });
});
