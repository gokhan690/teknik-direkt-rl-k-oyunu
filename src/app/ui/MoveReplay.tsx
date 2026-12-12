import { useId } from 'react';
import { goalPoint, replayShape, spotPoint, type Point } from './pitchLayout';

const W = 300;
const H = 194;
const PAD = 6;
const px = (p: Point) => PAD + p.x * (W - PAD * 2);
const py = (p: Point) => PAD + p.y * (H - PAD * 2);
const DUR = '1.6s';

/**
 * Tekrarın girdisi: motorun olay kaydına yazdığı alanlar (yazılmayan alan yoktur). Bölgeler mutlak bölge numarası
 * (dilim × 3 + koridor), konumlar binde bir mutlak [x, y], hat mutlak x (binde bir).
 */
export interface MoveScene {
  /** Olayın kaydedildiği bölge (her kayıtta vardır). */
  zone: number;
  /** Topun çıktığı ve ulaştığı bölge. */
  from?: number;
  to?: number;
  /** Pozisyon şutla bittiyse true (top kaleye gider). */
  shot: boolean;
  /** Pası veren (yoksa -1), koşan ve eşleşen savunmacı: adları ve kayıttaki başlangıç konumları. */
  passer: string;
  runner: string;
  runFrom?: readonly number[];
  defender: string;
  defFrom?: readonly number[];
  /** Kesen savunmacıya geçen top (kademe): top savunmacının konumunda biter. */
  intercepted?: boolean;
  /** Kayıttaki savunma hattı (ofsayt çizgisi). */
  line?: number;
  /** Kaleci çıkışı: kalecinin yerleşimdeki konumu (bitişi `to`). */
  keeper?: string;
  keeperFrom?: readonly number[];
}

function Label({ at, text, below }: { at: Point; text: string; below?: boolean }) {
  if (text === '') return null;
  const anchor = at.x < 0.22 ? 'start' : at.x > 0.78 ? 'end' : 'middle';
  const up = !below && at.y > 0.2;
  return (
    <text x={px(at)} y={py(at) + (up ? -9 : 17)} textAnchor={anchor} fontSize="10" fill="var(--color-ink)" stroke="var(--color-bg)" strokeWidth="2.5" paintOrder="stroke">
      {text.length > 18 ? `${text.slice(0, 17)}…` : text}
    </text>
  );
}

/** Başlangıçtan bitişe hareket eden nokta (hareket azaltma tercihinde yalnızca bitişte durur). */
function Mover({ from, to, r, fill, stroke, still, testId }: { from: Point; to: Point; r: number; fill: string; stroke: string; still: boolean; testId: string }) {
  const moving = !still && (Math.abs(from.x - to.x) > 0.005 || Math.abs(from.y - to.y) > 0.005);
  return (
    <circle cx={px(moving ? from : to)} cy={py(moving ? from : to)} r={r} fill={fill} stroke={stroke} strokeWidth="1.5" data-testid={testId}>
      {moving && (
        <>
          <animate attributeName="cx" values={`${px(from)};${px(to)};${px(to)}`} keyTimes="0;0.7;1" dur={DUR} repeatCount="indefinite" />
          <animate attributeName="cy" values={`${py(from)};${py(to)};${py(to)}`} keyTimes="0;0.7;1" dur={DUR} repeatCount="indefinite" />
        </>
      )}
    </circle>
  );
}

/**
 * Bir pozisyonun 2B tekrarı: yalnızca motorun o olay için kaydettikleri çizilir. Top pozisyonun çıktığı bölgeden
 * ulaştığı bölgeye (şutla bittiyse kaleye) gider; koşan kayıttaki konumundan varış bölgesine koşar; eşleşen
 * savunmacı kayıttaki konumunda durur (motor bitiş konumunu hesaplamaz, o yüzden oynatılmaz) ve markaj çizgisiyle
 * koşana bağlanır; kaydedilen savunma hattı kesik çizgidir; kaleci çıkışında kaleci topun indiği yere çıkar.
 * Konumu kaydedilmeyen oyuncu çizilmez: ona dair bir hata teşhisi de gösterilmez.
 */
export function MoveReplay({ scene, label }: { scene: MoveScene; label: string }) {
  const id = useId();
  const still = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shape = replayShape({ zone: scene.zone, from: scene.from, to: scene.to, shot: scene.shot });
  const runFrom = scene.runFrom ? spotPoint(scene.runFrom) : null;
  const defAt = scene.defFrom ? spotPoint(scene.defFrom) : null;
  const keeperFrom = scene.keeperFrom ? spotPoint(scene.keeperFrom) : null;
  const end = scene.intercepted && defAt ? defAt : shape.to;
  const line = scene.line === undefined ? null : Math.max(0, Math.min(1, scene.line / 1000));
  if (!shape.from && !shape.to && !runFrom && !defAt && !keeperFrom) return null;
  const ballStart = shape.from ?? end;
  const goal = scene.shot && end ? goalPoint(shape.side) : null;
  const sameSpot = shape.from && end && Math.abs(shape.from.x - end.x) < 0.09 && Math.abs(shape.from.y - end.y) < 0.09;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full rounded-lg bg-surface-2" data-testid="move-replay">
      <defs>
        <marker id={`${id}-a`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" fill="var(--color-accent)" />
        </marker>
        <marker id={`${id}-s`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" fill="var(--color-warn)" />
        </marker>
      </defs>
      <g fill="none" stroke="var(--color-line)" strokeWidth="1.2">
        <rect x={PAD} y={PAD} width={W - PAD * 2} height={H - PAD * 2} rx="2" />
        <line x1={W / 2} y1={PAD} x2={W / 2} y2={H - PAD} />
        <circle cx={W / 2} cy={H / 2} r="20" />
        <rect x={PAD} y={H * 0.24} width={(W - PAD * 2) / 6} height={H * 0.52} />
        <rect x={W - PAD - (W - PAD * 2) / 6} y={H * 0.24} width={(W - PAD * 2) / 6} height={H * 0.52} />
      </g>
      {line !== null && (
        <line x1={px({ x: line, y: 0 })} y1={PAD} x2={px({ x: line, y: 0 })} y2={H - PAD} stroke="var(--color-warn)" strokeWidth="1.2" strokeDasharray="5 4" data-testid="move-replay-line" />
      )}
      {ballStart && end && (
        <line x1={px(ballStart)} y1={py(ballStart)} x2={px(end)} y2={py(end)} stroke="var(--color-accent)" strokeWidth="2" markerEnd={`url(#${id}-a)`} data-testid="move-replay-ball" />
      )}
      {end && goal && (
        <line x1={px(end)} y1={py(end)} x2={px(goal)} y2={py(goal)} stroke="var(--color-warn)" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${id}-s)`} data-testid="move-replay-shot" />
      )}
      {runFrom && shape.to && (
        <line x1={px(runFrom)} y1={py(runFrom)} x2={px(shape.to)} y2={py(shape.to)} stroke="var(--color-ink)" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="2 3" data-testid="move-replay-run" />
      )}
      {defAt && (runFrom || shape.to) && (
        <line x1={px(defAt)} y1={py(defAt)} x2={px(runFrom ?? shape.to!)} y2={py(runFrom ?? shape.to!)} stroke="var(--color-danger)" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="3 3" data-testid="move-replay-mark" />
      )}
      {shape.from && <circle cx={px(shape.from)} cy={py(shape.from)} r="5" fill="var(--color-surface-2)" stroke="var(--color-accent)" strokeWidth="2" />}
      {runFrom && shape.to && <Mover from={runFrom} to={shape.to} r={5} fill="var(--color-accent)" stroke="var(--color-bg)" still={still} testId="move-replay-runner" />}
      {defAt && <circle cx={px(defAt)} cy={py(defAt)} r="5" fill="var(--color-danger)" stroke="var(--color-bg)" strokeWidth="1.5" data-testid="move-replay-defender" />}
      {keeperFrom && shape.to && <Mover from={keeperFrom} to={shape.to} r={5} fill="#d4d4d8" stroke="var(--color-bg)" still={still} testId="move-replay-keeper" />}
      {ballStart && end && <Mover from={ballStart} to={end} r={3.2} fill="#ffffff" stroke="#111827" still={still} testId="move-replay-ballDot" />}
      {shape.from && <Label at={shape.from} text={scene.passer !== '' ? scene.passer : scene.runner} below={Boolean(sameSpot)} />}
      {runFrom && <Label at={runFrom} text={scene.runner} />}
      {!runFrom && shape.to && scene.passer !== '' && <Label at={shape.to} text={scene.runner} />}
      {defAt && <Label at={defAt} text={scene.defender} below />}
      {keeperFrom && <Label at={keeperFrom} text={scene.keeper ?? ''} below />}
    </svg>
  );
}

