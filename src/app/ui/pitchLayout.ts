/**
 * 2D maç görünümünün yerleşim hesabı (saf fonksiyonlar; çizim MatchCanvas içinde).
 * Koordinatlar saha oranıdır: x 0 ev sahibinin kalesi … 1 deplasmanın kalesi, y 0 üst çizgi … 1 alt çizgi.
 * Motor oyuncu koordinatı üretmez; noktalar dizilişten ve topun bölgesinden türetilen bir canlandırmadır.
 */

export interface Point {
  x: number;
  y: number;
}

export interface DotInput {
  side: number;
  /** Mevkinin satırı: 0 kaleci … 5 forvet (Pitch.POS_ROW). */
  row: number;
  /** Dizilişteki yatay konum: 0 sol … 1 sağ. */
  lateral: number;
}

/** Bir anın özeti: topun bölgesi, topa sahip taraf ve olayın türü. */
export interface Frame {
  zone: number;
  side: number;
  /** Topla oynayan oyuncunun kimliği (yoksa -1). */
  carrier: number;
  kind: FrameKind;
}

export type FrameKind = '' | 'goal' | 'shot' | 'foul';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Mutlak bölgenin (dilim × 3 + koridor) saha üzerindeki merkezi. */
export function zonePoint(zone: number): Point {
  const z = clamp(Math.floor(zone), 0, 17);
  return { x: (Math.floor(z / 3) + 0.5) / 6, y: ((z % 3) + 0.5) / 3 };
}

/** Şutun ve golün topu götürdüğü yer: hücum eden tarafın karşı kalesi. */
export function goalPoint(side: number): Point {
  return { x: side === 0 ? 1 : 0, y: 0.5 };
}

/**
 * Oyuncunun hedef noktası. Takım bloğu topla birlikte kayar, topa sahip takım biraz açılır,
 * topa yakın oyuncular topa doğru çekilir. Kaleci çizgisinden pek ayrılmaz.
 */
export function dotTarget(dot: DotInput, ball: Point, possession: number): Point {
  const own = dot.side === 0;
  // Kendi kalesinden bakışla topun derinliği (0 kendi kalesi … 1 rakip kale).
  const bx = own ? ball.x : 1 - ball.x;
  const by = own ? ball.y : 1 - ball.y;
  let depth: number;
  let width = 0.08 + clamp(dot.lateral, 0, 1) * 0.84;
  if (dot.row <= 0) {
    depth = 0.035 + bx * 0.05;
    width = 0.5 + (by - 0.5) * 0.2;
  } else {
    const shift = (bx - 0.5) * 0.5 + (possession === dot.side ? 0.04 : -0.02);
    depth = clamp(0.14 + (dot.row - 1) * 0.09 + shift, 0.09, 0.93);
    width += (by - width) * 0.18;
    const dx = bx - depth;
    const dy = by - width;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const pull = dist < 0.28 ? ((0.28 - dist) / 0.28) * 0.45 : 0;
    depth += dx * pull;
    width += dy * pull;
  }
  return own ? { x: depth, y: width } : { x: 1 - depth, y: 1 - width };
}

/** Olay türünün (katalogdaki adıyla) canlandırma sınıfı; sahada gösterilmeyenler `null`. */
export function frameKind(event: string): FrameKind | null {
  switch (event) {
    case 'goal':
    case 'ownGoal':
      return 'goal';
    case 'shotSaved':
    case 'shotOff':
    case 'shotBlocked':
    case 'post':
    case 'penaltyMissed':
      return 'shot';
    case 'foul':
    case 'yellow':
    case 'red':
    case 'secondYellow':
      return 'foul';
    case 'kickoff':
    case 'corner':
    case 'penalty':
    case 'offside':
    case 'attack':
    case 'entry':
    case 'tackle':
    case 'freeKick':
      return '';
    default:
      return null;
  }
}

/** Bir adımda oynatılacak en fazla kare; fazlası baştan atılır (son kareler en günceldir). */
export const MAX_FRAMES = 6;

export function trimFrames(frames: readonly Frame[]): Frame[] {
  return frames.length > MAX_FRAMES ? frames.slice(frames.length - MAX_FRAMES) : [...frames];
}
