/**
 * Alışkanlıkların üretimi ve antrenmanı (V3, şema 18).
 *
 * Üretim: her alışkanlığın oyuncuya yatkınlığı özelliklerinden, mevkisinden, ayağından, boyundan ve kişiliğinden
 * hesaplanır (0..`habit.maxChance`); yatkınlık sırasıyla (küçük bir sapmayla) çekilir, çelişen alışkanlık atlanır,
 * en çok `HABIT_MAX`. Pakette alışkanlık verisi yoktur: hepsi bu dayanakla tahmindir.
 *
 * Antrenman: kullanıcı bir oyuncuya bir alışkanlık kazandırmayı ya da bıraktırmayı seçer; ilerleme haftalık
 * antrenmanda birikir. Hız yaşa, profesyonelliğe, kararlılığa, taktik disipline, adaptasyona, antrenman tesisine ve
 * (kazanmada) oyuncunun o alışkanlığa yatkınlığına bağlıdır. 100'e ulaşınca alışkanlık eklenir ya da silinir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { A as A_i, ATTR_GROUP_OF as ATTR_GROUP_OF_i, H as H_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import { HABIT_COUNT as HABIT_COUNT_i, HABIT_MAX as HABIT_MAX_i, HB as HB_i, habitsConflict as habitsConflict_i, KEEPER_HABITS as KEEPER_HABITS_i } from '../model/habits';
import type { Player } from '../model/state';
import { bestPosition as bestPosition_i } from './rating';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const A = A_i;
const ATTR_GROUP_OF = ATTR_GROUP_OF_i;
const H = H_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const HABIT_COUNT = HABIT_COUNT_i;
const HABIT_MAX = HABIT_MAX_i;
const HB = HB_i;
const habitsConflict = habitsConflict_i;
const KEEPER_HABITS = KEEPER_HABITS_i;
const bestPosition = bestPosition_i;

const WIDE = new Set<number>([P.DL, P.DR, P.WBL, P.WBR, P.ML, P.MR, P.AML, P.AMR]);
const LEFT = new Set<number>([P.DL, P.WBL, P.ML, P.AML]);
const FULLBACK = new Set<number>([P.DL, P.DR, P.WBL, P.WBR]);
const WINGER = new Set<number>([P.ML, P.MR, P.AML, P.AMR]);
const FORWARD = new Set<number>([P.ST, P.AMC, P.AML, P.AMR]);
const PLAYMAKER = new Set<number>([P.MC, P.DM, P.AMC]);

export interface HabitProfile {
  attrs: readonly number[];
  hidden: readonly number[];
  /** En iyi mevki (POS indeksi), ayak (0 sağ, 1 sol, 2 iki), boy (cm). */
  pos: number;
  foot: number;
  height: number;
}

/**
 * Oyuncunun her alışkanlığa yatkınlığı (0..1 arası olasılık ağırlığı). Mevkiye uymayan alışkanlık 0'dır.
 * Özellikler 1..20 ölçeğinde okunur; 12 ortalama bir profesyoneldir.
 */
export function habitAffinity(prof: HabitProfile): number[] {
  const h = (i: number) => prof.hidden[i]!;
  const pos = prof.pos;
  const line = POS_LINE[pos]!;
  const keeper = pos === P.GK;
  // Alışkanlık oyun tarzıdır: özellikler oyuncunun kendi ortalamasına göre okunur (kendi ortalaması 12 sayılır), böylece
  // alt ligdeki çalımcı da çalımcı alışkanlığı taşır. Kaleci kaleci özelliklerine, saha oyuncusu ötekilere göre ölçülür.
  let sum = 0;
  let n = 0;
  for (let i = 0; i < prof.attrs.length; i++) {
    if ((ATTR_GROUP_OF[i] === 'goalkeeping') !== keeper) continue;
    sum += prof.attrs[i]!;
    n++;
  }
  const mid = n > 0 ? sum / n / 10 : 12;
  const a = (i: number) => prof.attrs[i]! / 10 - mid + 12;
  const wide = WIDE.has(pos);
  // Ters ayaklı kanat: sol kanatta sağ ayaklı ya da sağ kanatta sol ayaklı.
  const inverted = wide && prof.foot !== 2 && (LEFT.has(pos) ? prof.foot === 0 : prof.foot === 1);
  const tall = prof.height >= 186 ? 0.12 : prof.height <= 174 ? -0.08 : 0;
  const out = new Array<number>(HABIT_COUNT).fill(0);
  // `habit.base`: mevkiye uyan her alışkanlığa küçük bir taban (alışkanlık yalnızca ortalamanın üstündeki oyuncuya özgü
  // değildir; oyun tarzıdır).
  const base = BALANCE.habit.base;
  const set = (habit: number, gate: boolean, score: number) => {
    out[habit] = gate ? Math.max(0, score + base) : 0;
  };
  set(HB.cutsInside, WINGER.has(pos) || pos === P.WBL || pos === P.WBR, 0.12 + (inverted ? 0.35 : 0) + (a(A.dribbling) - 12) * 0.04 + (a(A.longShots) - 12) * 0.02);
  set(HB.hugsLine, wide, 0.1 + (inverted ? 0 : 0.18) + (a(A.crossing) - 12) * 0.05 + (a(A.pace) - 12) * 0.02);
  set(HB.runsBehind, FORWARD.has(pos) || pos === P.MC, (pos === P.MC ? -0.15 : 0.1) + ((a(A.pace) + a(A.offTheBall) + a(A.anticipation)) / 3 - 12) * 0.07);
  set(HB.backToGoal, pos === P.ST || pos === P.AMC, (pos === P.ST ? 0.08 : -0.1) + (a(A.strength) - 12) * 0.05 + (a(A.firstTouch) - 12) * 0.03 + tall);
  set(HB.shootsFromDistance, line >= 2, (a(A.longShots) - 12) * 0.06 + (a(A.shotPower) - 12) * 0.03);
  set(HB.shootsEarly, line >= 3 || pos === P.MC, 0.05 + (12 - a(A.decisions)) * 0.03 + (a(A.shotPower) - 12) * 0.02 + (a(A.finishing) - 12) * 0.015);
  set(HB.chipsKeeper, pos === P.ST || pos === P.AMC || WINGER.has(pos), (a(A.flair) - 12) * 0.05 + (a(A.technique) - 12) * 0.04 + (a(A.composure) - 12) * 0.01);
  set(HB.oneTouch, line >= 2, (a(A.passing) - 12) * 0.03 + (a(A.firstTouch) - 12) * 0.03 + (a(A.anticipation) - 12) * 0.03 + (a(A.teamwork) - 12) * 0.02);
  set(HB.riskyPasses, PLAYMAKER.has(pos) || WINGER.has(pos), (a(A.vision) - 12) * 0.05 + (a(A.flair) - 12) * 0.03 + (a(A.throughBalls) - 12) * 0.03);
  set(HB.dictatesTempo, PLAYMAKER.has(pos), ((a(A.passing) + a(A.vision) + a(A.decisions) + a(A.composure)) / 4 - 13) * 0.09);
  set(HB.buildsFromBack, keeper || pos === P.DC || pos === P.DM,
    keeper ? 0.08 + (a(A.footwork) - 12) * 0.03 : (a(A.passing) - 11) * 0.05 + (a(A.composure) - 11) * 0.03 + (a(A.technique) - 11) * 0.03);
  set(HB.overlaps, FULLBACK.has(pos), (pos === P.WBL || pos === P.WBR ? 0.18 : 0.06) + (a(A.stamina) - 12) * 0.03 + (a(A.offTheBall) - 12) * 0.03 + (a(A.pace) - 12) * 0.02);
  set(HB.lateRuns, pos === P.MC || pos === P.AMC || pos === P.DM, (pos === P.DM ? -0.1 : 0.04) + (a(A.offTheBall) - 12) * 0.05 + (a(A.anticipation) - 12) * 0.03);
  set(HB.tightMarking, line === 1 || pos === P.DM, (a(A.marking) - 12) * 0.05 + (a(A.aggression) - 12) * 0.02 + (a(A.concentration) - 12) * 0.02);
  set(HB.slidingTackles, line === 1 || pos === P.DM || pos === P.MC, (a(A.slidingTackle) - 12) * 0.05 + (a(A.aggression) - 12) * 0.03);
  set(HB.changesDirection, line >= 2 || FULLBACK.has(pos), (a(A.agility) - 12) * 0.05 + (a(A.dribbling) - 12) * 0.03 + (a(A.balance) - 12) * 0.02);
  set(HB.tightDribble, !keeper, (a(A.dribbling) - 12) * 0.04 + (a(A.ballControl) - 12) * 0.04 + (a(A.balance) - 12) * 0.02 + (a(A.agility) - 12) * 0.02);
  set(HB.holdsBall, line >= 2, (a(A.composure) - 12) * 0.03 + (a(A.strength) - 12) * 0.02 + (a(A.ballControl) - 12) * 0.03 + (12 - a(A.teamwork)) * 0.02);
  set(HB.switchesPlay, PLAYMAKER.has(pos) || line === 1, (a(A.longPassing) - 12) * 0.06 + (a(A.vision) - 12) * 0.03);
  // Kaleci özellikleri birbirinden çok açılır: kaleci alışkanlıkları kendi ortalamasına göre daha yumuşak ölçülür.
  set(HB.sweeperKeeper, keeper, 0.1 + (a(A.rushingOut) - 12) * 0.03);
  set(HB.pressesHard, !keeper, (a(A.workRate) - 12) * 0.04 + (a(A.stamina) - 12) * 0.02 + (a(A.aggression) - 12) * 0.02 + (a(A.determination) - 12) * 0.02);
  set(HB.staysBack, FULLBACK.has(pos) || pos === P.DM || pos === P.DC, (pos === P.DC ? 0.1 : 0) + (12 - a(A.offTheBall)) * 0.03 + (a(A.positioning) - 12) * 0.03 + (a(A.discipline) - 12) * 0.02);
  set(HB.getsForward, FULLBACK.has(pos) || pos === P.DM || pos === P.MC || pos === P.DC,
    (pos === P.DC ? -0.12 : 0) + (a(A.offTheBall) - 12) * 0.03 + (12 - a(A.discipline)) * 0.02 + (a(A.stamina) - 12) * 0.02 + (h(H.ambition) - 11) * 0.01);
  set(HB.divesIn, line === 1 || pos === P.DM || pos === P.MC,
    0.04 + (a(A.aggression) - 12) * 0.04 + (12 - a(A.decisions)) * 0.03 + (12 - a(A.concentration)) * 0.02 - (h(H.sportsmanship) - 11) * 0.01);
  set(HB.runsWithBall, !keeper && pos !== P.DC, (a(A.dribbling) - 12) * 0.04 + (a(A.pace) - 12) * 0.03 + (a(A.acceleration) - 12) * 0.02);
  set(HB.playsSimple, !keeper, (a(A.teamwork) - 12) * 0.03 + (12 - a(A.flair)) * 0.04 + (a(A.discipline) - 12) * 0.02);
  set(HB.crossesEarly, wide, (a(A.crossing) - 12) * 0.04 + (a(A.vision) - 12) * 0.02 + (12 - a(A.dribbling)) * 0.02);
  set(HB.attacksAerial, !keeper, (a(A.heading) - 12) * 0.04 + (a(A.jumping) - 12) * 0.03 + (a(A.bravery) - 12) * 0.02 + tall);
  set(HB.triesTricks, line >= 2 || FULLBACK.has(pos), (a(A.flair) - 12) * 0.06 + (a(A.technique) - 12) * 0.03 + (12 - a(A.teamwork)) * 0.01);
  set(HB.placesShots, line >= 3, (a(A.finishing) - 12) * 0.04 + (a(A.composure) - 12) * 0.03 + (a(A.technique) - 12) * 0.02 - (a(A.shotPower) - 12) * 0.02);
  set(HB.powerShots, line >= 2, (a(A.shotPower) - 12) * 0.06 + (a(A.strength) - 12) * 0.01 - (a(A.technique) - 12) * 0.01);
  set(HB.dropsDeep, FORWARD.has(pos), 0.04 + (a(A.passing) - 12) * 0.03 + (a(A.vision) - 12) * 0.03 + (12 - a(A.pace)) * 0.02);
  set(HB.driftsWide, pos === P.ST || pos === P.AMC, 0.05 + (a(A.crossing) - 12) * 0.03 + (a(A.pace) - 12) * 0.02 + (a(A.dribbling) - 12) * 0.02);
  set(HB.quickDistribution, keeper, 0.1 + (a(A.distribution) - 12) * 0.03);
  set(HB.punchesBall, keeper, 0.09 + (12 - a(A.handling)) * 0.03);
  set(HB.arguesWithReferee, true, (11 - h(H.sportsmanship)) * 0.022 + (11 - h(H.temperament)) * 0.01 - 0.03);
  // Kaleci yalnızca kaleci alışkanlıklarını (ve hakemle tartışmayı) taşır; saha oyuncusu kaleci alışkanlığı taşımaz.
  for (let i = 0; i < HABIT_COUNT; i++) {
    const keeperHabit = KEEPER_HABITS.includes(i);
    if (keeper && !keeperHabit) out[i] = 0;
    if (!keeper && keeperHabit && i !== HB.buildsFromBack && i !== HB.arguesWithReferee) out[i] = 0;
    out[i] = Math.min(BALANCE.habit.maxChance, out[i]! * BALANCE.habit.chanceScale);
  }
  return out;
}

/** Alışkanlıklar: yatkınlık sırasıyla (sapmalı) çekilir, çelişen atlanır, en çok `HABIT_MAX`. Sonuç artan sıradadır. */
export function generateHabits(rng: Rng, prof: HabitProfile): number[] {
  const chance = habitAffinity(prof);
  const order = chance.map((c, i) => ({ i, key: c + rng.float() * BALANCE.habit.orderNoise }));
  order.sort((x, y) => y.key - x.key || x.i - y.i);
  const out: number[] = [];
  for (const { i } of order) {
    const roll = rng.float();
    if (out.length >= HABIT_MAX || chance[i]! <= 0) continue;
    if (roll >= chance[i]!) continue;
    if (out.some((x) => habitsConflict(x, i))) continue;
    out.push(i);
  }
  return out.sort((x, y) => x - y);
}

/** Oyuncunun kendi profili (en iyi mevki, ayak, boy). */
export function profileOf(p: Player): HabitProfile {
  return { attrs: p.attrs, hidden: p.hidden, pos: bestPosition(p.attrs, p.pos), foot: p.foot, height: p.height };
}

/** Alışkanlık antrenmanı başlatılabilir mi: kazanılacak alışkanlık yoksa, yer varsa ve çelişmiyorsa. */
export function canTrainHabit(p: Player, habit: number, learn: boolean): boolean {
  if (habit < 0 || habit >= HABIT_COUNT) return false;
  const has = p.habits.includes(habit);
  if (!learn) return has;
  if (has || p.habits.length >= HABIT_MAX) return false;
  if (p.habits.some((x) => habitsConflict(x, habit))) return false;
  const keeper = bestPosition(p.attrs, p.pos) === P.GK;
  const keeperHabit = KEEPER_HABITS.includes(habit) && habit !== HB.buildsFromBack && habit !== HB.arguesWithReferee;
  if (keeper ? !KEEPER_HABITS.includes(habit) : keeperHabit) return false;
  return true;
}

/**
 * Haftalık alışkanlık antrenmanı: ilerleme ekler, tamamlanınca alışkanlığı ekler/siler ve true döner.
 * `training`: antrenman tesisi (1..10). Rastlantı yalnızca küçük bir haftalık sapma içindir.
 */
export function trainHabit(rng: Rng, p: Player, today: Day, training: number): boolean {
  const t = p.habitTrain;
  if (!t) return false;
  if (!canTrainHabit(p, t.habit, t.learn)) {
    p.habitTrain = null;
    return false;
  }
  const C = BALANCE.habit;
  const age = ageOn(p.birth, today);
  const byAge = C.trainAge[age <= 21 ? 0 : age <= 25 ? 1 : age <= 29 ? 2 : 3]!;
  const mind = (p.hidden[H.professionalism]! + p.hidden[H.adaptability]! + p.attrs[A.determination]! / 10 + p.attrs[A.discipline]! / 10) / 4;
  const facility = 0.8 + 0.04 * clamp(training, 0, 10);
  // Kazanmada oyuncunun yatkınlığı hızı belirler (yatkın olmadığı hareketi zor öğrenir); bırakmada yerleşik
  // alışkanlık yavaş gider.
  const fit = t.learn ? 0.5 + habitAffinity(profileOf(p))[t.habit]! : C.unlearnRate;
  const step = C.trainStep * byAge * (0.5 + mind / 20) * facility * fit * (0.85 + 0.3 * rng.float());
  t.progress = Math.min(100, t.progress + step);
  if (t.progress < 100) return false;
  if (t.learn) p.habits = [...p.habits, t.habit].sort((x, y) => x - y);
  else p.habits = p.habits.filter((x) => x !== t.habit);
  p.habitTrain = null;
  return true;
}
