/**
 * Piyasa değeri ve maaş beklentisi. Değer yalnızca herkesin görebildiği bilgiden doğar: yetenek, yaş, mevki,
 * süre, performans, sözleşme ve emsal bedeller. Gizli potansiyel (PA) burada hiç okunmaz; aynı görünen iki
 * oyuncunun potansiyeli farklı olsa da piyasa tahmini aynıdır.
 */

import { BALANCE } from '../balance';
import { clamp, exp, pow } from '../core/detMath';
import { ageOn, type Day } from '../core/gameDate';
import type { GameState, Player } from '../model/state';
import { GROUP_COUNT, groupOf } from './groups';

const B = BALANCE.player;
const E = BALANCE.economy;
const K = BALANCE.contract;

/** Parayı okunur basamağa yuvarlar: 2 anlamlı basamak, 5'in katları. */
export function roundMoney(amount: number): number {
  if (amount <= 0) return 0;
  let step = 1;
  while (amount / step >= 100) step *= 10;
  const unit = step / 2 >= 1 ? step / 2 : 1;
  return Math.round(amount / unit) * unit;
}

/** Değerlemenin dünyadan aldığı bilgi: kulüplerin oynadığı maçlar ve mevki gruplarının emsal çarpanı. */
export interface MarketContext {
  /** Kulüp kimliğiyle: bu sezon oynanan lig maçı ve sezonun toplam lig maçı. */
  played: readonly number[];
  total: readonly number[];
  /** Mevki grubuyla: emsal bedellerden gelen çarpan (1 = nötr). */
  heat: readonly number[];
}

const NEUTRAL: MarketContext = { played: [], total: [], heat: [] };

export function neutralHeat(): number[] {
  return new Array<number>(GROUP_COUNT).fill(1);
}

export function marketContext(state: GameState): MarketContext {
  const played = new Array<number>(state.clubs.length).fill(0);
  const total = new Array<number>(state.clubs.length).fill(0);
  for (const comp of state.comps) {
    const games = Math.max(1, (comp.table.length - 1) * 2);
    for (const row of comp.table) {
      played[row.club] = row.p;
      total[row.club] = games;
    }
  }
  return { played, total, heat: state.transfers.heat };
}

function ageFactor(age: number, keeper: boolean): number {
  const index = age - 27 - (keeper ? B.keeperAgeShift : 0);
  if (index <= 0) return 1;
  return B.ageValue[Math.min(index, B.ageValue.length - 1)]!;
}

/** Yaşa göre piyasanın biçtiği gelişme beklentisi (yetenek puanı). */
export function promiseAt(age: number): number {
  const index = Math.max(0, age - 16);
  return index < E.promiseByAge.length ? E.promiseByAge[index]! : 0;
}

interface Track {
  /** Süre payı 0..1; yeterli veri yoksa null. */
  share: number | null;
  /** Performans çarpanındaki sapma (ör. +0,12). */
  perf: number;
}

/** Oyuncunun son bir sezona yayılan süre payı ve performansı: bu sezon ile geçen sezon, sezonun ilerleyişine göre harmanlanır. */
export function trackRecord(player: Player, ctx: MarketContext = NEUTRAL): Track {
  const club = player.clubId;
  const played = club === null ? 0 : ctx.played[club] ?? 0;
  const total = club === null ? 0 : ctx.total[club] ?? 0;
  const progress = total > 0 ? clamp(played / total, 0, 1) : 0;
  let lastSeason = -1;
  for (const h of player.history) if (h.season > lastSeason) lastSeason = h.season;
  let lastApps = 0;
  let lastSum = 0;
  let lastRated = 0;
  if (lastSeason >= 0) {
    for (const h of player.history) {
      if (h.season !== lastSeason) continue;
      lastApps += h.apps;
      if (h.avg > 0) {
        lastSum += h.avg * h.apps;
        lastRated += h.apps;
      }
    }
  }
  const s = player.stats;
  const cur = played > 0 ? clamp(s.mins / (played * 90), 0, 1) : 0;
  let share: number | null;
  if (lastSeason < 0) share = played >= E.minMatches ? cur : null;
  else {
    const last = clamp(lastApps / Math.max(1, total > 0 ? total : 34), 0, 1);
    share = played >= E.minMatches || lastApps > 0 || s.mins > 0 ? cur * progress + last * (1 - progress) : null;
  }
  const n1 = s.rated;
  const n2 = lastRated * (1 - progress);
  let perf = 0;
  if (n1 + n2 > 0) {
    const avg = (s.ratingSum + (lastRated > 0 ? (lastSum / lastRated) * n2 : 0)) / (n1 + n2);
    perf = clamp((avg - E.perfMid) * E.perfScale * Math.min(1, (n1 + n2) / E.perfGames), E.perfRange[0]!, E.perfRange[1]!);
  }
  return { share, perf };
}

/** Sözleşmenin kalan süresine göre çarpan: iki yıl ve üstü tam değer, bitime doğru kademesiz düşer. */
export function contractFactor(daysLeft: number): number {
  if (daysLeft >= E.contractFull) return 1;
  const gone = 1 - Math.max(0, daysLeft) / E.contractFull;
  return 1 - (1 - E.contractFloor) * pow(gone, E.contractCurve);
}

/** Değerlemeye giren "görünen yetenek": yetenek + (genç oyuncuda) yaşın, sürenin ve performansın biçtiği beklenti. */
function publicAbility(player: Player, age: number, track: Track): number {
  let promise = promiseAt(age);
  if (promise > 0 && age <= E.youngAge) {
    const byShare = track.share === null ? 1 : 1 + (track.share - E.promiseMid) * E.promiseSlope;
    promise *= Math.max(0.5, byShare + track.perf * E.promisePerf);
  }
  return player.ca + promise;
}

/** Piyasa tahmini. `ctx` verilmezse süre ve emsal nötr sayılır (kariyer başı, tekil testler). */
export function marketValue(player: Player, today: Day, ctx: MarketContext = NEUTRAL): number {
  const age = ageOn(player.birth, today);
  const group = groupOf(player);
  const track = trackRecord(player, ctx);
  let value = B.valueBase * exp(B.valueGrowth * (publicAbility(player, age, track) - 100)) * ageFactor(age, group === 0);
  value *= E.groupValue[group]!;
  value *= 1 + track.perf;
  if (age > E.youngAge && track.share !== null) value *= 1 + E.minutes * (track.share - E.minutesMid);
  if (player.contract) value *= contractFactor(player.contract.end - today);
  value *= ctx.heat[group] ?? 1;
  return Math.max(B.minValue, roundMoney(value));
}

/** Dünyanın bugünkü haliyle piyasa tahmini (tek oyuncu için; toplu güncellemede `marketContext` bir kez kurulur). */
export function valueOf(state: GameState, player: Player): number {
  return marketValue(player, state.today, marketContext(state));
}

/**
 * Tahminin güven aralığı [alt, üst]: genç ve az süre almış oyuncuda genişler. Oyuncunun bilinen verisine bağlıdır,
 * potansiyeline değil.
 */
export function valueBand(player: Player, today: Day, ctx: MarketContext = NEUTRAL): [number, number] {
  const age = ageOn(player.birth, today);
  const track = trackRecord(player, ctx);
  let half = E.band;
  if (age <= E.youngAge) half += E.bandYoung;
  if (track.share === null || track.share < 0.25) half += E.bandLowMinutes;
  return [Math.max(B.minValue, roundMoney(player.value * (1 - half))), roundMoney(player.value * (1 + half))];
}

/** Oyuncunun yeni sözleşmede isteyeceği haftalık maaş. */
export function wageDemand(player: Player, today: Day): number {
  const age = ageOn(player.birth, today);
  const ability = player.ca + (age <= E.youngAge ? promiseAt(age) * E.wagePromise : 0);
  let wage = B.wageBase * exp(B.wageGrowth * (ability - 100));
  if (age <= 19) wage *= 0.6;
  else if (age <= 21) wage *= 0.8;
  else if (age >= 34) wage *= 0.75;
  return Math.max(B.minWage, roundMoney(wage));
}

/** Haftalık beklentiyi standart pakete böler: maaş + maç başı ücret + (hücum oyuncusunda) gol primi. */
export function splitDemand(demand: number, role: number, group: number): { wage: number; appFee: number; goalBonus: number } {
  const apps = K.expectedApps[role]!;
  const annual = demand * 52;
  const appFee = role <= 2 ? roundMoney((annual * K.appFeeShare) / apps) : 0;
  const perApp = K.goalsPerApp[group]!;
  const goalBonus = group >= 4 && role <= 2 ? roundMoney((annual * K.goalBonusShare) / (apps * perApp)) : 0;
  const rest = demand - (appFee * apps + goalBonus * apps * perApp) / 52;
  return { wage: Math.max(B.minWage, roundMoney(rest)), appFee, goalBonus };
}
