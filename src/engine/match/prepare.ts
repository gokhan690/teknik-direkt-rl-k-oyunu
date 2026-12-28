/**
 * Maç hazırlığı: her takım için bölge güç haritası ve oyuncu başına bileşik beceriler.
 *
 * Saha, hücum eden takımın bakışıyla 3 koridor × 6 dilimdir (dilim 0 kendi ceza sahası, 5 rakip ceza
 * sahası). Diziliş, rol, görev ve takım talimatları her oyuncuya hücumda ve savunmada birer konum verir;
 * oyuncunun bir bölgedeki varlığı o bölgeye uzaklığıyla azalır.
 *
 * Buradaki her şey maç durumundan türetilir ve durumda saklanmaz. Kondisyon yalnızca 5 dakikalık
 * dilimlerde değiştiği ve her değişiklikte harita yeniden kurulduğu için, harita her an durumun saf
 * bir fonksiyonudur: yarıda kaydedilip yüklenen maç aynı haritayla devam eder.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import { familiarity as familiarity_i, ratingAt as ratingAt_i } from '../player/rating';
import { ROLES as ROLES_i } from '../tactics/roles';
import { pressFreshness as pressFreshness_i, slotShape as slotShape_i, type SlotShape } from '../tactics/shape';
import { HB as HB_i } from '../model/habits';
import { habitKey as habitKey_i, habitMods as habitMods_i, has as has_i, type HabitMods } from './habits';
import { aggLead as aggLead_i } from './lead';
import { SK as SK_i, SK_COUNT as SK_COUNT_i } from './skills';
import { markStintsDirty as markStintsDirty_i } from './stints';
import { shadowsOf as shadowsOf_i, type Shadow } from './watch';
import type { Tactic, TacticSlot } from '../model/state';
import type { MatchState } from './types';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const familiarity = familiarity_i;
const ratingAt = ratingAt_i;
const ROLES = ROLES_i;
const pressFreshness = pressFreshness_i;
const slotShape = slotShape_i;
const HB = HB_i;
const habitKey = habitKey_i;
const habitMods = habitMods_i;
const has = has_i;
const aggLead = aggLead_i;
const SK = SK_i;
const SK_COUNT = SK_COUNT_i;
const markStintsDirty = markStintsDirty_i;
const shadowsOf = shadowsOf_i;
const NO_SHADOW: readonly Shadow[] = [];

export const ZONES = 18;
/** Top kazanan rolü (bkz. tactics/roles.ts): merkez orta sahaya baskıda yarım pay ekler. */
const HARASS_ROLE = 8;
export const SLOTS = 11;

export { SK, SK_COUNT };

/** Mevkinin iş yükü (kondisyon kaybı çarpanı). */
export const WORKLOAD = [0.3, 1.0, 0.8, 1.0, 1.15, 1.15, 1.0, 1.1, 1.05, 1.1, 1.0, 0.98, 1.0, 0.95];

export interface TeamCache {
  /** Beceri × mevki: sk[beceri * 11 + mevki]. */
  sk: Float64Array;
  /** Bölge × mevki hücum ve savunma varlığı. Savunma haritası rakibin hücum bölgesi indeksiyle okunur. */
  atkW: Float64Array;
  defW: Float64Array;
  atkSum: Float64Array;
  defSum: Float64Array;
  /** Rol eğilimleri mevki başına (talimat, taktik disiplin ve alışkanlıklarla). `far`: ceza sahası dışından şut eki. */
  shoot: Float64Array;
  far: Float64Array;
  dribble: Float64Array;
  cross: Float64Array;
  through: Float64Array;
  long: Float64Array;
  target: Float64Array;
  /** Ceza sahasında top bekleyen oyuncuların ağırlığı (bölge ağırlığından daha yayvan) ve toplamı. */
  box: Float64Array;
  /**
   * Top kaybının hemen ardındaki savunma varlığı: ileride yakalanan oyuncular (koşu talimatı) eksik sayılır.
   * `transSum` bölge toplamıdır; hareket talimatı olmayan takımda `defSum` ile aynıdır.
   */
  transSum: Float64Array;
  /** M3b-2: hücuma katılan oyuncuların (hücum görevi, bek bindirmesi, zihniyet ≥4) top kaybında açtığı boşluk: 0–1; düşük zihniyette
   * geride kalanlar yüzünden eksiye iner (en az `trans.hole.min`). */
  hole: number;
  /**
   * Presi kırılmış takımın savunma varlığı: basan oyuncular orta ve geri alanda eksik sayılır. Pres talimatı
   * olmayan takımda `defSum` ile aynıdır. `pressers`: pres talimatlı oyuncu sayısı.
   */
  brokenSum: Float64Array;
  pressers: number;
  /**
   * Son üçte bire koşu çarpanı (1 = etkisiz): ileri koşu talimatlı oyuncular artırır, geriye gelen hücumcular
   * (koşu 0) azaltır. Son iki dilimdeki ileri pas, ara pası ve orta isteği bununla çarpılır.
   */
  runPull: number;
  /**
   * Ceza sahası çevresinin korunması (0 = etkisiz): orta saha ve hücum hattından geri dönüş talimatlı oyuncular
   * artırır, yukarıda kalanlar azaltır. Rakibin şut kalitesi ve ceza sahasına pası bununla düşer.
   */
  guard: number;
  /**
   * V4.1 / M1b — savunma bloğunun derinliği: savunma varlığının rakibin son iki dilimindeki (kendi ceza sahamız ve
   * önü) payı. Hat, zihniyet, diziliş ve geri dönüşler belirler; rakibin ceza sahasına girişi buna göre zorlaşır.
   */
  block: number;
  /**
   * Savunma düzeninin uygulayıcısı ve onu zorlayan hücum (P1b): saha oyuncularının ortalama kapama becerisi (`hold`)
   * ile ortalama koşu / ara pası becerisi (`bite`, ikisinin ortası). M1b kollarının (hat, blok, geri dönüş) etkisi
   * savunanın `hold` değeri ile hücum edenin `bite` değeri arasındaki farka göre ölçeklenir (engine.ts `lever`).
   */
  hold: number;
  bite: number;
  /** DENGE-3: sahadaki oyuncuların (kaleci hariç) kendi mevkilerindeki puanlarının ortalaması; kapanma bedelinin göreli ölçeği. */
  power: number;
  /**
   * V4.1 / M1b — merkez orta sahaya baskı: merkez orta saha mevkilerinde (ön libero, merkez, 10 numara) pres hareketi
   * yüksek oyuncuların toplamı (top kazanan rolü yarım pay ekler). Rakibin merkez orta sahacısına pas bununla zorlaşır.
   */
  harass: number;
  /** M1c: sahadaki santrfor sayısı (iki santrfor iki stoperi bağlar) ve stoperlerin bölge başına savunma varlığı. */
  strikers: number;
  cbW: Float64Array;
  /** Mevki başına hücum konumunun dilimi (ölçümler için) ve top kaybında açıkta kalma payı. */
  ay: Float64Array;
  expo: Float64Array;
  /** İkinci diziliş: mevki başına ek koşu ve sahadaki saha oyuncularının ortalaması (tek dizilişte 0; bkz. `BALANCE.match.second`). */
  travel: Float64Array;
  lag: number;
  /** M3a: mevkinin hücumda çizgiye uzaklığı (|yatay konum − merkez|, 0 merkez … ~1 çizgi): orta mı, içeri kat mı eğilimini belirler. */
  edge: Float64Array;
  /** Talimata karşı gelen alışkanlık sayısı ve plana uyan − ters düşen alışkanlık farkı (bkz. match/habits.ts). */
  clashes: number;
  habitFit: number;
  /**
   * Rakibe özel talimat (match/watch.ts): bu takımın oyuncusunu yakın markajla (`tight`) ya da üstüne basarak (`hunt`) izleyen
   * rakibin yeri, yer sırasıyla; izleyen yoksa -1. Rakibin emri yoksa null.
   */
  tight: Int8Array | null;
  hunt: Int8Array | null;
}

const caches = new WeakMap<MatchState, [TeamCache, TeamCache]>();

/** Bileşik becerinin çarpansız toplamı; beceri = toplam × çarpan. */
function mixSum(a: readonly number[], parts: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < parts.length; i += 2) sum += a[parts[i]!]! * parts[i + 1]!;
  return sum;
}

/**
 * Oyuncu başına çarpansız bileşik beceriler. Maç içinde özellikler değişmez (maç oyuncusu kendi kopyasını taşır),
 * harita ise her kondisyon diliminde yeniden kurulur: toplamlar maç başına bir kez hesaplanır. Sonuç aynıdır,
 * çünkü beceri her zaman aynı sırayla toplanan değerin çarpanla çarpımıdır.
 */
const rawSkills = new WeakMap<MatchState, (Float64Array | undefined)[]>();

function rawOf(ms: MatchState, index: number): Float64Array {
  let list = rawSkills.get(ms);
  if (!list) {
    list = [];
    rawSkills.set(ms, list);
  }
  let raw = list[index];
  if (!raw) {
    raw = new Float64Array(SK_COUNT);
    const attrs = ms.players[index]!.attrs;
    for (let k = 0; k < SK_COUNT; k++) raw[k] = mixSum(attrs, MIX[k]!);
    list[index] = raw;
  }
  return raw;
}

/**
 * Oyuncu başına alışkanlık etkileri, maç oyuncusu indeksine göre: anahtar (`habitKey`) değişmedikçe aynıdır (maç
 * oyuncusunun alışkanlıkları ve özellikleri maç içinde değişmez). Yalnızca okunur; durumda saklanmaz.
 */
const habitMemo = new WeakMap<MatchState, Map<number, { key: number; mods: HabitMods }>>();

function habitsOf(ms: MatchState, index: number, habits: readonly number[], attrs: readonly number[], ts: TacticSlot, t: Tactic): HabitMods {
  if (habits.length === 0) return habitMods(habits, attrs, ts, t);
  let memo = habitMemo.get(ms);
  if (!memo) {
    memo = new Map();
    habitMemo.set(ms, memo);
  }
  const key = habitKey(habits, ts, t);
  const hit = memo.get(index);
  if (hit && hit.key === key) return hit.mods;
  const mods = habitMods(habits, attrs, ts, t);
  memo.set(index, { key, mods });
  return mods;
}

/** Bir takım haritasının bütün dizileri tek bellek bloğunda (her yeniden kurulumda tek ayırma). */
const CACHE_LEN = SK_COUNT * SLOTS + 2 * ZONES * SLOTS + 5 * ZONES + 12 * SLOTS;

/**
 * Bileşik becerilerin özellik payları (her satırın payları toplamı 1). 53 özelliğin her biri en az bir maç kararına
 * girer; burada olmayanlar (dayanıklılık, doğal kondisyon, liderlik, kararlılık, taktik disiplin, takım oyunu,
 * konsantrasyon, baskı altında performans) aşağıda `build` ve maç motorunda ayrıca okunur (bkz. `MATCH_ATTR_USE`).
 */
const MIX: readonly (readonly number[])[] = [
  /* pass  */ [A.passing, 0.45, A.vision, 0.15, A.decisions, 0.15, A.composure, 0.1, A.technique, 0.1, A.teamwork, 0.05],
  /* recv  */ [A.firstTouch, 0.4, A.ballControl, 0.2, A.offTheBall, 0.2, A.decisions, 0.1, A.balance, 0.1],
  /* drib  */ [A.dribbling, 0.38, A.agility, 0.15, A.acceleration, 0.1, A.pace, 0.1, A.ballControl, 0.1, A.balance, 0.07, A.flair, 0.05, A.composure, 0.05],
  /* tack  */ [A.tackling, 0.35, A.slidingTackle, 0.1, A.positioning, 0.15, A.anticipation, 0.1, A.pace, 0.1, A.strength, 0.05, A.physicality, 0.05, A.workRate, 0.05, A.bravery, 0.05],
  /* intc  */ [A.positioning, 0.3, A.marking, 0.25, A.anticipation, 0.2, A.decisions, 0.1, A.concentration, 0.1, A.workRate, 0.05],
  /* shot  */ [A.finishing, 0.45, A.composure, 0.2, A.shotPower, 0.1, A.decisions, 0.1, A.firstTouch, 0.05, A.technique, 0.05, A.anticipation, 0.05],
  /* long  */ [A.longShots, 0.5, A.shotPower, 0.2, A.composure, 0.1, A.technique, 0.1, A.decisions, 0.1],
  /* headA */ [A.heading, 0.4, A.jumping, 0.3, A.strength, 0.1, A.bravery, 0.1, A.anticipation, 0.1],
  /* headD */ [A.heading, 0.3, A.jumping, 0.25, A.marking, 0.15, A.strength, 0.1, A.bravery, 0.1, A.concentration, 0.1],
  /* cross */ [A.crossing, 0.55, A.vision, 0.15, A.decisions, 0.15, A.technique, 0.15],
  /* thru  */ [A.throughBalls, 0.35, A.vision, 0.3, A.passing, 0.15, A.decisions, 0.1, A.flair, 0.1],
  /* run   */ [A.offTheBall, 0.35, A.pace, 0.25, A.acceleration, 0.25, A.anticipation, 0.15],
  /* cover */ [A.positioning, 0.3, A.pace, 0.25, A.decisions, 0.2, A.anticipation, 0.15, A.concentration, 0.1],
  /* gkShot*/ [A.reflexes, 0.45, A.handling, 0.2, A.gkPositioning, 0.2, A.agility, 0.1, A.concentration, 0.05],
  /* gkOne */ [A.oneOnOnes, 0.5, A.rushingOut, 0.15, A.reflexes, 0.15, A.decisions, 0.1, A.bravery, 0.1],
  /* gkAir */ [A.aerial, 0.45, A.commandCrosses, 0.25, A.jumping, 0.15, A.handling, 0.15],
  /* setp  */ [A.setPieces, 0.5, A.shotPower, 0.15, A.technique, 0.15, A.composure, 0.2],
  /* aggr  */ [A.aggression, 0.8, A.physicality, 0.2],
  /* pen   */ [A.penalties, 0.6, A.composure, 0.2, A.finishing, 0.1, A.shotPower, 0.1],
  /* corn  */ [A.corners, 0.6, A.crossing, 0.2, A.technique, 0.2],
  /* lpass */ [A.longPassing, 0.55, A.vision, 0.2, A.technique, 0.1, A.decisions, 0.15],
  /* gkPen */ [A.penaltySaving, 0.55, A.reflexes, 0.2, A.anticipation, 0.15, A.gkPositioning, 0.1],
  /* gkOut */ [A.rushingOut, 0.45, A.acceleration, 0.15, A.anticipation, 0.2, A.bravery, 0.1, A.decisions, 0.1],
];

/** Bileşik beceri dışında maç içinde doğrudan okunan özellikler (kapsam testi için; bkz. `MIX`). */
export const MATCH_ATTR_USE: readonly number[] = [
  A.stamina, A.naturalFitness, A.leadership, A.determination, A.discipline, A.teamwork, A.concentration, A.pressure,
  A.distribution, A.footwork,
];

/** Bileşik becerilerin özellik payları (kapsam testi için; satır = beceri, [özellik, pay, …]). */
export const MIX_ROWS: readonly (readonly number[])[] = MIX;

/** Özellik sapması: iç ölçekte ortalama (100) etkisiz, 1 birim = ekranda 10 puan. */
const dev = (v: number): number => (v - 100) / 100;

/** Konsantrasyonun yorgunlukla etkilediği savunma becerileri. */
const DEFENSIVE = new Uint8Array(SK_COUNT);
for (const k of [SK.tack, SK.intc, SK.headD, SK.cover, SK.gkShot, SK.gkOne, SK.gkAir, SK.gkPen, SK.gkOut]) DEFENSIVE[k] = 1;
/**
 * Beceri çarpanının türü: 0 verim (`m`), 1 verim × konsantrasyon (savunma), 2 çarpansız (sertlik). Sıcak döngü içe
 * aktarılan sabitleri her adımda okumasın diye yerel kopyalar (sonuç aynı).
 */
const SK_N = SK_COUNT;
const SK_MODE = new Uint8Array(SK_COUNT);
for (let k = 0; k < SK_COUNT; k++) SK_MODE[k] = k === SK.aggr ? 2 : DEFENSIVE[k] === 1 ? 1 : 0;

/*
 * Harita küçük işlevlerle kurulur: JS motoru bir işlevi ancak boyuyla orantılı sayıda çalıştıktan sonra hızlandırır. Tek parça
 * `build` sezonun ilk maç haftasında yüzlerce kez yavaş yolda kalıyordu; hesabın sırası ve sonucu aynıdır.
 */

/** Etkisiz değerlerle boş harita: bütün diziler tek bellek bloğunda. */
function emptyCache(): TeamCache {
  const buffer = new ArrayBuffer(CACHE_LEN * 8);
  let offset = 0;
  const take = (length: number): Float64Array => {
    const view = new Float64Array(buffer, offset * 8, length);
    offset += length;
    return view;
  };
  return {
    sk: take(SK_COUNT * SLOTS),
    atkW: take(ZONES * SLOTS),
    defW: take(ZONES * SLOTS),
    atkSum: take(ZONES),
    defSum: take(ZONES),
    shoot: take(SLOTS).fill(1),
    far: take(SLOTS).fill(1),
    dribble: take(SLOTS).fill(1),
    cross: take(SLOTS).fill(1),
    through: take(SLOTS).fill(1),
    long: take(SLOTS).fill(1),
    target: take(SLOTS).fill(1),
    box: take(SLOTS),
    transSum: take(ZONES),
    hole: 0,
    brokenSum: take(ZONES),
    pressers: 0,
    runPull: 1,
    guard: 0,
    block: 0,
    hold: 0,
    bite: 0,
    power: 0,
    harass: 0,
    strikers: 0,
    cbW: take(ZONES),
    ay: take(SLOTS),
    expo: take(SLOTS),
    travel: take(SLOTS),
    lag: 0,
    edge: take(SLOTS),
    clashes: 0,
    habitFit: 0,
    tight: null,
    hunt: null,
  };
}

/** Oyuncunun becerileri: çarpansız toplam × alışkanlık × verim (`mf`: savunma becerileri). */
function skillRow(sk: Float64Array, raw: Float64Array, hsk: ArrayLike<number>, slot: number, m: number, mf: number): void {
  for (let k = 0; k < SK_N; k++) {
    const mode = SK_MODE[k]!;
    sk[k * SLOTS + slot] = raw[k]! * hsk[k]! * (mode === 2 ? 1 : mode === 1 ? mf : m);
  }
}

/** Oyuncunun bölgelere dağılan varlığı. `atk`/`mid`: hücum varlığı (`mid` orta dilimlerde), `def` × `near`: savunma varlığı (rakip yarı sahada). */
function spreadRow(
  cache: TeamCache, slot: number, shape: SlotShape, ax: number, ay: number, dx: number, dy: number,
  atk: number, mid: number, def: number, near: number, lost: number, gone: number,
): void {
  const M = BALANCE.match;
  const { atkW, defW, cbW, transSum, brokenSum } = cache;
  const centre = shape.dpos === P.DC;
  for (let band = 0; band < 6; band++) {
    for (let lane = 0; lane < 3; lane++) {
      const zone = band * 3 + lane;
      const ddx = ax - lane;
      const ddy = ay - band;
      const da = 1 + M.falloffX * ddx * ddx + M.falloffY * (ddy > 0 ? shape.trail : 1) * ddy * ddy;
      // Tek ön libero kendi yarı sahada topun ilk durağıdır (`shape.hub`; diğer oyuncularda 1).
      const hub = band <= 2 ? shape.hub : 1;
      atkW[zone * SLOTS + slot] = band >= 1 && band <= 3 ? (mid * hub) / da : (atk * hub) / da;
      // Savunma: rakibin hücum bölgesi (lane, band) bu takımın bakışında (2 − lane, 5 − band).
      const ex = dx - (2 - lane);
      const ey = dy - (5 - band);
      // Geri dönen oyuncunun dikey erimi geniştir: yerinden geriye doğru daha çok alanı kapatır.
      const dd = 1 + M.falloffX * ex * ex + M.falloffY * (ey > 0 ? shape.reach : 1) * ey * ey;
      // Rakip yarı sahadaki (rakibin dilimi ≤ 2) varlık baskı ayarıyla artar.
      const w = (def * (band <= 2 ? near : 1)) / dd;
      defW[zone * SLOTS + slot] = w;
      if (centre) cbW[zone] = cbW[zone]! + w;
      // Eksilen varlık biriktirilir; toplamdan aşağıda düşülür (talimatsız takımda eksik 0, toplamlar aynı kalır).
      transSum[zone] = transSum[zone]! + w * lost;
      if (band >= 3) brokenSum[zone] = brokenSum[zone]! + w * gone;
    }
  }
}

/** Bölge toplamları ve bloğun derinliği: rakibin dilim 4–5'indeki (kendi ceza sahamız ve önü) savunma varlığının toplama oranı. */
function zoneSums(cache: TeamCache): void {
  const { atkW, defW, atkSum, defSum } = cache;
  let deep = 0;
  let all = 0;
  for (let zone = 0; zone < ZONES; zone++) {
    let a = 0;
    let d = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      a += atkW[zone * SLOTS + slot]!;
      d += defW[zone * SLOTS + slot]!;
    }
    atkSum[zone] = a;
    defSum[zone] = d;
    all += d;
    if (zone >= 12) deep += d;
  }
  cache.block = all > 0 ? deep / all : 0;
}

/** P1b: savunma düzenini uygulayanların kapama becerisi ve hücumun koşu / ara pası becerisi (saha oyuncuları ortalaması). */
function crewMeans(ms: MatchState, side: number, cache: TeamCache): void {
  const { xi, tactic } = ms.teams[side]!;
  const { sk, travel } = cache;
  let hold = 0;
  let bite = 0;
  let power = 0;
  let run = 0;
  let n = 0;
  for (let slot = 1; slot < SLOTS; slot++) {
    if (xi[slot]! < 0) continue;
    hold += sk[SK.cover * SLOTS + slot]!;
    bite += (sk[SK.run * SLOTS + slot]! + sk[SK.thru * SLOTS + slot]!) / 2;
    const pl = ms.players[xi[slot]!]!;
    power += ratingAt(pl.attrs, pl.fam, tactic.slots[slot]!.pos);
    run += travel[slot]!;
    n++;
  }
  cache.lag = n > 0 ? run / n : 0;
  cache.hold = n > 0 ? hold / n : 100;
  cache.bite = n > 0 ? bite / n : 100;
  cache.power = n > 0 ? power / n : 0;
}

/** Kırılan presin açığını stoperlerin kapama becerisi ve libero kaleci daraltır. */
function coverBroken(ms: MatchState, side: number, cache: TeamCache): void {
  const T = BALANCE.match.trans;
  const { xi, tactic: t } = ms.teams[side]!;
  let cover = 0;
  let n = 0;
  for (let slot = 1; slot < SLOTS; slot++) {
    if (xi[slot]! < 0 || (t.defShape ? slotShape(t, slot).dpos : t.slots[slot]!.pos) !== P.DC) continue;
    cover += cache.sk[SK.cover * SLOTS + slot]!;
    n++;
  }
  let close = n > 0 ? Math.max(0, Math.min(1, 0.5 + (cover / n - T.coverMid) / T.coverScale)) : 0;
  if (xi[0]! >= 0 && t.slots[0]!.role === 1) close = Math.min(1, close + T.sweeper);
  // Savunma arkasını süpüren kaleci alışkanlığı (V3): libero kaleci rolünün yarısı kadar.
  if (xi[0]! >= 0 && has(ms.players[xi[0]!]!.habits, HB.sweeperKeeper)) close = Math.min(1, close + T.sweeper / 2);
  const open = 1 - T.brokenCover * close;
  for (let zone = 0; zone < ZONES; zone++) cache.brokenSum[zone] = cache.brokenSum[zone]! * open;
}

function build(ms: MatchState, side: number): TeamCache {
  const M = BALANCE.match;
  const team = ms.teams[side]!;
  const t = team.tactic;
  const cache = emptyCache();
  // Rakibe özel talimat: bu takımın takipçileri (savunma yeri hedefe kayar) ve bu takımı izleyen rakipler.
  const shadows = t.watch.length > 0 ? shadowsOf(ms, side) : NO_SHADOW;
  const hunters = ms.teams[1 - side]!.tactic.watch.length > 0 ? shadowsOf(ms, 1 - side) : NO_SHADOW;
  const V = M.move;
  const T = M.trans;
  const press = 1 + M.pressWeight * (t.pressing - 2);
  let runners = 0;
  let trackers = 0;
  const AT = M.attr;
  // Geride kalan takımda sahadaki en yüksek liderlik (kaptan etkisi) ve oyuncunun kararlılığı becerileri iter.
  // Rövanşta "geride" toplam skordur (ilk maçı 0–2 kaybeden takım rövanşta 1–0 öndeyken hâlâ geridedir).
  const trailing = aggLead(ms, side) < 0;
  let lead = 0;
  if (trailing) {
    // Sahadaki kaptanın liderliği; kaptan sahada değilse en yüksek liderlik.
    let captain = -1;
    for (let slot = 0; slot < SLOTS; slot++) {
      const index = team.xi[slot]!;
      if (index < 0) continue;
      const p = ms.players[index]!;
      lead = Math.max(lead, p.attrs[A.leadership]!);
      if (p.id === t.captain) captain = p.attrs[A.leadership]!;
    }
    if (captain >= 0) lead = captain;
  }

  for (let slot = 0; slot < SLOTS; slot++) {
    const index = team.xi[slot]!;
    if (index < 0) continue;
    const player = ms.players[index]!;
    const ts = t.slots[slot]!;
    const role = ROLES[ts.role]!;
    const pos = ts.pos;
    const home = (side === 0 && !ms.neutral ? M.homeAdvantage : 1) * (team.drill === 7 ? M.drillTactical : 1);
    const cond = M.condFloor + (1 - M.condFloor) * (player.cond / 100);
    const morale = 1 - M.moraleEffect / 2 + M.moraleEffect * (player.morale / 100);
    const a = player.attrs;
    const resolve = trailing ? 1 + (AT.resolve * (dev(lead) + dev(a[A.determination]!))) / 2 : 1;
    // Alışkanlıklar: eğilim, konum, beceri ve plana uyum (talimat ve taktik disiplinle; bkz. match/habits.ts).
    const hm = habitsOf(ms, index, player.habits, a, ts, t);
    cache.clashes += hm.clashes;
    cache.habitFit += hm.fits - hm.misfits;
    const m = familiarity(player.fam[pos]!) * cond * morale * player.form * home * resolve * hm.fit;
    // Konsantrasyon: yorgunluk arttıkça savunma becerisi düşük konsantrasyonlu oyuncuda düşer, yüksekte korunur.
    const focus = 1 + AT.concentration * (1 - player.cond / 100) * dev(a[A.concentration]!);

    const raw = rawOf(ms, index);
    // Savunma becerisi ikinci dizilişte iki mevkinin yatkınlık ortalamasıyla okunur (tek dizilişte aynı mevkidir).
    const shape = slotShape(t, slot);
    const dpos = shape.dpos;
    const mf = (dpos === pos ? m : ((familiarity(player.fam[pos]!) + familiarity(player.fam[dpos]!)) / 2) * cond * morale * player.form * home * resolve * hm.fit) * focus;
    skillRow(cache.sk, raw, hm.sk, slot, m, mf);
    if (pos === P.GK) {
      // Kalecinin oyun kurması: kısa pasta ayakla oyun ve top dağıtımı, uzun vuruşta top dağıtımı.
      cache.sk[SK.pass * SLOTS + slot] =
        (a[A.distribution]! * 0.35 + a[A.footwork]! * 0.35 + a[A.passing]! * 0.1 + a[A.decisions]! * 0.1 + a[A.composure]! * 0.1) * m * hm.sk[SK.pass]!;
      cache.sk[SK.lpass * SLOTS + slot] =
        (a[A.distribution]! * 0.5 + a[A.longPassing]! * 0.2 + a[A.footwork]! * 0.1 + a[A.vision]! * 0.1 + a[A.decisions]! * 0.1) * m * hm.sk[SK.lpass]!;
    }

    // Taktik disiplin: rol ve oyuncu talimatlarının ne kadar uygulandığı (ortalama oyuncuda tam, 1).
    const adh = Math.max(AT.adherence[0]!, Math.min(AT.adherence[1]!, 1 + AT.discipline * dev(a[A.discipline]!)));
    const follow = (x: number): number => Math.max(x * 0.5, 1 + (x - 1) * adh);
    cache.shoot[slot] = follow(role.shoot * M.instr[ts.ins[0]!]!) * hm.shoot;
    cache.far[slot] = hm.far;
    cache.dribble[slot] = follow(role.dribble * M.instr[ts.ins[1]!]!) * hm.dribble;
    cache.cross[slot] = follow(role.cross) * hm.cross;
    cache.through[slot] = follow(role.through * M.instr[ts.ins[2]!]!) * hm.through;
    cache.long[slot] = follow(role.long) * hm.long;
    cache.target[slot] = role.target * hm.target;

    if (pos === P.GK) {
      // Kaleci yalnızca kendi ceza sahasında oyun kurmaya katılır; savunma varlığı şut anında hesaplanır.
      cache.atkW[1 * SLOTS + slot] = 0.35;
      cache.atkW[0 * SLOTS + slot] = 0.1;
      cache.atkW[2 * SLOTS + slot] = 0.1;
      continue;
    }

    let { dx, dy } = shape;
    let tied = 1;
    for (const w of shadows) {
      if (w.slot !== slot) continue;
      const at = slotShape(ms.teams[1 - side]!.tactic, w.target);
      dx += M.watch.pull * (2 - at.ax - dx);
      dy += M.watch.pull * (5 - at.ay - dy);
      tied = 1 - M.watch.tied;
    }
    // Alışkanlığın konumu: kanada açılan (içeri kat eden) oyuncu koridorundan dışa (içe), öne çıkan (geride kalan)
    // oyuncu dilimden öne (geriye) kayar.
    let ax = shape.ax;
    if (hm.wide !== 0 && ax !== 1) {
      const out = ax < 1 ? -hm.wide : hm.wide;
      ax = Math.max(0, Math.min(2, ax + out));
      if ((shape.ax < 1 && ax > 1) || (shape.ax > 1 && ax < 1)) ax = 1;
    }
    const ay = Math.max(0, Math.min(5, shape.ay + hm.ay));
    const shapePress = shape.press + hm.press;
    const shapeExpo = Math.max(0, shape.expo + hm.expo);
    const stamina = 0.6 + 0.4 * cond;
    // Ek pres yalnızca dinç oyuncuda işe yarar; az basan oyuncunun varlığı kondisyondan bağımsız düşer.
    const extra = shapePress > 0 ? V.press * shapePress * pressFreshness(player.cond) : V.press * shapePress;
    const lost = T.expose * shapeExpo;
    // Takım oyunu: pres eşgüdümü (rakip yarı alandaki baskı varlığı).
    const coord = 1 + AT.teamPress * dev(a[A.teamwork]!);
    // Kırılan pres: basan oyuncu topun arkasında kalır; hızlı stoper ve libero kaleci açığı kapatır (aşağıda).
    const gone = shapePress > 0 ? T.brokenGap * shapePress : 0;
    if (shapePress > 0) cache.pressers++;
    // Koşanlar: ileri koşu talimatlı her oyuncu; hücum hattında koşmayan (geriye gelen) oyuncu eksi sayılır.
    const run = ts.mv[0]! - 1;
    if (run > 0) runners += run;
    else if (run < 0 && POS_LINE[pos]! >= 3) runners += run;
    // Geri dönenler: orta saha ve hücum hattında geri dönüş talimatı (yukarıda kalan eksi sayılır).
    if (POS_LINE[pos]! >= 2) trackers += ts.mv[2]! - 1;
    // Merkez orta sahada pres hareketi yüksek oyuncu (top kazanan rolü yarım pay ekler; dinç oyuncuda tam).
    if ((pos === P.DM || pos === P.MC || pos === P.AMC) && ts.mv[3]! > 1) cache.harass += (1 + (ts.role === HARASS_ROLE ? 0.5 : 0)) * pressFreshness(player.cond);
    cache.ay[slot] = ay;
    cache.edge[slot] = Math.abs(ax - 1);
    cache.expo[slot] = shapeExpo;
    cache.travel[slot] = shape.travel;
    if (pos === P.ST) cache.strikers++;
    if (pos !== P.DC) {
      const H = M.trans.hole;
      const back = pos === P.DL || pos === P.DR || pos === P.WBL || pos === P.WBR;
      cache.hole += (ts.duty === 2 ? H.duty + (back ? H.overlap : 0) : 0) + (t.mentality > 3 ? H.ment : H.close) * (t.mentality - 3);
    }

    spreadRow(cache, slot, shape, ax, ay, dx, dy, stamina, stamina * hm.link, stamina * role.press * hm.mark * tied, press * (1 + extra) * coord, lost, gone);
    cache.box[slot] = (1 + V.runBox * (ts.mv[0]! - 1)) * hm.box * role.box;
  }
  if (hunters.length > 0) underWatch(cache, hunters);
  zoneSums(cache);
  cache.guard = Math.max(0, Math.min(V.guard[1]!, V.guard[0]! * trackers));
  crewMeans(ms, side, cache);
  cache.runPull = Math.max(V.runPull[1]!, Math.min(V.runPull[2]!, 1 + V.runPull[0]! * runners));
  // Ceza sahası varlığı: koşu talimatı çarpanı yukarıda `box` içine yazıldı (talimatsız oyuncuda 1).
  for (let slot = 1; slot < SLOTS; slot++) {
    cache.box[slot] = Math.sqrt(cache.atkW[16 * SLOTS + slot]!) * cache.box[slot]!;
  }
  if (cache.pressers > 0) coverBroken(ms, side, cache);
  cache.hole = Math.max(M.trans.hole.min, Math.min(1, cache.hole / M.trans.hole.norm));
  for (let zone = 0; zone < ZONES; zone++) {
    cache.transSum[zone] = cache.defSum[zone]! - cache.transSum[zone]!;
    cache.brokenSum[zone] = cache.defSum[zone]! - cache.brokenSum[zone]!;
  }
  return cache;
}

/** İzlenen oyuncular: takipçiler yazılır, yakın markajdakinin top alma payı bölgede takım arkadaşlarına kayar (toplam değişmez). */
function underWatch(cache: TeamCache, hunters: readonly Shadow[]): void {
  cache.tight = new Int8Array(SLOTS).fill(-1);
  cache.hunt = new Int8Array(SLOTS).fill(-1);
  const w = cache.atkW;
  for (const h of hunters) {
    if (h.mode !== 1) {
      cache.hunt[h.target] = h.slot;
      continue;
    }
    cache.tight[h.target] = h.slot;
    for (let zone = 3; zone < ZONES; zone++) {
      const base = zone * SLOTS;
      let rest = 0;
      for (let s = 1; s < SLOTS; s++) if (s !== h.target) rest += w[base + s]!;
      const cut = w[base + h.target]! * BALANCE.match.watch.shy;
      if (rest <= 0) continue;
      w[base + h.target] = w[base + h.target]! - cut;
      const grow = 1 + cut / rest;
      for (let s = 1; s < SLOTS; s++) if (s !== h.target) w[base + s] = w[base + s]! * grow;
    }
  }
}

/** Son sorulan maçın belleği: motor tek maçı art arda sorar, her olayda `WeakMap` araması ölçülebilir süre alıyordu (sonuç aynı). */
let lastMatch: MatchState | null = null;
let lastCache: [TeamCache, TeamCache] | null = null;

export function cacheOf(ms: MatchState): [TeamCache, TeamCache] {
  if (ms === lastMatch && lastCache !== null) return lastCache;
  let c = caches.get(ms);
  if (!c) {
    c = [build(ms, 0), build(ms, 1)];
    caches.set(ms, c);
  }
  lastMatch = ms;
  lastCache = c;
  return c;
}

/** Kadro, taktik veya kondisyon değişince çağrılır. */
export function invalidateCache(ms: MatchState): void {
  caches.delete(ms);
  if (ms === lastMatch) lastMatch = lastCache = null;
  markStintsDirty(ms);
}
