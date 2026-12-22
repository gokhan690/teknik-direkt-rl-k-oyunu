import type { ReactNode } from 'react';
import { ChevronIcon } from './icons';

interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  /** Satırın sonunda "detaya git" oku gösterilsin mi. */
  chevron?: boolean;
  testId?: string;
}

/** Liste satırı: dokununca detay açan, en az 44 px yüksekliğinde satır. Uzun başlık kesilmez, iki satıra iner. */
export function ListRow({ title, subtitle, leading, trailing, onClick, chevron = false, testId }: ListRowProps) {
  const content = (
    <>
      {leading !== undefined && <span className="shrink-0">{leading}</span>}
      <span className="min-w-0 flex-1 text-left">
        <span className="line-clamp-2 text-[15px] leading-snug">{title}</span>
        {subtitle !== undefined && <span className="block text-[13px] leading-snug text-muted">{subtitle}</span>}
      </span>
      {trailing !== undefined && <span className="shrink-0 text-[13px] text-muted">{trailing}</span>}
      {chevron && <ChevronIcon className="size-5 shrink-0 text-muted" />}
    </>
  );
  const className = 'flex min-h-14 w-full items-center gap-3 px-3 py-2';
  if (!onClick) {
    return (
      <div className={className} data-testid={testId}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" onClick={onClick} className={`${className} active:bg-surface-2`} data-testid={testId}>
      {content}
    </button>
  );
}

/** Satırları çerçeveleyen kart. */
export function ListCard({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">{children}</div>;
}
