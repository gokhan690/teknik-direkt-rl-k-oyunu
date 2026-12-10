/**
 * Oyuncu gelişimi ve düşüşü. Haftada bir çalışır: genç oyuncu potansiyeline doğru büyür, yaşlı oyuncu
 * (önce fiziksel özelliklerde) geriler. Değişim özellik düzeyindedir; CA özelliklerden yeniden hesaplanır.
 */

import { BALANCE } from '../balance';
import { ageOn, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { A, ATTR_COUNT, ATTR_MAX, ATTR_MIN, H, P, POS_LINE, POS_NATURAL, POS_WEIGHTS } from '../model/attrs';
import type { Player } from '../model/state';
import { bestPosition, computeCa } from './rating';

const D = BALANCE.develop;
const T = BALANCE.training;

/** Düşüşte özellik grubunun ağırlığı: fiziksel hızlı, teknik yavaş, zihinsel en yavaş geriler. */
const DECLINE_WEIGHTS: readonly number[] = (() => {
  const out = new Array<number>(ATTR_COUNT).fill(1);
  for (let i = A.decisions; i <= A.aggression; i++) out[i] = 0.25;
  for (let i = A.pace; i <= A.agility; i++) out[i] = 4;
  for (let i = A.reflexes; i <= A.distribution; i++) out[i] = 1.5;
  return out;
})();

const declineCache = new Map<number, number[]>();

function declineWeights(pos: number): number[] {
  let w = declineCache.get(pos);
  if (!w) {
    const base = POS_WEIGHTS[pos]!;
    w = base.map((v, i) => (v > 0 ? (v + 1) * DECLINE_WEIGHTS[i]! : 0));
    declineCache.set(pos, w);
  }
  return w;
}

function times(rng: Rng, expected: number): number {
  const whole = Math.floor(expected);
  return whole + (rng.float() < expected - whole ? 1 : 0);
}

/** Antrenman düzeninin gelişime etkisi: hız çarpanı ve odak: takımda 0..7 (grup ya da konu), oyuncuda 0..3 (0 = yok, 1 teknik, 2 zihinsel, 3 fiziksel). */
export interface TrainingPlan {
  rate: number;
  team: number;
  own: number;
}

const NO_PLAN: TrainingPlan = { rate: 1, team: 0, own: 0 };

/** Özelliğin antrenman grubu: 1 teknik (kalecide kalecilik), 2 zihinsel, 3 fiziksel. */
export function focusGroup(attr: number): number {
  if (attr >= A.reflexes) return 1;
  if (attr >= A.pace) return 3;
  if (attr >= A.decisions) return 2;
  return 1;
}

/** Konu odaklarının (4 hücum, 5 savunma, 6 duran top, 7 taktik uyum) çalıştırdığı özellikler. */
const TOPICS: readonly (readonly number[])[] = [
  [A.finishing, A.longShots, A.dribbling, A.firstTouch, A.crossing, A.offTheBall, A.composure, A.vision],
  [A.tackling, A.marking, A.heading, A.positioning, A.strength, A.jumping, A.oneOnOnes, A.aerial, A.handling],
  [A.setPieces, A.crossing, A.heading, A.jumping, A.longShots, A.aerial],
  [A.decisions, A.positioning, A.teamwork, A.workRate, A.vision, A.distribution],
];

/** Takım odağı özelliği çalıştırıyor mu (1..3 özellik grubu, 4..7 konu). */
export function teamFocusHits(team: number, attr: number): boolean {
  if (team <= 0) return false;
  return team <= 3 ? focusGroup(attr) === team : (TOPICS[team - 4]?.includes(attr) ?? false);
}

function focusedWeights(weights: readonly number[], plan: TrainingPlan): readonly number[] {
  if (plan.team === 0 && plan.own === 0) return weights;
  // Konu çalışması, saha oyuncusunun mevkisinde ağırlığı olmayan özelliği de (ör. duran top) çalıştırır.
  const floor = plan.team >= 4 && weights[A.reflexes] === 0 ? T.topicFloor : 0;
  return weights.map((w, i) => {
    const hit = teamFocusHits(plan.team, i);
    const base = hit && i < A.reflexes && w < floor ? floor : w;
    return base * (hit ? T.teamFocus : 1) * (focusGroup(i) === plan.own ? T.playerFocus : 1);
  });
}

/**
 * Mevki öğrenme: oyuncu hedef mevkide haftada en çok bir basamak yatkınlık kazanır. Genç, çok yönlü oyuncu ve
 * aynı hattaki mevki daha hızlı öğrenilir. Doğal düzeye (18) ulaşınca çalışma biter ve true döner.
 */
export function retrainPlayer(rng: Rng, p: Player, today: Day): boolean {
  const target = p.retrain;
  if (target < 0) return false;
  if (p.pos[target]! >= POS_NATURAL) {
    p.retrain = -1;
    return false;
  }
  const age = ageOn(p.birth, today);
  const byAge = T.retrainAge[age <= 23 ? 0 : age <= 28 ? 1 : 2]!;
  const sameLine = POS_LINE[bestPosition(p.attrs, p.pos)] === POS_LINE[target] ? T.retrainSameLine : 1;
  const versatility = 0.7 + (0.6 * p.hidden[H.versatility]!) / 20;
  if (rng.float() >= T.retrainChance * byAge * sameLine * versatility) return false;
  p.pos[target]!++;
  if (p.pos[target]! < POS_NATURAL) return false;
  p.retrain = -1;
  p.ca = computeCa(p.attrs, p.pos);
  if (p.ca > p.pa) p.pa = p.ca;
  return true;
}

/**
 * Oyuncuyu bir hafta geliştirir. `training` kulübün antrenman tesisi seviyesidir (1..10; kulüpsüzse 0).
 * CA değiştiyse true döner.
 */
export function developPlayer(rng: Rng, p: Player, today: Day, training: number, plan: TrainingPlan = NO_PLAN): boolean {
  const age = ageOn(p.birth, today);
  const pos = bestPosition(p.attrs, p.pos);
  const keeper = pos === P.GK;
  let growth = 0;
  const ageIndex = age - 15 - (keeper ? 1 : 0);
  if (p.ca < p.pa && ageIndex < D.growthByAge.length) {
    const byAge = D.growthByAge[Math.max(0, ageIndex)]!;
    const professionalism = 0.75 + p.hidden[H.professionalism]! / 40;
    const playing = 0.7 + (0.6 * p.sharp) / 100;
    const facility = training > 0 ? 0.85 + 0.03 * training : 0.6;
    growth = D.growthRate * (p.pa - p.ca) * byAge * professionalism * playing * facility * plan.rate;
  }
  const declineStart = D.declineAge + (keeper ? D.keeperAgeShift : 0);
  const decline = age >= declineStart ? (age - declineStart + 1) * D.declineRate : 0;

  let changed = false;
  const up = times(rng, growth / D.caPerPoint);
  if (up > 0) {
    const weights = focusedWeights(POS_WEIGHTS[pos]!, plan);
    for (let n = 0; n < up; n++) {
      const i = rng.weightedIndex(weights);
      if (p.attrs[i]! < ATTR_MAX) {
        p.attrs[i]!++;
        changed = true;
      }
    }
  }
  const down = times(rng, decline / D.caPerPoint);
  if (down > 0) {
    const weights = declineWeights(pos);
    for (let n = 0; n < down; n++) {
      const i = rng.weightedIndex(weights);
      if (p.attrs[i]! > ATTR_MIN) {
        p.attrs[i]!--;
        changed = true;
      }
    }
  }
  if (!changed) return false;
  const before = p.ca;
  p.ca = computeCa(p.attrs, p.pos);
  if (p.ca > p.pa) p.pa = p.ca;
  return p.ca !== before;
}

/** Yaşa göre emeklilik olasılığı (sezon sonunda). */
export function retirementChance(age: number, keeper: boolean): number {
  const start = D.retireAge + (keeper ? 2 : 0);
  if (age < start) return 0;
  return Math.min(1, (age - start + 1) * D.retireStep);
}
