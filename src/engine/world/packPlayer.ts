/**
 * Paketteki adlı oyuncunun üretimi. Adlı oyuncunun kimliği, doğum günü, mevkisi, ayağı, boyu, özellikleri,
 * gizli özellikleri, sözleşme süresi ve ücret payı kariyer tohumundan DEĞİL, tahmin üretim sürümünden (`PACK_GEN`)
 * ve oyuncunun kalıcı kimliğinden türeyen akışlardan gelir: aynı paketle açılan her kariyerde aynıdır; kulübe,
 * kadro sırasına, ülkelerin yüklenme sırasına ve etkin lig seçimine bağlı değildir. Kariyer tohumu yalnızca
 * maçları, sonraki gelişimi ve kurgusal (üretilen) oyuncuları çeşitlendirir.
 *
 * Pakette olmayan her alan burada BİR KEZ üretilen tahmindir. Tahmin yöntemi değişirse `PACK_GEN` artırılır;
 * kariyer, başladığı üretim sürümünü `meta.data.gen` alanında taşır.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { ageOn, daysInMonth, fromYmd, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { PACK_POSITIONS, type PackLine, type PackSquadPlayer } from '../datapack/schema';
import { A, ATTR_COUNT, ATTR_KEYS, ATTR_MAX, ATTR_MIN, P, POS_NATURAL } from '../model/attrs';
import type { Player } from '../model/state';
import { assemblePlayer, fitToTarget, generateAttrs, generateHidden, generatePositions, heightRange, leftFootChance, rollWeight } from '../player/generate';
import { rollDev } from '../player/devProfile';
import { generateHabits, profileOf } from '../player/habits';
import { ovrToCa } from '../player/scale';
import { profileMark } from './packData';
import { STAT_MEASURED, statAttrs } from './statAttrs';
import { posGroup, pulledValue, refSeasonFor, statEvidence } from '../datapack/statMethods';
import { onlyCountLines, packSeasons } from '../datapack/seasonStats';
import { priorRecordOf } from '../player/priorRecord';
import { citedAttrs, packCited } from '../datapack/citedTraits';

/**
 * Adlı oyuncuların tahminî alanlarının üretim sürümü. Tahmin yöntemi değiştiğinde artırılır.
 * 2 (V3): 54 özellik (şema 18), alışkanlık ve kilo tahmini.
 */
export const PACK_GEN = 2;

/** Tahmin akışlarının kökü: kariyer tohumu yerine kullanılır. */
export function packSeed(): string {
  return `paket:${PACK_GEN}`;
}

/** Oyuncunun bir alan grubu için kalıcı akışı (her grup ayrı akış: birine veri gelmesi ötekileri kaydırmaz). */
function stream(key: string, part: string): Rng {
  return deriveRng(packSeed(), 'oyuncu', key, part);
}

/** Paketteki güçlü/zayıf yön sözcüklerinin karşılık geldiği özellikler. */
const TRAIT_ATTRS: Readonly<Record<string, readonly number[]>> = {
  pace: [A.pace, A.acceleration], finishing: [A.finishing, A.composure], longshots: [A.longShots], passing: [A.passing],
  crossing: [A.crossing], dribbling: [A.dribbling, A.agility], technique: [A.firstTouch], tackling: [A.tackling, A.marking],
  heading: [A.heading, A.jumping], setpieces: [A.setPieces], vision: [A.vision, A.decisions], workrate: [A.workRate, A.stamina],
  strength: [A.strength], positioning: [A.positioning], aggression: [A.aggression], reflexes: [A.reflexes],
  handling: [A.handling], oneonones: [A.oneOnOnes], aerial: [A.aerial], distribution: [A.distribution],
};

export function traitAttrs(words: readonly string[] | undefined): number[] {
  const out: number[] = [];
  for (const word of words ?? []) for (const attr of TRAIT_ATTRS[word] ?? []) if (!out.includes(attr)) out.push(attr);
  return out;
}

/**
 * Üretimin özellik ipuçları (V4.1 V3): önce kaynakta yazılı yönler (`ct`, `datapack/citedTraits.ts`), sonra paketin
 * güçlü/zayıf listeleri (`plus`/`minus`). Liste sözcüğünün özelliklerinden biri kaynakta ters yönde yazılıysa sözcük
 * bütünüyle atılır (kaynaklı yön geçerlidir); bir özellik iki yönde birden bulunmaz.
 */
export function hintAttrs(entry: PackSquadPlayer): { plus: number[]; minus: number[] } {
  const cited = citedAttrs(packCited(entry), entry.pos === 'G');
  const plus = cited.plus.slice();
  const minus = cited.minus.slice();
  // Kaynaklı yönü olmayan oyuncuda sonuç `traitAttrs(plus)`, `traitAttrs(minus)` ile birebir aynıdır.
  const add = (words: readonly string[] | undefined, into: number[], against: readonly number[]): void => {
    for (const word of words ?? []) {
      const attrs = TRAIT_ATTRS[word] ?? [];
      if (attrs.some((a) => against.includes(a))) continue;
      for (const a of attrs) if (!into.includes(a)) into.push(a);
    }
  };
  add(entry.plus, plus, cited.minus);
  add(entry.minus, minus, cited.plus);
  return { plus, minus };
}

/** Mevkisi verilmemiş adın hattına göre olası asıl mevkileri (seçim oyuncunun kendi akışından yapılır). */
const LINE_POSITIONS: Readonly<Record<PackLine, readonly number[]>> = {
  G: [P.GK],
  D: [P.DC, P.DC, P.DC, P.DL, P.DR],
  M: [P.MC, P.MC, P.MC, P.DM, P.ML, P.MR],
  F: [P.ST, P.ST, P.ST, P.AML, P.AMR, P.AMC],
};

/** Adlı oyuncunun asıl mevkisi: pakette verilmişse o, verilmemişse hattından kalıcı bir seçim. Kulübe bağlı değildir. */
export function namedPosition(entry: PackSquadPlayer, key: string): number {
  if (entry.p !== undefined) return PACK_POSITIONS.indexOf(entry.p);
  return stream(key, 'asil-mevki').pick(LINE_POSITIONS[entry.pos]);
}

/**
 * Adlı oyuncunun doğum günü. Yıl paketten gelir (yoksa başlangıç yılına göre bir kez üretilir); ay ve gün pakette
 * yoksa yıl içinde kalıcı bir gün seçilir (tahmin). Yaş her zaman bu tarihten ve bugünden hesaplanır.
 */
export function namedBirth(entry: PackSquadPlayer, key: string, startYear: number): Day {
  const rng = stream(key, 'dogum');
  const month = rng.int(1, 12);
  const dom = rng.int(1, 28);
  const guessAge = clamp(Math.round(rng.normal(26, 4)), 17, 36);
  const year = clamp(entry.born ?? startYear - guessAge, startYear - 45, startYear - 15);
  if (entry.bd !== undefined) {
    const m = Number(entry.bd.slice(0, 2));
    // 29 Şubat: yıl sınıra çekildiyse ve artık değilse 28 Şubat.
    return fromYmd(year, m, Math.min(Number(entry.bd.slice(3, 5)), daysInMonth(year, m)));
  }
  return fromYmd(year, month, dom);
}

export interface NamedSpec {
  id: number;
  /** Oyuncunun uyruğu (paket ülke indeksi). */
  nation: number;
  today: Day;
  startYear: number;
  /**
   * Pakette güç verilmemişse kullanılacak düzey (kulübün paketteki kadrosundan türeyen, tohumdan bağımsız değer).
   * Güç verilmişse kullanılmaz.
   */
  levelCa: number;
}

export interface NamedPlayer {
  player: Player;
  /** Sözleşmenin kalan yılı ve ücret beklentisindeki kişisel pay (ikisi de oyuncunun kendi akışından). */
  years: number;
  wageNoise: number;
}

/** Paket kaydından oyuncu üretir. Aynı kayıt + aynı kimlik + aynı başlangıç günü = aynı oyuncu (id dışında). */
export function createNamedPlayer(entry: PackSquadPlayer, key: string, spec: NamedSpec): NamedPlayer {
  const W = BALANCE.world;
  const pos = namedPosition(entry, key);
  const birth = namedBirth(entry, key, spec.startYear);
  const age = ageOn(birth, spec.today);

  const level = stream(key, 'duzey');
  const levelNoise = level.normal(0, W.tierSpread[1]!);
  const youngGrowth = level.range(1.5, 6);
  const extraGrowth = level.range(0, 8);
  const lateGrowth = level.range(0, 5);
  let target: number;
  let growth: number;
  if (entry.ovr !== undefined) {
    // Paket gücü ortak ölçekle doğrudan yeteneğe çevrilir: lig ve kulüp dönüşüme girmez.
    target = Math.round(ovrToCa(entry.ovr));
    growth = entry.pot !== undefined ? Math.max(0, Math.round(ovrToCa(entry.pot)) - target) : age <= 23 ? (24 - age) * youngGrowth + extraGrowth : age <= 26 ? lateGrowth : 0;
  } else {
    const peak = spec.levelCa + levelNoise;
    target = Math.round(age >= 32 ? peak - (age - 31) * 1.5 : age <= 20 ? peak - (21 - age) * 1.5 : peak);
    growth = age <= 23 ? (24 - age) * youngGrowth + extraGrowth : age <= 26 ? lateGrowth : 0;
  }
  target = clamp(target, 15, 195);

  const hidden = generateHidden(stream(key, 'gizli'));

  const hints = hintAttrs(entry);
  const attrs = generateAttrs(stream(key, 'ozellik'), pos, target, hints.plus, hints.minus);
  // Pakette ölçülmüş özellik aynen alınır; genel hedef yalnızca ölçülmemiş (tahminî) özelliklerle tutturulur.
  // İstatistikten çıkan değer profil tahminini güveni kadar çeker; yeterli dakikası olan ölçüm sayılır.
  let locked: boolean[] | null = null;
  // Kısa yol (sonuç aynıdır): yalnız maç/gol satırı olan ve hücum grubunda olmayan oyuncuda hiçbir ölçüt kullanılamaz
  // (`statFamilies`); satır açılmaz.
  const idle = onlyCountLines(entry) && !(BALANCE.statEvidence.countsOnlyGroups as readonly number[]).includes(posGroup(pos));
  const seasons = idle ? [] : packSeasons(entry);
  if (idle || seasons.length > 0) {
    // Sezon kayıtları (V4.1): aile yöntemleri. Öncül profil tahminidir; sonuç öncülden ham tahmine güveni kadar, en çok
    // kanıtın izin verdiği sınır kadar gider (V1b). Yakınlık başlangıçtan önceki son tamamlanmış sezondan ölçülür.
    locked = new Array<boolean>(ATTR_COUNT).fill(false);
    for (const ev of idle ? [] : statEvidence(seasons, pos, refSeasonFor(spec.startYear))) {
      attrs[ev.attr] = pulledValue(attrs[ev.attr]!, ev);
      if (ev.computed) locked[ev.attr] = true;
    }
  } else if (entry.stats) {
    locked = new Array<boolean>(ATTR_COUNT).fill(false);
    for (const est of statAttrs(entry.stats, pos)) {
      attrs[est.attr] = clamp(Math.round(attrs[est.attr]! + est.weight * (est.value - attrs[est.attr]!)), ATTR_MIN, ATTR_MAX);
      if (est.weight >= STAT_MEASURED) locked[est.attr] = true;
    }
  }
  if (entry.attrs) {
    locked ??= new Array<boolean>(ATTR_COUNT).fill(false);
    for (let i = 0; i < ATTR_COUNT; i++) {
      const measured = entry.attrs[ATTR_KEYS[i]!];
      if (measured === undefined) continue;
      attrs[i] = clamp(measured * 10, ATTR_MIN, ATTR_MAX);
      locked[i] = true;
    }
  }
  const posFam = generatePositions(stream(key, 'mevki'), pos, hidden[7]!);
  for (const code of entry.alt ?? []) {
    const alt = PACK_POSITIONS.indexOf(code);
    if (alt >= 0 && alt !== pos) posFam[alt] = Math.max(posFam[alt]!, POS_NATURAL);
  }
  fitToTarget(attrs, posFam, target, locked);

  const body = stream(key, 'beden');
  const footRoll = body.float();
  const [hMin, hMax] = heightRange(pos);
  const rolledHeight = body.int(hMin, hMax);
  const leftChance = leftFootChance(pos);
  const foot: 0 | 1 | 2 = entry.foot !== undefined ? (entry.foot === 'L' ? 1 : entry.foot === 'B' ? 2 : 0) : footRoll < 0.07 ? 2 : footRoll < 0.07 + leftChance ? 1 : 0;

  const player = assemblePlayer({
    id: spec.id, first: entry.first, last: entry.last, nation: spec.nation, birth, foot, height: entry.h ?? rolledHeight, weight: 0,
    attrs, pos: posFam, hidden, pa: target + growth, today: spec.today,
  });

  player.weight = entry.w ?? rollWeight(stream(key, 'kilo'), player.height, pos);
  // V8: paketteki geçmiş sezon satırları (son üç sezon) piyasa değerinin süre güveni için oyuncuya yazılır; satırı olmayan sezon bilinmiyor sayılır.
  const rec = priorRecordOf(entry, spec.startYear);
  if (rec) player.rec = rec;

  // Alışkanlıklar: pakette profil varsa (ya da yeterli dakikalı istatistikten arketip çıkıyorsa) aynen o; her kariyerde
  // aynıdır ve kota doldurulmaz. Yoksa özellik, mevki, ayak, boy ve kişilikten tahmin (kendi akışından).
  const mark = profileMark(entry);
  player.habits = mark ? mark.habits.slice() : generateHabits(stream(key, 'aliskanlik'), profileOf(player));
  // Gizli gelişim profili (V8): kendi akışından (kayıt + kimlik aynıysa oyuncu aynıdır).
  player.dev = rollDev(stream(key, 'gelisim'));

  const deal = stream(key, 'sozlesme');
  const years = age >= 32 ? deal.int(1, 2) : age <= 21 ? deal.int(2, 4) : deal.int(1, 4);
  const wageNoise = deal.range(0.9, 1.15);
  return { player, years, wageNoise };
}
