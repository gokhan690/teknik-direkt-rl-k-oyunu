/**
 * 2D sahanın canlandırması (saf hesap; çizim `MatchCanvas` içinde). Bir adımda gelen olaylar sırayla anlara (`Beat`)
 * ayrılır, anlar adımın süresine yayılır (`planScene`), oyuncular ve top bu anların arasında zamana bağlı, kesintisiz
 * hareketle ilerler (`sampleClip`). Aynı çizelge skorun, gol bandının ve sesin zamanını da verir (`Scene.reveals`):
 * sonuç, top fileye girmeden yazılmaz.
 *
 * Neyin olduğu (gol, kurtarış, direk, aut, blok, kart, kim, hangi bölge) motorun kaydından gelir. Topun fileye girdiği
 * köşe, kalecinin uzandığı yan, bölge içindeki yer ve sevinç koşusu yalnız canlandırmadır; motorun sonucuna etkisi yoktur.
 */

import { frameKind, goalPoint, sceneFrames, spotTarget, zonePoint, type DotInput, type Frame, type Point, type SceneEvent } from './pitchLayout';

export type Act =
  | '' | 'kickoff' | 'corner' | 'penalty' | 'freeKick' | 'windup' | 'goal' | 'saved' | 'post' | 'wide' | 'blocked' | 'rebound' | 'cheer' | 'mark';

export type MarkKind = 'yellow' | 'red' | 'secondYellow' | 'injury' | 'sub' | 'var';

/** Oyuncunun yanında kısa süre duran işaret. `player`: işaretin sahibi (VAR'da -1), `other`: değişiklikte çıkan. */
export interface Mark {
  kind: MarkKind;
  player: number;
  other: number;
}

/** Sahadaki bir an. */
export interface Beat {
  /** Olayın akıştaki sırası; akışta olmayan an (topun şimdiki yeri) için -1. */
  index: number;
  act: Act;
  /** `null`: top ve taraf bir önceki andaki gibidir (kart, sakatlık, değişiklik). */
  frame: Frame | null;
  /** Anın adım içindeki payı. */
  weight: number;
  /** Topun havalanması (0 yerden … 1 yüksek). */
  lift: number;
  mark?: Mark;
  /** Blokta topu karşılayan, kurtarışta kaleci. */
  other?: number;
  /** Atışın yapıldığı yer penaltı noktası. */
  penalty?: boolean;
}

/** Zamana yerleşmiş an: top `from`–`at` arasında yoldadır, `at` anında yerindedir. */
export interface Key extends Beat {
  frame: Frame & { ball: Point };
  from: number;
  at: number;
}

export interface Reveal {
  at: number;
  /** Bu anda açılan son olayın sırası + 1. */
  count: number;
}

export interface Scene {
  id: number;
  keys: Key[];
  /** Son anın bitişi (ms). */
  end: number;
  /** Sonucu bekletilen olayların açılış anları; bekletilen yoksa boştur. */
  reveals: Reveal[];
  /** Maçın bir sonraki adımdan önce beklediği süre (ms). */
  hold: number;
}

export interface MotionEvent extends Omit<SceneEvent, 'kind' | 'side'> {
  index: number;
  /** Olayın yazıldığı takım (motorun kaydı). */
  team: number;
  /** Şut türünün katalogdaki adı. */
  shot: string;
}

/** Fileye giden topun kale çizgisini geçtiği pay ve kale ağzının yarı yüksekliği (saha oranı). */
export const NET_DEPTH = 0.018;
export const MOUTH = 0.065;
const SPOT = 0.105;
/** Ceza sahasının derinliği (çizimle aynı). */
export const BOX = 0.15;
/** Sahanın en boy oranı: iki yöndeki uzaklık aynı ölçekte karşılaştırılır. */
export const RATIO = 0.53;
/** Adımdan uzun süren son an: sıradaki adım geç gelirse hareket durup yeniden başlamaz. */
const TAIL = 1.25;
/** Bir adımda en çok bu kadar an; fazlası olağan akıştan (pas, giriş) atılır, gol ve kart atılmaz. */
export const MAX_BEATS = 8;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Aynı girdiye hep aynı 0..1 sayısı (canlandırmanın köşesi, sapması); oyunun rastgeleliğiyle ilgisi yoktur. */
export function spread(a: number, b: number): number {
  let h = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Hücum eden tarafın gözünden (kalesi solda) verilen noktayı sahaya çevirir. */
const facing = (side: number, x: number, y: number): Point => (side === 0 ? { x, y } : { x: 1 - x, y: 1 - y });

/** Bölge içinde bir nokta: top hep bölgenin tam ortasında durmaz, bölgenin dışına da çıkmaz. */
export function zoneSpot(zone: number, salt: number): Point {
  const mid = zonePoint(zone);
  return { x: mid.x + (spread(zone, salt) - 0.5) * 0.1, y: mid.y + (spread(salt, zone) - 0.5) * 0.2 };
}

/**
 * Olay sırasında topa sahip taraf. Faul ve kart motorda kuralı bozan takıma yazılır; top öbür takımdadır. Kendi
 * kalesine golde top, golü atanın kendi kalesine gider.
 */
export function possession(name: string, team: number): number {
  return name === 'foul' || name === 'yellow' || name === 'red' || name === 'secondYellow' || name === 'ownGoal' ? 1 - team : team;
}

/** Sonucu sahadaki an gelince açılan olaylar: skor, bant, anlatım ve ses topu geçmez. */
const HELD = new Set(['goal', 'ownGoal', 'shotSaved', 'post', 'penaltyMissed', 'var']);
const SHOT_ACT: Record<string, Act> = { goal: 'goal', ownGoal: 'goal', shotSaved: 'saved', post: 'post', shotOff: 'wide', shotBlocked: 'blocked' };

/** Şutun iki anı: topun ayakta olduğu yer ve vardığı yer; ardından sevinç ya da dönen top. */
function shotBeats(ev: MotionEvent, side: number): Beat[] {
  const salt = ev.index;
  const penalty = ev.shot === 'penalty' || ev.name === 'penaltyMissed';
  const act: Act = ev.name === 'penaltyMissed' ? (ev.q >= 0 ? 'saved' : 'wide') : SHOT_ACT[ev.name]!;
  const start = penalty ? facing(side, 1 - SPOT, 0.5) : zoneSpot(ev.zone, salt);
  const up = spread(salt, 7) < 0.5 ? -1 : 1;
  const reach = spread(salt, 11);
  let ball: Point;
  if (act === 'goal') ball = facing(side, 1 + NET_DEPTH, 0.5 + up * (0.25 + 0.6 * reach) * MOUTH);
  else if (act === 'saved') ball = facing(side, 0.982, 0.5 + up * reach * 0.8 * MOUTH);
  else if (act === 'post') ball = facing(side, 1, 0.5 + up * MOUTH);
  else if (act === 'wide') ball = facing(side, 1 + NET_DEPTH, 0.5 + up * (MOUTH + 0.03 + 0.07 * reach));
  else {
    const goal = goalPoint(side);
    ball = { x: start.x + (goal.x - start.x) * 0.4, y: start.y + (goal.y - start.y) * 0.4 };
  }
  const base = { zone: ev.zone, side, carrier: ev.p };
  const flying = ev.shot === 'header' ? 0.35 : ev.shot === 'freeKick' || ev.shot === 'long' ? 0.6 : 0.25;
  const out: Beat[] = [
    { index: ev.index, act: 'windup', frame: { ...base, kind: '', ball: start }, weight: 0.9, lift: ev.shot === 'header' ? 0.7 : 0.1, penalty },
    { index: ev.index, act, frame: { ...base, kind: act === 'goal' ? 'goal' : 'shot', ball }, weight: 0.6, lift: act === 'blocked' ? 0 : flying, other: ev.q, penalty },
  ];
  if (act === 'goal') out.push({ index: ev.index, act: 'cheer', frame: { ...base, kind: '', ball }, weight: 0, lift: 0 });
  // Direkten dönen top: motor bundan sonrasını yazmaz; top yalnız kaleden uzaklaşır, kimseye verilmez.
  if (act === 'post') out.push({ index: ev.index, act: 'rebound', frame: { ...base, carrier: -1, kind: '', ball: facing(side, 0.93, 0.5 + up * 0.17) }, weight: 0.8, lift: 0.2 });
  return out;
}

/** Bir olayın sahadaki anları; sahada gösterilmeyen olayda boş liste. */
export function eventBeats(ev: MotionEvent): Beat[] {
  const side = possession(ev.name, ev.team);
  const one = (act: Act, frame: Frame | null, weight: number, lift: number, mark?: Mark): Beat[] => [{ index: ev.index, act, frame, weight, lift, ...(mark ? { mark } : {}) }];
  switch (ev.name) {
    case 'goal':
    case 'ownGoal':
    case 'shotSaved':
    case 'shotOff':
    case 'shotBlocked':
    case 'post':
    case 'penaltyMissed':
      return shotBeats(ev, side);
    case 'kickoff':
    case 'secondHalf':
    case 'extraStart':
    case 'extraSecond':
      return one('kickoff', { zone: ev.zone, side, carrier: -1, kind: '', ball: { x: 0.5, y: 0.5 } }, 1, 0);
    case 'corner':
      return one('corner', { zone: ev.zone, side, carrier: ev.p, kind: '', ball: { x: side === 0 ? 1 : 0, y: ev.zone % 3 === 0 ? 0 : 1 } }, 1.2, 0.2);
    case 'penalty':
      return one('penalty', { zone: ev.zone, side, carrier: ev.p, kind: '', ball: facing(side, 1 - SPOT, 0.5) }, 1.2, 0);
    case 'freeKick':
      return one('freeKick', { zone: ev.zone, side, carrier: ev.p, kind: '', ball: zoneSpot(ev.zone, ev.index) }, 1.1, 0);
    case 'foul':
      // Topla oynayan, faule uğrayandır.
      return one('', { zone: ev.zone, side, carrier: ev.q, kind: 'foul', ball: zoneSpot(ev.zone, ev.index) }, 1, 0);
    case 'yellow':
    case 'red':
    case 'secondYellow':
      return one('mark', { zone: ev.zone, side, carrier: -1, kind: 'foul' }, 0.8, 0, { kind: ev.name, player: ev.p, other: -1 });
    case 'injury':
      return one('mark', null, 0.8, 0, { kind: 'injury', player: ev.p, other: -1 });
    case 'sub':
      return one('mark', null, 0.8, 0, { kind: 'sub', player: ev.p, other: ev.q });
    case 'var':
      return one('mark', null, 1.4, 0, { kind: 'var', player: -1, other: -1 });
    default: {
      const kind = frameKind(ev.name);
      if (kind === null) return [];
      return sceneFrames({ ...ev, kind, side }).map((frame, i) => ({
        index: ev.index, act: '' as const, frame: frame.ball ? frame : { ...frame, ball: zoneSpot(frame.zone, ev.index * 2 + i) }, weight: 1, lift: 0.12,
      }));
    }
  }
}

/** Fazla an olağan akıştan ve baştan atılır; şut, duran top ve işaretler kalır. */
export function pickBeats(beats: readonly Beat[], max = MAX_BEATS): Beat[] {
  const out = [...beats];
  while (out.length > max) {
    const plain = out.findIndex((b) => b.act === '');
    out.splice(plain >= 0 ? plain : 0, 1);
  }
  return out;
}

export interface SceneInput {
  id: number;
  events: readonly MotionEvent[];
  /** Bir önceki sahnenin son karesi: kartla başlayan adımda top oradadır. */
  before: Frame | null;
  /** Topun şimdiki yeri. */
  now: Frame;
  /** Bir adımın süresi (ms) ve olayın sahada oynatıldığı bekleme (ms; yoksa 0). */
  stepMs: number;
  hold: number;
  /** Akıştaki toplam olay sayısı. */
  count: number;
  /** Golden sonraki sevincin payı (öncekilerin toplamına göre). */
  cheer?: number;
}

/** Adımın çizelgesi: anlar sırayla zamana yerleşir, bekletilen sonuçların açılış anları çıkar. */
export function planScene({ id, events, before, now, stepMs, hold, count, cheer = 1.25 }: SceneInput): Scene {
  const beats = pickBeats(events.flatMap(eventBeats));
  const last = beats[beats.length - 1];
  const salt = id * 31 + count;
  // Golden sonra oyun kuralı gereği golü yiyen takımın santrasıyla başlar; yoksa top motorun yazdığı bölgededir.
  const restart = last?.act === 'cheer' ? 1 - last.frame!.side : -1;
  const rest: Beat = restart >= 0
    ? { index: -1, act: 'kickoff', frame: { zone: now.zone, side: restart, carrier: -1, kind: '', ball: { x: 0.5, y: 0.5 } }, weight: 1, lift: 0 }
    : { index: -1, act: '', frame: now.ball ? now : { ...now, ball: zoneSpot(now.zone, salt) }, weight: 1, lift: 0.12 };
  const cheers = beats.filter((b) => b.act === 'cheer').length;
  const others = beats.reduce((sum, b) => sum + b.weight, 0);
  // Gol: sürenin yarıdan çoğu top fileye girdikten sonrasıdır.
  const weightOf = (b: Beat) => (b.act === 'cheer' ? (others * cheer) / cheers : b.weight);
  const total = beats.reduce((sum, b) => sum + weightOf(b), 0);
  const played = hold > 0 ? Math.max(hold, stepMs) : beats.length > 0 ? (stepMs * TAIL * total) / (total + rest.weight) : 0;
  const unit = total > 0 ? played / total : 0;

  const keys: Key[] = [];
  let at = 0;
  let current: Frame & { ball: Point } = before ? { ...before, ball: before.ball ?? zoneSpot(before.zone, salt) } : { ...now, ball: now.ball ?? zoneSpot(now.zone, salt) };
  const push = (beat: Beat, ms: number) => {
    if (beat.frame) {
      // Kart: top faulün yapıldığı yerdedir (aynı bölgeyse bir önceki andaki noktada kalır).
      const same = beat.act === 'mark' && current.zone === beat.frame.zone && current.side === beat.frame.side;
      current = { ...beat.frame, ball: beat.frame.ball ?? (same ? current.ball : zoneSpot(beat.frame.zone, beat.index)) };
    } else current = { zone: current.zone, side: current.side, carrier: -1, kind: '', ball: current.ball };
    keys.push({ ...beat, frame: current, from: at, at: at + ms });
    at += ms;
  };
  for (const beat of beats) push(beat, unit * weightOf(beat));
  push(rest, hold > 0 ? stepMs * TAIL : Math.max(stepMs * TAIL - played, stepMs * 0.4));

  const reveals: Reveal[] = [];
  const held = events.filter((e) => HELD.has(e.name));
  held.forEach((event, i) => {
    const key = keys.find((k) => k.index === event.index && k.act !== 'windup');
    // Sıradaki bekletilene kadarki olaylar bununla birlikte açılır.
    const until = held[i + 1]?.index ?? count;
    const when = Math.max(key ? (key.act === 'mark' ? key.from : key.at) : 0, reveals[reveals.length - 1]?.at ?? 0);
    reveals.push({ at: when, count: until });
  });
  return { id, keys, end: at, reveals, hold };
}

export const isGoal = (name: string) => name === 'goal' || name === 'ownGoal';
/** Sonucu bekletilen olay mı (gol, kurtarış, direk, kaçan penaltı, video hakem). */
export const isHeld = (name: string) => HELD.has(name);

/** Tekrarda golden önce gösterilen en çok olay sayısı ve bu olayların en eski dakikası. */
const REPLAY_BACK = 3;

/** Son golün tekrarı: golü hazırlayan, aynı takımın son olayları ve gol; ağır çekim. Gol yoksa null. */
export function replayScene(events: readonly MotionEvent[], minutes: readonly number[], spanMs: number): Scene | null {
  let goal = -1;
  for (let i = events.length - 1; i >= 0 && goal < 0; i--) if (isGoal(events[i]!.name)) goal = i;
  if (goal < 0) return null;
  const side = possession(events[goal]!.name, events[goal]!.team);
  let first = goal;
  for (let i = goal - 1; i >= 0 && goal - i <= REPLAY_BACK; i--) {
    const e = events[i]!;
    if (minutes[goal]! - minutes[i]! > 1 || eventBeats(e).length === 0 || possession(e.name, e.team) !== side || HELD.has(e.name)) break;
    first = i;
  }
  // Araya giren değişiklik ya da sakatlığın topla ilgisi yoktur: tekrara girmez.
  const shown = events.slice(first, goal + 1).filter((e) => eventBeats(e)[0]!.frame !== null);
  const from = eventBeats(shown[0]!)[0]!.frame!;
  const scene = planScene({ id: -1 - goal, events: shown, before: from, now: from, stepMs: 0, hold: spanMs, count: goal + 1, cheer: 0.35 });
  // Tekrar sevinçle biter: santra karesi çıkar.
  const keys = scene.keys.slice(0, -1);
  return { ...scene, keys, end: keys[keys.length - 1]!.at, reveals: [] };
}

/** Oyuncunun olağan yerinden hafif sapması: aynı bölgede kalan top için bile dizilim donup kalmaz. */
const WANDER = 0.011;
/** İki nokta bundan yakınsa aralanır (sahanın eni ölçeğinde). */
const APART = 0.04;

const CROWD: Partial<Record<Act, true>> = { corner: true };

/** Bir anda bütün oyuncuların yeri (`dots` sırasıyla). Kayıttan yerleştirilenler ve topla oynayan yerinden oynatılmaz. */
export function poseFor(key: Key, dots: readonly (DotInput & { id: number })[], salt: number): Point[] {
  const { ball, side, carrier, moves } = key.frame;
  const fixed = new Set<number>();
  const dead = key.act === 'penalty' || (key.penalty === true && key.act !== 'cheer');
  const cheer = key.act === 'cheer';
  const corner = facing(side, 0.93, spread(key.index, 7) < 0.5 ? 0.14 : 0.86);
  let mate = 0;
  const pts = dots.map((dot, i): Point => {
    const placed = moves?.find((m) => m.id === dot.id);
    if (placed) {
      fixed.add(i);
      return { ...placed.at };
    }
    const base = spotTarget(dot, ball, side);
    const keeper = dot.row <= 0;
    if (keeper) {
      // Kaleci şutta çizgisinde topa uzanır; golde yetişemez.
      if (dot.side !== side && (key.act === 'saved' || key.act === 'goal' || dead)) {
        fixed.add(i);
        const line = facing(side, 0.984, 0.5);
        if (key.act === 'saved') return { x: line.x, y: ball.y };
        return { x: line.x, y: key.act === 'goal' ? 0.5 + (ball.y - 0.5) * 0.35 : 0.5 };
      }
      return base;
    }
    if (cheer) {
      if (dot.side !== side) return base;
      if (dot.id === carrier) {
        fixed.add(i);
        return corner;
      }
      // Sevinç: hücumcular ve orta saha golcünün yanına koşar, savunma yarı yola kadar gelir.
      const turn = mate++;
      const near = facing(side, 0.93 - 0.035 - 0.028 * (turn % 3), clamp((corner.y < 0.5) === (side === 0) ? 0.12 + 0.045 * turn : 0.88 - 0.045 * turn, 0.04, 0.96));
      const pull = dot.row >= 3 ? 1 : 0.45;
      return { x: base.x + (near.x - base.x) * pull, y: base.y + (near.y - base.y) * pull };
    }
    if (dot.id === carrier) {
      fixed.add(i);
      if (key.act === 'goal' || key.act === 'saved' || key.act === 'post' || key.act === 'wide' || key.act === 'blocked') return base;
      return { x: clamp(ball.x + (dot.side === 0 ? -0.016 : 0.016), 0.004, 0.996), y: clamp(ball.y, 0.01, 0.99) };
    }
    if (key.act === 'blocked' && dot.id === key.other) {
      fixed.add(i);
      return { x: ball.x + (side === 0 ? 0.012 : -0.012), y: ball.y };
    }
    const at = { x: base.x + (spread(dot.id, salt) - 0.5) * 2 * WANDER, y: base.y + (spread(salt, dot.id) - 0.5) * 3 * WANDER };
    // Penaltıda atan ve kaleci dışında herkes ceza sahasının dışındadır; santrada herkes kendi yarısında.
    if (dead) at.x = side === 0 ? Math.min(at.x, 1 - BOX - 0.03) : Math.max(at.x, BOX + 0.03);
    if (key.act === 'kickoff') at.x = dot.side === 0 ? Math.min(at.x, 0.47) : Math.max(at.x, 0.53);
    if (CROWD[key.act] && (dot.side !== side || dot.row >= 3)) {
      const mid = facing(side, dot.side === side ? 0.885 : 0.915, 0.5);
      at.x += (mid.x - at.x) * 0.65;
      at.y += (mid.y - at.y) * 0.5;
    }
    return at;
  });
  // Şutu atan ayaktaki yerinde kalır: top gider, oyuncu bir önceki andaki yerinden oynamaz (`buildClip` sabitler).
  // Direkten ya da savunmadan dönen top henüz kimsenin değildir: ona kimse yürütülmez.
  if (carrier < 0 && !cheer && key.act !== 'kickoff' && key.act !== 'rebound') approach(pts, dots, ball, side, fixed);
  separate(pts, fixed);
  return pts;
}

/** Topun sahibi yazılmadıysa topa en yakın takım arkadaşı topa yaklaşır (adı ve halkası yazılmaz). */
function approach(pts: Point[], dots: readonly DotInput[], ball: Point, side: number, fixed: ReadonlySet<number>): void {
  let best = -1;
  let near = 0.2;
  dots.forEach((dot, i) => {
    if (dot.side !== side || dot.row <= 0 || fixed.has(i)) return;
    const d = Math.hypot(pts[i]!.x - ball.x, (pts[i]!.y - ball.y) * RATIO);
    if (d < near) {
      near = d;
      best = i;
    }
  });
  if (best >= 0) pts[best] = { x: ball.x + (side === 0 ? -0.016 : 0.016), y: ball.y };
}

function separate(pts: Point[], fixed: ReadonlySet<number>): void {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i]!;
        const b = pts[j]!;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * RATIO;
        const dist = Math.hypot(dx, dy);
        if (dist >= APART) continue;
        const [ux, uy] = dist < 0.001 ? [0, 1] : [dx / dist, dy / dist];
        const [fa, fb] = [fixed.has(i), fixed.has(j)];
        if (fa && fb) continue;
        const push = (APART - dist) / (fa || fb ? 1 : 2);
        if (!fa) pts[i] = { x: clamp(a.x - ux * push, 0.01, 0.99), y: clamp(a.y - (uy * push) / RATIO, 0.01, 0.99) };
        if (!fb) pts[j] = { x: clamp(b.x + ux * push, 0.01, 0.99), y: clamp(b.y + (uy * push) / RATIO, 0.01, 0.99) };
      }
    }
  }
}

/** Oynatılacak klip: her an için bütün oyuncuların yeri ve o andaki hızları. */
export interface Clip {
  scene: Scene;
  ids: readonly number[];
  /** Klibin başındaki yerler; `poses[k]`: k. anın sonundaki yerler. */
  start: readonly Point[];
  ball: Point;
  poses: Point[][];
  /** `speeds[0]` baştaki, `speeds[k + 1]` k. andaki hız (saha/ms). */
  speeds: Point[][];
  /** Oyundan çıkanların kenara yürümeye başladığı an (ms). */
  exits: ReadonlyMap<number, number>;
}

export interface ClipStart {
  /** Oyuncunun şimdiki yeri; yeni giren oyuncu kenar çizgisinden gelir. */
  at: ReadonlyMap<number, Point>;
  speed: ReadonlyMap<number, Point>;
  ball: Point;
}

/** Oyuna giren oyuncunun geldiği, çıkanın gittiği yer: orta sahanın kenar çizgisi. */
export const TOUCHLINE: Point = { x: 0.5, y: -0.01 };
const SHOTS = new Set<Act>(['goal', 'saved', 'post', 'wide', 'blocked', 'rebound']);

/** Aşma yapmayan eğim: iki yanındaki eğimler ters yöndeyse durur, aynı yöndeyse yumuşağına yakın geçer. */
function slope(left: number, right: number): number {
  return left * right <= 0 ? 0 : (2 * left * right) / (left + right);
}

/** Oyuncunun değişikliğinin ya da atılmasının oynandığı an; sahnede yoksa -1. */
function changeKey(scene: Scene, id: number): number {
  return scene.keys.findIndex(({ mark }) => mark !== undefined && mark !== null && (mark.kind === 'sub' ? mark.player === id || mark.other === id : (mark.kind === 'red' || mark.kind === 'secondYellow') && mark.player === id));
}

/**
 * Klibi kurar. `start` yoksa (ilk açılış, tekrar) oyuncular ilk anın yerinden başlar. `leaving`: oyundan çıkanlar; çıkış anına kadar (kartta
 * kart gösterilene kadar) oynar, sonra kenar çizgisine yürürler. Oyuna giren o ana kadar kenarda bekler.
 */
export function buildClip(scene: Scene, dots: readonly (DotInput & { id: number })[], start: ClipStart | null, leaving: ReadonlySet<number> = new Set()): Clip {
  const poses = scene.keys.map((key, k) => poseFor(key, dots, scene.id * 17 + k));
  scene.keys.forEach((key, k) => {
    if (!SHOTS.has(key.act)) return;
    // Şutu atan, topa vurduğu yerde kalır.
    const shooter = dots.findIndex((d) => d.id === key.frame.carrier);
    if (shooter >= 0 && k > 0) poses[k]![shooter] = { ...poses[k - 1]![shooter]! };
  });
  const first = poses[0]!;
  const from = dots.map((dot, i) => ({ ...(start ? (start.at.get(dot.id) ?? TOUCHLINE) : first[i]!) }));
  const exits = new Map<number, number>();
  dots.forEach((dot, i) => {
    const change = changeKey(scene, dot.id);
    if (!leaving.has(dot.id)) {
      if (start && !start.at.has(dot.id)) for (let k = 0; k < change; k++) poses[k]![i] = { ...TOUCHLINE };
      return;
    }
    const out = change < 0 ? 0 : scene.keys[change]!.mark!.kind === 'sub' ? change : change + 1;
    const since = scene.keys[out]?.from ?? 0;
    const at = out === 0 ? from[i]! : poses[out - 1]![i]!;
    exits.set(dot.id, since);
    scene.keys.forEach((key, k) => {
      if (k < out) return;
      const done = (key.at - since) / Math.max(1, scene.end - since);
      poses[k]![i] = { x: at.x + (TOUCHLINE.x - at.x) * done, y: at.y + (TOUCHLINE.y - at.y) * done };
    });
  });
  const ball = { ...(start ? start.ball : scene.keys[0]!.frame.ball) };
  const rows = [from, ...poses];
  const spans = scene.keys.map((key) => Math.max(1, key.at - key.from));
  const speeds = rows.map((row, k) =>
    row.map((p, i) => {
      const axis = (at: (q: Point) => number, carried: number): number => {
        const next = k < spans.length ? (at(rows[k + 1]![i]!) - at(p)) / spans[k]! : 0;
        if (k === 0) return next * carried <= 0 ? 0 : Math.sign(next) * Math.min(Math.abs(carried), Math.abs(next) * 3);
        return slope((at(p) - at(rows[k - 1]![i]!)) / spans[k - 1]!, next);
      };
      const carried = k === 0 ? start?.speed.get(dots[i]!.id) : undefined;
      return { x: axis((q) => q.x, carried?.x ?? 0), y: axis((q) => q.y, carried?.y ?? 0) };
    }),
  );
  return { scene, ids: dots.map((d) => d.id), start: from, ball, poses, speeds, exits };
}

export interface Sample {
  /** O sırada oynanan an ve ilerlemesi (0..1). */
  key: Key;
  k: number;
  u: number;
  ball: Point;
  /** Topun yerden yüksekliği (0..1). */
  height: number;
  dots: Point[];
}

/** Top anın ilk dörtte üçünde yoldadır, sonra oyuncunun ayağındadır; şutta son ana kadar gider. */
const TRAVEL = 0.75;

/** Klibin `ms` anındaki görüntüsü. `still`: hareket azaltma; her şey anın sonundaki yerinde durur. */
export function sampleClip(clip: Clip, ms: number, still = false): Sample {
  const { keys } = clip.scene;
  let k = keys.findIndex((key) => ms < key.at);
  if (k < 0) k = keys.length - 1;
  const key = keys[k]!;
  const span = Math.max(1, key.at - key.from);
  const u = still ? 1 : clamp((ms - key.from) / span, 0, 1);
  const before = k === 0 ? clip.ball : keys[k - 1]!.frame.ball;
  const flight = SHOTS.has(key.act) ? u : 1 - (1 - Math.min(1, u / TRAVEL)) ** 1.6;
  const ball = { x: before.x + (key.frame.ball.x - before.x) * flight, y: before.y + (key.frame.ball.y - before.y) * flight };
  const far = Math.hypot(key.frame.ball.x - before.x, (key.frame.ball.y - before.y) * RATIO);
  const high = keys[k - 1]?.act === 'corner' || keys[k - 1]?.act === 'freeKick' ? 1 : key.lift;
  const height = still ? 0 : high * 4 * flight * (1 - flight) * Math.min(1, far / 0.25);
  const [a, b] = [k === 0 ? clip.start : clip.poses[k - 1]!, clip.poses[k]!];
  const [va, vb] = [clip.speeds[k]!, clip.speeds[k + 1]!];
  const [u2, u3] = [u * u, u * u * u];
  const [h0, h1, m0, m1] = [2 * u3 - 3 * u2 + 1, 3 * u2 - 2 * u3, (u3 - 2 * u2 + u) * span, (u3 - u2) * span];
  const dots = a.map((p, i) => ({
    x: h0 * p.x + h1 * b[i]!.x + m0 * va[i]!.x + m1 * vb[i]!.x,
    y: h0 * p.y + h1 * b[i]!.y + m0 * va[i]!.y + m1 * vb[i]!.y,
  }));
  return { key, k, u, ball, height, dots };
}

/** Klibin `ms` anındaki yerleri ve hızları: sıradaki klip buradan başlar, hareket kesilmez. */
export function handOver(clip: Clip, ms: number, still: boolean): ClipStart {
  const now = sampleClip(clip, ms, still);
  const past = sampleClip(clip, Math.max(0, ms - 16), still);
  const done = still || ms >= clip.scene.end;
  return {
    at: new Map(clip.ids.map((id, i) => [id, now.dots[i]!])),
    speed: new Map(clip.ids.map((id, i) => [id, done ? { x: 0, y: 0 } : { x: (now.dots[i]!.x - past.dots[i]!.x) / 16, y: (now.dots[i]!.y - past.dots[i]!.y) / 16 }])),
    ball: now.ball,
  };
}
