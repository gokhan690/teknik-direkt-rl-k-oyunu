/** Kulübün itibarından beklenen yıllık gelir; bütçeler ve gelir kalemleri bundan türetilir. */

import { BALANCE } from '../balance';
import { clamp, exp, ln } from '../core/detMath';

export function annualIncome(rep: number, wealth: number): number {
  const F = BALANCE.finance;
  return Math.round(F.incomeBase * exp((F.incomeGrowth * rep) / 10000) * wealth);
}

/**
 * Kulübün ödeme gücü çarpanı: zengin kulüp aynı oyuncuya daha çok öder (gerçekteki lig farkı).
 * Gelir `payRefIncome` iken 1; üstel `payExp` ile büyür, `payMin`–`payMax` arasında kalır.
 */
export function payFactor(income: number): number {
  const F = BALANCE.finance;
  return clamp(exp(F.payExp * ln(Math.max(1, income) / F.payRefIncome)), F.payMin, F.payMax);
}
