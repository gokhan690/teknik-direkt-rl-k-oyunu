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
import type { LayerBirth, LayerBody } from '../datapack/localCalibration';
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
import { leagueApps } from './regulars';

/**
 * Adlı oyuncuların tahminî alanlarının üretim sürümü. Tahmin yöntemi değiştiğinde artırılır.
 * 2 (V3): 54 özellik (şema 18), alışkanlık ve kilo tahmini.
 * 3: özellik profili (`NamedShape`): yönlerin uzantısı, yaş profili, küçük rastgele sapma. Akışların kökü 2'de kalır: mevki, sözleşme,
 *    gizli özellikler ve gelişim profili değişmez, yalnız özellik dağılımı değişir.
 */
export const PACK_GEN = 3;
const STREAM_GEN = 2;

/** Tahmin akışlarının kökü: kariyer tohumu yerine kullanılır. */
export function packSeed(): string {
  return `paket:${STREAM_GEN}`;
}

/** Oyuncunun bir alan grubu için kalıcı akışı (her grup ayrı akış: birine veri gelmesi ötekileri kaydırmaz). */
export function stream(key: string, part: string): Rng {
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

/**
 * Güçlü ya da zayıf bir özelliğin doğal uzantıları (yarım etki, `NamedShape.softPlus/softMinus`). Asıl özellikten türer, yani hem listedeki
 * sözcükler hem kaynakta yazılı yönler için aynıdır. Yeni özellik iddiası değil, tutarlılık: iyi top kapan kayarak da kapar.
 */
const EXTENSIONS: Readonly<Partial<Record<number, readonly number[]>>> = {
  [A.finishing]: [A.shotPower, A.penalties, A.offTheBall], [A.longShots]: [A.shotPower], [A.passing]: [A.longPassing, A.throughBalls, A.vision],
  [A.crossing]: [A.corners], [A.dribbling]: [A.ballControl, A.flair, A.technique, A.balance], [A.firstTouch]: [A.ballControl, A.technique],
  [A.technique]: [A.ballControl, A.firstTouch], [A.tackling]: [A.slidingTackle, A.anticipation], [A.marking]: [A.concentration],
  [A.heading]: [A.jumping], [A.setPieces]: [A.corners, A.penalties], [A.vision]: [A.throughBalls, A.longPassing],
  [A.workRate]: [A.teamwork, A.determination], [A.stamina]: [A.naturalFitness], [A.strength]: [A.physicality, A.balance],
  [A.positioning]: [A.anticipation, A.concentration, A.discipline], [A.aggression]: [A.bravery, A.physicality],
  [A.reflexes]: [A.penaltySaving], [A.oneOnOnes]: [A.rushingOut], [A.aerial]: [A.commandCrosses], [A.handling]: [A.commandCrosses],
  [A.pace]: [A.acceleration], [A.acceleration]: [A.pace], [A.distribution]: [A.footwork], [A.gkPositioning]: [A.positioning],
};

/** `list` özelliklerinin uzantıları; asıl listelerdeki (iki yön) özellikler alınmaz. */
function extensions(list: readonly number[], hints: { plus: readonly number[]; minus: readonly number[] }): number[] {
  const out: number[] = [];
  for (const a of list) for (const b of EXTENSIONS[a] ?? []) if (!hints.plus.includes(b) && !hints.minus.includes(b) && !out.includes(b)) out.push(b);
  return out;
}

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

/** Katmandaki mevki kaydı oyuncuya uygulanabilir mi: kaleci ile saha oyuncusu birbirine çevrilmez. */
function placeFits(entry: PackSquadPlayer, place: readonly number[] | undefined): place is readonly number[] {
  return place !== undefined && (entry.pos === 'G') === (place[0] === P.GK);
}

/**
 * Adlı oyuncunun asıl mevkisi: yerel katmanda kaydı varsa o (`place`, `LocalCalibration.places`), yoksa pakette verilen, o da yoksa hattından
 * kalıcı bir seçim. Kulübe bağlı değildir.
 */
export function namedPosition(entry: PackSquadPlayer, key: string, place?: readonly number[]): number {
  if (placeFits(entry, place)) return place[0]!;
  if (entry.p !== undefined) return PACK_POSITIONS.indexOf(entry.p);
  return stream(key, 'asil-mevki').pick(LINE_POSITIONS[entry.pos]);
}

/**
 * Adlı oyuncunun doğum günü. Yıl paketten gelir (yoksa başlangıç yılına göre bir kez üretilir); ay ve gün pakette yoksa yıl içinde
 * kalıcı bir gün seçilir (tahmin). Yaş her zaman bu tarihten ve bugünden hesaplanır.
 * `layer`: yerel katmandaki doğum tarihi; pakette TAM tarih yoksa kullanılır (pakette yalnız yıl varsa yılın da yerine geçer). Sonradan
 * doğrulanan tarih (`LayerBirth.late`) paketteki tam tarihin de yerine geçer. null: güncel kadro katmanı var ama oyuncunun tarihi bilinmiyor
 * (`BALANCE.world.guessAge`); verilmezse paketin ilk tahmini (`firstGuessAge`).
 */
export function namedBirth(entry: PackSquadPlayer, key: string, startYear: number, layer?: LayerBirth | null): Day {
  const known = layer?.late === true || entry.born === undefined || entry.bd === undefined ? layer : undefined;
  return birthDay(key, startYear, known?.born ?? entry.born, known?.bd ?? entry.bd, layer === undefined ? BALANCE.world.firstGuessAge : BALANCE.world.guessAge);
}

/**
 * Potansiyelin hesaplandığı doğum günü. Sonradan bulunan tarih (`LayerBirth.late`) ve yaş tahmininin değişmesi yalnız yaşı düzeltir:
 * oyuncunun potansiyeli, yaşı öğrenildi diye kendiliğinden yükselmez ya da düşmez (`BALANCE.world.firstGuessAge`).
 */
function potentialBirth(entry: PackSquadPlayer, key: string, startYear: number, layer?: LayerBirth | null): Day {
  const known = entry.born === undefined ? firstBirth(layer) : undefined;
  return birthDay(key, startYear, known?.born ?? entry.born, known?.bd ?? entry.bd, BALANCE.world.firstGuessAge);
}

/** Katmanın potansiyel için geçerli (ilk) doğum tarihi; yalnız sonradan bulunmuşsa yok. */
function firstBirth(layer: LayerBirth | null | undefined): { born: number; bd: string } | undefined {
  return (layer?.late === true ? layer.first : layer) ?? undefined;
}

/** Yılı `guess` dağılımından, günü yıl içinden seçer; bilinen yıl ve gün seçimin yerine geçer. Seçim oyuncunun kendi akışındandır. */
function birthDay(key: string, startYear: number, born: number | undefined, bd: string | undefined, guess: { mean: number; sd: number; min: number; max: number }): Day {
  const rng = stream(key, 'dogum');
  const month = rng.int(1, 12);
  const dom = rng.int(1, 28);
  const guessAge = clamp(Math.round(rng.normal(guess.mean, guess.sd)), guess.min, guess.max);
  const year = clamp(born ?? startYear - guessAge, startYear - 45, startYear - 15);
  if (bd !== undefined) {
    const m = Number(bd.slice(0, 2));
    // 29 Şubat: yıl sınıra çekildiyse ve artık değilse 28 Şubat.
    return fromYmd(year, m, Math.min(Number(bd.slice(3, 5)), daysInMonth(year, m)));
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
  /** Yerel katmandaki doğum tarihi; null ve verilmemiş hâli `namedBirth`te. */
  birth?: LayerBirth | null | undefined;
  /** Yerel katmandaki mevkiler (varsa): asıl mevki ve yan mevkiler; paketteki `p` ve `alt` yerine geçer. */
  place?: readonly number[] | undefined;
  /** Yerel katmandaki ayak ve boy (varsa): ayak paketteki bilginin yerine geçer, boy yalnız pakette yoksa kullanılır. */
  body?: LayerBody | undefined;
  /** Gücü kişisel kanıta dayanmayan oyuncunun (`clubRoleEstimate` ya da `idleEstimate`) başlangıç yeteneğinin tavanı; verilmezse tavan yok. */
  capCa?: number | undefined;
}

/** Yalnız kulüp ve rol dayanaklı güç tahmini: oyuncunun kendisine ait hiçbir kanıt (yaş, maç, milli takım) yoktur. */
export function clubRoleEstimate(entry: PackSquadPlayer): boolean {
  return entry.est !== undefined && entry.est.by.length > 0 && entry.est.by.every((b) => b === 'club' || b === 'role');
}

/**
 * Paket gücü TAHMİN olan ve kayıtlarına göre uzun süredir oynamayan oyuncu: ya son üç sezonunun üçü de biliniyor ve son iki sezonla sürmekte
 * olan sezonda toplam en çok `idleApps` maçı var, ya da son sezonla sürmekte olan sezonun ikisi de biliniyor ve toplam en çok `idleRecent` maçı var.
 * Satırı eksik oyuncu bu kurala GİRMEZ; genç oyuncu (`idleMinAge` altı) ve gücü tahmin olmayan kayıt da girmez.
 */
export function idleEstimate(entry: PackSquadPlayer, startYear: number, age: number): boolean {
  const W = BALANCE.world;
  if (entry.est === undefined || age < W.idleMinAge) return false;
  const last = leagueApps(entry, startYear - 1);
  if (last === null) return false;
  const now = leagueApps(entry, startYear);
  if (now !== null && last + now <= W.idleRecent) return true;
  const before = leagueApps(entry, startYear - 2);
  return before !== null && leagueApps(entry, startYear - 3) !== null && before + last + (now ?? 0) <= W.idleApps;
}

export interface NamedPlayer {
  player: Player;
  /** Sözleşmenin kalan yılı ve ücret beklentisindeki kişisel pay (ikisi de oyuncunun kendi akışından). */
  years: number;
  wageNoise: number;
}

/**
 * Paket gücü verilmiş oyuncunun başlangıç yeteneği. `level`: ortak ölçekle paket gücü; kulüp + rol tahmini yaşı görmediğinden (kulübün yedeği
 * düzeyi, kabaca 20 yaş) yaşı bilinen daha genç oyuncuda yılı bilinen yaşıtlarının kulüp düzeyine göre ortanca farkı düşülür
 * (`youngEstimateCut`: ≤16, 17, 18, 19 yaş). `start`: kişisel kanıtı olmayan ya da uzun süredir oynamayan tahminde `capCa` tavanı uygulanmış
 * hâli. Kimse yükselmez.
 */
export function packStartCa(entry: PackSquadPlayer, ovr: number, age: number, startYear: number, birthKnown: boolean, capCa?: number): { level: number; start: number } {
  const estimate = clubRoleEstimate(entry);
  const cut = age <= 19 && birthKnown && estimate ? BALANCE.world.youngEstimateCut[Math.max(0, age - 16)]! : 0;
  const level = clamp(Math.round(ovrToCa(ovr)) - cut, 15, 195);
  const capped = capCa !== undefined && level > capCa && (estimate || idleEstimate(entry, startYear, age));
  return { level, start: capped ? Math.max(15, Math.round(capCa)) : level };
}

/** Paket kaydından oyuncu üretir. Aynı kayıt + aynı kimlik + aynı başlangıç günü = aynı oyuncu (id dışında). */
export function createNamedPlayer(entry: PackSquadPlayer, key: string, spec: NamedSpec): NamedPlayer {
  const W = BALANCE.world;
  const pos = namedPosition(entry, key, spec.place);
  const alts = placeFits(entry, spec.place) ? spec.place.slice(1) : (entry.alt ?? []).map((c) => PACK_POSITIONS.indexOf(c)).filter((q) => q >= 0);
  const birth = namedBirth(entry, key, spec.startYear, spec.birth);
  const age = ageOn(birth, spec.today);

  const level = stream(key, 'duzey');
  const levelNoise = level.normal(0, W.tierSpread[1]!);
  const youngGrowth = level.range(1.5, 6);
  const extraGrowth = level.range(0, 8);
  const lateGrowth = level.range(0, 5);
  /** `at` yaşındaki oyuncunun başlangıç gücü ve potansiyeli. Potansiyel tavandan ÖNCEKİ düzeyden gelir: tavan yalnız gücü indirir. */
  const planAt = (at: number, birthKnown: boolean): { start: number; pa: number } => {
    const growth = at <= 23 ? (24 - at) * youngGrowth + extraGrowth : at <= 26 ? lateGrowth : 0;
    if (entry.ovr !== undefined) {
      // Paket gücü ortak ölçekle doğrudan yeteneğe çevrilir: lig ve kulüp dönüşüme girmez.
      const made = packStartCa(entry, entry.ovr, at, spec.startYear, birthKnown, spec.capCa);
      return { start: made.start, pa: made.level + (entry.pot !== undefined ? Math.max(0, Math.round(ovrToCa(entry.pot)) - made.level) : growth) };
    }
    const peak = spec.levelCa + levelNoise;
    const level = clamp(Math.round(at >= 32 ? peak - (at - 31) * 1.5 : at <= 20 ? peak - (21 - at) * 1.5 : peak), 15, 195);
    return { start: level, pa: level + growth };
  };
  const target = planAt(age, entry.born !== undefined || !!spec.birth).start;
  const paAge = ageOn(potentialBirth(entry, key, spec.startYear, spec.birth), spec.today);
  const pa = Math.max(target, planAt(paAge, entry.born !== undefined || firstBirth(spec.birth) !== undefined).pa);

  const hidden = generateHidden(stream(key, 'gizli'));

  const hints = hintAttrs(entry);
  // Bir uzantı iki yönden birden geliyorsa (ör. güçlü pas, zayıf görüş) hiçbiri işlemez.
  const up = extensions(hints.plus, hints);
  const down = extensions(hints.minus, hints);
  const shape = { softPlus: up.filter((a) => !down.includes(a)), softMinus: down.filter((a) => !up.includes(a)), age, also: alts };
  const attrs = generateAttrs(stream(key, 'ozellik'), pos, target, hints.plus, hints.minus, shape);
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
  for (const alt of alts) if (alt !== pos) posFam[alt] = Math.max(posFam[alt]!, POS_NATURAL);
  fitToTarget(attrs, posFam, target, locked);

  const body = stream(key, 'beden');
  const footRoll = body.float();
  const [hMin, hMax] = heightRange(pos);
  const rolledHeight = body.int(hMin, hMax);
  const leftChance = leftFootChance(pos);
  const packFoot: 0 | 1 | 2 | undefined = entry.foot === undefined ? undefined : entry.foot === 'L' ? 1 : entry.foot === 'B' ? 2 : 0;
  const foot: 0 | 1 | 2 = spec.body?.foot ?? packFoot ?? (footRoll < 0.07 ? 2 : footRoll < 0.07 + leftChance ? 1 : 0);

  const player = assemblePlayer({
    id: spec.id, first: entry.first, last: entry.last, nation: spec.nation, birth, foot, height: entry.h ?? spec.body?.height ?? rolledHeight, weight: 0,
    attrs, pos: posFam, hidden, pa, today: spec.today,
  });

  // Milli takım geçmişi (A milli maç ve gol) paketten gelir; yoksa 0'dan başlar.
  if (entry.intl) {
    player.caps = entry.intl.a;
    player.intGoals = entry.intl.g;
  }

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
