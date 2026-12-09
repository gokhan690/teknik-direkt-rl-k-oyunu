import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../i18n/format';
import { useGame } from '../store';
import { PlayIcon } from './icons';

/**
 * Sabit "Devam et" şeridi. Oyun içindeki her ekranda aynı yerde durur (alt sekmenin hemen üstü):
 * solda bugünün tarihi ve günü, sağda zamanı ilerleten düğme.
 */
export function ContinueBar() {
  const { t } = useTranslation();
  const shell = useGame((s) => s.shell);
  const busy = useGame((s) => s.busy);
  const progress = useGame((s) => s.progress);
  const advance = useGame((s) => s.advance);
  const autosaveTick = useGame((s) => s.autosaveTick);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (autosaveTick === 0) return;
    setShowSaved(true);
    const timer = setTimeout(() => setShowSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [autosaveTick]);

  if (!shell) return null;

  const percent = progress ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="relative flex h-[var(--continue-h)] shrink-0 items-center gap-3 border-t border-line bg-surface px-3">
      {progress && (
        <div className="absolute inset-x-0 top-0 h-0.5 bg-line" aria-hidden="true">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      )}
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="truncate text-[15px] font-medium" data-testid="today">
          {formatDate(t, shell.date, 'medium')}
        </p>
        <p className="truncate text-[13px] text-muted" data-testid="today-detail">
          {progress
            ? t('continueBar.progress', progress)
            : showSaved
              ? t('continueBar.autosaved')
              : t('continueBar.detail', { weekday: t(`date.weekdays.${shell.date.weekday}`), count: shell.daysPlayed + 1 })}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void advance()}
        disabled={busy}
        data-testid="continue"
        className="inline-flex h-12 min-w-36 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-semibold text-on-accent transition-colors active:bg-accent-strong disabled:opacity-60"
      >
        <PlayIcon className="size-5" />
        {busy ? t('common.working') : t('common.continue')}
      </button>
    </div>
  );
}
