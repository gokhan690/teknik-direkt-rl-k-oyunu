/** Kullanıcının finans ve tesis kararları. */

import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import type { Club, GameState } from '../model/state';
import { moveBudget, SHIFT_WEEKS, shiftLimits } from './budgetShift';
import { canUpgrade, isRunning, PROJECT_KINDS, startProject, upgradeCost } from './facilities';
import { debtLimit, expectedIncome } from './finance';
import { earn, L, spend } from './ledger';

const F = BALANCE.finance;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function userClub(state: GameState): Club {
  return state.clubs[state.user.clubId]!;
}

/** Bilet fiyat düzeyi (0..4). Maç günü satışını hemen, kombineyi gelecek sezon etkiler. */
export function setTicketPrice(state: GameState, level: number): void {
  if (!Number.isInteger(level) || level < 0 || level >= F.ticketPrice.length) bad('ticketLevel');
  userClub(state).fin.ticket = level;
}

/** Bekleyen sponsor tekliflerinden birini seçer; anlaşma yeni sezonda başlar. */
export function chooseSponsor(state: GameState, index: number): void {
  const fin = userClub(state).fin;
  const offer = Number.isInteger(index) ? fin.sponsorOffers[index] : undefined;
  if (!offer || fin.sponsorOffers.length < 2) bad('noSponsorOffer');
  fin.sponsorOffers = [offer];
}

function amountOf(value: number): number {
  if (!Number.isFinite(value) || value <= 0) bad('amount');
  return Math.round(value);
}

export function takeLoan(state: GameState, value: number): void {
  const club = userClub(state);
  const amount = amountOf(value);
  if (club.fin.debt + amount > debtLimit(state, club)) bad('debtLimit');
  club.fin.debt += amount;
  earn(club, L.loan, amount);
}

/** Erken ödemenin nereye gideceği: önce (faizi yüksek olan) banka kredisi sonra uzun vadeli borç, yalnız kredi, yalnız uzun vadeli borç. */
export const REPAY = { both: 0, loan: 1, long: 2 } as const;

/** Tutarın iki borca dağılımı (borçtan fazlası ödenmez). */
export function splitRepay(club: Club, value: number, target: number = REPAY.both): { loan: number; long: number } {
  const loan = target === REPAY.long ? 0 : Math.min(value, club.fin.debt);
  const long = target === REPAY.loan ? 0 : Math.min(value - loan, club.fin.longDebt);
  return { loan, long };
}

/** Erken ödeme. */
export function repayLoan(state: GameState, value: number, target: number = REPAY.both): void {
  const club = userClub(state);
  const { loan, long } = splitRepay(club, amountOf(value), target);
  const amount = loan + long;
  if (amount <= 0) bad('noDebt');
  if (amount > club.fin.balance) bad('cash');
  club.fin.debt -= loan;
  club.fin.longDebt -= long;
  spend(club, L.principal, amount);
}

/** Tesis yatırımı başlatır (0 antrenman, 1 altyapı, 2 stadyum). Bedel kasadan peşin ödenir. */
export function startUserProject(state: GameState, kind: number): void {
  const club = userClub(state);
  if (!(PROJECT_KINDS as readonly number[]).includes(kind)) bad('projectKind');
  if (isRunning(club, kind)) bad('projectRunning');
  if (!canUpgrade(club, kind)) bad('maxLevel');
  const e = expectedIncome(state, club);
  if (upgradeCost(club, kind, e) > club.fin.balance) bad('cash');
  startProject(state, club, kind, e);
}

/**
 * Transfer bütçesinden maaş bütçesine (`back` ise geri) kaydırma. `amount` transfer bütçesi tutarıdır; haftalık karşılığı bir yıla
 * (52 hafta) bölünür ve tam sayıya iner, transfer bütçesinden yalnız tam karşılığı düşer.
 */
export function shiftBudget(state: GameState, value: number, back = false): void {
  const club = userClub(state);
  const weekly = Math.floor(amountOf(value) / SHIFT_WEEKS);
  const limits = shiftLimits(state, club);
  if (limits.frozen) bad('budgetFrozen');
  if (weekly <= 0) bad('amount');
  if (weekly > (back ? limits.toTransfer : limits.toWage)) bad(back ? 'shiftUsed' : 'budget');
  moveBudget(state, club, back ? -weekly : weekly);
}
