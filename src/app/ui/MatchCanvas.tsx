import { useEffect, useRef } from 'react';
import { dotTarget, goalPoint, trimFrames, zonePoint, type Frame, type Point } from './pitchLayout';

export interface CanvasDot {
  id: number;
  side: number;
  row: number;
  lateral: number;
}

interface Props {
  dots: readonly CanvasDot[];
  /** Maçın sahada gösterilebilen olayları; `index` olayın akıştaki sırasıdır. */
  events: readonly (Frame & { index: number })[];
  /** Akıştaki toplam olay sayısı: artınca yeni olaylar sırayla oynatılır. */
  count: number;
  /** Topun şimdiki yeri (oynatmanın son karesi). */
  now: Frame;
  /** Bir adımın süresi (ms): kareler bu süreye yayılır. */
  stepMs: number;
  colors: readonly [string, string];
  label: string;
}

const PAD = 6;
const RATIO = 0.58;
const LINE = 'rgba(255,255,255,0.28)';

interface Live {
  pos: Map<number, Point>;
  ball: Point;
  queue: Frame[];
  current: Frame;
  frameMs: number;
  left: number;
  flash: number;
  flashSide: number;
  trail: number;
}

function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#12331f';
  ctx.fillRect(0, 0, w, h);
  const iw = w - PAD * 2;
  const ih = h - PAD * 2;
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 6; i += 2) ctx.fillRect(PAD + (iw * i) / 6, PAD, iw / 6, ih);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(PAD + 0.5, PAD + 0.5, iw - 1, ih - 1);
  ctx.beginPath();
  ctx.moveTo(w / 2, PAD);
  ctx.lineTo(w / 2, h - PAD);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, ih * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  const boxW = iw * 0.15;
  const boxH = ih * 0.56;
  const sixW = iw * 0.05;
  const sixH = ih * 0.26;
  ctx.strokeRect(PAD + 0.5, h / 2 - boxH / 2, boxW, boxH);
  ctx.strokeRect(w - PAD - boxW - 0.5, h / 2 - boxH / 2, boxW, boxH);
  ctx.strokeRect(PAD + 0.5, h / 2 - sixH / 2, sixW, sixH);
  ctx.strokeRect(w - PAD - sixW - 0.5, h / 2 - sixH / 2, sixW, sixH);
  // Kaleler
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(PAD - 4, h / 2 - ih * 0.06, 4, ih * 0.12);
  ctx.fillRect(w - PAD, h / 2 - ih * 0.06, 4, ih * 0.12);
}

/**
 * Üstten 2D maç sahası: 22 nokta ve top. Motorun olay akışındaki bölge bilgisinden canlandırılır;
 * maçın sonucuna hiçbir etkisi yoktur (yalnızca çizer).
 */
export function MatchCanvas({ dots, events, count, now, stepMs, colors, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live | null>(null);
  const props = useRef({ dots, colors });
  props.current = { dots, colors };

  const seen = useRef(-1);

  // Yeni olaylar kuyruğa alınır ve adım süresine yayılır; son kare topun şimdiki yeridir.
  useEffect(() => {
    if (live.current === null) {
      live.current = { pos: new Map(), ball: zonePoint(now.zone), queue: [], current: now, frameMs: stepMs, left: 0, flash: 0, flashSide: 0, trail: 0 };
      seen.current = count;
      return;
    }
    const state = live.current;
    const fresh = events.filter((e) => e.index >= seen.current);
    seen.current = count;
    state.queue = trimFrames([...fresh, now]);
    state.frameMs = Math.max(60, stepMs / state.queue.length);
    state.left = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- olay listesi sayaçla birlikte değişir
  }, [count, now.zone, now.side]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let before = 0;
    let drawn = -1;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const state = live.current;
      if (state === null) return;
      const dt = before === 0 ? 16 : Math.min(120, now - before);
      before = now;

      const cssW = canvas.clientWidth;
      if (cssW === 0) return;
      const cssH = Math.round(cssW * RATIO);
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      // Kuyruk: süresi dolan karenin yerine sıradaki gelir.
      state.left -= dt;
      if (state.left <= 0 && state.queue.length > 0) {
        state.current = state.queue.shift()!;
        state.left = state.frameMs;
        if (state.current.kind === 'goal') {
          state.flash = 1100;
          state.flashSide = state.current.side;
        }
        if (state.current.kind === 'goal' || state.current.kind === 'shot') state.trail = 420;
      }
      state.flash = Math.max(0, state.flash - dt);
      state.trail = Math.max(0, state.trail - dt);

      const frame = state.current;
      const shooting = frame.kind === 'goal' || frame.kind === 'shot';
      const ballTarget = shooting ? goalPoint(frame.side) : zonePoint(frame.zone);
      const origin = zonePoint(frame.zone);
      const ease = still ? 1 : Math.min(1, dt / 170);
      const fast = still ? 1 : Math.min(1, dt / (shooting ? 90 : 130));
      state.ball.x += (ballTarget.x - state.ball.x) * fast;
      state.ball.y += (ballTarget.y - state.ball.y) * fast;

      const { dots: list, colors: kit } = props.current;
      for (const dot of list) {
        let target = dotTarget(dot, origin, frame.side);
        if (dot.id === frame.carrier && dot.row > 0) {
          target = { x: origin.x + (dot.side === 0 ? -0.012 : 0.012), y: origin.y };
        }
        const at = state.pos.get(dot.id);
        if (at === undefined) state.pos.set(dot.id, { ...target });
        else {
          at.x += (target.x - at.x) * ease;
          at.y += (target.y - at.y) * ease;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPitch(ctx, cssW, cssH);
      const px = (p: Point) => PAD + p.x * (cssW - PAD * 2);
      const py = (p: Point) => PAD + p.y * (cssH - PAD * 2);

      if (state.flash > 0) {
        const k = state.flash / 1100;
        const g = goalPoint(state.flashSide);
        ctx.strokeStyle = `rgba(250,204,21,${k})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px(g), py(g), 10 + (1 - k) * 46, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (state.trail > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${(state.trail / 420) * 0.7})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px(origin), py(origin));
        ctx.lineTo(px(state.ball), py(state.ball));
        ctx.stroke();
      }

      const r = Math.max(4.5, cssW / 62);
      for (const dot of list) {
        const at = state.pos.get(dot.id);
        if (!at) continue;
        ctx.beginPath();
        ctx.arc(px(at), py(at), r, 0, Math.PI * 2);
        ctx.fillStyle = dot.row <= 0 ? '#d4d4d8' : kit[dot.side === 1 ? 1 : 0];
        ctx.fill();
        ctx.lineWidth = dot.id === frame.carrier ? 2 : 1;
        ctx.strokeStyle = dot.id === frame.carrier ? '#fde047' : dot.side === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(px(state.ball), py(state.ball), r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#111827';
      ctx.stroke();

      if (drawn !== list.length) {
        drawn = list.length;
        canvas.dataset.dots = String(list.length);
      }
      canvas.dataset.zone = String(frame.zone);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      data-testid="match-pitch"
      className="block w-full rounded-xl border border-line"
      style={{ aspectRatio: `1 / ${RATIO}` }}
    />
  );
}
