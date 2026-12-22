/** Maçta iki takımın birbirinden ve koyu zeminden ayrılan renkleri (saha noktaları ve istatistik çubukları). Saf hesap. */

import type { ClubRef } from '../../engine';

function rgb(hex: string): [number, number, number] | null {
  const n = /^#?[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex.replace('#', ''), 16) : Number.NaN;
  return Number.isNaN(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const c = rgb(hex);
  if (!c) return 0;
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** İki rengin karşıtlık oranı (WCAG): 1 aynı … 21 siyah–beyaz. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** İki rengin farkı: kanal farklarının toplamı (0…765). */
export function colorGap(a: string, b: string): number {
  const [x, y] = [rgb(a), rgb(b)];
  return x && y ? Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) : 0;
}

/** Çubuk ve noktaların durduğu en açık zemin (`--color-surface-2`): ondan ayrılan renk ötekilerden de ayrılır. */
const GROUND = '#1c2632';
const MIN_CONTRAST = 2.2;
const MIN_GAP = 170;
/** Hiçbir kulüp rengi uymazsa kullanılan tarafsız renkler. */
const NEUTRAL = ['#e6edf3', '#93a1b5'] as const;

/** Koyu rengi zeminden ayrılana kadar beyaza doğru açar (lacivert → orta mavi): kulübün tonu kalır. */
export function lift(color: string): string {
  const c = rgb(color);
  if (!c) return NEUTRAL[0];
  for (let k = 0; k <= 10; k++) {
    const out = `#${c.map((v) => Math.round(v + ((255 - v) * k) / 10).toString(16).padStart(2, '0')).join('')}`;
    if (contrast(out, GROUND) >= MIN_CONTRAST) return out;
  }
  return NEUTRAL[0];
}

/** Bir takımın olası renkleri, tercih sırasına göre bedeliyle: birinci, ikinci, açılmış hâlleri, tarafsız. */
function choices(colors: readonly [string, string]): { color: string; cost: number }[] {
  const seen = (c: string) => contrast(c, GROUND) >= MIN_CONTRAST;
  return [
    ...(seen(colors[0]) ? [{ color: colors[0], cost: 0 }] : [{ color: lift(colors[0]), cost: 3 }]),
    ...(seen(colors[1]) ? [{ color: colors[1], cost: 2 }] : [{ color: lift(colors[1]), cost: 5 }]),
    { color: NEUTRAL[0], cost: 8 },
    { color: NEUTRAL[1], cost: 9 },
  ];
}

/**
 * [ev, deplasman] renkleri: zeminde görünen ve birbirinden ayrılan en iyi çift. Önce kulüplerin birinci renkleri, sonra
 * ikincileri, sonra koyu renklerin açılmışı denenir; hiçbiri olmazsa tarafsız renk (beyaz, gri) verilir.
 */
export function matchColors(clubs: readonly [Pick<ClubRef, 'colors'>, Pick<ClubRef, 'colors'>]): [string, string] {
  let best: [string, string] = [NEUTRAL[0], NEUTRAL[1]];
  let cost = 99;
  for (const home of choices(clubs[0].colors)) {
    for (const away of choices(clubs[1].colors)) {
      if (home.cost + away.cost < cost && colorGap(home.color, away.color) >= MIN_GAP) {
        best = [home.color, away.color];
        cost = home.cost + away.cost;
      }
    }
  }
  return best;
}
