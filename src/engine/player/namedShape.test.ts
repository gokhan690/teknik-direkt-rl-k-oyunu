import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { A, ATTR_KEYS, P } from '../model/attrs';
import { generateAttrs, type NamedShape } from './generate';
import { positionRating } from './rating';

const S = BALANCE.world.namedShape;
const idx = (names: readonly string[]): number[] => names.map((k) => (ATTR_KEYS as readonly string[]).indexOf(k));
const shape = (over: Partial<NamedShape> = {}): NamedShape => ({ softPlus: [], softMinus: [], age: 26, also: [], ...over });
/** `n` ayrı oyuncunun `attrs` ortalaması: aynı tohumlar iki biçimde de kullanılır, fark yalnız kuraldandır. */
const N = 80;
const mean = (list: readonly number[], pos: number, ca: number, plus: number[], minus: number[], named?: NamedShape): number => {
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const a = generateAttrs(deriveRng('sekil', 'oyuncu', i), pos, ca, plus, minus, named);
    for (const k of list) sum += a[k]! / list.length;
  }
  return sum / N;
};

describe('adlı oyuncunun özellik profili', () => {
  it('genel gücü değiştirmez: her mevkide ve yaşta hedef tutar', () => {
    for (const pos of [P.GK, P.DC, P.DL, P.DM, P.MC, P.AMR, P.ST]) {
      for (const age of [18, 26, 35, 39]) {
        for (let i = 0; i < 6; i++) {
          const a = generateAttrs(deriveRng('guc', pos, age * 100 + i), pos, 140, [A.passing], [A.heading], shape({ age }));
          expect(Math.abs(positionRating(a, pos) - 140), `${pos}/${age}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('bilgi verilmeyen (üretilmiş) oyuncunun özellikleri aynı kalır', () => {
    // Dondurulmuş değer: adlı profil kuralları üretilmiş oyuncuya sızarsa kırılır.
    const a = generateAttrs(deriveRng('adsiz', 'oyuncu', 1), P.DM, 130, [A.tackling], [A.pace]);
    expect(a.slice(0, 12)).toEqual([122, 107, 136, 110, 87, 130, 171, 130, 105, 102, 136, 118]);
  });

  it('güçlü yönün uzantısı da iyidir, zayıf yönünki de zayıftır', () => {
    const base = mean([A.anticipation], P.DM, 140, [A.tackling], [], shape());
    expect(mean([A.anticipation], P.DM, 140, [A.tackling], [], shape({ softPlus: [A.anticipation] }))).toBeGreaterThan(base + 3);
    expect(mean([A.anticipation], P.DM, 140, [A.tackling], [], shape({ softMinus: [A.anticipation] }))).toBeLessThan(base - 3);
  });

  it('mevkisinde işe yaramayan uzmanlık düşüktür; doğal ikinci mevkisi onu kullanıyorsa ya da bilinen yönüyse düşmez', () => {
    const off = mean([A.finishing], P.DC, 140, [], [], shape());
    expect(off).toBeLessThan(mean([A.finishing], P.DC, 140, [], []) - 15);
    expect(mean([A.finishing], P.DC, 140, [], [], shape({ also: [P.ST] }))).toBeGreaterThan(off + 20);
    expect(mean([A.finishing], P.DC, 140, [A.finishing], [], shape())).toBeGreaterThan(off + 20);
  });

  it('yıldızın temel özellikleri genel gücünden kopmaz (bilinen zayıflığı değilse)', () => {
    const basics = idx(S.basicAttrs);
    const low = (named?: NamedShape): number => {
      let count = 0;
      for (let i = 0; i < N; i++) {
        const a = generateAttrs(deriveRng('temel', 'oyuncu', i), P.ST, 160, [], [], named);
        count += basics.filter((k) => a[k]! < 160 - 30).length;
      }
      return count;
    };
    expect(low()).toBeGreaterThan(10);
    expect(low(shape())).toBeLessThan(low() / 5);
    expect(mean([A.teamwork], P.ST, 160, [], [A.teamwork], shape())).toBeLessThan(mean([A.teamwork], P.ST, 160, [], [], shape()) - 15);
  });

  it('yaşlı oyuncunun bedeni iner, aklı çıkar; bilinen hızı yaş yüzünden inmez', () => {
    const body = idx(S.bodyAttrs);
    const mind = idx(S.mindAttrs);
    expect(mean(body, P.MC, 140, [], [], shape({ age: 36 }))).toBeLessThan(mean(body, P.MC, 140, [], [], shape()) - 5);
    expect(mean(mind, P.MC, 140, [], [], shape({ age: 36 }))).toBeGreaterThan(mean(mind, P.MC, 140, [], [], shape()) + 5);
    expect(mean([A.stamina], P.MC, 140, [A.stamina], [], shape({ age: 36 }))).toBeGreaterThan(mean([A.stamina], P.MC, 140, [], [], shape({ age: 36 })) + 25);
  });

  it('ayrılmaz ikililer birbirinden kopmaz: hız–hızlanma ve top kapma–kayarak müdahale', () => {
    const gap = (x: number, y: number, named?: NamedShape): number => {
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const a = generateAttrs(deriveRng('ikili', 'oyuncu', i), P.DM, 140, [A.tackling], [], named);
        sum += Math.abs(a[x]! - a[y]!);
      }
      return sum / N;
    };
    const named = shape({ softPlus: [A.slidingTackle] });
    expect(gap(A.pace, A.acceleration, named)).toBeLessThan(12);
    expect(gap(A.pace, A.acceleration, named)).toBeLessThan(gap(A.pace, A.acceleration) / 2);
    expect(gap(A.tackling, A.slidingTackle, named)).toBeLessThan(gap(A.tackling, A.slidingTackle));
  });
});
