/** Kulübün itibarından beklenen yıllık gelir; bütçeler ve gelir kalemleri bundan türetilir. */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i, exp as exp_i, ln as ln_i } from '../core/detMath';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const exp = exp_i;
const ln = ln_i;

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
