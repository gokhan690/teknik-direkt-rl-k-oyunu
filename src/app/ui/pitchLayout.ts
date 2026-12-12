/**
 * 2D maç görünümünün yerleşim hesabı (saf fonksiyonlar; çizim MatchCanvas içinde).
 * Koordinatlar saha oranıdır: x 0 ev sahibinin kalesi … 1 deplasmanın kalesi, y 0 üst çizgi … 1 alt çizgi.
 *
 * Oyuncunun yeri motorun o mevki için hesapladığı konumdur (`MatchPlayerView.spot`: takımı topa sahipken hücum,
 * değilken savunma konumu; plan, rol, görev ve hareket talimatı buradan görünür). Çizimin eklediği tek şey
 * takım bloğunun topla birlikte hafifçe kaymasıdır (`BLOCK_SHIFT`); konum kaydı olmayan eski görünümde
 * nokta dizilişten türetilir. Kritik anlarda (giriş, kademe, ofsayt, kaleci çıkışı) koşanın ve savunmacının
 * yeri olay kaydındaki konumdur; kaydedilmeyen oyuncu yerinden oynatılmaz.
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
  /** Motorun hesapladığı konum (binde bir mutlak [x, y]): topa sahipken ve değilken. */
  spot?: { atk: readonly number[]; def: readonly number[] };
}

/** Kritik anda kayıttan yerleştirilen oyuncu. */
export interface FrameMove {
  id: number;
  at: Point;
}

/** Bir anın özeti: topun bölgesi, topa sahip taraf ve olayın türü. */
export interface Frame {
  zone: number;
  side: number;
  /** Topla oynayan oyuncunun kimliği (yoksa -1). */
  carrier: number;
  kind: FrameKind;
  /** Topun bölge merkezi yerine kayıttaki noktası (kesen savunmacı, topu alan kaleci). */
  ball?: Point;
  /** Olay kaydındaki konumlarına yerleştirilen oyuncular (koşan, eşleşen savunmacı, kaleci). */
  moves?: FrameMove[];
  /** Kayıttaki savunma hattı (ofsayt çizgisi), saha oranı x. */
  line?: number;
  /** Markaj: savunmacı → koşan (kimlikler). */
  link?: [number, number];
}

export type FrameKind = '' | 'goal' | 'shot' | 'foul' | 'offside';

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

/** Binde bir mutlak konum → saha oranı. */
export function spotPoint(spot: readonly number[]): Point {
  return { x: clamp(spot[0]! / 1000, 0.01, 0.99), y: clamp(spot[1]! / 1000, 0.02, 0.98) };
}

/** Takım bloğunun topla kayması (çizim yaklaşımı; motor konumunun üstüne eklenir): topun yarı sahadan uzaklığı başına. */
export const BLOCK_SHIFT = 0.16;
const LATERAL_PULL = 0.12;

/**
 * Oyuncunun hedef noktası: motor konumu varsa o (topa sahip takımda hücum, öbüründe savunma konumu), takım
 * bloğu topla birlikte `BLOCK_SHIFT` kadar kayar; kaleci kalesinde kalır. Konum yoksa dizilişten türetilir.
 */
export function spotTarget(dot: DotInput, ball: Point, possession: number): Point {
  if (!dot.spot) return dotTarget(dot, ball, possession);
  const base = spotPoint(possession === dot.side ? dot.spot.atk : dot.spot.def);
  if (dot.row <= 0) return { x: base.x, y: clamp(base.y + (ball.y - 0.5) * 0.1, 0.35, 0.65) };
  return {
    x: clamp(base.x + (ball.x - 0.5) * BLOCK_SHIFT, 0.02, 0.98),
    y: clamp(base.y + (ball.y - base.y) * LATERAL_PULL, 0.03, 0.97),
  };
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
    case 'offside':
      return 'offside';
    case 'kickoff':
    case 'corner':
    case 'penalty':
    case 'attack':
    case 'entry':
    case 'tackle':
    case 'freeKick':
    case 'cover':
    case 'claim':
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

/** Pozisyon tekrarının girdisi: motorun olay kaydına yazdığı bölgeler (yazılmadıysa alan yoktur). */
export interface ReplayInput {
  /** Girişin kaydedildiği mutlak bölge (her kayıtta vardır). */
  zone: number;
  /** Pozisyonun çıktığı ve topun ulaştığı mutlak bölge. */
  from?: number;
  to?: number;
  /** Pozisyon şutla bittiyse true (top kaleye gider). */
  shot: boolean;
}

/** Tekrarın sahadaki noktaları. Kaydedilmeyen konum için nokta üretilmez (`null`): çizim uydurulmaz. */
export interface ReplayShape {
  /** Hücum eden taraf (0 ev sahibi sağa, 1 deplasman sola hücum eder). */
  side: number;
  from: Point | null;
  to: Point | null;
  goal: Point | null;
}

/** Tehlikeli giriş hücum edenin son bandındadır: mutlak bant 3 ve üstüyse ev sahibi hücum ediyordur. */
export function attackingSide(zone: number): number {
  return Math.floor(clamp(Math.floor(zone), 0, 17) / 3) >= 3 ? 0 : 1;
}

export function replayShape(input: ReplayInput): ReplayShape {
  const side = attackingSide(input.zone);
  const from = input.from === undefined ? null : zonePoint(input.from);
  let to = input.to === undefined ? null : zonePoint(input.to);
  // Aynı bölgede başlayıp biten hamle (dripling) üst üste binmesin: bitiş kaleye doğru yarım bant kayar.
  if (from && to && from.x === to.x && from.y === to.y) to = { x: clamp(to.x + (side === 0 ? 1 : -1) / 16, 0.02, 0.98), y: to.y };
  return { side, from, to, goal: input.shot && to ? goalPoint(side) : null };
}

/**
 * Tehlikeli girişin 2B sahadaki kareleri: motor pozisyonun çıktığı ve bittiği bölgeyi kaydettiyse top önce pası
 * verenin bölgesinde, sonra koşanın ulaştığı bölgede gösterilir (teşhisteki tekrar ve anlatımla aynı kayıt).
 * Kayıt yoksa tek kare: olayın bölgesi.
 */
export function entryFrames(input: { zone: number; side: number; runner: number; passer: number; from?: number; to?: number }): Frame[] {
  const end: Frame = { zone: input.to ?? input.zone, side: input.side, carrier: input.runner, kind: '' };
  if (input.from === undefined || input.from === end.zone) return [end];
  return [{ zone: input.from, side: input.side, carrier: input.passer >= 0 ? input.passer : input.runner, kind: '' }, end];
}

/** Olayın 2B sahadaki karelerinin girdisi: olay kaydının alanları (yazılmayan alan yoktur). */
export interface SceneEvent {
  /** Katalogdaki olay adı. */
  name: string;
  kind: FrameKind;
  /** Topa sahip (canlandırmada hücum eden) taraf. */
  side: number;
  zone: number;
  p: number;
  q: number;
  /** Çıkış / varış bölgesi, eşleşen savunmacı, koşanın ve savunmacının konumu, savunma hattı. */
  f?: number;
  e?: number;
  d?: number;
  rp?: readonly number[];
  dp?: readonly number[];
  l?: number;
}

/**
 * Bir olayın kareleri. Giriş: top pası verenin bölgesinde, koşan ve eşleşen savunmacı kayıttaki yerinde; sonra
 * top ve koşan varış bölgesinde (savunmacı kayıttaki yerinden oynatılmaz, markaj çizgisiyle koşana bağlanır).
 * Kademe: koşan ve kesen savunmacı yerinde, top savunmacıya geçer. Ofsayt: koşan yerinde, hat çizilir. Kaleci
 * çıkışı: kaleci topun indiği bölgeye çıkar. Kaydı olmayan alan için oyuncu yerleştirilmez.
 */
export function sceneFrames(ev: SceneEvent): Frame[] {
  const line = ev.l === undefined ? undefined : clamp(ev.l / 1000, 0, 1);
  const withLine = (frame: Frame): Frame => (line === undefined ? frame : { ...frame, line });
  const moves = (list: (FrameMove | null)[]): FrameMove[] | undefined => {
    const out = list.filter((m): m is FrameMove => m !== null);
    return out.length > 0 ? out : undefined;
  };
  const at = (id: number, spot: readonly number[] | undefined): FrameMove | null => (id >= 0 && spot ? { id, at: spotPoint(spot) } : null);
  if (ev.name === 'entry') {
    const frames = entryFrames({ zone: ev.zone, side: ev.side, runner: ev.p, passer: ev.q, from: ev.f, to: ev.e });
    const start = moves([at(ev.p, ev.rp), at(ev.d ?? -1, ev.dp)]);
    const link: [number, number] | undefined = ev.d !== undefined && ev.dp ? [ev.d, ev.p] : undefined;
    return frames.map((frame, i) => {
      const last = i === frames.length - 1;
      // Son karede koşan topla birlikte varış bölgesindedir (taşıyan oyuncu topun yanına çizilir).
      const list = last ? moves([at(ev.d ?? -1, ev.dp)]) : start;
      const out: Frame = withLine({ ...frame });
      if (list) out.moves = list;
      if (link) out.link = link;
      return out;
    });
  }
  if (ev.name === 'cover') {
    // Olayın tarafı kesen (savunan) takımdır; pas hücum eden takımın.
    const attacking = 1 - ev.side;
    const start: Frame = withLine({ zone: ev.zone, side: attacking, carrier: -1, kind: '' });
    const list = moves([at(ev.q, ev.rp), at(ev.p, ev.dp)]);
    if (list) start.moves = list;
    if (ev.dp) start.link = [ev.p, ev.q];
    if (!ev.dp) return [start];
    const won: Frame = withLine({ zone: ev.e ?? ev.zone, side: ev.side, carrier: ev.p, kind: '', ball: spotPoint(ev.dp) });
    const end = moves([at(ev.p, ev.dp), at(ev.q, ev.rp)]);
    if (end) won.moves = end;
    return [start, won];
  }
  if (ev.name === 'offside') {
    const frame: Frame = withLine({ zone: ev.zone, side: ev.side, carrier: -1, kind: 'offside' });
    const list = moves([at(ev.p, ev.rp)]);
    if (list) frame.moves = list;
    return [frame];
  }
  if (ev.name === 'claim') {
    const to = ev.e ?? ev.zone;
    const frame: Frame = { zone: to, side: ev.side, carrier: ev.p, kind: '', ball: zonePoint(to) };
    frame.moves = [{ id: ev.p, at: zonePoint(to) }];
    return [frame];
  }
  return [{ zone: ev.zone, side: ev.side, carrier: ev.p, kind: ev.kind }];
}
