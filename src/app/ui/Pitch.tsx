import type { ReactNode } from 'react';

/** Mevkinin sahadaki satırı: kaleci en altta, forvet en üstte. */
export const POS_ROW = [0, 1, 1, 1, 1.7, 1.7, 2.1, 3, 3, 3, 4, 4, 4, 5];

export interface PitchSpot {
  key: string | number;
  pos: number;
  /** Yatay konum 0..1 (soldan sağa). */
  x: number;
  /** Satır 0 (kendi kalesi) … 5 (rakip ceza sahası); verilmezse mevkinin satırı (faz görünümü kendi yerini verir). */
  row?: number;
  node: ReactNode;
}

/** Sahadaki yatay ve dikey konum (yüzde): yerleşim ve faz katmanı aynı ölçeği kullanır. */
export const pitchLeft = (x: number): number => 8 + x * 84;
export const pitchTop = (row: number): number => 89 - row * 16;

/** Üstten görünen yarım sembolik saha: dizilişteki 11 mevkiyi yerleştirir. */
export function Pitch({ spots, height = 400, overlay }: { spots: readonly PitchSpot[]; height?: number; overlay?: ReactNode }) {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-line bg-[#12331f]" style={{ height }}>
      <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" aria-hidden="true" />
      <div className="absolute top-1/2 left-1/2 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" aria-hidden="true" />
      <div className="absolute bottom-0 left-1/2 h-12 w-36 -translate-x-1/2 border border-b-0 border-white/15" aria-hidden="true" />
      <div className="absolute top-0 left-1/2 h-12 w-36 -translate-x-1/2 border border-t-0 border-white/15" aria-hidden="true" />
      {overlay}
      {spots.map((spot) => (
        <div
          key={spot.key}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pitchLeft(spot.x)}%`, top: `${pitchTop(spot.row ?? POS_ROW[spot.pos] ?? 3)}%` }}
        >
          {spot.node}
        </div>
      ))}
    </div>
  );
}
