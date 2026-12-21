/**
 * Plan laboratuvarı: maça kapanma planıyla başlamanın bedeli (DENGE-3, `match.closing.abs` + göreli güç).
 *
 * Kuşak: eşit güçte (ilk 14 oyuncunun CA ortalaması farkı 4'ten küçük) lig maçları, altı hazır planın 6x6 çifti, iki yönelim
 * birleşik, kullanıcı kulübü hariç; maçlar sahada hocasız oynanır (plan baştan sona sabit). Ayar tohumları `v4-ayar-1..3`,
 * doğrulama tohumları `v4-dogrulama-1..3`: tohumlar ölçüm öncesi sabitlendi, geçmek için değiştirilmedi.
 *
 * Hedefler (iki kümede de): eşit güçte dengeliye karşı hiçbir plan 1,28'in altında ya da 1,48'in üstünde puan almaz (maç başı
 * puan); savunma ve kontra 1,48'i aşmaz (baştan kapanmak bedelsiz değildir); her planın dengeliye ya da başka bir plana karşı
 * kötü bir eşleşmesi vardır. Güç farkı varken (6–15 CA): baştan kapanmak zayıf taraf için dengeliden iyi bir seçenektir; bedel
 * üstün tarafta ortaya çıkar.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { DIAL_KEYS, PLAN, PLAN_COUNT } from '../tactics/plans';
import { applyMatchPlan, playToEnd } from './engine';

const WORLDS = 3;
/**
 * Dünya başına en çok fikstür (örneklem büyüklüğü / süre dengesi). DENGE-4: 450'de hücre başına ≈ 2700 maçın puan standart hatası
 * (≈ 0,024) hedef sınırlarına payla (±0,03) tanınıyordu ve güç farkı bölümünde (hücre başına 1350 maç, SE ≈ 0,035) dünya değişince
 * kapanan planın kazancı +0,03 eşiğinin 0,0004 altında kalabiliyordu; 900'de SE ≈ 0,017 / 0,025 olduğundan sınırlar paysız sınanır.
 */
const PER_WORLD = 900;

function top14(g: GameState, c: number): number {
  const top = g.players.filter((p) => p.clubId === c).map((p) => p.ca).sort((x, y) => y - x).slice(0, 14);
  return top.reduce((s, v) => s + v, 0) / Math.max(1, top.length);
}

const points = (own: number, other: number): number => (own > other ? 3 : own === other ? 1 : 0);

interface Cell {
  n: number;
  /** a planının ve b planının toplam puanı. */
  a: number;
  b: number;
}

/**
 * `combos` [a planı, b planı] çiftleri için iki yönelim birleşik puan. `weak` doğruysa fikstürler güç farkıyla seçilir ve a planını her
 * zaman zayıf takım, b planını üstün takım oynar; değilse a ev sahibinde ve deplasmanda dönüşümlü oynanır.
 */
function lab(prefix: string, gapMin: number, gapMax: number, combos: readonly (readonly [number, number])[], weak: boolean): Map<number, Cell> {
  const cells = new Map<number, Cell>();
  for (let w = 1; w <= WORLDS; w++) {
    const g = createGame({ seed: `${prefix}-${w}`, managerName: 'x', clubId: 0, nations: [0, 1, 2, 3], active: [0, 1, 2, 3] });
    const power = new Map(g.clubs.map((c) => [c.id, top14(g, c.id)]));
    const fixtures = g.fixtures.filter((f) => {
      if (f.cup >= 0 || f.played || f.home === 0 || f.away === 0) return false;
      const gap = Math.abs(power.get(f.home)! - power.get(f.away)!);
      return gap >= gapMin && gap < gapMax;
    });
    const step = Math.max(1, Math.floor(fixtures.length / PER_WORLD));
    const used = fixtures.filter((_, i) => i % step === 0).slice(0, PER_WORLD);
    for (const f of used) {
      const homeWeaker = power.get(f.home)! < power.get(f.away)!;
      for (const [a, b] of combos) {
        // a ev sahibinde ya da deplasmanda; ayrıştırmada a zayıf takımın planıdır.
        for (const aHome of weak ? [homeWeaker] : a === b ? [true] : [true, false]) {
          const ms = setupMatch(g, f, false, [false, false]);
          applyMatchPlan(ms, 0, aHome ? a : b);
          applyMatchPlan(ms, 1, aHome ? b : a);
          // Başlangıç duruşu: plan maça kuruldu (maç içi plan değişimi değil).
          for (const side of [0, 1]) {
            const tm = ms.teams[side]!;
            const dials = tm.tactic as unknown as Record<string, number>;
            tm.base = [tm.tactic.plan, ...DIAL_KEYS.map((k) => dials[k]!), tm.tactic.formation, tm.tactic.variant];
          }
          playToEnd(ms);
          const own = aHome ? ms.score[0]! : ms.score[1]!;
          const other = aHome ? ms.score[1]! : ms.score[0]!;
          const key = a * PLAN_COUNT + b;
          const c = cells.get(key) ?? { n: 0, a: 0, b: 0 };
          c.n++;
          c.a += points(own, other);
          c.b += points(other, own);
          cells.set(key, c);
        }
      }
    }
  }
  return cells;
}

/** a planının b planına karşı maç başı puanı (hücre a ≤ b için saklanır; a = b ise iki yönelimin ortalaması). */
const pts = (cells: Map<number, Cell>, a: number, b: number): number => {
  if (a === b) {
    const c = cells.get(a * PLAN_COUNT + a)!;
    return (c.a + c.b) / (2 * c.n);
  }
  const direct = cells.get(a * PLAN_COUNT + b);
  if (direct) return direct.a / direct.n;
  const swapped = cells.get(b * PLAN_COUNT + a)!;
  return swapped.b / swapped.n;
};

const ALL: [number, number][] = [];
for (let a = 0; a < PLAN_COUNT; a++) for (let b = a; b < PLAN_COUNT; b++) ALL.push([a, b]);

const SETS: readonly [string, string][] = [
  ['ayar', 'v4-ayar'],
  ['doğrulama', 'v4-dogrulama'],
];

describe('plan laboratuvarı: eşit güçte baştan kapanmanın bedeli', () => {
  for (const [name, prefix] of SETS) {
    describe(`${name} tohumları`, () => {
      let matrix: Map<number, Cell> | null = null;
      const get = (): Map<number, Cell> => (matrix ??= lab(prefix, 0, 4, ALL, false));

      it('dengeliye karşı hiçbir plan 1,28 altında ya da 1,48 üstünde puan almaz; savunma ve kontra baskın değildir', () => {
        const m = get();
        for (let p = 0; p < PLAN_COUNT; p++) {
          const v = pts(m, p, PLAN.balanced);
          expect(v, `plan ${p}`).toBeGreaterThanOrEqual(1.28);
          expect(v, `plan ${p}`).toBeLessThanOrEqual(1.48);
        }
        expect(pts(m, PLAN.defend, PLAN.balanced)).toBeLessThanOrEqual(1.48);
        expect(pts(m, PLAN.counter, PLAN.balanced)).toBeLessThanOrEqual(1.48);
      }, 900000);

      it('6x6 matriste her planın kendi eşinden başka en az bir kötü eşleşmesi vardır (en çok 1,33 puan)', () => {
        const m = get();
        for (let a = 0; a < PLAN_COUNT; a++) {
          let worst = Infinity;
          for (let b = 0; b < PLAN_COUNT; b++) if (a !== b) worst = Math.min(worst, pts(m, a, b));
          expect(worst, `plan ${a}`).toBeLessThanOrEqual(1.33);
        }
      }, 900000);
    });
  }

  describe('güç farkı varken (6–15 CA)', () => {
    for (const [name, prefix] of SETS) {
      it(`${name}: baştan kapanmak zayıf takım için dengeliden iyi seçenektir; üstün takımda bedel görünür`, () => {
        // a planı zayıf takımın, b planı üstün takımın: zayıf plan p / üstün dengeli ve zayıf dengeli / üstün plan p.
        const combos: [number, number][] = [[PLAN.balanced, PLAN.balanced]];
        for (let p = 1; p < PLAN_COUNT; p++) combos.push([p, PLAN.balanced], [PLAN.balanced, p]);
        const cells = lab(prefix, 6, 15, combos, true);
        const weakPts = (p: number): number => cells.get(p * PLAN_COUNT)!.a / cells.get(p * PLAN_COUNT)!.n;
        const strongPts = (p: number): number => cells.get(p)!.b / cells.get(p)!.n;
        // Zayıf takım: savunma ve kontra dengeliden daha çok puan getirir; ikisinin ortalaması belirgin biçimde (örneklem gürültüsü ≈ ±0,05).
        for (const plan of [PLAN.defend, PLAN.counter]) {
          expect(weakPts(plan), `zayıf takım plan ${plan}`).toBeGreaterThan(weakPts(PLAN.balanced));
        }
        expect((weakPts(PLAN.defend) + weakPts(PLAN.counter)) / 2).toBeGreaterThan(weakPts(PLAN.balanced) + 0.03);
        for (const plan of [PLAN.defend, PLAN.counter]) {
          // Üstün takım: aynı planlar hücum planlarından (atak, önde baskı) fazla kazanç getirmez, yani bedelsiz bir üstünlük değildir.
          expect(strongPts(plan), `üstün takım plan ${plan}`).toBeLessThanOrEqual(Math.max(strongPts(PLAN.attack), strongPts(PLAN.press)));
        }
        // Savunma planı üstün takımda dengeliden iyi değildir (bedel eşit ve üstün güçte ortaya çıkar).
        expect(strongPts(PLAN.defend)).toBeLessThanOrEqual(strongPts(PLAN.balanced) + 0.03);
      }, 900000);
    }
  });
});
