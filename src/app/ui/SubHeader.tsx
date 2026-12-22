import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BackIcon } from './icons';

/** Alt ekran başlığı: geri düğmesi + başlık; içeriğin üstünde sabit kalır. */
export function SubHeader({ title, subtitle, trailing, backTo }: { title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; backTo?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="sticky top-0 z-10 flex min-h-12 items-center gap-1 border-b border-line bg-surface pr-2 pl-1">
      <button
        type="button"
        aria-label={t('common.back')}
        onClick={() => (backTo !== undefined ? navigate(backTo) : navigate(-1))}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-surface-2"
        data-testid="back"
      >
        <BackIcon />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="line-clamp-2 text-base leading-tight font-semibold">{title}</h1>
        {subtitle !== undefined && <p className="truncate text-[12px] text-muted">{subtitle}</p>}
      </div>
      {trailing}
    </div>
  );
}

/** Bölüm başlığı. */
export function SectionTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
      <h2 className="truncate text-sm font-semibold text-muted">{children}</h2>
      {trailing}
    </div>
  );
}

/** Yükleniyor yer tutucusu. */
export function Loading() {
  const { t } = useTranslation();
  return <p className="p-8 text-center text-muted">{t('common.loading')}</p>;
}
