/**
 * Rakibin pas oyununu sahada okuma. Hoca rakibin gizli talimatını göremez; yalnızca sahada olanı sayar: rakibin
 * oynadığı uzun toplar ve toplam pası. Yeterli gözlem birikince kanısını (1 kısa, 2 karışık, 3 uzun) günceller.
 * Saf fonksiyonlardır; kararın taktiğe uygulanması motordadır (`aiReadPassing`).
 */

import { BALANCE } from '../balance';

const R = BALANCE.match.read;

/** Uzun top payına göre sınıf: 1 kısa, 2 karışık, 3 uzun. */
export function passingClass(longs: number, passes: number): number {
  const share = passes > 0 ? longs / passes : 0;
  return share >= R.long ? 3 : share <= R.short ? 1 : 2;
}

/**
 * Hocanın yeni kanısı. `belief` şimdiki kanıdır (0 = henüz yok; maç önü tahmini de buradan başlar). Gözlem
 * yetmiyorsa kanı değişmez. "Uzun" kanısı için yeterince uzun top görülmeli; ondan dönmek için pay belirgin
 * düşmeli (iki tik arasında gidip gelmesin).
 */
export function readPassing(longs: number, passes: number, adapt: number, belief: number): number {
  if (adapt < R.adapt) return belief;
  const share = passes > 0 ? longs / passes : 0;
  if (longs >= R.longs[adapt - 1]! && share >= R.long) return 3;
  if (passes < R.passes[adapt - 1]!) return belief;
  if (belief === 3 && share >= R.back) return 3;
  return share <= R.short ? 1 : 2;
}
