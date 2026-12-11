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
import { A, P } from '../model/attrs';
import { familiarity } from '../player/rating';
import { FORMATIONS } from '../tactics/formations';
import { DUTY_SHIFT, ROLES } from '../tactics/roles';
import type { MatchState } from './types';

export const ZONES = 18;
export const SLOTS = 11;

/** Bileşik beceri indeksleri. */
export const SK = {
  pass: 0, recv: 1, drib: 2, tack: 3, intc: 4, shot: 5, long: 6, headA: 7, headD: 8, cross: 9, thru: 10, run: 11,
  cover: 12, gkShot: 13, gkOne: 14, gkAir: 15, setp: 16, aggr: 17,
} as const;
export const SK_COUNT = 18;

const ATK_Y = [0.2, 2.0, 1.3, 2.0, 2.7, 2.7, 2.3, 3.3, 3.0, 3.3, 4.1, 3.9, 4.1, 4.6];
const DEF_Y = [0.0, 0.8, 0.5, 0.8, 1.1, 1.1, 1.2, 1.8, 1.8, 1.8, 2.4, 2.4, 2.4, 3.0];
/** Mevkinin iş yükü (kondisyon kaybı çarpanı). */
export const WORKLOAD = [0.3, 1.0, 0.8, 1.0, 1.15, 1.15, 1.0, 1.1, 1.05, 1.1, 1.0, 0.98, 1.0, 0.95];
/** Savunma hattı ayarının mevkiye etkisi. */
const LINE_EFFECT = [0, 1, 1, 1, 0.8, 0.8, 0.6, 0.4, 0.4, 0.4, 0.2, 0.2, 0.2, 0.1];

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
}

const caches = new WeakMap<MatchState, [TeamCache, TeamCache]>();

function mix(a: readonly number[], m: number, parts: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < parts.length; i += 2) sum += a[parts[i]!]! * parts[i + 1]!;
  return sum * m;
}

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
  const formation = FORMATIONS[t.formation]!;
  const cache: TeamCache = {
    sk: new Float64Array(SK_COUNT * SLOTS),
    atkW: new Float64Array(ZONES * SLOTS),
    defW: new Float64Array(ZONES * SLOTS),
    atkSum: new Float64Array(ZONES),
    defSum: new Float64Array(ZONES),
    shoot: new Float64Array(SLOTS).fill(1),
    dribble: new Float64Array(SLOTS).fill(1),
    cross: new Float64Array(SLOTS).fill(1),
    through: new Float64Array(SLOTS).fill(1),
    long: new Float64Array(SLOTS).fill(1),
    target: new Float64Array(SLOTS).fill(1),
    box: new Float64Array(SLOTS),
  };
  const mentality = t.mentality - 3;
  const widen = 1 + 0.14 * (t.width - 2);
  const press = 1 + M.pressWeight * (t.pressing - 2);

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

    for (let k = 0; k < SK_COUNT; k++) cache.sk[k * SLOTS + slot] = mix(player.attrs, k === SK.aggr ? 1 : m, MIX[k]!);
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

    const fx = formation.slots[slot]!.x;
    let ax = 1 + (fx * 2 - 1) * widen;
    ax += (1 - ax) * role.inside;
    const dx = 1 + (fx * 2 - 1) * (0.86 + 0.07 * (t.width - 2));
    const duty = DUTY_SHIFT[ts.duty]!;
    const ay = Math.max(0.4, Math.min(5.2, ATK_Y[pos]! + role.adv + duty + mentality * 0.18));
    const dy = Math.max(0.2, Math.min(4, DEF_Y[pos]! + role.back + duty * 0.4 + mentality * 0.1 + (t.defLine - 2) * 0.3 * LINE_EFFECT[pos]!));
    const stamina = 0.6 + 0.4 * cond;

    for (let band = 0; band < 6; band++) {
      for (let lane = 0; lane < 3; lane++) {
        const zone = band * 3 + lane;
        const ddx = ax - lane;
        const ddy = ay - band;
        const da = 1 + M.falloffX * ddx * ddx + M.falloffY * ddy * ddy;
        cache.atkW[zone * SLOTS + slot] = stamina / da;
        // Savunma: rakibin hücum bölgesi (lane, band) bu takımın bakışında (2 − lane, 5 − band).
        const ex = dx - (2 - lane);
        const ey = dy - (5 - band);
        const dd = 1 + M.falloffX * ex * ex + M.falloffY * ey * ey;
        // Rakip yarı sahadaki (rakibin dilimi ≤ 2) varlık baskı ayarıyla artar.
        cache.defW[zone * SLOTS + slot] = (stamina * role.press * (band <= 2 ? press : 1)) / dd;
      }
    }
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
  for (let slot = 1; slot < SLOTS; slot++) cache.box[slot] = Math.sqrt(cache.atkW[16 * SLOTS + slot]!);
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
}
