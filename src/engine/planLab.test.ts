import { describe, expect, it } from 'vitest';
import { playToEnd } from './match/engine';
import { COACH, EV } from './match/types';
import { labFixtures, labMatch, labWorld, stepSampled } from './planLab';
import { PLAN } from './tactics/plans';

const world = labWorld('plan-deney-test', 9);
const fixtures = labFixtures(world, 3);

describe('plan deney düzeneği', () => {
  it('aynı tohumla aynı maç; parça parça oynatmak sonucu değiştirmez', () => {
    const a = labMatch(world, fixtures[0]!, 'tohum-1', 2, PLAN.attack);
    const b = labMatch(world, fixtures[0]!, 'tohum-1', 2, PLAN.attack);
    const grid: number[] = [];
    stepSampled(a.ms, 99999, a.side, grid);
    playToEnd(a.ms);
    playToEnd(b.ms);
    expect(a.ms.score).toEqual(b.ms.score);
    expect(a.ms.rng).toEqual(b.ms.rng);
    expect(a.ms.teams[a.side]!.metric).toEqual(b.ms.teams[b.side]!.metric);
    expect(grid.reduce((s, n) => s + (n ?? 0), 0)).toBeGreaterThan(100);
  });

  // Dokuz maçlık örneklem yetersizdi: gerçek okuma oranı ~%66 iken "9'da en az 6" eşiği yaklaşık yazı-turaydı (V4.1
  // ölçümü: 300 çiftte rölanti 199/300 = %66,3, atak 6/300 = %2). Eşleştirilmiş örneklem büyütüldü: aynı maç tohumu ve
  // aynı fikstür, yalnız kullanıcı planı değişir (rölanti ↔ atak). Tohumlar `oku-0 … oku-119`, ölçüm öncesi sabitlendi.
  const PAIRS = 120;
  let cache: { hold: number; attack: number } | null = null;
  const reads = () => {
    if (cache) return cache;
    const run = (plan: number) => {
      let read = 0;
      for (let i = 0; i < PAIRS; i++) {
        const lab = labMatch(world, fixtures[i % 3]!, `oku-${i}`, 2, plan, { adapt: true, verbose: true });
        playToEnd(lab.ms);
        const rival = lab.ms.teams[1 - lab.side]!;
        if (rival.hold[2] === 1) {
          read++;
          // Gerekçe: okuduğu kısa/güvenli pas sayısı ve toplam pas (hold[1] / hold[0]); karar: 1 bas, 2 bekle.
          expect(rival.hold[0]).toBeGreaterThan(0);
          expect(rival.hold[1]! / rival.hold[0]!).toBeGreaterThan(0);
          expect([1, 2]).toContain(rival.hold[3]);
          const coach = lab.ms.events.filter((e) => e.t === EV.coach && e.s === 1 - lab.side).map((e) => e.x);
          expect(coach).toContain(rival.hold[3] === 1 ? COACH.holdPress : COACH.holdWait);
        }
      }
      return read;
    };
    cache = { hold: run(PLAN.hold), attack: run(PLAN.attack) };
    return cache;
  };
  it('rakip hoca rölantiyi pas trafiğinden okur (gizli seçime bakmadan); kararını ve gerekçesini kaydeder', () => {
    const { hold, attack } = reads();
    // Ayrım gücü: rölanti planı belirgin biçimde, atak planından ayrı okunur (gizli seçime bakılmadan, yalnız pas trafiği).
    expect(hold).toBeGreaterThan(attack);
    expect(hold / PAIRS).toBeGreaterThanOrEqual(0.5);
    expect(attack / PAIRS).toBeLessThanOrEqual(0.1);
    expect(hold - attack).toBeGreaterThanOrEqual(PAIRS * 0.4);
  }, 120000);

  it('rölanti okuma oranı hedefi tutar: eşleştirilmiş maçların en az 6/9 oranında (%66,7) okunur', () => {
    // Eski test 9 maçta en az 6 okuma istiyordu; gerçek oran hedefe çok yakın olduğu için 9 maç yazı-turaydı. Hedef aynı
    // (6/9), örneklem büyütüldü. Oran hedefin altındaysa test kırılır: eşik düşürülmez, okuma motorda iyileştirilir.
    const { hold } = reads();
    expect(hold / PAIRS).toBeGreaterThanOrEqual(6 / 9);
  }, 120000);
});
