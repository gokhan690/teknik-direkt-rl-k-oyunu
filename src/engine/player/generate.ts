/**
 * Oyuncu üretimi: hedef yetenek, yaş ve mevkiden özellik profili çıkarır. Dünya üretimi, serbest
 * oyuncular ve altyapı gençleri aynı fonksiyonu kullanır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { fromYmd as fromYmd_i, toYmd as toYmd_i, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { A, ATTR_COUNT as ATTR_COUNT_i, ATTR_COUNT_V17 as ATTR_COUNT_V17_i, ATTR_GROUP_OF as ATTR_GROUP_OF_i, ATTR_KEYS, ATTR_MAX as ATTR_MAX_i, ATTR_MIN as ATTR_MIN_i, ATTR_PARENTS as ATTR_PARENTS_i, H as H_i, HIDDEN_COUNT as HIDDEN_COUNT_i, HIDDEN_COUNT_V17 as HIDDEN_COUNT_V17_i, P as P_i, POS_AFFINITY as POS_AFFINITY_i, POS_COUNT as POS_COUNT_i, POS_MAX as POS_MAX_i, POS_NATURAL as POS_NATURAL_i, POS_WEIGHTS as POS_WEIGHTS_i, POS_WEIGHT_SUMS as POS_WEIGHT_SUMS_i } from '../model/attrs';
import type { Player, PlayerStats } from '../model/state';
import { rollDev as rollDev_i } from './devProfile';
import { generateHabits as generateHabits_i, profileOf as profileOf_i } from './habits';
import { bestPosition as bestPosition_i, computeCa as computeCa_i, naturalPositions as naturalPositions_i, positionRating as positionRating_i } from './rating';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const ATTR_COUNT = ATTR_COUNT_i;
const ATTR_COUNT_V17 = ATTR_COUNT_V17_i;
const ATTR_GROUP_OF = ATTR_GROUP_OF_i;
const ATTR_MAX = ATTR_MAX_i;
const ATTR_MIN = ATTR_MIN_i;
const ATTR_PARENTS = ATTR_PARENTS_i;
const H = H_i;
const HIDDEN_COUNT = HIDDEN_COUNT_i;
const HIDDEN_COUNT_V17 = HIDDEN_COUNT_V17_i;
const P = P_i;
const POS_AFFINITY = POS_AFFINITY_i;
const POS_COUNT = POS_COUNT_i;
const POS_MAX = POS_MAX_i;
const POS_NATURAL = POS_NATURAL_i;
const POS_WEIGHTS = POS_WEIGHTS_i;
const POS_WEIGHT_SUMS = POS_WEIGHT_SUMS_i;
const rollDev = rollDev_i;
const generateHabits = generateHabits_i;
const profileOf = profileOf_i;
const bestPosition = bestPosition_i;
const computeCa = computeCa_i;
const naturalPositions = naturalPositions_i;
const positionRating = positionRating_i;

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
  weight?: number;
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

/** Adlı oyuncunun üretim ipuçları (`world/packPlayer.ts`): verilirse sapma küçülür, yan özellikler ve yaş profili işler. */
export interface NamedShape {
  /** Güçlü/zayıf yönlerin doğal uzantısı olan özellikler (yarım etki): iyi top kapan kayarak da iyi kapar. */
  softPlus: readonly number[];
  softMinus: readonly number[];
  age: number;
  /** Doğal oynadığı öteki mevkiler (paket kaydından): onların işine yarayan özellik mevki dışı sayılmaz. */
  also: readonly number[];
}

const SHAPE_BODY: readonly boolean[] = ATTR_KEYS.map((k) => (BALANCE.world.namedShape.bodyAttrs as readonly string[]).includes(k));
const SHAPE_MIND: readonly boolean[] = ATTR_KEYS.map((k) => (BALANCE.world.namedShape.mindAttrs as readonly string[]).includes(k));

const SHAPE_BASIC: readonly boolean[] = ATTR_KEYS.map((k) => (BALANCE.world.namedShape.basicAttrs as readonly string[]).includes(k));

const SHAPE_OFF: readonly boolean[] = ATTR_KEYS.map((k) => (BALANCE.world.namedShape.offRoleAttrs as readonly string[]).includes(k));

/** Yaşın profile etkisi (10..200 ölçeği): yaşlı oyuncuda hız ve dayanıklılık iner, akıl ve tecrübe çıkar; gençte tersi. Genel güç değişmez. */
function ageShift(attr: number, age: number, keeper: boolean): number {
  const S = BALANCE.world.namedShape;
  const old = clamp(age - S.oldFrom - (keeper ? S.keeperShift : 0), 0, S.oldSpan);
  const young = clamp(S.youngTo - age, 0, S.youngSpan);
  if (SHAPE_BODY[attr]) return young * S.youngBody - old * S.oldBody;
  if (SHAPE_MIND[attr]) return old * S.oldMind - young * S.youngMind;
  return 0;
}

/** Hedef CA'yı tutacak özellik dizisi üretir. */
export function generateAttrs(
  rng: Rng, pos: number, targetCa: number, plus: readonly number[] = [], minus: readonly number[] = [], named?: NamedShape,
): number[] {
  const W = BALANCE.world;
  const weights = POS_WEIGHTS[pos]!;
  const keeper = pos === P.GK;
  const attrs = new Array<number>(ATTR_COUNT);
  const noise = new Array<number>(ATTR_COUNT).fill(0);
  const spread = named ? BALANCE.world.namedShape.noise : 1;
  const unrelated = (i: number): boolean => {
    const isKeeperAttr = ATTR_GROUP_OF[i] === 'goalkeeping';
    return keeper !== isKeeperAttr && (isKeeperAttr || ATTR_GROUP_OF[i] === 'technical') && weights[i] === 0;
  };
  // Adlı saha oyuncusunun mevkisinde hiç işe yaramayan uzmanlık özelliği (kanatta top kapma, stoperde bitiricilik) bilinen yönü değilse düşüktür.
  const offRole = (i: number): number =>
    named && !keeper && SHAPE_OFF[i] && weights[i] === 0 && !plus.includes(i) && !named.softPlus.includes(i) && !named.also.some((q) => POS_WEIGHTS[q]![i]! > 0)
      ? W.namedShape.offRole : 0;
  // Şema 17'nin 29 özelliği önceki sırayla ve aynı akıştan çekilir; yeniler (şema 18) çatallanmış akıştan, dayandıkları
  // özelliklerin ortalamasına yakın: bir yeni özellik eklemek öteki çekilişleri kaydırmaz.
  for (let i = 0; i < ATTR_COUNT_V17; i++) {
    let v: number;
    if (unrelated(i)) {
      // Saha oyuncusunun kaleci özellikleri ve kalecinin ilgisiz teknik özellikleri düşüktür.
      v = rng.range(10, 45);
    } else {
      noise[i] = rng.normal(0, W.attrNoise) * spread;
      v = targetCa + (weights[i]! / 10 - 0.45) * W.profileSpread + noise[i]! - offRole(i);
    }
    attrs[i] = v;
  }
  // Ayırt edici özellik rastgele sapmayla silinmez: güçlü yönde sapma hep yukarı, zayıf yönde hep aşağı sayılır.
  const push = (from: number, to: number): void => {
    const add = (list: readonly number[], sign: number, boost: number): void => {
      for (const i of list) if (i >= from && i < to) attrs[i] = attrs[i]! - noise[i]! + sign * (Math.abs(noise[i]!) + boost);
    };
    add(plus, 1, named ? W.namedShape.boost : W.traitBoost);
    add(minus, -1, named ? W.namedShape.boost : W.traitBoost);
    if (!named) return;
    const soft = W.namedShape.boost * W.namedShape.soft[from === 0 ? 0 : 1]!;
    add(named.softPlus, 1, soft);
    add(named.softMinus, -1, soft);
    // Bilinen yön yaştan üstündür: hâlâ hızı ya da çalışkanlığıyla anılan yaşlı oyuncunun o özelliği yaş yüzünden inmez (tersi de öyle).
    for (let i = from; i < to; i++) {
      if (unrelated(i)) continue;
      const shift = ageShift(i, named.age, keeper);
      if ((shift < 0 && plus.includes(i)) || (shift > 0 && minus.includes(i))) continue;
      attrs[i] = attrs[i]! + shift;
    }
  };
  // Adlı oyuncuda yönler ve yaş önce dayanak özelliklere işler: yeni özellikler (şema 18) onlardan türediği için payını alır.
  if (named) {
    push(0, ATTR_COUNT_V17);
    // Hız ile hızlanma aynı bacağın işidir: ayrı çekilen iki sapma onları birbirinden koparmaz.
    const mean = (attrs[A.pace]! + attrs[A.acceleration]!) / 2;
    for (const i of [A.pace, A.acceleration]) attrs[i] = attrs[i]! + (mean - attrs[i]!) * W.namedShape.pair;
  }
  const extra = rng.fork('ek-ozellik');
  for (let i = ATTR_COUNT_V17; i < ATTR_COUNT; i++) {
    if (unrelated(i)) {
      attrs[i] = extra.range(10, 45);
      continue;
    }
    noise[i] = extra.normal(0, W.attrNoise * W.childNoise) * spread;
    const parents = ATTR_PARENTS[i]!;
    let mean = 0;
    for (const j of parents) mean += attrs[j]!;
    mean /= parents.length;
    const profile = targetCa + (weights[i]! / 10 - 0.45) * W.profileSpread - offRole(i);
    attrs[i] = mean * W.parentShare + profile * (1 - W.parentShare) + noise[i]!;
  }
  push(named ? ATTR_COUNT_V17 : 0, ATTR_COUNT);
  if (named && !unrelated(A.slidingTackle)) attrs[A.slidingTackle] = attrs[A.slidingTackle]! + (attrs[A.tackling]! - attrs[A.slidingTackle]!) * W.namedShape.pair;
  // Her düzeyin bir temeli vardır: bilinen zayıflığı değilse temel özellik genel güçten `basicGap`tan çok aşağıda kalmaz (fazlası yarıya iner);
  // aşağıdaki hedefe oturtma da onu bu tabanın altına itmez.
  const floor = targetCa - W.namedShape.basicGap;
  const basic = (i: number): boolean => named !== undefined && !keeper && SHAPE_BASIC[i]! && !minus.includes(i);
  if (named) for (let i = 0; i < ATTR_COUNT; i++) if (basic(i) && attrs[i]! < floor) attrs[i] = floor - (floor - attrs[i]!) * 0.5;
  // Ağırlıklı ortalamayı hedefe oturt: farkı ağırlıklı özelliklere ekle (birkaç tur; uçlarda kırpılır).
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < ATTR_COUNT; i++) attrs[i] = clamp(Math.round(attrs[i]!), ATTR_MIN, ATTR_MAX);
    const diff = targetCa - positionRating(attrs, pos);
    if (diff > -0.5 && diff < 0.5) break;
    for (let i = 0; i < ATTR_COUNT; i++) {
      if (weights[i]! <= 0) continue;
      // Adlı oyuncuda fazlalık bilinen güçlü yönden ilk turda yarım alınır, temelin altından hiç alınmaz.
      if (named && diff < 0 && pass === 0 && plus.includes(i)) {
        attrs[i] = attrs[i]! + diff * 0.5;
        continue;
      }
      attrs[i] = diff < 0 && basic(i) ? Math.max(Math.min(attrs[i]!, floor), attrs[i]! + diff) : attrs[i]! + diff;
    }
  }
  for (let i = 0; i < ATTR_COUNT; i++) attrs[i] = clamp(Math.round(attrs[i]!), ATTR_MIN, ATTR_MAX);
  return attrs;
}

/**
 * Özellikleri, oyuncunun görünen geneli hedefe otursun diye ayarlar: en yatkın mevkideki mevki puanı hedefe
 * (±0,3) getirilir; ikinci bir doğal mevki hedefi aşıyorsa o mevkiye daha çok yarayan özellikler indirilir.
 * `locked` özelliklere (pakette ölçülmüş değerler) dokunulmaz. Rastlantı kullanmaz.
 */
export function fitToTarget(attrs: number[], posFam: readonly number[], target: number, locked: readonly boolean[] | null = null): void {
  const free = (i: number): boolean => locked === null || locked[i] !== true;
  for (let pass = 0; pass < 24; pass++) {
    const b = bestPosition(attrs, posFam);
    const wb = POS_WEIGHTS[b]!;
    let diff = target - positionRating(attrs, b);
    if (diff <= -1 || diff >= 1) {
      const step = diff > 0 ? Math.floor(diff) : Math.ceil(diff);
      let moved = false;
      for (let i = 0; i < ATTR_COUNT; i++) {
        if (wb[i]! <= 0 || !free(i)) continue;
        const next = clamp(attrs[i]! + step, ATTR_MIN, ATTR_MAX);
        if (next !== attrs[i]) moved = true;
        attrs[i] = next;
      }
      if (moved) continue;
    }
    // İnce ayar: tek tek özellik adımlarıyla ±0,3 içine.
    for (let guard = 0; guard < 4 * ATTR_COUNT && (diff > 0.3 || diff < -0.3); guard++) {
      const i = guard % ATTR_COUNT;
      if (wb[i]! <= 0 || !free(i)) continue;
      const next = attrs[i]! + (diff > 0 ? 1 : -1);
      if (next < ATTR_MIN || next > ATTR_MAX) continue;
      attrs[i] = next;
      diff = target - positionRating(attrs, b);
    }
    let m = -1;
    let top = target + 0.5;
    for (const p of naturalPositions(posFam)) {
      if (p === b) continue;
      const r = positionRating(attrs, p);
      if (r >= top) {
        top = r;
        m = p;
      }
    }
    if (m < 0) return;
    const wm = POS_WEIGHTS[m]!;
    const cut = Math.max(1, Math.round((top - target) * 2));
    let moved = false;
    for (let i = 0; i < ATTR_COUNT; i++) {
      if (!free(i) || wm[i]! / POS_WEIGHT_SUMS[m]! <= wb[i]! / POS_WEIGHT_SUMS[b]!) continue;
      const next = clamp(attrs[i]! - cut, ATTR_MIN, ATTR_MAX);
      if (next !== attrs[i]) moved = true;
      attrs[i] = next;
    }
    if (!moved) return;
  }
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

/** Hazır parçalardan oyuncu kaydı: kimlik, doğum günü, beden ve özellikler verilir; kalan alanlar başlangıç değerini alır. */
export interface PlayerParts {
  id: number;
  first: string;
  last: string;
  nation: number;
  birth: Day;
  foot: 0 | 1 | 2;
  height: number;
  weight: number;
  attrs: number[];
  pos: number[];
  hidden: number[];
  /** Hedef potansiyel (yetenekten küçükse yeteneğe çekilir). */
  pa: number;
  today: Day;
}

export function assemblePlayer(parts: PlayerParts): Player {
  const ca = computeCa(parts.attrs, parts.pos);
  return {
    id: parts.id,
    first: parts.first,
    last: parts.last,
    nation: parts.nation,
    birth: parts.birth,
    foot: parts.foot,
    height: parts.height,
    weight: parts.weight,
    attrs: parts.attrs,
    pos: parts.pos,
    hidden: parts.hidden,
    ca,
    pa: clamp(Math.max(parts.pa, ca), 1, 200),
    cond: 100,
    sharp: 70,
    played: 0,
    away: 0,
    back: 0,
    ill: 0,
    morale: 60,
    form: [],
    injury: null,
    susp: [0, 0, 0],
    yellowAcc: [0, 0, 0],
    suspRed: [0, 0, 0],
    clubId: null,
    contract: null,
    joined: parts.today,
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
    seasonAvail: null,
    deals: [],
    data: null,
    habits: [],
    habitTrain: null,
  };
}

/** Mevkiye göre boy aralığı (cm). */
export function heightRange(pos: number): readonly [number, number] {
  return HEIGHT[pos]!;
}

/**
 * Boydan kilo (kg): futbolcu ortalaması boy − 105 çevresinde (beden kitle indeksi ≈ 23), kaleci ve stoper biraz
 * ağır. Akış çağıranın verdiği (çatallanmış) akıştır: öteki çekilişleri kaydırmaz.
 */
export function rollWeight(rng: Rng, height: number, pos: number): number {
  const heavy = pos === P.GK || pos === P.DC ? 1.5 : 0;
  return clamp(Math.round(height - 105 + heavy + rng.normal(0, 3.5)), 52, 110);
}

/** Mevkiye göre sol ayaklı olma olasılığı. */
export function leftFootChance(pos: number): number {
  return LEFT_SIDED.has(pos) ? 0.62 : 0.14;
}

/**
 * Gizli özellikler (1..20). Şema 17'nin sekizi önceki gibi akıştan; kişilik özellikleri (şema 18) çatallanmış
 * akıştan, ilgili eski özelliğe hafif bağlı: uyum profesyonellikle, yedek kalmaya tolerans hırsın tersiyle, para
 * önceliği sadakatin tersiyle, sportmenlik mizaçla birlikte yükselir.
 */
export function generateHidden(rng: Rng): number[] {
  const hidden = new Array<number>(HIDDEN_COUNT);
  for (let i = 0; i < HIDDEN_COUNT_V17; i++) hidden[i] = clamp(Math.round(rng.normal(11, 3.6)), 1, 20);
  const more = rng.fork('kisilik');
  const around = (shift: number) => clamp(Math.round(more.normal(11, 3.4) + shift), 1, 20);
  hidden[H.sportsmanship] = around((hidden[H.temperament]! - 11) * 0.3);
  hidden[H.adaptability] = around((hidden[H.versatility]! - 11) * 0.2);
  hidden[H.media] = around(0);
  hidden[H.harmony] = around((hidden[H.professionalism]! - 11) * 0.25);
  hidden[H.benchTolerance] = around(-(hidden[H.ambition]! - 11) * 0.35);
  hidden[H.moneyFocus] = around(-(hidden[H.loyalty]! - 11) * 0.3 - 1);
  return hidden;
}

export function createPlayer(rng: Rng, spec: PlayerSpec): Player {
  const hidden = generateHidden(rng);
  const attrs = generateAttrs(rng, spec.pos, clamp(spec.ca, 15, 195), spec.plus, spec.minus);
  const pos = generatePositions(rng, spec.pos, hidden[7]!);
  for (const alt of spec.alt ?? []) if (alt !== spec.pos) pos[alt] = Math.max(pos[alt]!, POS_NATURAL);
  const today = toYmd(spec.today);
  // Doğum günü yıl içine yayılır; yaş bugün itibarıyla `spec.age` olur.
  const birthMonth = rng.int(1, 12);
  const birthDom = rng.int(1, 28);
  const hadBirthday = birthMonth < today.month || (birthMonth === today.month && birthDom <= today.day);
  const birth = fromYmd(today.year - spec.age - (hadBirthday ? 0 : 1), birthMonth, birthDom);
  const [hMin, hMax] = HEIGHT[spec.pos]!;
  const footRoll = rng.float();
  const rolledHeight = rng.int(hMin, hMax);
  const leftChance = leftFootChance(spec.pos);
  const player = assemblePlayer({
    id: spec.id, first: spec.first, last: spec.last, nation: spec.nation, birth,
    foot: spec.foot ?? (footRoll < 0.07 ? 2 : footRoll < 0.07 + leftChance ? 1 : 0),
    height: spec.height ?? rolledHeight, weight: 0, attrs, pos, hidden, pa: spec.pa, today: spec.today,
  });
  // Kilo çatallanmış akıştan (şema 18): üretimin öteki çekilişlerini kaydırmaz.
  player.weight = spec.weight ?? rollWeight(rng.fork('kilo'), player.height, spec.pos);
  // Alışkanlıklar çatallanmış akıştan: üretimin öteki çekilişlerini kaydırmaz.
  player.habits = generateHabits(rng.fork('aliskanlik'), profileOf(player));
  // Gizli gelişim profili (V8) çatallanmış akıştan: üretimin öteki çekilişlerini kaydırmaz.
  player.dev = rollDev(rng.fork('gelisim'));
  return player;
}
