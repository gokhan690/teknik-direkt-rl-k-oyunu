import { useTranslation } from 'react-i18next';
import { useGame } from '../store';
import { CloseIcon } from './icons';

/** Depodaki son hatayı ekranın üstünde gösterir; hata metni koddan çevrilir. */
export function ErrorBanner() {
  const { t, i18n } = useTranslation();
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);
  if (!error) return null;
  const key = `error.${error.code}`;
  const message = i18n.exists(key) ? t(key, error.params) : t('error.host.internal');
  return (
    <div
      role="alert"
      className="absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 flex items-start gap-2 rounded-xl border border-danger/60 bg-surface-2 py-1 pr-1 pl-3 shadow-lg"
    >
      <div className="min-w-0 flex-1 py-2">
        <p className="text-sm font-semibold text-danger">{t('error.title')}</p>
        <p className="text-sm text-ink">{message}</p>
      </div>
      <button
        type="button"
        aria-label={t('common.dismiss')}
        onClick={() => setError(null)}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-line"
      >
        <CloseIcon />
      </button>
    </div>
  );
}
