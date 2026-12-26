/**
 * Oyuncu gelişimi ve düşüşü. Haftada bir çalışır: genç oyuncu potansiyeline doğru büyür, yaşlı oyuncu
 * (önce fiziksel özelliklerde) geriler. Değişim özellik düzeyindedir; CA özelliklerden yeniden hesaplanır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, type Day } from '../core/gameDate';
import { dataEpoch as dataEpoch_i } from '../core/dataEpoch';
import type { Rng } from '../core/rng';
import { A as A_i, ATTR_COUNT as ATTR_COUNT_i, ATTR_GROUP_OF as ATTR_GROUP_OF_i, ATTR_MAX as ATTR_MAX_i, ATTR_MIN as ATTR_MIN_i, H as H_i, P as P_i, POS_LINE as POS_LINE_i, POS_NATURAL as POS_NATURAL_i, POS_WEIGHTS as POS_WEIGHTS_i } from '../model/attrs';
import type { Player } from '../model/state';
import { bestPosition as bestPosition_i, computeCa as computeCa_i, touchRatings as touchRatings_i } from './rating';
import { growthFactor as growthFactor_i } from './personality';
import { durabilityOf as durabilityOf_i, legacyDev as legacyDev_i, reachOf as reachOf_i, spurtOf as spurtOf_i, timingOf as timingOf_i } from './devProfile';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const dataEpoch = dataEpoch_i;
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const A = A_i;
const ATTR_COUNT = ATTR_COUNT_i;
const ATTR_GROUP_OF = ATTR_GROUP_OF_i;
const ATTR_MAX = ATTR_MAX_i;
const ATTR_MIN = ATTR_MIN_i;
const H = H_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const POS_NATURAL = POS_NATURAL_i;
const POS_WEIGHTS = POS_WEIGHTS_i;
const bestPosition = bestPosition_i;
const computeCa = computeCa_i;
const touchRatings = touchRatings_i;
const growthFactor = growthFactor_i;
const durabilityOf = durabilityOf_i;
const legacyDev = legacyDev_i;
const reachOf = reachOf_i;
const spurtOf = spurtOf_i;
const timingOf = timingOf_i;

const D = BALANCE.develop;
const T = BALANCE.training;
const PR = D.profile;

/** Yaş eğrisi ağırlığı: indeks < 0 → 1 (tam hız), eğrinin ötesi → 0. */
function growthWeight(index: number): number {
  return index < 0 ? 1 : index < D.growthByAge.length ? D.growthByAge[index]! : 0;
}

/**
 * Eğriyi kaydırmak (geç/erken olgunlaşma, mevki) toplam gelişim miktarını değiştirmesin diye hız, kaydırılmış eğrinin 16 yaşından
 * sonraki alanının kaydırılmamışa oranıyla ölçeklenir: geç olgunlaşan başta yavaş, sonra uzun gelişir; erken olan hızlı ve kısa.
 * İndeks: kayma + `NORM_OFFSET`.
 */
const NORM_OFFSET = 8;
const NORM: readonly number[] = (() => {
  const area = (shift: number): number => {
    let sum = 0;
    for (let age = 16; age < 70; age++) sum += growthWeight(age - 15 - shift);
    return sum;
  };
  const base = area(0);
  const out: number[] = [];
  for (let shift = -NORM_OFFSET; shift <= NORM_OFFSET; shift++) out.push(base / area(shift));
  return out;
})();

/** Düşüşte özellik grubunun ağırlığı: fiziksel hızlı, teknik yavaş, zihinsel en yavaş geriler. */
const DECLINE_WEIGHTS: readonly number[] = (() => {
  const out = new Array<number>(ATTR_COUNT).fill(1);
  for (let i = 0; i < ATTR_COUNT; i++) {
    const g = ATTR_GROUP_OF[i];
    out[i] = g === 'mental' ? 0.25 : g === 'physical' ? 4 : g === 'goalkeeping' ? 1.5 : 1;
  }
  // Denge ve fiziksel mücadele hızdan yavaş, doğal kondisyon ise dayanıklılıkla birlikte geriler.
  out[A.balance] = 3;
  out[A.physicality] = 2.5;
  out[A.naturalFitness] = 3;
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
  const g = ATTR_GROUP_OF[attr];
  return g === 'physical' ? 3 : g === 'mental' ? 2 : 1;
}

/** Konu odaklarının (4 hücum, 5 savunma, 6 duran top, 7 taktik uyum) çalıştırdığı özellikler. */
const TOPICS: readonly (readonly number[])[] = [
  [A.finishing, A.longShots, A.dribbling, A.firstTouch, A.crossing, A.offTheBall, A.composure, A.vision, A.shotPower, A.ballControl,
    A.technique, A.flair, A.throughBalls],
  [A.tackling, A.marking, A.heading, A.positioning, A.strength, A.jumping, A.oneOnOnes, A.aerial, A.handling, A.slidingTackle,
    A.concentration, A.bravery, A.physicality, A.commandCrosses, A.gkPositioning, A.rushingOut],
  [A.setPieces, A.crossing, A.heading, A.jumping, A.longShots, A.aerial, A.penalties, A.corners, A.penaltySaving],
  [A.decisions, A.positioning, A.teamwork, A.workRate, A.vision, A.distribution, A.discipline, A.anticipation, A.longPassing,
    A.footwork],
];

/** Takım odağı özelliği çalıştırıyor mu (1..3 özellik grubu, 4..7 konu). */
export function teamFocusHits(team: number, attr: number): boolean {
  if (team <= 0) return false;
  return team <= 3 ? focusGroup(attr) === team : (TOPICS[team - 4]?.includes(attr) ?? false);
}

/**
 * Odaklı ağırlıklar yalnızca (mevki, takım odağı, oyuncu odağı) üçlüsüne ve antrenman katsayılarına bağlıdır; her genç
 * oyuncunun haftalık gelişiminde yeniden kurulmak yerine üçlü başına bir kez kurulur (saf önbellek; katsayılar değişirse
 * yenilenir). Dönen dizi yalnızca okunur (`weightedIndex`).
 */
const focusCache = new Map<number, readonly number[]>();
let focusSig = '';

function focusedWeights(pos: number, plan: TrainingPlan): readonly number[] {
  const weights = POS_WEIGHTS[pos]!;
  if (plan.team === 0 && plan.own === 0) return weights;
  const sig = `${T.topicFloor}|${T.teamFocus}|${T.playerFocus}`;
  if (sig !== focusSig) {
    focusCache.clear();
    focusSig = sig;
  }
  const key = (pos * 64 + plan.team) * 64 + plan.own;
  let hit = focusCache.get(key);
  if (hit === undefined) {
    hit = buildFocusedWeights(weights, plan);
    focusCache.set(key, hit);
  }
  return hit;
}

function buildFocusedWeights(weights: readonly number[], plan: TrainingPlan): readonly number[] {
  // Konu çalışması, saha oyuncusunun mevkisinde ağırlığı olmayan özelliği de (ör. duran top) çalıştırır.
  const floor = plan.team >= 4 && weights[A.reflexes] === 0 ? T.topicFloor : 0;
  return weights.map((w, i) => {
    const hit = teamFocusHits(plan.team, i);
    const base = hit && ATTR_GROUP_OF[i] !== 'goalkeeping' && w < floor ? floor : w;
    return base * (hit ? T.teamFocus : 1) * (focusGroup(i) === plan.own ? T.playerFocus : 1);
  });
}

/**
 * Mevki öğrenme: oyuncu hedef mevkide haftada en çok bir basamak yatkınlık kazanır. Genç, çok yönlü oyuncu ve
 * aynı hattaki mevki daha hızlı öğrenilir. Doğal düzeye (18) ulaşınca çalışma biter ve true döner. `rate`: yardımcının taktik
 * bilgisinin çarpanı (`staff/staff.ts retrainFactor`).
 */
export function retrainPlayer(rng: Rng, p: Player, today: Day, rate = 1): boolean {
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
  if (rng.float() >= T.retrainChance * byAge * sameLine * versatility * rate) return false;
  p.pos[target]!++;
  dataEpoch.n++;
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
export function developPlayer(rng: Rng, p: Player, today: Day, training: number, plan: TrainingPlan = NO_PLAN, settle = 0): boolean {
  const age = ageOn(p.birth, today);
  const pos = bestPosition(p.attrs, p.pos);
  const keeper = pos === P.GK;
  // Gizli gelişim profili (V8): olgunlaşma zamanı, ulaşma eğilimi ve yıllık sıçrama. Yoksa kimlikten sabit türetilir.
  let dev = p.dev;
  if (dev === undefined) {
    dev = legacyDev(p.id);
    p.dev = dev;
  }
  const timing = timingOf(dev);
  const shift = timing + PR.lineGrow[pos]!;
  let growth = 0;
  const ageIndex = age - 15 - shift;
  if (p.ca < p.pa && ageIndex < D.growthByAge.length) {
    const byAge = growthWeight(ageIndex) * NORM[Math.max(-NORM_OFFSET, Math.min(NORM_OFFSET, shift)) + NORM_OFFSET]!;
    const professionalism = 0.75 + p.hidden[H.professionalism]! / 40;
    const playing = 0.7 + (0.6 * p.sharp) / 100;
    const facility = training > 0 ? 0.85 + 0.03 * training : 0.6;
    // Genç oyuncuda yıllık sıçrama (gelişim bir yıl duraklar, bir yıl atılır) ve son maç puanlarının etkisi.
    const spurt = age <= PR.spurtAge ? spurtOf(dev, Math.floor(today / 365)) : 1;
    let form = 1;
    if (age <= PR.formAge && p.form.length >= PR.formMin) {
      let sum = 0;
      for (const v of p.form) sum += v;
      const z = (sum / p.form.length - PR.formPivot) / PR.formSpan;
      form = 1 + PR.formGain * (z < -1 ? -1 : z > 1 ? 1 : z);
    }
    // Sakatlıkta antrenman kısıtlıdır: uzun sakatlıkta gelişim belirgin yavaşlar.
    let hurt = 1;
    if (p.injury !== null) {
      const left = p.injury.until - today;
      hurt = left >= 60 ? PR.injured[0]! : left >= 21 ? PR.injured[1]! : PR.injured[2]!;
    }
    // Kişilik (V3): gençken hırs, yeni ülkedeki alışma döneminde adaptasyon (`settle` kalan alışma payı 0..1).
    growth = D.growthRate * (p.pa - p.ca) * byAge * professionalism * playing * facility * plan.rate * growthFactor(p, age, settle)
      * reachOf(dev) * spurt * form * hurt;
  }
  // Düşüş: kaleci, stoper ve defansif orta saha geç; kanat ve kanat bek erken; erken olgunlaşan erken düşer, geç olgunlaşan geç.
  const declineStart = D.declineAge + (keeper ? D.keeperAgeShift : 0) + PR.lineDecline[pos]!
    + (timing < 0 ? PR.earlyDecline * timing : PR.lateDecline * timing);
  const decline = age >= declineStart ? (age - declineStart + 1) * D.declineRate * durabilityOf(dev) : 0;

  let changed = false;
  const up = times(rng, growth / D.caPerPoint);
  if (up > 0) {
    const weights = focusedWeights(pos, plan);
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
  const trend = p.trend ?? 0;
  if (!changed) {
    if (trend !== 0) {
      const decayed = ((trend * PR.trendKeep) / (PR.trendKeep + 1)) | 0;
      if (decayed === 0) delete p.trend;
      else p.trend = decayed;
    }
    return false;
  }
  // Özellikler yerinde değişti: önbellekteki mevki puanı satırı bir sonraki kullanımda yeniden doğrulanır.
  touchRatings(p.attrs);
  const before = p.ca;
  p.ca = computeCa(p.attrs, p.pos);
  if (p.ca > p.pa) p.pa = p.ca;
  // Gözlenebilir gelişim eğilimi: son bir yıl CA kazancı ×10 (kayan, haftalık sönümlü).
  const next = (((trend * PR.trendKeep) / (PR.trendKeep + 1)) | 0) + (p.ca - before) * 10;
  if (next === 0) delete p.trend;
  else if (next !== trend) p.trend = next;
  return p.ca !== before;
}

/** Yaşa göre emeklilik olasılığı (sezon sonunda). */
export function retirementChance(age: number, keeper: boolean): number {
  const start = D.retireAge + (keeper ? 2 : 0);
  if (age < start) return 0;
  return Math.min(1, (age - start + 1) * D.retireStep);
}
