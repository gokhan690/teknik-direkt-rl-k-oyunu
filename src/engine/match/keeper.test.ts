import { describe, expect, it } from 'vitest';
import { A, ATTR_COUNT } from '../model/attrs';
import {
  airCome, airPunch, airSuccess, averageKeeper, behindQuality, buildShort, chipGoal, chipTry, distOk, distQuick, GK_STREAMS, GKS, type KeeperIn,
  oneClose, oneRound, oneShot, rushChance, rushFoul, rushOutside, rushWin,
} from './keeper';

const base = (): number[] => new Array<number>(ATTR_COUNT).fill(100);
const withAttr = (i: number, v: number): number[] => {
  const a = base();
  a[i] = v;
  return a;
};
const keeper = (o: Partial<KeeperIn> = {}): KeeperIn => ({ ...averageKeeper(base()), ...o });

describe('kaleci kararları (M2)', () => {
  it('her karar kendi adlandırılmış akışını kullanır', () => {
    expect(GK_STREAMS.length).toBe(6);
    expect(new Set(GK_STREAMS).size).toBe(6);
    expect(GK_STREAMS[GKS.chip]).toBe('gk.chip');
    expect(GK_STREAMS[GKS.rush]).toBe('gk.rush');
    expect(GK_STREAMS[GKS.dist]).toBe('gk.dist');
  });

  it('a. arkaya atılan top: hat, süpürücü alışkanlığı, libero rolü ve çıkış becerisi çıkmayı artırır', () => {
    const k = keeper();
    expect(rushChance(k, 3)).toBeGreaterThan(rushChance(k, 2));
    expect(rushChance(k, 2)).toBeGreaterThan(rushChance(k, 1));
    expect(rushChance(keeper({ sweeper: true }), 2)).toBeGreaterThan(rushChance(k, 2));
    expect(rushChance(keeper({ liberoRole: true }), 2)).toBeGreaterThan(rushChance(k, 2));
    expect(rushChance(keeper({ out: 150 }), 2)).toBeGreaterThan(rushChance(keeper({ out: 50 }), 2));
    for (const line of [1, 2, 3]) {
      const p = rushChance(keeper({ out: 200, sweeper: true, liberoRole: true }), line);
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThan(1);
    }
  });

  it('a. yarış: iyi çıkan kaleci kazanır, hızlı forvet kaçar; yüksek hatta yol uzar, müdahale ceza sahası dışına çıkar', () => {
    expect(rushWin(keeper({ out: 150 }), 2, 100)).toBeGreaterThan(rushWin(keeper({ out: 50 }), 2, 100));
    expect(rushWin(keeper(), 2, 150)).toBeLessThan(rushWin(keeper(), 2, 50));
    expect(rushWin(keeper(), 3, 100)).toBeLessThan(rushWin(keeper(), 1, 100));
    expect(rushOutside(3)).toBeGreaterThan(rushOutside(1));
    expect(behindQuality(3)).toBeGreaterThan(behindQuality(1));
  });

  it('a. faul: saldırgan kaleci düşürür, kararlı ve soğukkanlı kaleci geri çekilir', () => {
    const avg = rushFoul(keeper());
    expect(rushFoul(keeper({ attrs: withAttr(A.aggression, 160) }))).toBeGreaterThan(avg);
    expect(rushFoul(keeper({ attrs: withAttr(A.decisions, 160) }))).toBeLessThan(avg);
    expect(rushFoul(keeper({ attrs: withAttr(A.composure, 160) }))).toBeLessThan(avg);
  });

  it('b. yüksek top: alan hakimiyeti çıkışı, iyi orta çizgide kalmayı, top tutma tutmayı artırır', () => {
    const avg = airCome(keeper(), false, 100);
    expect(airCome(keeper({ attrs: withAttr(A.commandCrosses, 160) }), false, 100)).toBeGreaterThan(avg);
    expect(airCome(keeper(), false, 160)).toBeLessThan(avg);
    expect(airCome(keeper({ puncher: true }), false, 100)).toBeGreaterThan(avg);
    expect(airCome(keeper(), true, 100)).toBeLessThan(avg);
    // M2b: süpürücünün yüksek topa çıkışı hat yüksekliğiyle artar; çizgi kalecisininki hattan bağımsızdır.
    expect(airCome(keeper({ sweeper: true }), false, 100, 3)).toBeGreaterThan(airCome(keeper({ sweeper: true }), false, 100, 1));
    expect(airCome(keeper({ sweeper: true }), false, 100, 1)).toBeGreaterThan(airCome(keeper(), false, 100, 1));
    expect(airCome(keeper(), false, 100, 3)).toBe(airCome(keeper(), false, 100, 1));
    expect(airPunch(keeper({ puncher: true }), false)).toBeGreaterThan(airPunch(keeper(), false));
    expect(airPunch(keeper({ attrs: withAttr(A.handling, 160) }), false)).toBeLessThan(airPunch(keeper(), false));
    expect(airPunch(keeper(), true)).toBeGreaterThan(airPunch(keeper(), false));
    expect(airSuccess(keeper({ attrs: withAttr(A.handling, 160) }), false, false)).toBeGreaterThan(airSuccess(keeper(), false, false));
    expect(airSuccess(keeper({ air: 160 }), true, false)).toBeGreaterThan(airSuccess(keeper(), true, false));
    expect(airSuccess(keeper(), false, true)).toBeLessThan(airSuccess(keeper(), false, false));
  });

  it('c. karşı karşıya: süpürücü, yüksek hat ve cesaret açıyı kapatır; dripling kaleciyi geçer', () => {
    const avg = oneClose(keeper(), 2);
    expect(oneClose(keeper({ sweeper: true }), 2)).toBeGreaterThan(avg);
    expect(oneClose(keeper(), 3)).toBeGreaterThan(avg);
    expect(oneClose(keeper(), 1)).toBeLessThan(avg);
    expect(oneClose(keeper({ attrs: withAttr(A.bravery, 160) }), 2)).toBeGreaterThan(avg);
    expect(oneRound(keeper(), 160)).toBeGreaterThan(oneRound(keeper(), 60));
    expect(oneRound(keeper({ one: 160 }), 100)).toBeLessThan(oneRound(keeper(), 100));
    const [closeSkill, closeQ] = oneShot(keeper({ one: 150, shot: 50 }), true);
    const [staySkill, stayQ] = oneShot(keeper({ one: 150, shot: 50 }), false);
    expect(closeSkill).toBe(150);
    expect(staySkill).toBeLessThan(closeSkill);
    expect(closeQ).toBeLessThan(stayQ);
  });

  it('d. oyun kurma: kısa pas talimatı, geriden kurma ve ayakla oyun kısa oyunu, pres uzun vuruşu artırır', () => {
    const avg = buildShort(keeper(), 2, 2, 0.5);
    expect(buildShort(keeper(), 1, 2, 0.5)).toBeGreaterThan(avg);
    expect(buildShort(keeper(), 3, 2, 0.5)).toBeLessThan(avg);
    expect(buildShort(keeper({ builder: true }), 2, 2, 0.5)).toBeGreaterThan(avg);
    expect(buildShort(keeper({ quick: true }), 2, 2, 0.5)).toBeLessThan(avg);
    expect(buildShort(keeper({ attrs: withAttr(A.footwork, 160) }), 2, 2, 0.5)).toBeGreaterThan(avg);
    expect(buildShort(keeper(), 2, 3, 0.5)).toBeLessThan(avg);
    expect(buildShort(keeper(), 2, 2, 0.9)).toBeLessThan(avg);
  });

  it('e. dağıtım: hızlı oyuna sokan alışkanlık, kontra ve top dağıtımı hızlandırır; geriden kurma yavaşlatır', () => {
    const avg = distQuick(keeper(), false);
    expect(distQuick(keeper({ quick: true }), false)).toBeGreaterThan(avg);
    expect(distQuick(keeper(), true)).toBeGreaterThan(avg);
    expect(distQuick(keeper({ builder: true }), false)).toBeLessThan(avg);
    expect(distQuick(keeper({ attrs: withAttr(A.distribution, 160) }), false)).toBeGreaterThan(avg);
    expect(distOk(keeper({ attrs: withAttr(A.distribution, 160) }))).toBeGreaterThan(distOk(keeper()));
    expect(distOk(keeper({ attrs: withAttr(A.distribution, 40) }))).toBeLessThan(distOk(keeper()));
  });

  it("c'. aşırtma: açıyı kapatan kaleciye karşı daha sık denenir ve daha çok gole döner; teknik artırır, kaleci yerleşimi azaltır", () => {
    expect(chipTry(true)).toBeGreaterThan(chipTry(false));
    const k = keeper();
    expect(chipGoal(base(), k, true)).toBeGreaterThan(chipGoal(base(), k, false));
    expect(chipGoal(withAttr(A.technique, 160), k, true)).toBeGreaterThan(chipGoal(base(), k, true));
    expect(chipGoal(withAttr(A.composure, 160), k, true)).toBeGreaterThan(chipGoal(base(), k, true));
    expect(chipGoal(base(), keeper({ attrs: withAttr(A.gkPositioning, 160) }), true)).toBeLessThan(chipGoal(base(), k, true));
    expect(chipGoal(base(), keeper({ one: 160 }), false)).toBeLessThan(chipGoal(base(), k, false));
  });
});
