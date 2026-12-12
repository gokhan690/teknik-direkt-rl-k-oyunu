/**
 * Hızlı sonuç modeli: tam motorla oynanmayan liglerin maçları. Olay zinciri yoktur; maç zaman dilimleriyle
 * (0-45, 45-60, 60-75, 75-90, varsa uzatma) sırayla oynanır. Her dilimde o an sahada olanların gücü, skor
 * durumuna göre takımın duruşu (geride: yüklenir, önde: korur), eksik oyuncu ve kaleye geçen saha oyuncusu
 * gol beklentisini belirler; menajer oyuncu değişikliğini skora bakarak yapar (geride erken ve hücumcu, önde
 * geç ve savunmacı). Kart ve sakatlık dakikasıyla düşer: atılan ya da sakatlanan oyuncu sonrasında gol ya da
 * asist yapamaz, kaleci çıkarsa yedek kaleci ya da bir saha oyuncusu kaleye geçer. Gol, asist, şut ve kartlar
 * oynanan mevkiye, beceriye ve sahada kalınan süreye göre dağıtılır (tam motorlu liglerle karşılaştırılabilir
 * istatistik). Tablo, gelir, ceza ve sözleşme primleri tam motorla aynı yoldan işlenir.
 */

import { BALANCE } from '../balance';
import { coachOf } from '../career/managers';
import { applyCupResult, applyLeagueResult, fixtureRules, isNeutral, tieContext } from '../comp/cup';
import { stakeOutcome } from '../comp/tie';
import { clamp, exp } from '../core/detMath';
import { poisson } from '../core/dist';
import { deriveRng, type Rng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { attendance, matchdayIncome } from '../finance/tickets';
import { penSideOfPlayers } from '../match/shootout';
import { A, H, P, POS_LINE } from '../model/attrs';
import type { Club, Fixture, GameState, Player, PlayerStats } from '../model/state';
import { injuryDays, pickInjuryKind, relapseFactor } from '../player/injury';
import { bookCards, fixtureComp, fixtureDisc, fixtureScope, recordMatch, serveBan, statLine, yellowLimitOf } from '../player/stats';
import { physioFactor } from '../staff/staff';
import { selectionScore } from '../tactics/select';
import { noteAppearance } from '../transfer/deal';
import { canPlay, squadOf } from '../world/lookup';
import { bump } from './matchday';

const Q = BALANCE.quick;
const S = BALANCE.sim;
/** Eksik oyuncunun yerine sayılan güç. */
const MISSING_CA = 40;
const FULL_TIME = 90;
/** Hâlâ sahada olan oyuncunun çıkış dakikası (maç bitince gerçek bitiş dakikası yazılır). */
const OPEN = 999;
/** Zaman dilimleri: normal süre ve uzatma. */
const SEGMENTS: readonly number[] = [0, 45, 60, 75, 90];
const EXTRA: readonly number[] = [90, 105, 120];
/** Menajersiz kulüp: ortalama risk ve sabır. */
const NEUTRAL: readonly number[] = [3, 3, 0];
/** Skoru çevirmek için girilen hücum mevkileri ve skoru korumak için girilen savunma mevkileri. */
const ATTACK_POS: readonly number[] = [P.ST, P.AMC, P.AML, P.AMR];
const DEFEND_POS: readonly number[] = [P.DC, P.DM, P.DL, P.DR];
/** Bir mevkiye aday olmak için gereken en düşük yatkınlık (0..20). */
const MIN_FAMILIARITY = 10;

export interface QuickSide {
  /** İlk 11: [0] kaleci (varsa), sonra dizilişin mevki sırasıyla. */
  eleven: Player[];
  /** `eleven` ile aynı sırada: oyuncunun oynadığı mevki. */
  pos: number[];
  /** Yedek kulübesi: önce (varsa) kaleci, sonra en iyiler. */
  bench: Player[];
  strength: number;
}

/**
 * Sahaya çıkacak 11: kulübün dizilişindeki her mevkiye, oynayabilir oyunculardan o mevkide en iyi olan
 * (yorgunlar geriye düşer). Açgözlü atama: her adımda en yüksek puanlı (boş mevki, oyuncu) çifti yerleşir.
 */
export function quickSide(state: GameState, club: Club, benchSize = 9, disc = 0): QuickSide {
  const fit = squadOf(state, club).filter((p) => canPlay(state, club, p, disc));
  const slots = club.tactic.slots;
  // Puan tablosu: dizilişteki farklı mevkiler için bir kez hesaplanır (indeks = mevki).
  const scores: (number[] | undefined)[] = [];
  for (const slot of slots) {
    if (scores[slot.pos]) continue;
    const row = new Array<number>(fit.length);
    // Mevkiye hiç yatkın olmayanlar aday değildir (boş kalan yer en sonda güçle dolar): hesap da kısalır.
    for (let j = 0; j < fit.length; j++) row[j] = fit[j]!.pos[slot.pos]! >= MIN_FAMILIARITY ? selectionScore(fit[j]!, slot.pos) : -1;
    scores[slot.pos] = row;
  }
  const taken = new Array<boolean>(fit.length).fill(false);
  const chosen = new Array<number>(slots.length).fill(-1);
  for (let round = 0; round < slots.length; round++) {
    let bestSlot = -1;
    let bestPlayer = -1;
    let bestScore = -1;
    for (let i = 0; i < slots.length; i++) {
      if (chosen[i]! >= 0) continue;
      const pos = slots[i]!.pos;
      const row = scores[pos]!;
      for (let j = 0; j < fit.length; j++) {
        if (taken[j]) continue;
        if (row[j]! > bestScore) {
          bestScore = row[j]!;
          bestSlot = i;
          bestPlayer = j;
        }
      }
    }
    if (bestSlot < 0) break;
    chosen[bestSlot] = bestPlayer;
    taken[bestPlayer] = true;
  }
  // Uygun oyuncu kalmadıysa (ör. kaleci yok) boş mevkiler kalan en güçlülerle dolar.
  const rest = fit.map((_, j) => j).filter((j) => !taken[j]).sort((x, y) => fit[y]!.ca - fit[x]!.ca || fit[x]!.id - fit[y]!.id);
  for (let i = 0; i < slots.length && rest.length > 0; i++) {
    if (chosen[i]! >= 0) continue;
    chosen[i] = rest.shift()!;
    taken[chosen[i]!] = true;
  }
  const eleven: Player[] = [];
  const pos: number[] = [];
  for (let i = 0; i < slots.length; i++) {
    if (chosen[i]! < 0) continue;
    eleven.push(fit[chosen[i]!]!);
    pos.push(slots[i]!.pos);
  }
  const overall = (p: Player) => p.ca * (1 - Q.condWeight + (Q.condWeight * p.cond) / 100);
  const left = rest.map((j) => fit[j]!).sort((x, y) => overall(y) - overall(x) || x.id - y.id);
  const keeper = left.find((p) => p.pos[P.GK]! >= 15);
  const bench = keeper ? [keeper] : [];
  for (const p of left) {
    if (bench.length >= benchSize) break;
    if (p.pos[P.GK]! < 15) bench.push(p);
  }
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += eleven[i]?.ca ?? MISSING_CA;
  return { eleven, pos, bench, strength: sum / 11 };
}

/** Maçta süre alan oyuncu: oynadığı mevki ve sahada olduğu dakika aralığı [from, to). */
export interface QuickPart {
  p: Player;
  pos: number;
  from: number;
  to: number;
  started: boolean;
  yellow: number;
  red: boolean;
  /** Saha oyuncusu eldiveni giydiyse kaleye geçtiği dakika; yoksa -1. */
  goalFrom: number;
  /** Maçta sakatlandıysa sakatlık türü; yoksa -1. */
  hurt: number;
  /** İkinci sarı kartı göreceği dakika (o dakikada hâlâ sahadaysa); yoksa -1. */
  due: number;
}

/** Maç boyunca bir takımın durumu. */
interface Team {
  side: QuickSide;
  parts: QuickPart[];
  bench: Player[];
  subsLeft: number;
  /** Menajerin maç başında düşündüğü ve o ana kadar yaptığı (zorunlu olmayan) değişiklik sayısı. */
  planned: number;
  made: number;
  /** Menajerin karakteri [risk, sabır, uyum]. */
  coach: readonly number[];
  /** Diziliş kayması: skoru çevirmek için hücumcu değişiklik +1, skoru korumak için savunmacı değişiklik -1. */
  shift: number;
  /** Gol dakikaları. */
  goals: number[];
}

/** Hızlı maçın akışı: dünyaya işlenmeden önceki hâli (sınamalar da buradan okur). */
export interface QuickMatch {
  parts: [QuickPart[], QuickPart[]];
  /** Gol dakikaları [ev, deplasman]. */
  goals: [number[], number[]];
  /** Normal sürenin skoru [ev, deplasman]; uzatma oynanmadıysa boş. */
  reg: number[];
  /** Maçın bittiği dakika (90 ya da 120). */
  end: number;
}

const onPitch = (x: QuickPart): boolean => x.to === OPEN;
const inGoal = (x: QuickPart): boolean => x.pos === P.GK || x.goalFrom >= 0;
const isKeeper = (p: Player): boolean => p.pos[P.GK]! >= 15;

function part(p: Player, pos: number, from: number): QuickPart {
  return { p, pos, from, to: OPEN, started: from === 0, yellow: 0, red: false, goalFrom: -1, hurt: -1, due: -1 };
}

/** O an sahada olanların gücü: yeni giren oyuncu diridir (`fresh`); baştan eksik çıkılan yer düşük güçle sayılır. */
function power(team: Team, minute: number): number {
  let sum = 0;
  let n = 0;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    sum += x.p.ca * (!x.started && minute - x.from < Q.freshFor ? 1 + Q.fresh : 1);
    n++;
  }
  const missing = Math.max(0, 11 - team.side.eleven.length);
  return (sum + MISSING_CA * missing) / Math.max(1, n + missing);
}

function menOn(team: Team): number {
  let n = 0;
  for (const x of team.parts) if (onPitch(x)) n++;
  return n;
}

/** Kulübeden giren oyuncu: `pos` mevkisinde, `minute` dakikasında. */
function bringOn(team: Team, index: number, pos: number, minute: number): void {
  team.parts.push(part(team.bench[index]!, pos, minute));
  team.bench.splice(index, 1);
  team.subsLeft--;
}

/** Kulübeden `pos` için en iyi oyuncu (kaleciye kaleci, saha oyuncusuna saha oyuncusu); yoksa -1. */
function bestFor(team: Team, pos: number, needFit: boolean): number {
  let best = -1;
  let bestScore = -1;
  for (let j = 0; j < team.bench.length; j++) {
    const b = team.bench[j]!;
    if (isKeeper(b) !== (pos === P.GK)) continue;
    if (needFit && b.pos[pos]! < MIN_FAMILIARITY) continue;
    const score = selectionScore(b, pos);
    if (score > bestScore) {
      bestScore = score;
      best = j;
    }
  }
  return best;
}

/** Kulübeden verilen mevkilerden birine yatkın en iyi saha oyuncusu: [kulübe sırası, mevki]; yoksa null. */
function bestAmong(team: Team, positions: readonly number[]): [number, number] | null {
  let found: [number, number] | null = null;
  let bestScore = -1;
  for (let j = 0; j < team.bench.length; j++) {
    const b = team.bench[j]!;
    if (isKeeper(b)) continue;
    for (const pos of positions) {
      if (b.pos[pos]! < MIN_FAMILIARITY) continue;
      const score = selectionScore(b, pos);
      if (score > bestScore) {
        bestScore = score;
        found = [j, pos];
      }
    }
  }
  return found;
}

/** Çıkan oyuncunun yerine aynı mevkiye en uygun yedek: önce o mevkiye yatkın olan, yoksa aynı hatta yatkın olduğu mevki. */
function likeForLike(team: Team, pos: number): [number, number] | null {
  const fit = bestFor(team, pos, true);
  if (fit >= 0) return [fit, pos];
  if (pos !== P.GK) {
    const line = POS_LINE[pos]!;
    const same: number[] = [];
    for (let q = 1; q < POS_LINE.length; q++) if (POS_LINE[q] === line) same.push(q);
    const near = bestAmong(team, same);
    if (near) return near;
  }
  const any = bestFor(team, pos, false);
  return any >= 0 ? [any, pos] : null;
}

/**
 * Kalede kimse kalmadıysa (kaleci atıldı ya da sakatlanıp değiştirilemedi) kaleye birini geçirir: değişiklik
 * hakkı ve yedek kaleci varsa bir saha oyuncusu çıkar, yedek kaleci girer; yoksa bir saha oyuncusu eldiveni giyer.
 */
function coverGoal(team: Team, minute: number): void {
  let anyone = false;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    if (inGoal(x)) return;
    anyone = true;
  }
  if (!anyone) return;
  const keeper = team.bench.findIndex(isKeeper);
  if (keeper >= 0 && team.subsLeft > 0) {
    // Çıkan: en öndeki hattan, oradaki en zayıf oyuncu.
    let out: QuickPart | null = null;
    for (const x of team.parts) {
      if (!onPitch(x)) continue;
      if (!out || POS_LINE[x.pos]! > POS_LINE[out.pos]! || (POS_LINE[x.pos] === POS_LINE[out.pos] && x.p.ca < out.p.ca)) out = x;
    }
    out!.to = Math.max(out!.from + 1, minute);
    bringOn(team, keeper, P.GK, minute);
    return;
  }
  // Eldiveni giyen: kaleciliğe en yatkın, eşitlikte takımın en az kaybedeceği oyuncu.
  let pick: QuickPart | null = null;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    if (!pick || x.p.pos[P.GK]! > pick.p.pos[P.GK]! || (x.p.pos[P.GK] === pick.p.pos[P.GK] && x.p.ca < pick.p.ca)) pick = x;
  }
  pick!.goalFrom = minute;
}

/** Oyuncu oyundan çıkar (kart ya da sakatlık); kaledeyse kale doldurulur. */
function leave(team: Team, x: QuickPart, minute: number, replace: boolean): void {
  const keeper = inGoal(x);
  x.to = Math.max(x.from + 1, minute);
  if (replace && team.subsLeft > 0) {
    const sub = likeForLike(team, keeper ? P.GK : x.pos);
    // Sakatlanan kalecinin yerine saha oyuncusu girmez (aşağıda kale ayrıca doldurulur).
    if (sub && (!keeper || isKeeper(team.bench[sub[0]]!))) bringOn(team, sub[0], sub[1], x.to);
  }
  if (keeper) coverGoal(team, x.to);
}

/**
 * Menajerin değişiklikleri, `t0` dakikasındaki skora göre (`diff`: artı önde, eksi geride; çift maçlı turda toplam
 * skor). Geride olan erken değiştirir, savunmadan oyuncu alıp hücuma oyuncu sokar; önde olan geç değiştirir,
 * hücumdan alıp savunmaya sokar; berabereyken yorulan hatlar mevkisine göre yenilenir.
 */
function coachSubs(rng: Rng, team: Team, t0: number, t1: number, diff: number, window: number, last: boolean, maxSubs: number): void {
  if (team.subsLeft <= 0 || team.bench.length === 0) return;
  const mode = diff < 0 ? 1 : diff > 0 ? 2 : 0;
  const late = t0 >= Q.planFrom;
  const risk = team.coach[0]!;
  // Skoru çevirmesi gereken menajer planladığından bir değişiklik fazla yapabilir.
  if (mode === 1 && late && team.planned < maxSubs && rng.chance(Q.chaseExtraSub)) team.planned++;
  const left = Math.min(team.planned - team.made, team.subsLeft, team.bench.length);
  if (left <= 0) return;
  const share = last ? 1 : clamp(Q.subPlan[mode]![window]! * (1 + Q.subPatience * (3 - team.coach[1]!)), 0, 1);
  const weights = new Array<number>(team.parts.length).fill(0);
  for (let i = 0; i < left; i++) {
    if (!last && !rng.chance(share)) continue;
    if (team.subsLeft <= 0 || team.bench.length === 0) break;
    const keeperCover = team.bench.some(isKeeper);
    const outfieldCover = team.bench.some((b) => !isKeeper(b));
    // Çıkan: sahadakiler içinden; yorgunlar, sarı kartlılar ve duruşa göre fazlalık olan hat daha sık değişir.
    let total = 0;
    for (let k = 0; k < weights.length; k++) {
      const x = team.parts[k]!;
      const keeper = x.pos === P.GK;
      const open = onPitch(x) && x.goalFrom < 0 && x.from < t0 && (keeper ? keeperCover : outfieldCover);
      const line = POS_LINE[x.pos]!;
      weights[k] = open
        ? Q.subOffLine[line]! * (1 + (100 - x.p.cond) / 50) * (late ? Q.subOffMode[mode]![line]! : 1) * (x.yellow > 0 ? Q.subOffBooked : 1)
        : 0;
      total += weights[k]!;
    }
    if (!(total > 0)) break;
    const off = team.parts[rng.weightedIndex(weights)]!;
    const line = POS_LINE[off.pos]!;
    let pick: [number, number] | null = null;
    let shift = 0;
    if (late && off.pos !== P.GK) {
      if (mode === 1 && line <= 2 && rng.chance(Q.shape * (0.6 + 0.1 * risk))) {
        pick = bestAmong(team, ATTACK_POS);
        if (pick) shift = 1;
      } else if (mode === 2 && line >= 2 && rng.chance(Q.shape * (0.6 + 0.1 * (6 - risk)))) {
        pick = bestAmong(team, DEFEND_POS);
        if (pick) shift = -1;
      }
    }
    if (!pick) pick = likeForLike(team, off.pos);
    if (!pick) continue;
    const minute = t0 === 45 ? 46 : rng.int(t0 + 1, t1 - 1);
    off.to = Math.max(off.from + 1, minute);
    bringOn(team, pick[0], pick[1], off.to);
    team.made++;
    team.shift += shift;
    weights.push(0);
  }
}

/** Dilim içindeki kartlar ve sakatlıklar; kartlar skora da bakar (geride kalan takım daha sert oynar). */
function incidents(rng: Rng, team: Team, t0: number, t1: number, last: number, diff: number, today: number): void {
  const heat = t0 >= 45 && diff < 0 ? 1 + Q.cardTrail * Math.min(2, -diff) : 1;
  const count = team.parts.length;
  for (let k = 0; k < count; k++) {
    const x = team.parts[k]!;
    if (!onPitch(x)) continue;
    const start = Math.max(t0, x.from);
    if (start >= t1) continue;
    const len = (t1 - start) / FULL_TIME;
    const pos = x.goalFrom >= 0 ? P.GK : x.pos;
    const temper = 0.6 + (0.4 * x.p.attrs[A.aggression]!) / 120;
    if (x.yellow === 0) {
      // Dakikası eşit dağılan tek bir sarı kart: o ana kadar görmemiş olana koşullu olasılık.
      const base = Q.yellowPos[pos]! * temper;
      if (rng.chance(((base * len) / Math.max(0.2, 1 - (base * (start - x.from)) / FULL_TIME)) * heat)) {
        x.yellow = 1;
        const minute = rng.int(start, t1 - 1);
        if (rng.chance(Q.secondYellow)) x.due = minute < last - 1 ? rng.int(minute + 1, last - 1) : minute;
      }
    }
    if (x.due >= 0 && x.due < t1) {
      x.yellow = 2;
      x.red = true;
      leave(team, x, x.due, false);
      continue;
    }
    if (rng.chance(Q.red * len * temper)) {
      x.red = true;
      leave(team, x, rng.int(start, t1 - 1), false);
      continue;
    }
    // Sakatlık: yatkınlık, yorgunluk ve sakatlıktan yeni dönmüş olmanın (maç eksiği) riski ayrı ayrı çarpar.
    const tired = x.p.cond < 70 ? 1 + (70 - x.p.cond) / 40 : 1;
    const risk = Q.injury * len * (0.5 + x.p.hidden[H.injuryProne]! / 20) * tired * relapseFactor(x.p.back, x.p.sharp, today);
    if (rng.float() < risk) {
      x.hurt = pickInjuryKind(rng);
      // Darbe alan oyuna devam eder; diğerleri çıkar (hak varsa yerine yedek girer).
      if (x.hurt !== 0) leave(team, x, rng.int(start, t1 - 1), true);
    }
  }
}

/** Takımın duruşunun gol beklentisine etkisi (logaritmik): [kendi golü, rakibin golü]. */
function posture(team: Team, t0: number, diff: number): [number, number] {
  let own = Q.shiftFor * team.shift;
  let other = Q.shiftAgainst * team.shift;
  if (t0 >= Q.planFrom && diff !== 0) {
    const risk = team.coach[0]!;
    if (diff < 0) {
      const k = Math.min(2, -diff) * (0.7 + 0.1 * risk);
      own += Q.chaseFor * k;
      other += Q.chaseAgainst * k;
    } else {
      const k = 0.7 + 0.1 * (6 - risk);
      own -= Q.holdFor * k;
      other -= Q.holdAgainst * k;
    }
  }
  return [own, other];
}

/**
 * Maçı dilim dilim oynatır; dünyaya dokunmaz. `tie`: turu belirleyen kupa maçında eşleşmenin önceki skoru
 * [ev, deplasman] (tek maçta [0, 0]); verilirse 90 dakika sonunda toplam skor eşitken uzatma oynanır.
 */
export function playQuick(
  rng: Rng, sides: readonly [QuickSide, QuickSide], coaches: readonly [readonly number[] | null, readonly number[] | null],
  maxSubs: number, edge: number, tie: readonly number[] | null, today: number,
): QuickMatch {
  const teams = sides.map((side, i): Team => ({
    side,
    parts: side.eleven.map((p, k) => part(p, side.pos[k]!, 0)),
    bench: [...side.bench],
    subsLeft: Math.min(maxSubs, side.bench.length),
    planned: Math.min(rng.weightedIndex(Q.subsUsed), maxSubs, side.bench.length),
    made: 0,
    coach: coaches[i] ?? NEUTRAL,
    shift: 0,
    goals: [],
  })) as [Team, Team];
  const agg = tie ?? [0, 0];
  const lead = (s: number): number => teams[s]!.goals.length + agg[s]! - teams[1 - s]!.goals.length - agg[1 - s]!;
  const start = [teams[0].parts.length, teams[1].parts.length];
  const segment = (t0: number, t1: number, last: number, window: number, final: boolean): void => {
    const diff = [lead(0), lead(1)];
    if (t0 >= 45) for (let s = 0; s < 2; s++) coachSubs(rng, teams[s]!, t0, t1, diff[s]!, window, final, maxSubs);
    const before = [menOn(teams[0]), menOn(teams[1])];
    const gloves = [0, 0];
    for (let s = 0; s < 2; s++) {
      incidents(rng, teams[s]!, t0, t1, last, diff[s]!, today);
      gloves[s] = teams[s]!.parts.some((x) => onPitch(x) && x.goalFrom >= 0) ? 1 : 0;
    }
    const strength = ((power(teams[0], t0) - power(teams[1], t0)) * Q.strength) / 2;
    const stance = [posture(teams[0], t0, diff[0]!), posture(teams[1], t0, diff[1]!)];
    const half = Q.halfGoals[t0 >= 45 ? 1 : 0]!;
    for (let s = 0; s < 2; s++) {
      const o = 1 - s;
      // Dilim içinde eksilen oyuncu yarım sayılır.
      const lost = start[s]! - (before[s]! + menOn(teams[s]!)) / 2;
      const lostOther = start[o]! - (before[o]! + menOn(teams[o]!)) / 2;
      const log = (s === 0 ? strength + edge : -strength - edge) + stance[s]![0] + stance[o]![1]
        - Q.manFor * lost + Q.manAgainst * lostOther + Q.gloves * gloves[o]!;
      const n = poisson(rng, Q.goals * exp(log) * ((t1 - t0) / FULL_TIME) * half);
      for (let g = 0; g < n; g++) teams[s]!.goals.push(rng.int(t0, t1 - 1));
    }
  };
  for (let i = 0; i + 1 < SEGMENTS.length; i++) segment(SEGMENTS[i]!, SEGMENTS[i + 1]!, FULL_TIME, i - 1, i + 2 === SEGMENTS.length);
  let reg: number[] = [];
  let end = FULL_TIME;
  if (tie && lead(0) === 0) {
    // Uzatma: bir değişiklik hakkı daha; menajer kalan haklarını burada kullanır.
    reg = [teams[0].goals.length, teams[1].goals.length];
    end = EXTRA[EXTRA.length - 1]!;
    for (const team of teams) {
      const more = Math.min(BALANCE.cup.extraSubs, team.bench.length - team.subsLeft);
      if (more > 0) team.subsLeft += more;
      if (team.planned < team.made + team.subsLeft && rng.chance(Q.subExtra)) team.planned++;
    }
    for (let i = 0; i + 1 < EXTRA.length; i++) segment(EXTRA[i]!, EXTRA[i + 1]!, end, 1, i + 2 === EXTRA.length);
  }
  for (const team of teams) {
    for (const x of team.parts) if (onPitch(x)) x.to = end;
    team.goals.sort((a, b) => a - b);
  }
  return { parts: [teams[0].parts, teams[1].parts], goals: [teams[0].goals, teams[1].goals], reg, end };
}

/** Maçı sahada bitiren oyuncular (kaleci dahil): penaltı atışlarına bunlar çıkar. */
export function quickFinishers(parts: readonly QuickPart[], end: number): Player[] {
  return parts.filter((x) => x.to >= end && !x.red).map((x) => x.p);
}

/** Maç bittiğinde kalede duran oyuncu (yedek kaleci ya da eldiveni giyen saha oyuncusu da olabilir). */
export function quickKeeper(parts: readonly QuickPart[], end: number): Player | null {
  const x = parts.find((q) => q.to >= end && !q.red && inGoal(q));
  return x ? x.p : null;
}

/** Beceri çarpanı: ortalamada 1, üstünde doğrusal artar, altında 1/(1+x) ile azalır (hep pozitif, ucuz). */
const skillFactor = (skill: number, scale: number) => {
  const x = (skill - Q.skillMid) / scale;
  return x >= 0 ? 1 + x : 1 / (1 - x);
};
const scorerSkill = (p: Player) => skillFactor(0.5 * p.attrs[A.finishing]! + 0.25 * p.attrs[A.offTheBall]! + 0.25 * p.attrs[A.composure]!, Q.goalSkill);
const creatorSkill = (p: Player) => skillFactor(0.4 * p.attrs[A.passing]! + 0.35 * p.attrs[A.vision]! + 0.25 * p.attrs[A.crossing]!, Q.assistSkill);

/** Maçın yarışma bilgisi: istatistik satırı ve kart cezası buna göre işlenir. */
interface MatchScope {
  scope: number;
  comp: number;
  disc: number;
  yellowLimit: number;
}

/** Gollerin sahipleri: her gol, dakikasında sahada olanlar arasından mevki ve beceriye göre dağıtılır. */
export function quickCredits(rng: Rng, parts: readonly QuickPart[], minutes: readonly number[]): { scored: number[]; assisted: number[] } {
  const scored = new Array<number>(parts.length).fill(0);
  const assisted = new Array<number>(parts.length).fill(0);
  const finish = parts.map((x) => scorerSkill(x.p));
  const create = parts.map((x) => creatorSkill(x.p));
  const weights = new Array<number>(parts.length);
  // O dakikada oynadığı mevki: eldiveni giyen saha oyuncusu o andan sonra kalecidir.
  const posAt = (x: QuickPart, minute: number) => (x.goalFrom >= 0 && minute >= x.goalFrom ? P.GK : x.pos);
  for (const minute of minutes) {
    // Çıkan, atılan ya da henüz girmemiş oyuncu gol atamaz, asist yapamaz.
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = minute >= x.from && minute < x.to ? Q.goalPos[posAt(x, minute)]! * finish[i]! : 0;
      total += weights[i]!;
    }
    if (!(total > 0)) continue;
    const scorer = rng.weightedIndex(weights);
    scored[scorer]!++;
    if (!rng.chance(Q.assistRate)) continue;
    total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = i !== scorer && minute >= x.from && minute < x.to ? Q.assistPos[posAt(x, minute)]! * create[i]! : 0;
      total += weights[i]!;
    }
    if (total > 0) assisted[rng.weightedIndex(weights)]!++;
  }
  return { scored, assisted };
}

/** `outcome`: 2 kazandı, 1 berabere, 0 kaybetti (turu belirleyen kupa maçında tur atlayan kazanmış sayılır). */
function playSide(
  state: GameState, rng: Rng, club: Club, side: QuickSide, parts: readonly QuickPart[], minutes: readonly number[], conceded: number,
  outcome: number, ms: MatchScope,
): void {
  if (parts.length === 0) return;
  const goals = minutes.length;
  const { scored, assisted } = quickCredits(rng, parts, minutes);
  const delta = S.moraleResult[2 - outcome]!;
  let best: Player | null = null;
  let bestLine: PlayerStats | null = null;
  let bestRating = 0;
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i]!;
    const p = x.p;
    const mins = Math.max(1, x.to - x.from);
    const share = mins / FULL_TIME;
    const weight = Math.min(1, share);
    const rating = clamp(
      Math.round(
        rng.normal(Q.rating + ((p.ca - side.strength) * Q.ratingPerCa + (goals - conceded) * Q.ratingPerGoalDiff) * weight, Q.ratingSpread * (0.5 + 0.5 * weight)) +
          scored[i]! * Q.ratingGoal + assisted[i]! * Q.ratingAssist - (x.red ? Q.ratingRed : 0),
      ),
      40, 100,
    );
    // Şut: beklenen sayı rastgele yuvarlanır (ortalama korunur); iyi bitirici biraz daha çok şut çeker.
    const shots = Math.max(scored[i]!, Math.floor(Q.shotPos[x.pos]! * share * (0.75 + 0.25 * scorerSkill(p)) + rng.float()));
    const clean = conceded === 0 && mins >= 45 && POS_LINE[x.pos]! <= 1;
    // Kısa süre alan oyuncunun puanı sezon ortalamasına ve forma girmez (tam motorla aynı eşik).
    const counted = mins >= BALANCE.rating.minRated;
    // Sezon toplamına ve o gün forması giyilen kulüp + yarışma satırına birlikte yazılır.
    const line = statLine(p, club.id, ms.scope, ms.comp);
    recordMatch(p.stats, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, counted ? rating : 0, clean);
    recordMatch(line, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, counted ? rating : 0, clean);
    if (rating > bestRating) {
      best = p;
      bestLine = line;
      bestRating = rating;
    }
    const deal = p.contract;
    if (deal) {
      const bonus = (x.started ? deal.appFee : 0) + deal.goalBonus * scored[i]!;
      if (bonus > 0) spend(club, L.wages, bonus);
    }
    noteAppearance(state, p);
    p.cond = Math.max(1, p.cond - Math.max(1, Math.round(rng.int(Q.cond[0]!, Q.cond[1]!) * share)));
    if (mins >= S.heavyMins) p.played = state.today;
    p.sharp = Math.min(100, p.sharp + Math.round(S.sharpGain * share));
    if (counted) bump(p.form, rating, 5);
    p.morale = clamp(p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0), 0, 100);
    bookCards(p, x.yellow, x.red, ms.disc, ms.yellowLimit, S.redBan);
    if (x.hurt >= 0) {
      const until = state.today + Math.max(1, Math.round(injuryDays(rng, x.hurt) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
      if (!p.injury || p.injury.until < until) p.injury = { kind: x.hurt, until };
    }
  }
  if (best) best.stats.motm++;
  if (bestLine) bestLine.motm++;
}

/** Fikstürün hızlı maç akışı (dünyaya işlenmeden): kadrolar, menajerler ve eşleşme bilgisi durumdan okunur. */
export function quickMatch(state: GameState, fixture: Fixture, rng: Rng): { match: QuickMatch; sides: [QuickSide, QuickSide] } {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rules = fixtureRules(state, fixture);
  const disc = fixtureDisc(state, fixture);
  const h = quickSide(state, home, rules.bench, disc);
  const a = quickSide(state, away, rules.bench, disc);
  const edge = isNeutral(state, fixture) ? 0 : Q.home / 2;
  const tie = fixture.cup >= 0 ? tieContext(state, fixture) : null;
  return { match: playQuick(rng, [h, a], [coachOf(state, home), coachOf(state, away)], rules.subs, edge, tie, state.today), sides: [h, a] };
}

/** Fikstürü hızlı sonuçla oynatır ve sonucu dünyaya işler. */
export function quickFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): void {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rng = deriveRng(state.meta.seed, 'quick', state.season, fixture.id);
  // Maça çıkmayan cezalıların cezası bir maç azalır (kadro seçilmeden önce bakılır: cezalı zaten seçilemez).
  const ms: MatchScope = {
    scope: fixtureScope(state, fixture), comp: fixtureComp(fixture), disc: fixtureDisc(state, fixture), yellowLimit: yellowLimitOf(state, fixture),
  };
  const disc = ms.disc;
  const banned = [home, away].flatMap((club) => squadOf(state, club).filter((p) => p.susp[disc]! > 0));
  const { match, sides } = quickMatch(state, fixture, rng);
  const [hp, ap] = match.parts;
  const hg = match.goals[0].length;
  const ag = match.goals[1].length;
  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  applyLeagueResult(state, fixture);
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  // Penaltılara giderse maçı sahada bitirenler atar, kaleyi o an kalede duran oyuncu korur.
  const pen = (parts: readonly QuickPart[], club: Club) =>
    penSideOfPlayers(quickFinishers(parts, match.end), club.tactic.pens, quickKeeper(parts, match.end));
  applyCupResult(
    state, fixture,
    fixture.cup >= 0 ? [pen(hp, home), pen(ap, away)] : undefined,
    match.reg.length === 2 ? [hg - match.reg[0]!, ag - match.reg[1]!] : undefined,
  );
  // Moral: turu belirleyen maçta tur atlayan kazanmış sayılır (penaltılar ve toplam skor dahil).
  playSide(state, rng, home, sides[0], hp, match.goals[0], ag, stakeOutcome(state, fixture, home.id), ms);
  playSide(state, rng, away, sides[1], ap, match.goals[1], hg, stakeOutcome(state, fixture, away.id), ms);
  for (const p of banned) serveBan(p, disc);
}
