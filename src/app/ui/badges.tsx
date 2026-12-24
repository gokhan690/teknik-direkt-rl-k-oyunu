import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, ClubRef } from '../../engine';

/** Özellik değerinin (1..20) beş kademeli rengi: sayı + renk birlikte okunur. */
export function attrTier(value: number): number {
  if (value >= 17) return 4;
  if (value >= 14) return 3;
  if (value >= 10) return 2;
  if (value >= 6) return 1;
  return 0;
}

const TIER_CLASS = [
  'bg-tier-0/20 text-tier-0',
  'bg-tier-1/20 text-tier-1',
  'bg-tier-2/20 text-tier-2',
  'bg-tier-3/20 text-tier-3',
  'bg-tier-4/25 text-tier-4',
];

/** Özellik rozeti: 1..20 arası sayı, kademesine göre renkli. Az tanınan oyuncuda `value`–`hi` aralığı gösterilir. */
/** `invert`: yüksek değeri kötü olan özellik (sakatlığa yatkınlık): renk kademesi ters çevrilir. */
export function AttrBadge({ value, hi, invert = false }: { value: number; hi?: number; invert?: boolean }) {
  const tier = (v: number) => attrTier(invert ? 21 - v : v);
  if (hi !== undefined && hi > value) {
    return (
      <span
        className={`inline-flex h-7 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-current/40 text-[12px] font-semibold tabular-nums ${TIER_CLASS[tier(Math.round((value + hi) / 2))]}`}
      >
        {value}–{hi}
      </span>
    );
  }
  return (
    <span className={`inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold tabular-nums ${TIER_CLASS[tier(value)]}`}>
      {value}
    </span>
  );
}

/** Genel güç (1..99) → aynı beş kademe. */
export function ovrTier(value: number): number {
  // Genel puan paket ölçeğindedir (1–20 ağırlıklı ortalama v için 4v + 24,8): eşikler v = 15 / 13 / 11 / 9'a karşılık gelir.
  if (value >= 85) return 4;
  if (value >= 77) return 3;
  if (value >= 69) return 2;
  if (value >= 61) return 1;
  return 0;
}

export function OvrBadge({ value, hi, testId }: { value: number; hi?: number; testId?: string }) {
  if (hi !== undefined && hi > value) {
    return (
      <span
        className={`inline-flex h-7 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-current/40 text-[12px] font-semibold tabular-nums ${TIER_CLASS[ovrTier(Math.round((value + hi) / 2))]}`}
        data-testid={testId}
      >
        {value}–{hi}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-sm font-bold tabular-nums ${TIER_CLASS[ovrTier(value)]}`}
      data-testid={testId}
    >
      {value}
    </span>
  );
}

/** Yüzde değeri (kondisyon, moral…) için renk: düşük kırmızı, yüksek yeşil. */
export function pctClass(value: number): string {
  if (value >= 85) return 'text-tier-3';
  if (value >= 70) return 'text-tier-2';
  if (value >= 55) return 'text-tier-1';
  return 'text-tier-0';
}

/** Yarım yıldızlı gösterim (1..10 yarım yıldız). */
export function Stars({ half }: { half: number }) {
  const { t } = useTranslation();
  const full = Math.floor(half / 2);
  const hasHalf = half % 2 === 1;
  return (
    <span className="inline-flex items-center text-warn" role="img" aria-label={t('common.stars', { value: half / 2 })}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="size-3.5" aria-hidden="true">
          <path
            d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8 4.9 17.5l1-5.7-4.1-4 5.7-.8z"
            fill={i < full ? 'currentColor' : i === full && hasHalf ? 'url(#half-star)' : 'none'}
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      ))}
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <linearGradient id="half-star">
            <stop offset="50%" stopColor="currentColor" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

/** Kulüp renkleriyle küçük arma yerine geçen rozet (gerçek arma kullanılmaz). */
export function ClubBadge({ club, size = 28, ring = false }: { club: Pick<ClubRef, 'colors' | 'code'>; size?: number; ring?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold ${ring ? 'border-white/70' : 'border-line'}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(8, Math.round(size * 0.32)),
        background: `linear-gradient(135deg, ${club.colors[0]} 0 50%, ${club.colors[1]} 50% 100%)`,
        color: '#fff',
        textShadow: '0 0 2px #000, 0 0 2px #000',
      }}
      aria-hidden="true"
    >
      {club.code}
    </span>
  );
}

/** Mevki etiketi: kısa ad (KL, STP…), hattına göre renkli. */
export function PosTag({ pos, line }: { pos: string; line: number }) {
  const { t } = useTranslation();
  const color = ['text-warn border-warn/50', 'text-sky border-sky/50', 'text-good border-good/50', 'text-danger border-danger/50'][line] ?? '';
  return (
    <span className={`inline-flex h-6 w-10 shrink-0 items-center justify-center rounded border text-[11px] font-semibold ${color}`}>
      {t(`pos.${pos}`)}
    </span>
  );
}

/**
 * Liste satırının mevki sütunu: asıl mevkinin etiketi, altında oynayabildiği öteki mevkilerin kısa adları. Satırı
 * uzatmaz; ekran okuyucu tam adları okur. Sütun başlığı da aynı genişliktedir (`w-12`).
 */
export function PosCell({ pos, also, catalog }: { pos: number; also: readonly number[]; catalog: CatalogView }) {
  const { t } = useTranslation();
  const key = (p: number) => catalog.positions[p]!;
  return (
    <span className="flex w-12 shrink-0 flex-col items-center gap-0.5" data-testid="pos-cell">
      <PosTag pos={key(pos)} line={catalog.posLine[pos]!} />
      {also.length > 0 && (
        <>
          <span className="text-center text-[10px] leading-[11px] text-muted" aria-hidden="true" data-testid="pos-also">
            {also.map((p) => t(`pos.${key(p)}`)).join(' ')}
          </span>
          <span className="sr-only">{t('posFilter.also', { list: also.map((p) => t(`posName.${key(p)}`)).join(', ') })}</span>
        </>
      )}
    </span>
  );
}

/** Küçük durum etiketi (sakat, cezalı, satılık…). */
export function Chip({ tone = 'muted', children }: { tone?: 'muted' | 'danger' | 'warn' | 'good' | 'accent'; children: ReactNode }) {
  const tones = {
    muted: 'bg-surface-2 text-muted',
    danger: 'bg-danger/20 text-danger',
    warn: 'bg-warn/20 text-warn',
    good: 'bg-good/15 text-good',
    accent: 'bg-accent/20 text-accent',
  };
  return <span className={`inline-flex h-5 items-center rounded px-1.5 text-[11px] font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}
