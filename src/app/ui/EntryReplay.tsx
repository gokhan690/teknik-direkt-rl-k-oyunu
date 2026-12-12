import { useId } from 'react';
import type { EntryView } from '../../engine';
import { replayShape, type Point } from './pitchLayout';

const W = 300;
const H = 194;
const PAD = 6;
const px = (p: Point) => PAD + p.x * (W - PAD * 2);
const py = (p: Point) => PAD + p.y * (H - PAD * 2);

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

/**
 * Bir tehlikeli girişin tekrarı: yalnızca motorun o olay için kaydettiği bölgelerden çizilir (pozisyonun çıktığı
 * bölge → topun ulaştığı bölge → şutla bittiyse kale). Noktalar bölge merkezidir; motor oyuncu koordinatı
 * üretmez, bu yüzden savunmacı sahaya yerleştirilmez (adı metinde geçer). Kayıt yoksa hiçbir şey çizilmez.
 */
export function EntryReplay({
  entry, names, label,
}: { entry: EntryView; names: ReadonlyMap<number, string>; label: string }) {
  const id = useId();
  const shape = replayShape({ zone: entry.zone, from: entry.from, to: entry.to, shot: entry.xg !== undefined });
  if (!shape.from && !shape.to) return null;
  const { from, to, goal } = shape;
  const sameSpot = from && to && Math.abs(from.x - to.x) < 0.09 && Math.abs(from.y - to.y) < 0.09;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full rounded-lg bg-surface-2" data-testid="entry-replay">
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
      {from && to && (
        <line x1={px(from)} y1={py(from)} x2={px(to)} y2={py(to)} stroke="var(--color-accent)" strokeWidth="2" markerEnd={`url(#${id}-a)`} data-testid="entry-replay-move" />
      )}
      {to && goal && (
        <line x1={px(to)} y1={py(to)} x2={px(goal)} y2={py(goal)} stroke="var(--color-warn)" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${id}-s)`} data-testid="entry-replay-shot" />
      )}
      {from && <circle cx={px(from)} cy={py(from)} r="5" fill="var(--color-surface-2)" stroke="var(--color-accent)" strokeWidth="2" />}
      {to && <circle cx={px(to)} cy={py(to)} r="5" fill="var(--color-accent)" />}
      {from && <Label at={from} text={names.get(entry.passer >= 0 ? entry.passer : entry.runner) ?? ''} below={Boolean(sameSpot)} />}
      {to && entry.passer >= 0 && <Label at={to} text={names.get(entry.runner) ?? ''} />}
    </svg>
  );
}
