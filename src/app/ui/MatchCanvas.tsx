import { useEffect, useRef } from 'react';
import { drawWeather } from './pitchWeather';
import { goalPoint, spotTarget, trimFrames, zonePoint, type Frame, type Point } from './pitchLayout';

export interface CanvasDot {
  id: number;
  /** Topu taşırken noktanın yanına yazılan kısa ad. */
  name: string;
  side: number;
  row: number;
  lateral: number;
  /** Motorun hesapladığı konum (binde bir): topa sahipken / değilken. */
  spot?: { atk: readonly number[]; def: readonly number[] };
}

/** Akıştaki sırasıyla kare; `hold`: olayın (gol, kurtarış, direk) sahada ağır çekimde oynatılacağı süre (ms). */
export type SceneFrame = Frame & { index: number; hold?: number };

interface Props {
  dots: readonly CanvasDot[];
  /** Maçın sahada gösterilebilen olayları; `index` olayın akıştaki sırasıdır. */
  events: readonly SceneFrame[];
  /** Akıştaki toplam olay sayısı: artınca yeni olaylar sırayla oynatılır. */
  count: number;
  /** Topun şimdiki yeri (oynatmanın son karesi). */
  now: Frame;
  /** Bir adımın süresi (ms): kareler bu süreye yayılır. */
  stepMs: number;
  colors: readonly [string, string];
  /** İki kulübün kısa kodu: köşede hücum yönü okuyla yazılır. */
  codes: readonly [string, string];
  label: string;
  /** Hava (`CatalogView.weathers` adı): zemin tonu ve yağış izleri. */
  weather?: string;
}

const PAD = 6;
const RATIO = 0.53;
const LINE = 'rgba(255,255,255,0.28)';
/** Bir ad en az bu kadar durur (ms): hızlı oynatmada yazı titremez. */
const NAME_MS = 450;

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
  /** Adı yazılan oyuncu ve yazının yaşı. */
  named: number;
  namedMs: number;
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

/** Köşelerde iki takımın kodu ve hücum yönü; topa sahip takımınki parlak. */
function drawDirections(ctx: CanvasRenderingContext2D, w: number, codes: readonly [string, string], colors: readonly [string, string], side: number) {
  ctx.save();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const y = PAD + 11;
  ([0, 1] as const).forEach((team) => {
    ctx.globalAlpha = team === side ? 1 : 0.45;
    const dir = team === 0 ? 1 : -1;
    const x = team === 0 ? PAD + 8 : w - PAD - 8;
    ctx.textAlign = team === 0 ? 'left' : 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(codes[team], x, y);
    const start = x + dir * (ctx.measureText(codes[team]).width + 6);
    ctx.strokeStyle = colors[team];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(start, y);
    ctx.lineTo(start + dir * 20, y);
    ctx.moveTo(start + dir * 14, y - 5);
    ctx.lineTo(start + dir * 21, y);
    ctx.lineTo(start + dir * 14, y + 5);
    ctx.stroke();
  });
  ctx.restore();
}

/** Oyuncunun adı: koyu kenarlı yazı, saha dışına taşmayacak yerde. */
function drawName(ctx: CanvasRenderingContext2D, w: number, x: number, y: number, r: number, text: string) {
  ctx.save();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const half = ctx.measureText(text).width / 2;
  const at = Math.max(PAD + half + 2, Math.min(w - PAD - half - 2, x));
  const top = y - r - 10;
  const row = top < PAD + 24 ? y + r + 10 : top;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(4,12,8,0.9)';
  ctx.strokeText(text, at, row);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, at, row);
  ctx.restore();
}

/**
 * Üstten 2D maç sahası: 22 nokta ve top. Oyuncular motorun hesapladığı konumda (topa sahip takım hücum,
 * öbürü savunma konumunda) durur, takım bloğu topla kayar; kritik anlarda koşan, eşleşen savunmacı ve kaleci
 * olay kaydındaki yerine gider, markaj çizgisi ve kayıttaki savunma hattı çizilir. Topa sahip olmayan takımın
 * en gerideki saha oyuncusundan ince bir ofsayt çizgisi geçer. Topu taşıyanın adı noktasının yanında, iki takımın
 * hücum yönü üst köşelerde yazılır. Maçın sonucuna hiçbir etkisi yoktur (yalnızca çizer).
 */
export function MatchCanvas({ dots, events, count, now, stepMs, colors, codes, label, weather = 'clear' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live | null>(null);
  const props = useRef({ dots, colors, codes, weather });
  props.current = { dots, colors, codes, weather };

  const seen = useRef(-1);

  // Yeni olaylar kuyruğa alınır ve adım süresine yayılır; son kare topun şimdiki yeridir.
  useEffect(() => {
    if (live.current === null) {
      live.current = { pos: new Map(), ball: zonePoint(now.zone), queue: [], current: now, frameMs: stepMs, left: 0, flash: 0, flashSide: 0, trail: 0, named: -1, namedMs: 0 };
      seen.current = count;
      return;
    }
    const state = live.current;
    const fresh = events.filter((e) => e.index >= seen.current);
    seen.current = count;
    state.queue = trimFrames([...fresh, now]);
    // Gol, kurtarış ve direkte maç kısa süre bekler: kareler o süreye yayılır (ağır çekim).
    const span = Math.max(stepMs, ...fresh.map((e) => (e.hold ?? 0) * 0.7));
    state.frameMs = Math.max(60, span / state.queue.length);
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
        if (state.current.kind === 'goal' && !still) {
          state.flash = 1100;
          state.flashSide = state.current.side;
        }
        if (state.current.kind === 'goal' || state.current.kind === 'shot') state.trail = 420;
      }
      state.flash = Math.max(0, state.flash - dt);
      state.trail = Math.max(0, state.trail - dt);

      const frame = state.current;
      const shooting = frame.kind === 'goal' || frame.kind === 'shot';
      const ballTarget = shooting ? goalPoint(frame.side) : frame.ball ?? zonePoint(frame.zone);
      const origin = frame.ball ?? zonePoint(frame.zone);
      const ease = still ? 1 : Math.min(1, dt / 170);
      const fast = still ? 1 : Math.min(1, dt / (shooting ? 90 : 130));
      state.ball.x += (ballTarget.x - state.ball.x) * fast;
      state.ball.y += (ballTarget.y - state.ball.y) * fast;

      const { dots: list, colors: kit, codes: tags, weather: sky } = props.current;
      for (const dot of list) {
        let target = spotTarget(dot, origin, frame.side);
        const placed = frame.moves?.find((m) => m.id === dot.id);
        if (placed) target = placed.at;
        else if (dot.id === frame.carrier && dot.row > 0) {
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
      drawWeather(ctx, cssW, cssH, sky, still ? 0 : now);
      const px = (p: Point) => PAD + p.x * (cssW - PAD * 2);
      const py = (p: Point) => PAD + p.y * (cssH - PAD * 2);

      drawDirections(ctx, cssW, tags, kit, frame.side);
      if (state.flash > 0) {
        const k = state.flash / 1100;
        const g = goalPoint(state.flashSide);
        ctx.strokeStyle = `rgba(250,204,21,${k})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px(g), py(g), 10 + (1 - k) * 46, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Ofsayt çizgisi: topa sahip olmayan takımın en gerideki saha oyuncusu (çizilen konumundan); kritik anda kayıttaki hat.
      const defending = 1 - frame.side;
      let deepest: number | null = null;
      for (const dot of list) {
        if (dot.side !== defending || dot.row <= 0) continue;
        const at = state.pos.get(dot.id);
        if (!at) continue;
        if (deepest === null || (defending === 0 ? at.x < deepest : at.x > deepest)) deepest = at.x;
      }
      const recorded = frame.line !== undefined;
      const lineX = recorded ? frame.line! : deepest;
      if (lineX !== null) {
        const x = PAD + lineX * (cssW - PAD * 2);
        ctx.save();
        ctx.setLineDash(recorded ? [5, 4] : [2, 5]);
        ctx.strokeStyle = recorded ? 'rgba(253,224,71,0.85)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = recorded ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, PAD);
        ctx.lineTo(x, cssH - PAD);
        ctx.stroke();
        ctx.restore();
      }
      if (frame.link) {
        const a = state.pos.get(frame.link[0]);
        const b = state.pos.get(frame.link[1]);
        if (a && b) {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(248,113,113,0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px(a), py(a));
          ctx.lineTo(px(b), py(b));
          ctx.stroke();
          ctx.restore();
        }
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
        const marked = frame.moves?.some((m) => m.id === dot.id) ?? false;
        ctx.lineWidth = dot.id === frame.carrier || marked ? 2 : 1;
        ctx.strokeStyle = dot.id === frame.carrier ? '#fde047' : marked ? '#f87171' : dot.side === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(px(state.ball), py(state.ball), r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#111827';
      ctx.stroke();

      // Topu taşıyanın adı: taşıyan değişince yazı en az NAME_MS durduktan sonra değişir.
      state.namedMs += dt;
      if (state.named !== frame.carrier && (state.named < 0 || state.namedMs >= NAME_MS)) {
        state.named = frame.carrier;
        state.namedMs = 0;
      }
      const holder = state.named >= 0 ? list.find((d) => d.id === state.named) : undefined;
      const holderAt = holder ? state.pos.get(holder.id) : undefined;
      if (holder && holderAt && holder.name !== '') drawName(ctx, cssW, px(holderAt), py(holderAt), r, holder.name);

      canvas.dataset.carrier = holder?.name ?? '';
      if (drawn !== list.length) {
        drawn = list.length;
        canvas.dataset.dots = String(list.length);
      }
      canvas.dataset.zone = String(frame.zone);
      canvas.dataset.line = lineX === null ? '' : lineX.toFixed(3);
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
      data-weather={weather}
      className="block w-full rounded-xl border border-line"
      style={{ aspectRatio: `1 / ${RATIO}` }}
    />
  );
}
