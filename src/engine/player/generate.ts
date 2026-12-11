/**
 * Oyuncu üretimi: hedef yetenek, yaş ve mevkiden özellik profili çıkarır. Dünya üretimi, serbest
 * oyuncular ve altyapı gençleri aynı fonksiyonu kullanır.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { fromYmd, toYmd, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import {
  A, ATTR_COUNT, ATTR_MAX, ATTR_MIN, HIDDEN_COUNT, P, POS_AFFINITY, POS_COUNT, POS_MAX, POS_NATURAL, POS_WEIGHTS,
} from '../model/attrs';
import type { Player, PlayerStats } from '../model/state';
import { computeCa, positionRating } from './rating';

export interface PlayerSpec {
  id: number;
  first: string;
  last: string;
  nation: number;
  /** Doğal mevki (POS indeksi). */
  pos: number;
  age: number;
  /** Hedef mevcut yetenek. */
  ca: number;
  /** Hedef potansiyel (ca'dan küçükse ca'ya çekilir). */
  pa: number;
  today: Day;
  /** İsteğe bağlı gerçekçilik bilgileri (paketteki adlı oyuncular): verilmezse üretilir. */
  foot?: 0 | 1 | 2;
  height?: number;
  /** Oynayabildiği başka mevkiler (POS indeksleri). */
  alt?: readonly number[];
  /** Güçlü ve zayıf özellikler (ATTR indeksleri): profil bu özelliklerde yukarı/aşağı kayar. */
  plus?: readonly number[];
  minus?: readonly number[];
}

export function emptyStats(): PlayerStats {
  return {
    apps: 0, subs: 0, mins: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 0, rated: 0, motm: 0,
    cleanSheets: 0, shots: 0,
  };
}

const HEIGHT: readonly [number, number][] = [
  [185, 199], [170, 186], [181, 196], [170, 186], [169, 185], [169, 185], [174, 192], [168, 186], [170, 190],
  [168, 186], [166, 186], [168, 188], [166, 186], [172, 195],
];

const LEFT_SIDED = new Set<number>([P.DL, P.WBL, P.ML, P.AML]);

/** Hedef CA'yı tutacak özellik dizisi üretir. */
export function generateAttrs(
  rng: Rng, pos: number, targetCa: number, plus: readonly number[] = [], minus: readonly number[] = [],
): number[] {
  const W = BALANCE.world;
  const weights = POS_WEIGHTS[pos]!;
  const keeper = pos === P.GK;
  const attrs = new Array<number>(ATTR_COUNT);
  const noise = new Array<number>(ATTR_COUNT).fill(0);
  for (let i = 0; i < ATTR_COUNT; i++) {
    const isKeeperAttr = i >= A.reflexes;
    let v: number;
    if (keeper !== isKeeperAttr && (isKeeperAttr || i <= A.setPieces) && weights[i] === 0) {
      // Saha oyuncusunun kaleci özellikleri ve kalecinin ilgisiz teknik özellikleri düşüktür.
      v = rng.range(10, 45);
    } else {
      noise[i] = rng.normal(0, W.attrNoise);
      v = targetCa + (weights[i]! / 10 - 0.45) * W.profileSpread + noise[i]!;
    }
    attrs[i] = v;
  }
  // Ayırt edici özellik rastgele sapmayla silinmez: güçlü yönde sapma hep yukarı, zayıf yönde hep aşağı sayılır.
  for (const i of plus) attrs[i] = attrs[i]! - noise[i]! + Math.abs(noise[i]!) + W.traitBoost;
  for (const i of minus) attrs[i] = attrs[i]! - noise[i]! - Math.abs(noise[i]!) - W.traitBoost;
  // Ağırlıklı ortalamayı hedefe oturt: farkı ağırlıklı özelliklere ekle (birkaç tur; uçlarda kırpılır).
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < ATTR_COUNT; i++) attrs[i] = clamp(Math.round(attrs[i]!), ATTR_MIN, ATTR_MAX);
    const diff = targetCa - positionRating(attrs, pos);
    if (diff > -0.5 && diff < 0.5) break;
    for (let i = 0; i < ATTR_COUNT; i++) if (weights[i]! > 0) attrs[i] = attrs[i]! + diff;
  }
  for (let i = 0; i < ATTR_COUNT; i++) attrs[i] = clamp(Math.round(attrs[i]!), ATTR_MIN, ATTR_MAX);
  return attrs;
}

export function generatePositions(rng: Rng, natural: number, versatility: number): number[] {
  const row = POS_AFFINITY[natural]!;
  const out = new Array<number>(POS_COUNT);
  for (let p = 0; p < POS_COUNT; p++) {
    if (p === natural) {
      out[p] = POS_MAX;
      continue;
    }
    const base = row[p]!;
    if (base === 0) {
      out[p] = 0;
      continue;
    }
    const v = Math.round(base * (0.55 + (versatility / 20) * 0.6) + rng.normal(0, 2));
    // İkinci doğal mevki ancak zaten yakın mevkilerde ve çok yönlü oyuncularda çıkar.
    out[p] = clamp(v, 1, base >= 14 ? POS_MAX : POS_NATURAL - 2);
  }
  return out;
}

export function createPlayer(rng: Rng, spec: PlayerSpec): Player {
  const hidden = new Array<number>(HIDDEN_COUNT);
  for (let i = 0; i < HIDDEN_COUNT; i++) hidden[i] = clamp(Math.round(rng.normal(11, 3.6)), 1, 20);
  const attrs = generateAttrs(rng, spec.pos, clamp(spec.ca, 15, 195), spec.plus, spec.minus);
  const pos = generatePositions(rng, spec.pos, hidden[7]!);
  for (const alt of spec.alt ?? []) if (alt !== spec.pos) pos[alt] = Math.max(pos[alt]!, POS_NATURAL);
  const ca = computeCa(attrs, pos);
  const today = toYmd(spec.today);
  // Doğum günü yıl içine yayılır; yaş bugün itibarıyla `spec.age` olur.
  const birthMonth = rng.int(1, 12);
  const birthDom = rng.int(1, 28);
  const hadBirthday = birthMonth < today.month || (birthMonth === today.month && birthDom <= today.day);
  const birth = fromYmd(today.year - spec.age - (hadBirthday ? 0 : 1), birthMonth, birthDom);
  const [hMin, hMax] = HEIGHT[spec.pos]!;
  const footRoll = rng.float();
  const rolledHeight = rng.int(hMin, hMax);
  const generatedHeight = spec.height ?? rolledHeight;
  const leftChance = LEFT_SIDED.has(spec.pos) ? 0.62 : 0.14;
  return {
    id: spec.id,
    first: spec.first,
    last: spec.last,
    nation: spec.nation,
    birth,
    foot: spec.foot ?? (footRoll < 0.07 ? 2 : footRoll < 0.07 + leftChance ? 1 : 0),
    height: generatedHeight,
    attrs,
    pos,
    hidden,
    ca,
    pa: clamp(Math.max(spec.pa, ca), 1, 200),
    cond: 100,
    sharp: 70,
    played: 0,
    away: 0,
    morale: 60,
    form: [],
    injury: null,
    susp: [0, 0, 0],
    yellowAcc: [0, 0, 0],
    clubId: null,
    contract: null,
    joined: spec.today,
    focus: 0,
    retrain: -1,
    known: 0,
    promise: null,
    talked: 0,
    wantAway: false,
    caps: 0,
    intGoals: 0,
    value: 0,
    listed: false,
    forLoan: false,
    loan: null,
    pre: null,
    stats: emptyStats(),
    lines: [],
    history: [],
    deals: [],
    data: null,
  };
}
