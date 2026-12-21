/**
 * Gizli gelişim profili (V8). Her oyuncunun gelişim yolu potansiyelinden (PA) ayrıdır: PA tavandır, hedef değildir.
 * Profil tek tam sayıda (`Player.dev`) tutulur ve oyuncu üretilirken adlandırılmış akıştan (`gelisim`) çekilir:
 *
 *   bit 0–2   olgunlaşma zamanı (−2 çok erken … +3 çok geç; indeks 0–5)
 *   bit 3–7   ulaşma eğilimi (haftalık gelişim hızı çarpanı = reachMin + indeks × reachStep)
 *   bit 8–23  tuz (yıllık sıçrama ve dayanıklılık için sabit sapmalar)
 *
 * Eski kayıtta (ya da profili olmayan oyuncuda) profil kimlikten sabit bir sağlamayla türetilir: aynı oyuncu hep aynı profili alır.
 * Profil hiçbir değer, aday ya da YZ kararına girmez; dışarıya yalnızca gerçekleşen gelişimin gözlenebilir eğilimi (`trend`) çıkar.
 */

import { BALANCE as BALANCE_i } from '../balance';
import type { Rng } from '../core/rng';

const BALANCE = BALANCE_i;
const PR = BALANCE.develop.profile;

const TIMING_BASE = 2;

/** Olgunlaşma zamanı (yıl, −2..+3): negatif erken, pozitif geç olgunlaşır. */
export const timingOf = (dev: number): number => (dev & 7) - TIMING_BASE;

/** Ulaşma eğilimi: haftalık gelişim hızı çarpanı. */
export const reachOf = (dev: number): number => PR.reachMin + ((dev >>> 3) & 31) * PR.reachStep;

/** Tuzdan 0..1 sabit sapma; `key` farklı kullanımları (yıl, dayanıklılık) ayırır. */
export function saltUnit(dev: number, key: number): number {
  let h = Math.imul(((dev >>> 8) & 0xffff) + 1, 0x9e3779b1) ^ Math.imul(key + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Yıllık sıçrama çarpanı (genç oyuncuda gelişim bir yıl duraklar, bir yıl atılır; ortalama 1). */
export function spurtOf(dev: number, year: number): number {
  return PR.spurt[0]! + (PR.spurt[1]! - PR.spurt[0]!) * saltUnit(dev, year);
}

/** Düşüş hızı çarpanı (kişiye özel dayanıklılık). */
export function durabilityOf(dev: number): number {
  return PR.durability[0]! + (PR.durability[1]! - PR.durability[0]!) * saltUnit(dev, 1009);
}

function pack(timingIndex: number, reachIndex: number, salt: number): number {
  return timingIndex | (reachIndex << 3) | (salt << 8);
}

function timingIndexFor(u: number): number {
  const odds = PR.timingOdds;
  for (let i = 0; i < odds.length; i++) if (u < odds[i]!) return i;
  return odds.length - 1;
}

function reachIndexFor(value: number): number {
  const i = Math.round((value - PR.reachMin) / PR.reachStep);
  return i < 0 ? 0 : i > 31 ? 31 : i;
}

/** Yeni oyuncunun profilini adlandırılmış akıştan çeker (çağıran `rng.fork('gelisim')` verir; öteki çekilişleri kaydırmaz). */
export function rollDev(rng: Rng): number {
  const timing = timingIndexFor(rng.float());
  const reach = reachIndexFor(rng.normal(PR.reachMean, PR.reachSd));
  return pack(timing, reach, rng.int(0, 0xffff));
}

/** Profili olmayan oyuncunun sabit varsayılanı: kimlikten sağlamayla, `rollDev` ile aynı dağılım (üç düzgün sayıdan yaklaşık normal). */
export function legacyDev(id: number): number {
  const u = (k: number): number => {
    let h = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  let sum = 0;
  for (let k = 1; k <= 6; k++) sum += u(k);
  const reach = PR.reachMean + (sum - 3) * 1.4142135623730951 * PR.reachSd;
  return pack(timingIndexFor(u(0)), reachIndexFor(reach), Math.floor(u(7) * 65536));
}

/**
 * Gözlenebilir gelişim eğilimi: son bir yılın CA kazancı (puan, ondalık tek basamak yerine ×10 tam sayı) ve yaşla birlikte "hâlâ
 * yükseliyor mu" göstergesi. Gerçek PA ya da profilden hesaplanmaz; yalnızca gerçekleşmiş gelişimin kaydıdır, dolayısıyla bu
 * işaret kulüplerin algıladığı potansiyelin dayanağı olabilir (değer ve YZ gerçek PA'yı okumaz).
 */
export function observedGrowth(trend: number | undefined): number {
  return (trend ?? 0) / 10;
}
