/**
 * Alışkanlıkların maç etkisi (V3, şema 18).
 *
 * Her alışkanlık oyuncunun eğilimlerini (şut, dripling, ara pası, orta, uzun top), sahadaki yerini (koridor, dilim,
 * ceza sahası varlığı, top kaybında açıkta kalma, pres), bazı becerilerini ya da olay anlarını (şut türü, faul ve
 * kart, kalecinin çıkışı, yumruklama, hızlı oyuna sokma) değiştirir.
 *
 * Menajer talimatıyla etkileşim: alışkanlıkların çoğu bir talimat ekseninin bir yönüne iter (ör. "uzaktan şut dener"
 * şut ekseninin "çok" yönüne). Talimat aynı yöndeyse alışkanlık tam ve biraz fazlasıyla işler (`agree`); dengeliyse
 * kendi haliyle; ters yöndeyse oyuncunun talimata uyma payı (`obey`: taktik disiplin ve takım oyunu) kadar bastırılır,
 * kalan payla oyuncu talimata karşı gelir ve bu bir çatışma sayılır (takım uyumundan küçük bir bedel).
 *
 * Takım planına uyum: bazı alışkanlıklar takımın oyun anlayışına uyar (ör. tek pas + hızlı tempo, yoğun baskı + önde
 * baskı) ya da ters düşer (topu ayakta tutmak + hızlı tempo, yoğun baskı + geride blok); uyum oyuncunun bütün
 * becerilerine küçük bir çarpan verir.
 *
 * Ortalama oyuncuda ve alışkanlığı olmayan oyuncuda her çarpan 1, her ek 0'dır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import { HB as HB_i } from '../model/habits';
import type { Tactic, TacticSlot } from '../model/state';
import { SK as SK_i, SK_COUNT as SK_COUNT_i } from './skills';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const HB = HB_i;
const SK = SK_i;
const SK_COUNT = SK_COUNT_i;

const F = BALANCE.match.habit;

/** Talimat eksenleri: 0 şut, 1 dripling, 2 riskli pas (`ins`), 3 ileri koşu, 4 genişlik, 5 geri dönüş, 6 pres (`mv`). */
const AXIS_OF = new Int8Array(64).fill(-1);
const SIGN_OF = new Int8Array(64);
for (const [habit, axis, sign] of [
  [HB.shootsFromDistance, 0, 1], [HB.shootsEarly, 0, 1],
  [HB.runsWithBall, 1, 1], [HB.triesTricks, 1, 1], [HB.tightDribble, 1, 1], [HB.holdsBall, 1, 1], [HB.changesDirection, 1, 1],
  [HB.oneTouch, 1, -1],
  [HB.riskyPasses, 2, 1], [HB.switchesPlay, 2, 1], [HB.playsSimple, 2, -1],
  [HB.runsBehind, 3, 1], [HB.lateRuns, 3, 1], [HB.getsForward, 3, 1], [HB.overlaps, 3, 1], [HB.staysBack, 3, -1],
  [HB.dropsDeep, 3, -1],
  [HB.hugsLine, 4, 1], [HB.driftsWide, 4, 1], [HB.cutsInside, 4, -1],
  [HB.pressesHard, 6, 1],
] as const) {
  AXIS_OF[habit] = axis;
  SIGN_OF[habit] = sign;
}

/** Alışkanlığın talimat eksenindeki yönü (eksen, işaret) ya da eksensizse null. */
export function habitAxis(habit: number): [number, number] | null {
  return AXIS_OF[habit]! < 0 ? null : [AXIS_OF[habit]!, SIGN_OF[habit]!];
}

/** Bir eksendeki talimat değeri (0 az, 1 dengeli, 2 çok). */
function axisValue(ts: TacticSlot, axis: number): number {
  return axis <= 2 ? ts.ins[axis]! : ts.mv[axis - 3]!;
}

/** Oyuncunun talimata uyma payı: taktik disiplin ağır basar, takım oyunu da katkı verir (ortalamada `obey[1]`). */
export function obeyShare(attrs: readonly number[]): number {
  const raw = F.obey[1]! + F.obey[3]! * ((attrs[A.discipline]! - 100) / 100) + F.obey[4]! * ((attrs[A.teamwork]! - 100) / 100);
  return Math.max(F.obey[0]!, Math.min(F.obey[2]!, raw));
}

/** Alışkanlığın talimatla ilişkisi: 1 aynı yön, 0 dengeli ya da eksensiz, −1 ters. */
export function habitStance(habit: number, ts: TacticSlot): number {
  const axis = AXIS_OF[habit]!;
  if (axis < 0) return 0;
  const v = axisValue(ts, axis) - 1;
  return v === 0 ? 0 : v * SIGN_OF[habit]! > 0 ? 1 : -1;
}

/** Takım planına uyum: 1 uyar, −1 ters düşer, 0 nötr. */
export function habitFit(habit: number, t: Tactic, pos: number): number {
  switch (habit) {
    case HB.oneTouch:
      return t.tempo === 3 || t.passing === 1 ? 1 : t.tempo === 1 ? -1 : 0;
    case HB.holdsBall:
      return t.tempo === 3 || t.counter === 1 ? -1 : t.tempo === 1 || t.risk === 1 ? 1 : 0;
    case HB.dictatesTempo:
      return t.passing === 1 || t.risk === 1 ? 1 : t.passing === 3 ? -1 : 0;
    case HB.pressesHard:
      return t.pressing === 3 || t.counterPress === 1 ? 1 : t.pressing === 1 ? -1 : 0;
    case HB.switchesPlay:
      return t.width === 3 || t.focus === 1 ? 1 : t.width === 1 ? -1 : 0;
    case HB.crossesEarly:
    case HB.hugsLine:
      return t.focus === 1 || t.width === 3 ? 1 : t.focus === 2 ? -1 : 0;
    case HB.cutsInside:
      return t.focus === 2 ? 1 : 0;
    case HB.buildsFromBack:
      return t.passing === 1 ? 1 : t.passing === 3 ? -1 : 0;
    case HB.runsBehind:
      return t.counter === 1 || t.outlet === 1 || t.defLine === 3 ? 1 : 0;
    case HB.backToGoal:
      return t.outlet === 2 || t.passing === 3 ? 1 : 0;
    case HB.getsForward:
    case HB.overlaps:
      return t.mentality >= 4 ? 1 : t.mentality <= 2 ? -1 : 0;
    case HB.staysBack:
      return t.mentality <= 2 ? 1 : t.mentality >= 4 && POS_LINE[pos]! >= 2 ? -1 : 0;
    case HB.riskyPasses:
      return t.risk === 3 ? 1 : t.risk === 1 ? -1 : 0;
    case HB.playsSimple:
      return t.risk === 1 ? 1 : t.risk === 3 ? -1 : 0;
    case HB.sweeperKeeper:
      return t.defLine === 3 ? 1 : t.defLine === 1 ? -1 : 0;
    case HB.quickDistribution:
      return t.counter === 1 ? 1 : 0;
    default:
      return 0;
  }
}

/**
 * `habitMods` sonucunun taktiğe bağlı kısmının anahtarı: alışkanlık başına talimatla ilişki (`habitStance`) ve plana
 * uyum (`habitFit`), ikisi de −1, 0 ya da 1. Alışkanlıkları ve özellikleri aynı oyuncuda anahtar aynıysa
 * `habitMods` aynı sonucu verir (harita her kondisyon diliminde yeniden kurulurken yeniden hesaplanmaz).
 */
export function habitKey(habits: readonly number[], ts: TacticSlot, t: Tactic): number {
  let key = 0;
  for (const h of habits) key = key * 9 + (habitStance(h, ts) + 1) * 3 + (habitFit(h, t, ts.pos) + 1);
  return key;
}

/** Oyuncu başına alışkanlık etkileri (harita kurulurken bir kez hesaplanır). */
export interface HabitMods {
  /** Eğilim çarpanları. `far`: ceza sahası dışından şut (genel şut eğilimine ek). */
  shoot: number;
  far: number;
  dribble: number;
  through: number;
  cross: number;
  long: number;
  target: number;
  /** Ceza sahası varlığı çarpanı, hücum dilimine ek, kanada doğru kayma (koridor), açıkta kalma ve prese ek. */
  box: number;
  ay: number;
  wide: number;
  expo: number;
  press: number;
  /** Beceri çarpanları (SK sırası). */
  sk: Float64Array;
  /** Orta alan dilimlerinde (1–3) topa bağlanma varlığı çarpanı (oyunu yönlendiren oyuncu daha çok pas ister). */
  link: number;
  /** Savunma varlığı çarpanı (sıkı markaj ve kayarak müdahale: topa ve adama daha çok girer; M2b). */
  mark: number;
  /** Bütün becerilere uyum çarpanı (takım planına uyum ve talimat çatışması). */
  fit: number;
  /** Talimata karşı gelen alışkanlık sayısı, plana uyan ve ters düşen alışkanlık sayısı. */
  clashes: number;
  fits: number;
  misfits: number;
}

function blank(): HabitMods {
  return {
    shoot: 1, far: 1, dribble: 1, through: 1, cross: 1, long: 1, target: 1, box: 1, ay: 0, wide: 0, expo: 0, press: 0, link: 1, mark: 1,
    sk: new Float64Array(SK_COUNT).fill(1), fit: 1, clashes: 0, fits: 0, misfits: 0,
  };
}

const NONE = blank();

/**
 * Bir oyuncunun alışkanlık etkileri. `strength(h)`: talimatla ilişkiye göre alışkanlığın işleme payı (aynı yönde
 * 1 + `agree`, dengelide 1, ters yönde 1 − uyma payı); çarpan `1 + (x − 1) × pay`, ek `x × pay` olarak uygulanır.
 */
export function habitMods(habits: readonly number[], attrs: readonly number[], ts: TacticSlot, t: Tactic): HabitMods {
  if (habits.length === 0) return NONE;
  const out = blank();
  const obey = obeyShare(attrs);
  const dev = (i: number) => (attrs[i]! - 100) / 100;
  for (const h of habits) {
    const stance = habitStance(h, ts);
    const s = stance > 0 ? 1 + F.agree : stance < 0 ? 1 - obey : 1;
    if (stance < 0 && 1 - obey >= F.clashFrom) out.clashes++;
    const fit = habitFit(h, t, ts.pos);
    if (fit > 0) out.fits++;
    else if (fit < 0) out.misfits++;
    const mul = (x: number) => 1 + (x - 1) * s;
    const add = (x: number) => x * s;
    const skill = (k: number, x: number) => {
      out.sk[k] = out.sk[k]! * mul(x);
    };
    switch (h) {
      case HB.cutsInside:
        out.wide += add(-F.lane);
        out.shoot *= mul(1.2);
        out.dribble *= mul(1.15);
        out.cross *= mul(0.7);
        break;
      case HB.hugsLine:
        out.wide += add(F.lane);
        out.cross *= mul(1.3);
        out.shoot *= mul(0.85);
        break;
      case HB.runsBehind:
        out.box *= mul(1.2);
        out.ay += add(F.ay);
        skill(SK.run, 1.04);
        break;
      case HB.backToGoal:
        out.target *= mul(1.35);
        skill(SK.recv, 1.04);
        break;
      case HB.shootsFromDistance:
        out.far *= mul(1.6);
        break;
      case HB.shootsEarly:
        out.shoot *= mul(1.3);
        skill(SK.shot, 0.97);
        break;
      case HB.oneTouch:
        skill(SK.pass, 1.03);
        out.dribble *= mul(0.8);
        break;
      case HB.riskyPasses:
        out.through *= mul(1.35);
        skill(SK.pass, 0.98);
        break;
      case HB.dictatesTempo:
        skill(SK.pass, 1.03);
        skill(SK.thru, 1.02);
        out.link *= mul(1 + F.link);
        break;
      case HB.buildsFromBack:
        out.long *= mul(0.65);
        skill(SK.pass, 1.03);
        break;
      case HB.overlaps:
        out.ay += add(F.ay * 1.2);
        out.cross *= mul(1.2);
        out.expo += add(F.expo);
        break;
      case HB.lateRuns:
        out.box *= mul(1 + F.lateBox);
        break;
      case HB.tightMarking:
        out.mark *= mul(1 + F.mark);
        skill(SK.intc, 1.05);
        skill(SK.headD, 1.03);
        skill(SK.cover, 0.96);
        skill(SK.aggr, 1.1);
        break;
      case HB.slidingTackles:
        out.mark *= mul(1 + F.slide);
        skill(SK.tack, 1.04);
        skill(SK.aggr, 1.15);
        break;
      case HB.changesDirection:
        skill(SK.drib, 1.03);
        out.dribble *= mul(1.1);
        break;
      case HB.tightDribble:
        skill(SK.drib, 1.04);
        skill(SK.recv, 1.02);
        break;
      case HB.holdsBall:
        out.dribble *= mul(1.15);
        out.through *= mul(0.85);
        skill(SK.recv, 1.03);
        break;
      case HB.switchesPlay:
        out.long *= mul(1.4);
        skill(SK.lpass, 1.03);
        break;
      case HB.pressesHard:
        out.press += add(F.press);
        break;
      case HB.staysBack:
        out.ay += add(-F.ay);
        out.expo += add(-F.expo);
        out.box *= mul(0.85);
        break;
      case HB.getsForward:
        out.ay += add(F.ay);
        out.expo += add(F.expo);
        out.shoot *= mul(1.1);
        break;
      case HB.divesIn:
        skill(SK.tack, 1.02);
        skill(SK.aggr, 1.3);
        break;
      case HB.runsWithBall:
        out.dribble *= mul(1.3);
        break;
      case HB.playsSimple:
        skill(SK.pass, 1.04);
        out.through *= mul(0.7);
        out.dribble *= mul(0.85);
        out.long *= mul(F.simpleLong);
        break;
      case HB.crossesEarly:
        out.cross *= mul(1.25);
        skill(SK.cross, 0.97);
        break;
      case HB.attacksAerial:
        out.target *= mul(1.2);
        skill(SK.headA, 1.04);
        break;
      case HB.triesTricks:
        out.dribble *= mul(1.2);
        // Gösteriş: yaratıcılığı yüksekse dripling becerisine artı, düşükse eksi.
        skill(SK.drib, 1 + F.trick * dev(A.flair));
        break;
      case HB.dropsDeep:
        out.ay += add(-F.ay * 1.5);
        out.box *= mul(0.75);
        skill(SK.pass, 1.02);
        break;
      case HB.driftsWide:
        out.wide += add(F.lane);
        out.cross *= mul(1.15);
        break;
      case HB.sweeperKeeper:
        skill(SK.gkOut, 1.12);
        break;
      case HB.quickDistribution:
        out.long *= mul(1.3);
        break;
      case HB.punchesBall:
        skill(SK.gkAir, 1.03);
        break;
      default:
        // chipsKeeper, placesShots, powerShots, arguesWithReferee: olay anında okunur (bkz. match/engine.ts).
        break;
    }
  }
  const fitShift = Math.max(-F.fitCap, Math.min(F.fitCap, F.fit * (out.fits - out.misfits) - F.clash * out.clashes));
  out.fit = 1 + fitShift;
  return out;
}

/** Çok koşan alışkanlıkların maç içi yorulma çarpanı (alışkanlığı olmayan oyuncuda 1). */
export function habitLoad(habits: readonly number[]): number {
  let load = 1;
  for (const h of habits) {
    if (h === HB.overlaps || h === HB.pressesHard || h === HB.getsForward) load *= 1 + F.load;
    else if (h === HB.runsWithBall) load *= 1 + F.load / 2;
    else if (h === HB.staysBack) load *= 1 - F.load / 2;
  }
  return load;
}

/** Oyuncuda alışkanlık var mı (alışkanlık listesi sıralıdır ve kısadır). */
export function has(habits: readonly number[], habit: number): boolean {
  for (const h of habits) if (h === habit) return true;
  return false;
}

/** Kaleci mevkisi (kaleci alışkanlıkları yalnızca kalede işler). */
export const isKeeperPos = (pos: number): boolean => pos === P.GK;
