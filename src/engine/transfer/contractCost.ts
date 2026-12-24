/**
 * Kulübe toplam maliyet (V4): bir sözleşmenin (ve varsa bonservisin) kasaya etkisi, kullanıcının teklif ekranı ve YZ
 * kulüplerinin ödeme gücü kararı için TEK hesap.
 *
 * Dört satır:
 * - `thisSeason` — bu sezon (30 Haziran'a kadar) kasadan çıkacak kesin tutar: kalan günlerin ücreti ve menajer payı,
 *   imza parası, peşin bonservis ve bu sezona düşen taksitler.
 * - `annual` — yıllık garanti: sözleşmenin ilk sezonunun haftalık ücreti × 52 (+ menajer payı).
 * - `total` — sözleşme boyunca garanti: bütün sezonların ücreti (kademeli ücrette sezon sezon), menajer payı, imza
 *   parası, peşin bonservis ve taksitler.
 * - `contingent` — şartlar gerçekleşirse ek maliyet: rolün beklediği maç ve gol sayısıyla maç ücreti ve gol primi
 *   (sözleşme boyunca) ve transfer anlaşmasındaki maç sayısı bonusu.
 *
 * Primler "olası" maliyettir: oyuncu oynamazsa ödenmez. Tutarlar oyun parasıyla, haftalık brüt ücretten hesaplanır
 * (açıklanmış sözleşmenin net/brüt ve kur ayrımı `world/dealCost.ts` içinde kalır).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import type { Club, Contract, ContractTerms, DealTerms, GameState, Player, SquadRole } from '../model/state';
import { groupOf as groupOf_i } from '../player/groups';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { contractEnd as contractEnd_i, standardTerms as standardTerms_i, wageInSeason as wageInSeason_i } from './contract';
import { arrivals as arrivals_i } from './pending';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const groupOf = groupOf_i;
const contractEnd = contractEnd_i;
const standardTerms = standardTerms_i;
const wageInSeason = wageInSeason_i;
const findPlayer = findPlayer_i;
const arrivals = arrivals_i;

const C = BALANCE.contract;

/** Bir sezonun payı. */
export interface CostSeason {
  /** Sezon (başladığı yıl). */
  season: number;
  /** O sezonun haftalık ücreti. */
  weekly: number;
  /** Sezonda ödenecek garanti tutar (ücret + menajer payı; imza ve bonservis ilk sezonda). */
  guaranteed: number;
  /** Sezonda beklenen primler (olası). */
  contingent: number;
}

export interface ContractCost {
  thisSeason: number;
  annual: number;
  total: number;
  contingent: number;
  /** Maaş bütçesine binecek haftalık yük: ilk sezonun ücreti + menajer payı + beklenen primlerin haftalığı. */
  weeklyLoad: number;
  parts: {
    wages: number;
    agent: number;
    signing: number;
    feeNow: number;
    feeLater: number;
    /** Taksitlerin bu sezona düşen kısmı. */
    feeThisSeason: number;
    appFees: number;
    goalBonuses: number;
    feeBonus: number;
  };
  seasons: CostSeason[];
  start: number;
  end: number;
}

/** Maliyet hesabının girdisi: sözleşme (ya da önerilen şartlar) ve varsa bonservis. */
export interface CostInput {
  /** Ücretin işlemeye başladığı ve bittiği gün (dahil). */
  start: number;
  end: number;
  /** Sezonun haftalık brüt ücreti. */
  wageIn: (season: number) => number;
  signing: number;
  /** İmza parası henüz ödenmedi mi (önerilen sözleşmede evet, yürürlüktekinde hayır). */
  signingDue: boolean;
  appFee: number;
  goalBonus: number;
  role: SquadRole;
  /** Mevki grubu (beklenen gol için). */
  group: number;
  /** Menajer payı (on binde). */
  agentBp: number;
  /** Bonservis: peşin, taksit toplamı, taksit sayısı, maç sayısı bonusu. */
  fee: Pick<DealTerms, 'fee' | 'later' | 'months' | 'bonus'> | null;
}

let seasonDayMemo = Number.NaN;
let seasonOfDayMemo = 0;

/** Günün ait olduğu sezon (Temmuz'da başlar); son sorulan gün hatırlanır (saf önbellek). */
function seasonOfDay(day: number): number {
  if (day === seasonDayMemo) return seasonOfDayMemo;
  const d = toYmd(day);
  seasonOfDayMemo = d.month >= 7 ? d.year : d.year - 1;
  seasonDayMemo = day;
  return seasonOfDayMemo;
}

/** Bugünden sonra, bu sezonun sonuna (30 Haziran) kadar gelen ay başı sayısı (taksitler ay başında ödenir). */
function monthStartsLeft(today: number, season: number): number {
  const d = toYmd(today);
  return Math.max(0, (season + 1) * 12 + 6 - (d.year * 12 + d.month));
}

/** Bir sezonda rolün beklediği ilk 11 maçı ve gol. */
function expectedPerSeason(role: SquadRole, group: number): { apps: number; goals: number } {
  const apps = C.expectedApps[role]!;
  return { apps, goals: apps * C.goalsPerApp[group]! };
}

/** Maliyet satırları. `today` ve `season` oyunun bugünü ve sezonu. */
export function costOf(today: number, season: number, input: CostInput): ContractCost {
  const exp = expectedPerSeason(input.role, input.group);
  const perSeasonBonus = input.appFee * exp.apps + input.goalBonus * exp.goals;
  const seasons: CostSeason[] = [];
  let wages = 0;
  let agent = 0;
  let contingentBonus = 0;
  let thisSeason = 0;
  let firstWeekly: number | null = null;
  const first = seasonOfDay(input.start);
  for (let s = first; fromYmd(s, 7, 1) <= input.end; s++) {
    const from = Math.max(input.start, fromYmd(s, 7, 1));
    const until = Math.min(input.end, fromYmd(s + 1, 6, 30));
    const days = until - from + 1;
    if (days <= 0) continue;
    const weekly = input.wageIn(s);
    if (firstWeekly === null) firstWeekly = weekly;
    const w = (weekly * days) / 7;
    const a = (w * input.agentBp) / 10000;
    const b = (perSeasonBonus * days) / 365;
    wages += w;
    agent += a;
    contingentBonus += b;
    if (s === season) thisSeason += w + a;
    seasons.push({ season: s, weekly, guaranteed: Math.round(w + a), contingent: Math.round(b) });
  }
  const signing = input.signingDue ? input.signing : 0;
  const feeNow = input.fee ? input.fee.fee : 0;
  const feeLater = input.fee ? input.fee.later : 0;
  const months = input.fee && input.fee.later > 0 ? Math.max(1, input.fee.months) : 0;
  const feeThisSeason = months > 0 ? Math.round((feeLater * Math.min(months, monthStartsLeft(today, season))) / months) : 0;
  const startsNow = seasonOfDay(input.start) <= season;
  if (startsNow) thisSeason += signing + feeNow + feeThisSeason;
  if (seasons.length > 0) seasons[0]!.guaranteed += Math.round(signing + feeNow);
  const feeBonus = input.fee ? input.fee.bonus : 0;
  const weekly = firstWeekly ?? 0;
  const appShare = perSeasonBonus > 0 ? (input.appFee * exp.apps) / perSeasonBonus : 0;
  return {
    thisSeason: Math.round(thisSeason),
    annual: Math.round(weekly * 52 * (1 + input.agentBp / 10000)),
    total: Math.round(wages + agent + signing + feeNow + feeLater),
    contingent: Math.round(contingentBonus + feeBonus),
    weeklyLoad: Math.round(weekly * (1 + input.agentBp / 10000) + perSeasonBonus / 52),
    parts: {
      wages: Math.round(wages), agent: Math.round(agent), signing: Math.round(signing), feeNow: Math.round(feeNow), feeLater: Math.round(feeLater),
      feeThisSeason, appFees: Math.round(contingentBonus * appShare), goalBonuses: Math.round(contingentBonus * (1 - appShare)), feeBonus: Math.round(feeBonus),
    },
    seasons,
    start: input.start,
    end: input.end,
  };
}

export interface TermsCostOptions {
  /** Bonservis (transfer teklifi); serbest oyuncuda ve yenilemede yok. */
  deal?: Pick<DealTerms, 'fee' | 'later' | 'months' | 'bonus'> | null;
  /** Ön anlaşma: sözleşme gelecek sezon başlar, imza parası o gün ödenir. */
  pre?: boolean;
}

/** Önerilen şartların kulübe maliyeti (sözleşme bugün başlar; ön anlaşmada gelecek sezonun ilk günü). */
export function termsCost(state: GameState, player: Player, terms: ContractTerms, options: TermsCostOptions = {}): ContractCost {
  const pre = options.pre === true;
  const start = pre ? fromYmd(state.season + 1, 7, 1) : state.today;
  // Ön anlaşmanın bitişi sözleşme imzalandığı (gelecek) sezondan sayılır.
  const end = pre ? fromYmd(state.season + 1 + Math.max(1, terms.years), 6, 30) : contractEnd(state, terms.years);
  return costOf(state.today, state.season, {
    start, end, wageIn: () => terms.wage, signing: terms.signing, signingDue: true, appFee: terms.appFee, goalBonus: terms.goalBonus,
    role: terms.role, group: groupOf(player), agentBp: 0, fee: options.deal ?? null,
  });
}

/** Yürürlükteki sözleşmenin yarından bitişine kadar kalan maliyeti (kademeli ücret sezon sezon; imza parası ödenmiş). */
export function contractCostOf(state: GameState, player: Player, contract: Contract | null = player.contract): ContractCost | null {
  if (!contract) return null;
  return costOf(state.today, state.season, {
    start: state.today + 1, end: contract.end, wageIn: (s) => wageInSeason(contract, s), signing: contract.signing,
    signingDue: false, appFee: contract.appFee, goalBonus: contract.goalBonus, role: contract.role, group: groupOf(player),
    agentBp: contract.agentBp, fee: null,
  });
}

/**
 * YZ kulübünün bu oyuncuya önereceği standart sözleşmenin haftalık yükü: kullanıcının teklif ekranındaki hesabın
 * aynısı (`termsCost`). Ödeme gücü kararında maaş bütçesindeki boşlukla karşılaştırılır.
 */
export function aiWeeklyLoad(state: GameState, player: Player, club: Club, years = 3): number {
  const terms = standardTerms(state, player, club, years);
  // Kısa yol: bugün başlayan sabit ücretli sözleşmede `termsCost(...).weeklyLoad` = yuvarlanmış (ücret + sezonluk prim / 52);
  // sezon dökümü, maliyet nesnesi ve ayrıntı satırları kurulmaz. Bitiş bugünden önceyse (olmaz) tam yol.
  if (contractEnd(state, terms.years) < state.today) return termsCost(state, player, terms).weeklyLoad;
  const exp = expectedPerSeason(terms.role, groupOf(player));
  const perSeasonBonus = terms.appFee * exp.apps + terms.goalBonus * exp.goals;
  return Math.round(terms.wage * (1 + 0 / 10000) + perSeasonBonus / 52);
}

/** Anlaşılmış, katılma gününü bekleyen alımların haftalık maaş yükü (`pending.ts`): maaş boşluğundan bugünden düşülür. */
export function promisedWages(state: GameState, clubId: number): number {
  let sum = 0;
  for (const m of arrivals(state, clubId)) {
    const p = findPlayer(state, m.player);
    if (p && m.terms) sum += termsCost(state, p, m.terms).weeklyLoad;
  }
  return sum;
}

/** Şartlar maaş bütçesindeki `room` boşluğuna sığar mı (YZ ve kullanıcı için aynı ölçü). */
export function fitsWageRoom(state: GameState, player: Player, terms: ContractTerms, room: number, options: TermsCostOptions = {}): boolean {
  return termsCost(state, player, terms, options).weeklyLoad <= room;
}
