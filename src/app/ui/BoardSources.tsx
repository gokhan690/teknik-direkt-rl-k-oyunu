import { useTranslation } from 'react-i18next';
import type { BoardSourceView, DateView } from '../../engine';
import { signed } from '../i18n/board';
import { formatShortDate } from '../i18n/format';

/**
 * Yönetim güveninin gerekçe başlıklarına göre dökümü: lig hedefi, Avrupa, kupa, mali durum, sözler ve basın.
 * Her satır saklanan kayıtların toplamıdır; ayrıntısı altındaki "neden değişti" listesindedir.
 */
export function BoardSources({ sources, since }: { sources: BoardSourceView[]; since: DateView | null }) {
  const { t } = useTranslation();
  if (since === null) return null;
  return (
    <div className="mb-2" data-testid="board-sources">
      <p className="mb-1 text-[12px] text-muted">{t('career.sources.since', { date: formatShortDate(t, since) })}</p>
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
        {sources.map((s) => (
          <li key={s.source} className="flex min-h-11 items-center justify-between gap-2 bg-surface px-3 py-1.5" data-testid="board-source">
            <span className="min-w-0">
              <span className="block text-[13px] leading-snug">{t(`career.sources.name.${s.source}`)}</span>
              <span className="block text-[11px] text-muted">{t('career.sources.count', { count: s.count })}</span>
            </span>
            <span className={`shrink-0 tabular-nums ${s.delta > 0 ? 'text-tier-3' : s.delta < 0 ? 'text-danger' : 'text-muted'}`}>{signed(s.delta)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
