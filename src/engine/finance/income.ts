/** Kulübün itibarından beklenen yıllık gelir; bütçeler ve gelir kalemleri bundan türetilir. */

import { BALANCE } from '../balance';
import { exp } from '../core/detMath';

export function annualIncome(rep: number, wealth: number): number {
  const F = BALANCE.finance;
  return Math.round(F.incomeBase * exp((F.incomeGrowth * rep) / 10000) * wealth);
}
