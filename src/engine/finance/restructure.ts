/**
 * Uzun vadeli borcun yapılandırılması: vade uzatma (yıllık ödeme düşer, faiz artar, borç yavaş azalır), kısaltma (tersi) ve olağan
 * vadeye dönüş. Borç silinmez, kasaya para girmez; yalnız ödeme planı (`fin.longPlan`) değişir ve bankaya masraf ödenir.
 * Kullanıcı ve YZ kulüpleri aynı kuralla yapılandırır (`planBlock`):
 *
 * - sezonda bir kez; masraf (`longPlanFee`, kalan borcun payı) kasadan peşin;
 * - kısaltmayı banka yalnız mali durumu sağlam kulüpte kabul eder;
 * - krizdeki kulübün vadesini, kasası eksideyse ya da banka kredisi sınırının `longPlanLoan` payını geçmişse uzatmaz.
 */

import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import type { Club, GameState } from '../model/state';
import { debtLimit, expectedIncome } from './finance';
import { L, spend } from './ledger';
import { LONG_PLAN, LONG_PLANS, longDebtLoad } from './longDebt';

const F = BALANCE.finance;

export type PlanBlock = 'noDebt' | 'planSame' | 'planSeason' | 'planRefused' | 'cash' | 'planBudget';

/** Yapılandırma masrafı: kalan borcun payı. */
export function planFee(club: Club): number {
  return Math.round(club.fin.longDebt * F.longPlanFee);
}

/** Kulüp borcunu bugün bu plana geçirebilir mi: geçiremiyorsa nedeni. */
export function planBlock(state: GameState, club: Club, plan: number): PlanBlock | null {
  const fin = club.fin;
  if (fin.longDebt <= 0) return 'noDebt';
  if (fin.longPlan === plan) return 'planSame';
  if (fin.planSeason === state.season) return 'planSeason';
  const shorter = LONG_PLANS[plan]!.repay > LONG_PLANS[fin.longPlan]!.repay;
  if (shorter ? fin.stress > 0 : fin.stress === 2 && (fin.balance < 0 || fin.debt > debtLimit(state, club) * F.longPlanLoan)) return 'planRefused';
  if (planFee(club) > fin.balance) return 'cash';
  return null;
}

/** Bu plana geçince bu sezonun transfer bütçesinden düşecek tutar: yıllık ödemedeki artış. */
export function planBudget(state: GameState, club: Club, plan: number): number {
  const { longDebt, longPlan } = club.fin;
  const e = expectedIncome(state, club);
  return Math.max(0, Math.round(longDebtLoad(longDebt, e, plan) - longDebtLoad(longDebt, e, longPlan)));
}

/**
 * Kullanıcının sezon içindeki engeli: `planBlock` ve artışın bu sezonun transfer bütçesinde duruyor olması. YZ kulübü planını bütçeler
 * kurulmadan değiştirir, bütçesi baştan yeni ödemeye göre kurulur; bu yüzden orada bu koşul yoktur.
 */
export function userPlanBlock(state: GameState, club: Club, plan: number): PlanBlock | null {
  return planBlock(state, club, plan) ?? (planBudget(state, club, plan) > club.fin.transferBudget ? 'planBudget' : null);
}

function apply(state: GameState, club: Club, plan: number): void {
  spend(club, L.otherOut, planFee(club));
  club.fin.longPlan = plan;
  club.fin.planSeason = state.season;
}

/**
 * Kullanıcının kararı. Bütçeler yeni ödemeye göre bir sonraki sezon başında kurulur; kredi sınırı hemen değişir. Yıllık ödemeyi artıran
 * plan, artış kadarını bu sezonun transfer bütçesinden düşer, bütçe harcandıysa beklenir: uzun vadenin bütçesiyle sezona girip hemen
 * kısa vadeye dönülmez.
 */
export function restructureDebt(state: GameState, plan: number): void {
  const club = state.clubs[state.user.clubId]!;
  const reason = LONG_PLANS[plan] === undefined ? 'planSame' : userPlanBlock(state, club, plan);
  if (reason) throw new EngineError('game.badCommand', { reason });
  const more = planBudget(state, club, plan);
  apply(state, club, plan);
  club.fin.transferBudget -= more;
}

/**
 * YZ kulübü, sezon devrinde (mali durumu belli olduktan sonra, bütçelerden önce): baskı ya da krizde vadeyi uzatır; en az
 * `longPlanBack` sezon sonra, durumu düzelmiş ve kasası olağan plandaki bir yıllık ödemeyi rahat karşılıyorsa olağan vadeye döner.
 */
export function aiRestructure(state: GameState, club: Club): void {
  const fin = club.fin;
  if (fin.longDebt <= 0) return;
  if (fin.stress > 0) {
    if (planBlock(state, club, LONG_PLAN.long) === null) apply(state, club, LONG_PLAN.long);
  } else if (fin.longPlan === LONG_PLAN.long && state.season - fin.planSeason >= F.longPlanBack) {
    const load = longDebtLoad(fin.longDebt, expectedIncome(state, club), LONG_PLAN.standard);
    if (fin.balance > load * 4 && planBlock(state, club, LONG_PLAN.standard) === null) apply(state, club, LONG_PLAN.standard);
  }
}
