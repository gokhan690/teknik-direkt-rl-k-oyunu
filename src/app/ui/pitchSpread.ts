/**
 * Faz görünümlerinde (top bizde / rakipte / geçiş) oyuncular birbirine yaklaşır; daireler, mevki yazıları ve adlar üst üste
 * biner. Bu yardımcı yalnız çizimi düzeltir: çakışan komşuları azıcık ayırır, hiç kimseyi yerinden `MAX_SHIFT` pikselden
 * fazla oynatmaz (yer, planın anlattığı bölgede kalır). Çakışma yoksa yerler aynen döner.
 */

/** Sahanın 360 px'lik telefondaki çizim ölçüsü (px): `pitchLeft` ve `pitchTop` ile aynı oranlar. */
export const SPREAD_X = 0.84 * 336;
export const SPREAD_ROW = 0.16 * 400;
/** Bir oyuncunun kapladığı yer (px): adın olağan eni; mevki yazısı + daire + ad boyu. */
const BOX_W = 54;
const BOX_H = 63;
/** Bir eksende en çok kayma (px): dairenin üçte ikisi. */
export const MAX_SHIFT = 24;
/** Yana ayırmak öne ya da geriye ayırmaktan yeğdir (hatlar bozulmasın). */
const SIDE_COST = 0.7;
const ROUNDS = 60;

const near = (v: number, home: number, lo: number, hi: number): number =>
  Math.max(lo, home - MAX_SHIFT, Math.min(hi, home + MAX_SHIFT, v));

export function spreadSpots(spots: readonly { x: number; row: number }[]): { x: number; row: number }[] {
  const home = spots.map((s) => ({ x: s.x * SPREAD_X, y: s.row * SPREAD_ROW }));
  const at = home.map((p) => ({ ...p }));
  let touched = false;
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const a = at[i]!;
        const b = at[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const gapX = BOX_W - Math.abs(dx);
        const gapY = BOX_H - Math.abs(dy);
        if (gapX <= 0.5 || gapY <= 0.5) continue;
        moved = true;
        if (gapX * SIDE_COST <= gapY) {
          const push = (dx < 0 ? -gapX : gapX) / 2;
          a.x -= push;
          b.x += push;
        } else {
          const push = (dy < 0 ? -gapY : gapY) / 2;
          a.y -= push;
          b.y += push;
        }
      }
    }
    if (!moved) break;
    touched = true;
    at.forEach((p, i) => {
      p.x = near(p.x, home[i]!.x, 0.04 * SPREAD_X, 0.96 * SPREAD_X);
      p.y = near(p.y, home[i]!.y, 0, 4.95 * SPREAD_ROW);
    });
  }
  return touched ? at.map((p) => ({ x: p.x / SPREAD_X, row: p.y / SPREAD_ROW })) : spots.map((s) => ({ x: s.x, row: s.row }));
}
