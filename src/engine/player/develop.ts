/**
 * Oyuncu gelişimi ve düşüşü. Haftada bir çalışır: genç oyuncu potansiyeline doğru büyür, yaşlı oyuncu
 * (önce fiziksel özelliklerde) geriler. Değişim özellik düzeyindedir; CA özelliklerden yeniden hesaplanır.
 */

import { BALANCE } from '../balance';
import { ageOn, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { A, ATTR_COUNT, ATTR_MAX, ATTR_MIN, H, P, POS_WEIGHTS } from '../model/attrs';
import type { Player } from '../model/state';
import { bestPosition, computeCa } from './rating';

const D = BALANCE.develop;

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

/**
 * Oyuncuyu bir hafta geliştirir. `training` kulübün antrenman tesisi seviyesidir (1..10; kulüpsüzse 0).
 * CA değiştiyse true döner.
 */
export function developPlayer(rng: Rng, p: Player, today: Day, training: number): boolean {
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
    growth = D.growthRate * (p.pa - p.ca) * byAge * professionalism * playing * facility;
  }
  const declineStart = D.declineAge + (keeper ? D.keeperAgeShift : 0);
  const decline = age >= declineStart ? (age - declineStart + 1) * D.declineRate : 0;

  let changed = false;
  const up = times(rng, growth / D.caPerPoint);
  if (up > 0) {
    const weights = POS_WEIGHTS[pos]!;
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
