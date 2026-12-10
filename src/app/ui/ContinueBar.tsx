import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { formatDate } from '../i18n/format';
import { useGame } from '../store';
import { useUi } from '../store/ui';
import { PlayIcon } from './icons';

/**
 * Sabit "Devam et" şeridi. Oyun içindeki her ekranda aynı yerde durur (alt sekmenin hemen üstü):
 * solda bugünün tarihi ve günü, sağda zamanı ilerleten düğme. Maç günü, sezon sonu gibi durumlarda
 * aynı düğme o işe götürür; maç ekranı gibi ekranlar düğmenin işini devralabilir.
 */
export function ContinueBar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const shell = useGame((s) => s.shell);
  const busy = useGame((s) => s.busy);
  const progress = useGame((s) => s.progress);
  const advance = useGame((s) => s.advance);
  const autosaveTick = useGame((s) => s.autosaveTick);
  const primary = useUi((s) => s.primary);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (autosaveTick === 0) return;
    setShowSaved(true);
    const timer = setTimeout(() => setShowSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [autosaveTick]);

  if (!shell) return null;

  const onContinue = async () => {
    const result = await advance();
    if (!result) return;
    if (result.stop === 'match') navigate('/game/match');
    else if (result.stop === 'seasonEnd') navigate('/game/season');
    else if (result.stop === 'fired') navigate('/game/club?tab=career');
    else if (result.stop === 'inbox' && location.pathname !== '/game/inbox') navigate('/game/inbox');
  };

  let label = t('common.continue');
  let onClick: () => void = () => void onContinue();
  let disabled = busy;
  let testId = 'continue';
  if (primary) {
    label = primary.label;
    onClick = primary.onClick;
    disabled = busy || primary.disabled === true;
    testId = primary.testId ?? 'continue';
  } else if (shell.pending === 'match') {
    label = t(shell.live ? 'continueBar.backToMatch' : 'continueBar.toMatch');
    onClick = () => navigate('/game/match');
  } else if (shell.pending === 'seasonEnd') {
    label = t('continueBar.toSeason');
    onClick = () => navigate('/game/season');
  } else if (shell.pending === 'fired') {
    label = t('continueBar.toJobs');
    onClick = () => navigate('/game/club?tab=career');
  }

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
              : t('continueBar.detail', { weekday: t(`date.weekdays.${shell.date.weekday}`), season: shell.season, next: (shell.season + 1) % 100 })}
        </p>
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        data-testid={testId}
        className="inline-flex h-12 max-w-[55%] min-w-36 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-3 text-base font-semibold text-on-accent transition-colors active:bg-accent-strong disabled:opacity-60"
      >
        <PlayIcon className="size-5 shrink-0" />
        <span className="truncate">{busy ? t('common.working') : label}</span>
      </button>
    </div>
  );
}
