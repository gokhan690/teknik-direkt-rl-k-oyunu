import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CloseIcon } from './icons';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Alt sayfa (bottom sheet): detay, filtre ve eylem listeleri başparmağın eriştiği yerde açılır. */
export function Sheet({ open, title, onClose, children }: SheetProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    // Kaydırmadan odaklan: aksi halde tarayıcı, alttan kayarak gelen paneli göstermek için arka planı iter.
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const container = document.getElementById('root');
  if (!open || !container) return null;

  // Uygulama köküne taşınır: kaydırılan içerik alanının değil, bütün ekranın üstünde açılır.
  return createPortal(
    <div className="absolute inset-0 z-40 flex flex-col justify-end overflow-hidden">
      <div className="absolute inset-0 animate-[fade-in_150ms_ease-out] bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative max-h-[85%] animate-[sheet-up_200ms_ease-out] overflow-y-auto rounded-t-2xl border-t border-line bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none"
      >
        <div className="sticky top-0 flex items-center gap-2 bg-surface py-1 pr-1 pl-4">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-surface-2"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="px-4">{children}</div>
      </div>
    </div>,
    container,
  );
}
