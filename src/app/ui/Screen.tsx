import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BackIcon } from './icons';

interface ScreenProps {
  title: string;
  /** Verilirse başlıkta geri düğmesi görünür ve bu adrese döner. */
  backTo?: string;
  children: ReactNode;
  /** Ekranın altına sabitlenen ana eylem alanı (oyun içindeki "Devam et" ile aynı konum). */
  footer?: ReactNode;
}

/** Oyun dışı ekranların (menü, yeni oyun, kayıtlar, ayarlar) ortak iskeleti. */
export function Screen({ title, backTo, children, footer }: ScreenProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col">
      <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-line bg-surface px-2 pt-[env(safe-area-inset-top)]">
        {backTo !== undefined && (
          <button
            type="button"
            aria-label={t('common.back')}
            onClick={() => navigate(backTo)}
            className="flex size-11 items-center justify-center rounded-full text-ink active:bg-surface-2"
          >
            <BackIcon />
          </button>
        )}
        <h1 className={`truncate text-lg font-semibold ${backTo === undefined ? 'pl-2' : ''}`}>{title}</h1>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto p-4">{children}</main>
      {footer !== undefined && (
        <footer className="shrink-0 border-t border-line bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {footer}
        </footer>
      )}
    </div>
  );
}
