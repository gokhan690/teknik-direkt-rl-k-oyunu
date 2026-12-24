import { useTranslation } from 'react-i18next';
import { CloseIcon } from './icons';

/**
 * Açık süzgecin özeti, listenin üstünde: süzgeç ekrandan çıkınca da durduğu için listenin neden kısa ya da boş olduğu
 * buradan okunur. Özete dokununca süzgeç sayfası açılır, "Temizle" hepsini tek dokunuşla kaldırır. Açık ölçüt yoksa yer kaplamaz.
 */
export function FilterStrip({ parts, onOpen, onClear }: { parts: readonly string[]; onOpen: () => void; onClear: () => void }) {
  const { t } = useTranslation();
  if (parts.length === 0) return null;
  return (
    <div className="mx-3 mt-2 flex items-stretch rounded-xl border border-accent/50 bg-surface" data-testid="filter-strip">
      <button type="button" onClick={onOpen} className="min-h-11 min-w-0 flex-1 py-1 pl-3 text-left active:bg-surface-2" data-testid="filter-strip-open">
        <span className="line-clamp-2 text-[13px] leading-snug">{parts.join(' · ')}</span>
      </button>
      <button
        type="button"
        aria-label={t('common.clearFilter')}
        onClick={onClear}
        className="flex min-h-11 shrink-0 items-center gap-1 px-3 text-[13px] font-semibold text-accent active:bg-surface-2"
        data-testid="filter-strip-clear"
      >
        {t('common.clear')}
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
