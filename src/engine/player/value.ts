/** Piyasa değeri ve maaş beklentisi. İkisi de CA'ya üstel, yaşa ve potansiyele bağlıdır. */

import { BALANCE } from '../balance';
import { exp } from '../core/detMath';
import { ageOn, type Day } from '../core/gameDate';
import { P } from '../model/attrs';
import type { Player } from '../model/state';
import { bestPosition } from './rating';

const B = BALANCE.player;
const K = BALANCE.contract;

/** Parayı okunur basamağa yuvarlar: 2 anlamlı basamak, 5'in katları. */
export function roundMoney(amount: number): number {
  if (amount <= 0) return 0;
  let step = 1;
  while (amount / step >= 100) step *= 10;
  const unit = step / 2 >= 1 ? step / 2 : 1;
  return Math.round(amount / unit) * unit;
}

function ageFactor(age: number, keeper: boolean): number {
  const index = age - 27 - (keeper ? B.keeperAgeShift : 0);
  if (index <= 0) return 1;
  return B.ageValue[Math.min(index, B.ageValue.length - 1)]!;
}

/** Değer ve maaş hesabında kullanılan "etkin yetenek": gençlerde potansiyelin bir kısmı eklenir. */
function effectiveAbility(player: Player, age: number): number {
  const span = B.potentialEndAge - B.potentialStartAge;
  const youth = Math.max(0, Math.min(1, (B.potentialEndAge - age) / span));
  return player.ca + Math.max(0, player.pa - player.ca) * youth * B.potentialWeight;
}

export function marketValue(player: Player, today: Day): number {
  const age = ageOn(player.birth, today);
  const keeper = bestPosition(player.attrs, player.pos) === P.GK;
  let value = B.valueBase * exp(B.valueGrowth * (effectiveAbility(player, age) - 100)) * ageFactor(age, keeper);
  if (keeper) value *= 0.7;
  if (player.contract) {
    const left = player.contract.end - today;
    if (left < 183) value *= 0.55;
    else if (left < 365) value *= 0.8;
  }
  return Math.max(B.minValue, roundMoney(value));
}

/** Oyuncunun yeni sözleşmede isteyeceği haftalık maaş. */
export function wageDemand(player: Player, today: Day): number {
  const age = ageOn(player.birth, today);
  const ability = player.ca + Math.max(0, player.pa - player.ca) * (age <= 21 ? 0.25 : 0);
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
