import { useTranslation } from 'react-i18next';
import { useGame } from '../store';
import { CloseIcon } from './icons';

/**
 * Hata kodunun çeviri anahtarı. Reddedilen komutlarda (`game.badCommand`) motorun verdiği neden
 * ayrı bir metne çevrilir; taktik sorunları taktik ekranındaki metinleri kullanır.
 */
export function errorKey(code: string, params: Record<string, string | number>, exists: (key: string) => boolean): string {
  if (code === 'game.badCommand' && typeof params.reason === 'string') {
    const reason = params.reason;
    const key = reason.startsWith('tactic.') ? `problem.${reason.slice(7)}` : `error.reason.${reason}`;
    if (exists(key)) return key;
  }
  const key = `error.${code}`;
  return exists(key) ? key : 'error.host.internal';
}

/** Depodaki son hatayı ekranın üstünde gösterir; hata metni koddan çevrilir. */
export function ErrorBanner() {
  const { t, i18n } = useTranslation();
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);
  if (!error) return null;
  const message = t(errorKey(error.code, error.params, (key) => i18n.exists(key)), error.params);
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
