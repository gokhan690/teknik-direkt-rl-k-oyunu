import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { uiStore, useUi } from '../store/ui';
import { CloseIcon } from './icons';

/** Bilginin ekranda kaldığı süre (ms); kapatma düğmesiyle erken de kapanır. */
const SHOW_MS = 5000;

/** İşlem sonucu başka ekrana götürdüğünde görünen kısa bilgi ("rezerve indirildi"); ekran kaydırılmış olsa da üstte durur. */
export function NoticeBanner() {
  const { t } = useTranslation();
  const notice = useUi((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => uiStore.setState({ notice: null }), SHOW_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  return (
    <div
      role="status"
      className="absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 flex items-center gap-2 rounded-xl border border-good/60 bg-surface-2 py-1 pr-1 pl-3 shadow-lg"
      data-testid="notice"
    >
      <p className="min-w-0 flex-1 text-sm leading-snug text-ink">{notice.text}</p>
      <button
        type="button"
        aria-label={t('common.dismiss')}
        onClick={() => uiStore.setState({ notice: null })}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-line"
      >
        <CloseIcon />
      </button>
    </div>
  );
}
