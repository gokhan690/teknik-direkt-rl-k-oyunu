import { useEffect, useRef } from 'react';
import { drawWeather } from './pitchWeather';
import type { Point } from './pitchLayout';
import { BOX, buildClip, handOver, MOUTH, RATIO, sampleClip, type Clip, type Key, type Mark, type Scene } from './pitchMotion';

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

interface Props {
  dots: readonly CanvasDot[];
  /** Oynatılan sahne ve başladığı an (`performance.now`). */
  scene: Scene;
  startedAt: number;
  /** Maç sürüyor mu: duraklayınca yağış da durur ve çizim kesilir. */
  running: boolean;
  /** Ağır çekim tekrar; varken canlı sahne bekler. */
  replay: { scene: Scene; dots: readonly CanvasDot[] } | null;
  onReplayEnd: () => void;
  colors: readonly [string, string];
  /** İki kulübün kısa kodu: köşede hücum yönü okuyla yazılır. */
  codes: readonly [string, string];
  label: string;
  /** Video hakem işaretinin yazısı. */
  videoTag: string;
  /** Hava (`CatalogView.weathers` adı): zemin tonu ve yağış izleri. */
  weather?: string;
}

/** Çizgilerin dışındaki pay: kale fileleri bu payda durur. */
const PAD = 10;
const NET = 8;
const LINE = 'rgba(255,255,255,0.32)';
const KEEPER = '#d4d4d8';
const INK = '#07130c';
/** Bir ad en az bu kadar durur (ms): hızlı oynatmada yazı titremez. */
const NAME_MS = 450;
const MARK_MS = 1300;
const RIPPLE_MS = 750;
const FLASH_MS = 1100;
const TRAIL_MS = 260;
/** Tekrar, son anından sonra bu kadar durur. */
const REPLAY_REST = 500;

interface Live {
  clip: Clip;
  dots: readonly CanvasDot[];
  leaving: ReadonlySet<number>;
  startedAt: number;
  /** Adı yazılan oyuncu ve yazının başladığı an. */
  named: number;
  namedAt: number;
  marks: { mark: Mark; from: number; at: Point | null; out: Point | null }[];
  /** İşareti konan son an (aynı işaret iki kez konmaz). */
  marked: number;
}

function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#12331f';
  ctx.fillRect(0, 0, w, h);
  const iw = w - PAD * 2;
  const ih = h - PAD * 2;
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 12; i += 2) ctx.fillRect(PAD + (iw * i) / 12, PAD, iw / 12, ih);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(PAD + 0.5, PAD + 0.5, iw - 1, ih - 1);
  ctx.beginPath();
  ctx.moveTo(w / 2, PAD);
  ctx.lineTo(w / 2, h - PAD);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, ih * 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  const boxW = iw * BOX;
  const boxH = ih * 0.56;
  const sixW = iw * 0.05;
  const sixH = ih * 0.26;
  for (const left of [true, false]) {
    const edge = left ? PAD : w - PAD;
    const dir = left ? 1 : -1;
    ctx.strokeRect(left ? PAD + 0.5 : w - PAD - boxW - 0.5, h / 2 - boxH / 2, boxW, boxH);
    ctx.strokeRect(left ? PAD + 0.5 : w - PAD - sixW - 0.5, h / 2 - sixH / 2, sixW, sixH);
    // Penaltı noktası ve yayı
    const spot = edge + dir * iw * 0.105;
    ctx.beginPath();
    ctx.arc(spot, h / 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    const reach = ih * 0.15;
    const cut = Math.acos(Math.min(1, (boxW - iw * 0.105) / reach));
    ctx.beginPath();
    ctx.arc(spot, h / 2, reach, (left ? 0 : Math.PI) - cut, (left ? 0 : Math.PI) + cut);
    ctx.stroke();
    // Köşe yayları
    for (const top of [true, false]) {
      ctx.beginPath();
      const start = left ? (top ? 0 : -Math.PI / 2) : top ? Math.PI / 2 : Math.PI;
      ctx.arc(edge, top ? PAD : h - PAD, 5, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
}

/** Kale ve file. `bulge`: topun girdiği yükseklikte (`at`) filenin dışarı esnemesi (px). */
function drawNet(ctx: CanvasRenderingContext2D, w: number, h: number, left: boolean, bulge = 0, at = 0.5) {
  const ih = h - PAD * 2;
  const top = PAD + (0.5 - MOUTH) * ih;
  const size = MOUTH * 2 * ih;
  const line = left ? PAD : w - PAD;
  const dir = left ? -1 : 1;
  const hit = Math.max(0, Math.min(1, (at - 0.5 + MOUTH) / (MOUTH * 2)));
  /** Filenin `v` (0 üst … 1 alt) yüksekliğinde, çizgiden `d` px içerideki noktası. */
  const mesh = (d: number, v: number): [number, number] => [line + dir * (d + (d / NET) * bulge * Math.max(0, 1 - Math.abs(v - hit) * 2.4)), top + size * v];
  ctx.save();
  ctx.strokeStyle = bulge === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    ctx.moveTo(line, top + (size * i) / 6);
    ctx.lineTo(...mesh(NET, i / 6));
  }
  for (const d of [NET / 2, NET]) {
    ctx.moveTo(...mesh(d, 0));
    for (let i = 1; i <= 6; i++) ctx.lineTo(...mesh(d, i / 6));
  }
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(line, top - 1);
  ctx.lineTo(line, top + size + 1);
  ctx.stroke();
  ctx.restore();
}

/** Köşelerde iki takımın kodu ve hücum yönü; topa sahip takımınki parlak. Yanındaki nokta takımın sahadaki işaretidir. */
function drawDirections(ctx: CanvasRenderingContext2D, w: number, codes: readonly [string, string], colors: readonly [string, string], side: number) {
  ctx.save();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const y = PAD + 11;
  ([0, 1] as const).forEach((team) => {
    ctx.globalAlpha = team === side ? 1 : 0.5;
    const dir = team === 0 ? 1 : -1;
    const x = team === 0 ? PAD + 8 : w - PAD - 8;
    drawShirt(ctx, x + dir * 4, y, 4.5, team, colors[team]);
    ctx.textAlign = team === 0 ? 'left' : 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(codes[team], x + dir * 12, y);
    const start = x + dir * (ctx.measureText(codes[team]).width + 18);
    ctx.strokeStyle = colors[team];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(start, y);
    ctx.lineTo(start + dir * 18, y);
    ctx.moveTo(start + dir * 12, y - 5);
    ctx.lineTo(start + dir * 19, y);
    ctx.lineTo(start + dir * 12, y + 5);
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
  const top = y - r - 11;
  const row = top < PAD + 24 ? y + r + 11 : top;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(4,12,8,0.9)';
  ctx.strokeText(text, at, row);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, at, row);
  ctx.restore();
}

/**
 * Bir oyuncu noktası. İki takım yalnız renkle değil biçimle de ayrılır: ev sahibi dolu daire ve beyaz halka, deplasman
 * koyu halka ve ortası koyu daire. Kaleci gridir, halkası takımının rengindedir.
 */
function drawShirt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, side: number, color: string, keeper = false) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = keeper ? KEEPER : color;
  ctx.fill();
  ctx.lineWidth = keeper ? 2 : 1.4;
  ctx.strokeStyle = keeper ? color : side === 0 ? '#ffffff' : INK;
  ctx.stroke();
  if (side === 1) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }
}

/** Oyuncunun yanındaki işaret: kart, sakatlık, giren ve çıkan. */
function drawMark(ctx: CanvasRenderingContext2D, mark: Mark, at: Point, r: number, alpha: number, leaving: boolean) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(at.x + r + 4, at.y - r - 5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  const card = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x - 3.5, y - 5, 7, 10);
    ctx.strokeRect(x - 3.5, y - 5, 7, 10);
  };
  if (mark.kind === 'yellow') card(0, 0, '#facc15');
  else if (mark.kind === 'red') card(0, 0, '#ef4444');
  else if (mark.kind === 'secondYellow') {
    card(-2, -1, '#facc15');
    card(3, 1, '#ef4444');
  } else if (mark.kind === 'injury') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.strokeRect(-5.5, -5.5, 11, 11);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-1.5, -4, 3, 8);
    ctx.fillRect(-4, -1.5, 8, 3);
  } else {
    const dir = leaving ? 1 : -1;
    ctx.fillStyle = leaving ? '#f87171' : '#4ade80';
    ctx.beginPath();
    ctx.moveTo(-5.5, -4 * dir);
    ctx.lineTo(5.5, -4 * dir);
    ctx.lineTo(0, 5 * dir);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Video hakem: sahanın ortasında ekran işareti. */
function drawVideo(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 15px system-ui, sans-serif';
  const half = ctx.measureText(text).width / 2 + 10;
  ctx.fillStyle = 'rgba(4,12,8,0.85)';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.fillRect(w / 2 - half, h / 2 - 15, half * 2, 30);
  ctx.strokeRect(w / 2 - half, h / 2 - 15, half * 2, 30);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, w / 2, h / 2 + 1);
  ctx.restore();
}

/** Yalnız topun şimdiki yerini gösteren, hareketsiz sahne (ekrana dönüş, tekrarın bitişi). */
function settled(scene: Scene): Scene {
  const last = scene.keys[scene.keys.length - 1]!;
  return { ...scene, keys: [{ ...last, from: 0, at: 1 }], end: 1, reveals: [] };
}

/**
 * Üstten 2D maç sahası: 22 oyuncu ve top. Hareketin hesabı `pitchMotion.ts` içindedir; burada yalnız çizilir. Oyuncular motorun
 * hesapladığı konumda (topa sahip takım hücum, öbürü savunma konumunda) durur, takım bloğu topla kayar; kritik anlarda koşan,
 * eşleşen savunmacı ve kaleci olay kaydındaki yerine gider, markaj çizgisi ve kayıttaki savunma hattı çizilir. Topa sahip olmayan
 * takımın en gerideki saha oyuncusundan ince bir ofsayt çizgisi geçer. Topu taşıyanın adı noktasının yanında yazılır. Maçın
 * sonucuna hiçbir etkisi yoktur. Zemin bir kez çizilip saklanır; oynayan bir şey kalmayınca çizim durur (pil).
 */
export function MatchCanvas({ dots, scene, startedAt, running, replay, onReplayEnd, colors, codes, label, videoTag, weather = 'clear' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live | null>(null);
  const props = useRef({ colors, codes, weather, running, videoTag, replaying: replay !== null, onReplayEnd });
  const kick = useRef<() => void>(() => {});
  const still = useRef(false);

  // Sıra önemli: sahne kurulmadan önce `props` yenilenir.
  useEffect(() => {
    props.current = { colors, codes, weather, running, videoTag, replaying: replay !== null, onReplayEnd };
    kick.current();
  });

  useEffect(() => {
    still.current = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Tekrar: canlı sahnenin yerine geçer; bitince topun şimdiki yerine dönülür.
  const inReplay = replay !== null;
  useEffect(() => {
    if (!replay) return;
    live.current = fresh(buildClip(replay.scene, replay.dots, null), replay.dots, performance.now());
    kick.current();
    return () => {
      live.current = null;
    };
  }, [replay]);

  useEffect(() => {
    if (inReplay) return;
    const now = performance.now();
    const before = live.current;
    if (before === null) {
      // İlk çizim: sahnenin ortasında açıldıysa kaldığı yerden sürer, bitmişse son hâli durur.
      const over = now >= startedAt + scene.end;
      const clip = buildClip(over ? settled(scene) : scene, dots, null);
      live.current = fresh(clip, dots, over ? now - 1 : startedAt);
      kick.current();
      return;
    }
    const ms = now - before.startedAt;
    const here = new Set(dots.map((d) => d.id));
    const gone = before.dots.filter((d) => !here.has(d.id) && !before.leaving.has(d.id));
    const leaving = new Set(gone.map((d) => d.id));
    const all = [...dots, ...gone];
    // Aynı sahnede yalnız oyuncu listesi yenilendiyse (değişiklik) sahne baştan oynatılmaz.
    const clip = buildClip(before.clip.scene.id === scene.id ? settled(scene) : scene, all, handOver(before.clip, ms, still.current), leaving);
    live.current = { ...before, clip, dots: all, leaving, startedAt: now, marked: -1 };
    kick.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- oyuncu listesi sahneyle birlikte değişir
  }, [scene, inReplay]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let ground: HTMLCanvasElement | null = null;
    let painted = '';
    const put = (key: string, value: string) => {
      if (canvas.dataset[key] !== value) canvas.dataset[key] = value;
    };

    const draw = (now: number): boolean => {
      const state = live.current;
      const w = canvas.clientWidth;
      if (state === null || w === 0) return false;
      const h = Math.round(w * RATIO);
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const size = `${w}x${dpr}`;
      if (painted !== size || ground === null) {
        painted = size;
        ground = document.createElement('canvas');
        for (const c of [canvas, ground]) {
          c.width = Math.round(w * dpr);
          c.height = Math.round(h * dpr);
        }
        const base = ground.getContext('2d')!;
        base.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawPitch(base, w, h);
        drawNet(base, w, h, true);
        drawNet(base, w, h, false);
      }
      const { colors: kit, codes: tags, weather: sky, running: playing, replaying } = props.current;
      const quiet = still.current;
      const { clip, dots: list } = state;
      const ms = Math.max(0, now - state.startedAt);
      const { key, k, ball, height, dots: spots } = sampleClip(clip, ms, quiet);
      const { frame } = key;
      const px = (p: Point) => PAD + p.x * (w - PAD * 2);
      const py = (p: Point) => PAD + p.y * (h - PAD * 2);
      const place = (p: Point): Point => ({ x: px(p), y: py(p) });
      const spotOf = (id: number): Point | null => {
        const i = clip.ids.indexOf(id);
        return i < 0 ? null : spots[i]!;
      };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ground, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWeather(ctx, w, h, sky, quiet ? 0 : now);
      drawDirections(ctx, w, tags, kit, frame.side);

      // Gol: file topun girdiği yerde esner, kaleden sarı halka yayılır.
      const hit = clip.scene.keys.find((c): c is Key => c.act === 'goal' && ms >= c.at);
      const since = hit ? ms - hit.at : Infinity;
      if (hit && !quiet && since < FLASH_MS) {
        const net = hit.frame.ball;
        const left = net.x < 0.5;
        if (since < RIPPLE_MS) drawNet(ctx, w, h, left, 5 * (1 - since / RIPPLE_MS) * (0.65 + 0.35 * Math.cos(since / 45)), net.y);
        const fade = 1 - since / FLASH_MS;
        ctx.strokeStyle = `rgba(250,204,21,${fade})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px(net), py(net), 10 + (1 - fade) * 46, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Ofsayt çizgisi: topa sahip olmayan takımın en gerideki saha oyuncusu (çizilen konumundan); kritik anda kayıttaki hat.
      const defending = 1 - frame.side;
      let deepest: number | null = null;
      list.forEach((dot, i) => {
        if (dot.side !== defending || dot.row <= 0 || state.leaving.has(dot.id)) return;
        const { x } = spots[i]!;
        if (deepest === null || (defending === 0 ? x < deepest : x > deepest)) deepest = x;
      });
      const recorded = frame.line !== undefined;
      const lineX: number | null = recorded ? frame.line! : deepest;
      if (lineX !== null && key.act !== 'cheer') {
        const x = PAD + lineX * (w - PAD * 2);
        ctx.save();
        ctx.setLineDash(recorded ? [5, 4] : [2, 5]);
        ctx.strokeStyle = recorded ? 'rgba(253,224,71,0.85)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = recorded ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, PAD);
        ctx.lineTo(x, h - PAD);
        ctx.stroke();
        ctx.restore();
      }
      if (frame.link) {
        const [a, b] = [spotOf(frame.link[0]), spotOf(frame.link[1])];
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

      const r = Math.max(5.6, w / 54);
      /** Oyundan çıkanın görünürlüğü: çıkış anından sonra yürürken solar. */
      const presence = (id: number): number => {
        const since = clip.exits.get(id) ?? 0;
        return clip.scene.end > since ? Math.min(1, Math.max(0, (clip.scene.end - ms) / (clip.scene.end - since))) : 0;
      };
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      list.forEach((dot, i) => {
        if (state.leaving.has(dot.id)) return;
        const at = place(spots[i]!);
        ctx.beginPath();
        ctx.ellipse(at.x + 1, at.y + r * 0.75, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      list.forEach((dot, i) => {
        const at = place(spots[i]!);
        const out = state.leaving.has(dot.id) ? presence(dot.id) : 1;
        if (out === 0) return;
        ctx.save();
        ctx.globalAlpha = out;
        drawShirt(ctx, at.x, at.y, r, dot.side, kit[dot.side === 1 ? 1 : 0], dot.row <= 0);
        const marked = frame.moves?.some((m) => m.id === dot.id) ?? false;
        if (dot.id === frame.carrier || marked) {
          ctx.beginPath();
          ctx.arc(at.x, at.y, r + 2, 0, Math.PI * 2);
          ctx.lineWidth = 2;
          ctx.strokeStyle = dot.id === frame.carrier ? '#fde047' : '#f87171';
          ctx.stroke();
        }
        ctx.restore();
      });

      // Top: havalanınca büyür, gölgesi yerde kalır; şutta arkasında kısa iz bırakır.
      const bx = px(ball);
      const by = py(ball);
      const up = height * h * 0.09;
      if (!quiet) {
        const shot = key.act === 'goal' || key.act === 'saved' || key.act === 'post' || key.act === 'wide' || key.act === 'blocked' ? key : null;
        const after = shot === null && k > 0 ? clip.scene.keys[k - 1]! : null;
        const fading = after && (after.act === 'goal' || after.act === 'saved' || after.act === 'post' || after.act === 'wide') && ms - after.at < TRAIL_MS ? after : null;
        const path = shot ?? fading;
        if (path) {
          const from = clip.scene.keys[clip.scene.keys.indexOf(path) - 1]?.frame.ball ?? clip.ball;
          const to = shot ? ball : path.frame.ball;
          ctx.strokeStyle = `rgba(255,255,255,${0.65 * (shot ? 1 : 1 - (ms - path.at) / TRAIL_MS)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px(from), py(from));
          ctx.lineTo(px(to), py(to) - (shot ? up : 0));
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(bx + 1, by + 2 + up * 0.15, r * 0.6, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by - up, r * (0.6 + height * 0.25), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Topu taşıyanın adı: taşıyan değişince yazı en az NAME_MS durduktan sonra değişir.
      if (state.named !== frame.carrier && (state.named < 0 || now - state.namedAt >= NAME_MS)) {
        state.named = frame.carrier;
        state.namedAt = now;
      }
      const holder = state.named >= 0 ? list.find((d) => d.id === state.named) : undefined;
      const holderAt = holder ? spotOf(holder.id) : null;
      if (holder && holderAt && holder.name !== '') drawName(ctx, w, px(holderAt), py(holderAt), r, holder.name);

      // İşaretler: anı gelince konur, sıradaki sahneye de taşınır.
      for (let i = state.marked + 1; i <= k; i++) {
        const { mark } = clip.scene.keys[i]!;
        if (mark) state.marks.push({ mark, from: now, at: null, out: null });
        state.marked = i;
      }
      state.marks = state.marks.filter((m) => now - m.from < MARK_MS);
      for (const item of state.marks) {
        const alpha = Math.min(1, (MARK_MS - (now - item.from)) / 250);
        if (item.mark.kind === 'var') {
          drawVideo(ctx, w, h, props.current.videoTag, alpha);
          continue;
        }
        const at = spotOf(item.mark.player);
        if (at) item.at = place(at);
        if (item.at) drawMark(ctx, item.mark, item.at, r, alpha, false);
        const other = spotOf(item.mark.other);
        if (other) item.out = place(other);
        if (item.out) drawMark(ctx, item.mark, item.out, r, alpha, true);
      }

      put('carrier', holder?.name ?? '');
      put('dots', String(list.length - state.leaving.size));
      put('zone', String(frame.zone));
      put('act', key.act);
      put('line', lineX === null ? '' : (lineX as number).toFixed(3));
      put('mode', replaying ? 'replay' : 'live');

      if (replaying && ms >= clip.scene.end + REPLAY_REST) {
        props.current.onReplayEnd();
        return false;
      }
      const moving = ms < clip.scene.end || since < FLASH_MS || state.marks.length > 0 || state.named !== frame.carrier || replaying;
      return moving || (playing && !quiet && (sky === 'rain' || sky === 'snow' || sky === 'wind'));
    };
    const tick = (now: number) => {
      raf = 0;
      // Sahnenin saati `performance.now`; karenin zaman damgası ondan biraz geride olabilir.
      if (draw(Math.max(now, live.current?.startedAt ?? 0))) raf = requestAnimationFrame(tick);
      put('idle', raf === 0 ? '1' : '0');
    };
    kick.current = () => {
      if (raf === 0) raf = requestAnimationFrame(tick);
    };
    kick.current();
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => kick.current()) : null;
    resize?.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      kick.current = () => {};
      resize?.disconnect();
    };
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

function fresh(clip: Clip, dots: readonly CanvasDot[], startedAt: number): Live {
  return { clip, dots, leaving: new Set(), startedAt, named: -1, namedAt: 0, marks: [], marked: -1 };
}
