import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { NewsItemView } from '../../engine';
import { formatShortDate } from '../i18n/format';
import { inboxParams, inboxTarget } from '../i18n/inbox';
import { useQuery } from '../store';

/** Haber akışı: tek satırlık haberler, dokununca ilgili ekrana gider. */
export function NewsList({ items }: { items: readonly NewsItemView[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {items.map((item) => {
        const target = inboxTarget(item);
        return (
          <button
            key={item.id}
            type="button"
            disabled={target === null}
            onClick={() => target !== null && navigate(target)}
            data-testid="news-item"
            className="flex min-h-12 w-full items-start gap-3 px-3 py-2 text-left active:bg-surface-2"
          >
            <span className="w-12 shrink-0 pt-0.5 text-[12px] text-muted tabular-nums">{formatShortDate(t, item.date)}</span>
            <span className="min-w-0 flex-1 text-[14px] leading-snug">{t(item.key, inboxParams(t, item, catalog))}</span>
          </button>
        );
      })}
    </div>
  );
}
