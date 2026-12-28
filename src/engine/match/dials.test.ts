/**
 * Tek tek taktik ayarları (Paket 6): maça ya da 60. dakikaya tek bir ayarla dokunmak takımı bozmaz, bedelsiz de kazandırmaz; hat adının
 * söylediğini yapar.
 *
 * Kuşak: eşit güçte (ilk 14 oyuncunun CA ortalaması farkı 4'ten küçük) lig maçları, kullanıcı kulübü hariç; her fikstür iki yönelimde,
 * karşıda dengeli plan, sahada hoca yok (duruş baştan sona sabit). Tohumlar doğrulama dizisidir (`v4-dogrulama-1..3`): katsayılar başka
 * bir diziyle (`v4-ayar-1..3`) ayarlandı, sınırlar ölçümden önce konuldu.
 *
 * Sınırlar: eşit güçte hiçbir ayar maç başına 1,28'in altında ya da 1,48'in üstünde puan almaz (hazır planların `planBedel.test.ts` içindeki
 * aralığı). Burada en çok yer değiştiren ayarlar ve birlikte kullanılması doğal olan çiftler oynanır; bütün ayarların tablosu
 * `docs/PLAN.md` Paket 6 bölümündedir. Duruşa ne zaman geçildiğinin bedeli değiştirmediği `closing.test.ts` içindedir.
 */
import { describe, expect, it } from 'vitest';
import { deriveRng } from '../core/rng';
import type { GameState, Tactic } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { DIAL_KEYS, PLAN } from '../tactics/plans';
import { applyMatchPlan, applyMatchTactic, playToEnd, stepMatch } from './engine';
import type { MatchState } from './types';

const WORLDS = [1, 2, 3];
/** Dünya başına en çok fikstür; `planBedel.test.ts` ile aynı (kol başına 5.400 maç, puanın standart hatası ≈ 0,017). */
const PER_WORLD = 900;
/** 60. dakikadaki her an, her duruşla aynı bu kadar ayrı rastgele akıştan sürdürülür (yaklaşık 1.000 an; eşli farkın standart hatası ≈ 0,014). */
const REPLAYS = 8;

interface Tally {
  n: number;
  points: number;
  scored: number;
  conceded: number;
}
type Result = Record<'points' | 'scored' | 'conceded', number>;

function top14(g: GameState, c: number): number {
  const top = g.players.filter((p) => p.clubId === c).map((p) => p.ca).sort((x, y) => y - x).slice(0, 14);
  return top.reduce((s, v) => s + v, 0) / Math.max(1, top.length);
}

/** Eşit güçte her fikstürü iki yönelimde verir: [dünya, maç kuran işlev, ayarı değişen taraf]. */
function eachEven(world: number, visit: (fresh: () => MatchState, side: 0 | 1, fixture: number) => void): void {
  const g = createGame({ seed: `v4-dogrulama-${world}`, managerName: 'x', clubId: 0, nations: [0, 1, 2, 3], active: [0, 1, 2, 3] });
  const power = new Map(g.clubs.map((c) => [c.id, top14(g, c.id)]));
  const even = g.fixtures.filter((f) => f.cup < 0 && !f.played && f.home !== 0 && f.away !== 0 && Math.abs(power.get(f.home)! - power.get(f.away)!) < 4);
  const step = Math.max(1, Math.floor(even.length / PER_WORLD));
  for (const f of even.filter((_, i) => i % step === 0).slice(0, PER_WORLD)) {
    const fresh = (): MatchState => {
      const ms = setupMatch(g, f, false, [false, false]);
      applyMatchPlan(ms, 0, PLAN.balanced);
      applyMatchPlan(ms, 1, PLAN.balanced);
      for (const team of ms.teams) setBase(team);
      return ms;
    };
    visit(fresh, 0, f.id);
    visit(fresh, 1, f.id);
  }
}

/** Duruşu maça kurulduğu hâl olarak yazar (maç içi değişiklik değil). */
function setBase(team: MatchState['teams'][number]): void {
  const dials = team.tactic as unknown as Record<string, number>;
  team.baseMentality = team.tactic.mentality;
  team.base = [team.tactic.plan, ...DIAL_KEYS.map((k) => dials[k]!), team.tactic.formation, team.tactic.variant];
}

function add(into: Map<string, Tally>, arm: string, ms: MatchState, side: 0 | 1): void {
  const a = ms.score[side]!;
  const b = ms.score[1 - side]!;
  const t = into.get(arm) ?? { n: 0, points: 0, scored: 0, conceded: 0 };
  t.n++;
  t.points += a > b ? 3 : a === b ? 1 : 0;
  t.scored += a;
  t.conceded += b;
  into.set(arm, t);
}

const perMatch = (t: Tally): Result => ({ points: t.points / t.n, scored: t.scored / t.n, conceded: t.conceded / t.n });

const START: Record<string, Partial<Tactic>> = {
  dengeli: {},
  'derin hat': { defLine: 1 },
  'yüksek hat': { defLine: 3 },
  'çok savunmacı': { mentality: 1 },
  'çok hücumcu': { mentality: 5 },
  'derin hat + kontra': { defLine: 1, counter: 1, outlet: 1 },
  'yüksek hat + yüksek pres': { defLine: 3, pressing: 3 },
};

describe('tek tek taktik ayarları', () => {
  it('eşit güçte tek bir ayar takımı bozmaz, bedelsiz de kazandırmaz (1,28–1,48 puan); derin hat az yedirir az attırır, yüksek hat tersini yapar', () => {
    const tally = new Map<string, Tally>();
    for (const w of WORLDS) {
      eachEven(w, (fresh, side) => {
        for (const arm of Object.keys(START)) {
          const ms = fresh();
          Object.assign(ms.teams[side]!.tactic, START[arm]);
          setBase(ms.teams[side]!);
          playToEnd(ms);
          add(tally, arm, ms, side);
        }
      });
    }
    const r = Object.fromEntries([...tally].map(([arm, t]) => [arm, perMatch(t)]));
    for (const arm of Object.keys(START)) {
      expect(r[arm]!.points, arm).toBeGreaterThanOrEqual(1.28);
      expect(r[arm]!.points, arm).toBeLessThanOrEqual(1.48);
    }
    expect(r['derin hat']!.conceded).toBeLessThan(r['dengeli']!.conceded);
    expect(r['derin hat']!.scored).toBeLessThan(r['dengeli']!.scored);
    expect(r['yüksek hat']!.scored).toBeGreaterThan(r['dengeli']!.scored);
    expect(r['yüksek hat']!.conceded).toBeGreaterThan(r['dengeli']!.conceded);
  }, 1800000);

  it('60. dakikada bir farkla öndeyken kapanmak dengelide kalana göre puan yaktırmaz, bedava da değildir (−0,06…+0,12); kapanan az yer', () => {
    const tally = new Map<string, Tally>();
    for (const w of WORLDS) {
      eachEven(w, (fresh, side, fixture) => {
        const at60 = fresh();
        while (at60.period < 3 || (at60.period === 3 && at60.sec < 3600)) stepMatch(at60, 3600);
        if (at60.score[side]! - at60.score[1 - side]! !== 1) return;
        const moment = JSON.stringify(at60);
        for (const arm of ['dengeli', 'derin hat', 'defans planı', 'rölanti planı', 'kontra planı']) for (let k = 0; k < REPLAYS; k++) {
          const ms = JSON.parse(moment) as MatchState;
          ms.rng = [...deriveRng('devam', w, fixture, side, k).getState()];
          if (arm === 'derin hat') expect(applyMatchTactic(ms, side, { ...ms.teams[side]!.tactic, defLine: 1 })).toBe(true);
          else if (arm !== 'dengeli') applyMatchPlan(ms, side, arm === 'defans planı' ? PLAN.defend : arm === 'rölanti planı' ? PLAN.hold : PLAN.counter);
          playToEnd(ms);
          add(tally, arm, ms, side);
        }
      });
    }
    const stay = perMatch(tally.get('dengeli')!);
    expect(tally.get('dengeli')!.n).toBeGreaterThan(900 * REPLAYS);
    for (const arm of ['derin hat', 'defans planı', 'rölanti planı', 'kontra planı']) {
      const gain = perMatch(tally.get(arm)!).points - stay.points;
      expect(gain, arm).toBeGreaterThanOrEqual(-0.06);
      expect(gain, arm).toBeLessThanOrEqual(0.12);
    }
    expect(perMatch(tally.get('derin hat')!).conceded).toBeLessThan(stay.conceded);
    expect(perMatch(tally.get('defans planı')!).conceded).toBeLessThan(stay.conceded);
  }, 1800000);
});
