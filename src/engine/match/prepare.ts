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

import { BALANCE } from '../balance';
import { A, P, POS_LINE } from '../model/attrs';
import { familiarity } from '../player/rating';
import { ROLES } from '../tactics/roles';
import { pressFreshness, slotShape } from '../tactics/shape';
import { markStintsDirty } from './stints';
import type { MatchState } from './types';

export const ZONES = 18;
export const SLOTS = 11;

/** Bileşik beceri indeksleri. */
export const SK = {
  pass: 0, recv: 1, drib: 2, tack: 3, intc: 4, shot: 5, long: 6, headA: 7, headD: 8, cross: 9, thru: 10, run: 11,
  cover: 12, gkShot: 13, gkOne: 14, gkAir: 15, setp: 16, aggr: 17,
} as const;
export const SK_COUNT = 18;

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
  /** Rol eğilimleri mevki başına. */
  shoot: Float64Array;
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
  /** Mevki başına hücum konumunun dilimi (ölçümler için) ve top kaybında açıkta kalma payı. */
  ay: Float64Array;
  expo: Float64Array;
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

/** Bir takım haritasının bütün dizileri tek bellek bloğunda (her yeniden kurulumda tek ayırma). */
const CACHE_LEN = SK_COUNT * SLOTS + 2 * ZONES * SLOTS + 4 * ZONES + 9 * SLOTS;

const MIX: readonly (readonly number[])[] = [
  /* pass  */ [A.passing, 0.5, A.vision, 0.2, A.decisions, 0.15, A.composure, 0.15],
  /* recv  */ [A.firstTouch, 0.5, A.offTheBall, 0.3, A.decisions, 0.2],
  /* drib  */ [A.dribbling, 0.45, A.agility, 0.2, A.acceleration, 0.15, A.pace, 0.1, A.composure, 0.1],
  /* tack  */ [A.tackling, 0.45, A.positioning, 0.2, A.strength, 0.15, A.pace, 0.1, A.workRate, 0.1],
  /* intc  */ [A.positioning, 0.35, A.marking, 0.3, A.decisions, 0.2, A.workRate, 0.15],
  /* shot  */ [A.finishing, 0.55, A.composure, 0.25, A.firstTouch, 0.1, A.decisions, 0.1],
  /* long  */ [A.longShots, 0.6, A.composure, 0.2, A.decisions, 0.2],
  /* headA */ [A.heading, 0.4, A.jumping, 0.3, A.strength, 0.15, A.offTheBall, 0.15],
  /* headD */ [A.heading, 0.35, A.jumping, 0.3, A.strength, 0.15, A.marking, 0.2],
  /* cross */ [A.crossing, 0.6, A.vision, 0.2, A.decisions, 0.2],
  /* thru  */ [A.vision, 0.45, A.passing, 0.35, A.decisions, 0.2],
  /* run   */ [A.offTheBall, 0.4, A.pace, 0.3, A.acceleration, 0.3],
  /* cover */ [A.positioning, 0.4, A.pace, 0.3, A.decisions, 0.3],
  /* gkShot*/ [A.reflexes, 0.5, A.handling, 0.2, A.positioning, 0.2, A.agility, 0.1],
  /* gkOne */ [A.oneOnOnes, 0.6, A.reflexes, 0.2, A.decisions, 0.2],
  /* gkAir */ [A.aerial, 0.6, A.jumping, 0.2, A.handling, 0.2],
  /* setp  */ [A.setPieces, 0.6, A.composure, 0.2, A.finishing, 0.2],
  /* aggr  */ [A.aggression, 1],
];

function build(ms: MatchState, side: number): TeamCache {
  const M = BALANCE.match;
  const team = ms.teams[side]!;
  const t = team.tactic;
  const buffer = new ArrayBuffer(CACHE_LEN * 8);
  let offset = 0;
  const take = (length: number): Float64Array => {
    const view = new Float64Array(buffer, offset * 8, length);
    offset += length;
    return view;
  };
  const cache: TeamCache = {
    sk: take(SK_COUNT * SLOTS),
    atkW: take(ZONES * SLOTS),
    defW: take(ZONES * SLOTS),
    atkSum: take(ZONES),
    defSum: take(ZONES),
    shoot: take(SLOTS).fill(1),
    dribble: take(SLOTS).fill(1),
    cross: take(SLOTS).fill(1),
    through: take(SLOTS).fill(1),
    long: take(SLOTS).fill(1),
    target: take(SLOTS).fill(1),
    box: take(SLOTS),
    transSum: take(ZONES),
    brokenSum: take(ZONES),
    pressers: 0,
    runPull: 1,
    guard: 0,
    ay: take(SLOTS),
    expo: take(SLOTS),
  };
  const V = M.move;
  const T = M.trans;
  const press = 1 + M.pressWeight * (t.pressing - 2);
  let runners = 0;
  let trackers = 0;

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
    const m = familiarity(player.fam[pos]!) * cond * morale * player.form * home;

    const raw = rawOf(ms, index);
    for (let k = 0; k < SK_COUNT; k++) cache.sk[k * SLOTS + slot] = raw[k]! * (k === SK.aggr ? 1 : m);
    if (pos === P.GK) {
      // Kalecinin oyun kurması dağıtım özelliğine dayanır.
      cache.sk[SK.pass * SLOTS + slot] = (player.attrs[A.distribution]! * 0.6 + player.attrs[A.passing]! * 0.2 + player.attrs[A.decisions]! * 0.2) * m;
    }

    cache.shoot[slot] = role.shoot * M.instr[ts.ins[0]!]!;
    cache.dribble[slot] = role.dribble * M.instr[ts.ins[1]!]!;
    cache.cross[slot] = role.cross;
    cache.through[slot] = role.through * M.instr[ts.ins[2]!]!;
    cache.long[slot] = role.long;
    cache.target[slot] = role.target;

    if (pos === P.GK) {
      // Kaleci yalnızca kendi ceza sahasında oyun kurmaya katılır; savunma varlığı şut anında hesaplanır.
      cache.atkW[1 * SLOTS + slot] = 0.35;
      cache.atkW[0 * SLOTS + slot] = 0.1;
      cache.atkW[2 * SLOTS + slot] = 0.1;
      continue;
    }

    const shape = slotShape(t, slot);
    const { ax, ay, dx, dy } = shape;
    const stamina = 0.6 + 0.4 * cond;
    // Ek pres yalnızca dinç oyuncuda işe yarar; az basan oyuncunun varlığı kondisyondan bağımsız düşer.
    const extra = shape.press > 0 ? V.press * shape.press * pressFreshness(player.cond) : V.press * shape.press;
    const lost = T.expose * shape.expo;
    // Kırılan pres: basan oyuncu topun arkasında kalır; hızlı stoper ve libero kaleci açığı kapatır (aşağıda).
    const gone = shape.press > 0 ? T.brokenGap * shape.press : 0;
    if (shape.press > 0) cache.pressers++;
    // Koşanlar: ileri koşu talimatlı her oyuncu; hücum hattında koşmayan (geriye gelen) oyuncu eksi sayılır.
    const run = ts.mv[0]! - 1;
    if (run > 0) runners += run;
    else if (run < 0 && POS_LINE[pos]! >= 3) runners += run;
    // Geri dönenler: orta saha ve hücum hattında geri dönüş talimatı (yukarıda kalan eksi sayılır).
    if (POS_LINE[pos]! >= 2) trackers += ts.mv[2]! - 1;
    cache.ay[slot] = ay;
    cache.expo[slot] = shape.expo;

    for (let band = 0; band < 6; band++) {
      for (let lane = 0; lane < 3; lane++) {
        const zone = band * 3 + lane;
        const ddx = ax - lane;
        const ddy = ay - band;
        const da = 1 + M.falloffX * ddx * ddx + M.falloffY * (ddy > 0 ? shape.trail : 1) * ddy * ddy;
        cache.atkW[zone * SLOTS + slot] = stamina / da;
        // Savunma: rakibin hücum bölgesi (lane, band) bu takımın bakışında (2 − lane, 5 − band).
        const ex = dx - (2 - lane);
        const ey = dy - (5 - band);
        // Geri dönen oyuncunun dikey erimi geniştir: yerinden geriye doğru daha çok alanı kapatır.
        const dd = 1 + M.falloffX * ex * ex + M.falloffY * (ey > 0 ? shape.reach : 1) * ey * ey;
        // Rakip yarı sahadaki (rakibin dilimi ≤ 2) varlık baskı ayarıyla artar.
        const w = (stamina * role.press * (band <= 2 ? press * (1 + extra) : 1)) / dd;
        cache.defW[zone * SLOTS + slot] = w;
        // Eksilen varlık biriktirilir; toplamdan aşağıda düşülür (talimatsız takımda eksik 0, toplamlar aynı kalır).
        cache.transSum[zone] = cache.transSum[zone]! + w * lost;
        if (band >= 3) cache.brokenSum[zone] = cache.brokenSum[zone]! + w * gone;
      }
    }
    cache.box[slot] = 1 + V.runBox * (ts.mv[0]! - 1);
  }
  for (let zone = 0; zone < ZONES; zone++) {
    let a = 0;
    let d = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      a += cache.atkW[zone * SLOTS + slot]!;
      d += cache.defW[zone * SLOTS + slot]!;
    }
    cache.atkSum[zone] = a;
    cache.defSum[zone] = d;
  }
  cache.guard = Math.max(0, Math.min(V.guard[1]!, V.guard[0]! * trackers));
  cache.runPull = Math.max(V.runPull[1]!, Math.min(V.runPull[2]!, 1 + V.runPull[0]! * runners));
  // Ceza sahası varlığı: koşu talimatı çarpanı yukarıda `box` içine yazıldı (talimatsız oyuncuda 1).
  for (let slot = 1; slot < SLOTS; slot++) {
    cache.box[slot] = Math.sqrt(cache.atkW[16 * SLOTS + slot]!) * cache.box[slot]!;
  }
  // Kırılan presin açığını stoperlerin kapama becerisi ve libero kaleci daraltır.
  if (cache.pressers > 0) {
    let cover = 0;
    let n = 0;
    for (let slot = 1; slot < SLOTS; slot++) {
      if (team.xi[slot]! < 0 || t.slots[slot]!.pos !== P.DC) continue;
      cover += cache.sk[SK.cover * SLOTS + slot]!;
      n++;
    }
    let close = n > 0 ? Math.max(0, Math.min(1, 0.5 + (cover / n - T.coverMid) / T.coverScale)) : 0;
    if (team.xi[0]! >= 0 && t.slots[0]!.role === 1) close = Math.min(1, close + T.sweeper);
    const open = 1 - T.brokenCover * close;
    for (let zone = 0; zone < ZONES; zone++) cache.brokenSum[zone] = cache.brokenSum[zone]! * open;
  }
  for (let zone = 0; zone < ZONES; zone++) {
    cache.transSum[zone] = cache.defSum[zone]! - cache.transSum[zone]!;
    cache.brokenSum[zone] = cache.defSum[zone]! - cache.brokenSum[zone]!;
  }
  return cache;
}

export function cacheOf(ms: MatchState): [TeamCache, TeamCache] {
  let c = caches.get(ms);
  if (!c) {
    c = [build(ms, 0), build(ms, 1)];
    caches.set(ms, c);
  }
  return c;
}

/** Kadro, taktik veya kondisyon değişince çağrılır. */
export function invalidateCache(ms: MatchState): void {
  caches.delete(ms);
  markStintsDirty(ms);
}
