import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TeamTalkOutcome } from '../../engine';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { Sheet } from './Sheet';

const PHASE_KEY: Record<number, string> = { 1: 'pre', 2: 'half', 4: 'post' };

/**
 * Takım konuşması düğmesi: şu an konuşulabiliyorsa görünür (maç önü, devre arası, maç sonu).
 * Ton seçilir; oyuncuların tepkisi aynı sayfada gösterilir.
 */
export function TeamTalk() {
  const { t } = useTranslation();
  const view = useQuery('dynamics');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<TeamTalkOutcome | null>(null);
  const [asked, setAsked] = useState({ phase: 0, context: 1, suggest: -1 });

  const phase = view?.talk.phase ?? 0;
  if (phase === 0 && !open) return null;
  const shown = outcome ? outcome.phase : open ? asked.phase : phase;
  const phaseKey = PHASE_KEY[shown] ?? 'pre';

  const speak = async (tone: number) => {
    const result = await cmd('teamTalk', { tone }, { quiet: true });
    if (result !== undefined) setOutcome(result);
  };
  const close = () => {
    setOpen(false);
    setOutcome(null);
  };

  return (
    <>
      <Button
        block
        className="h-12"
        onClick={() => {
          setAsked({ phase, context: view?.talk.context ?? 1, suggest: view?.talk.suggest ?? -1 });
          setOpen(true);
        }}
        data-testid="team-talk-open"
      >
        {t(`teamTalk.open.${PHASE_KEY[phase] ?? 'pre'}`)}
      </Button>
      <Sheet open={open} title={t(`teamTalk.title.${phaseKey}`)} onClose={close}>
        {outcome === null ? (
          <div className="flex flex-col gap-2 pb-2" data-testid="team-talk">
            <p className="text-[13px] text-muted">{t(`teamTalk.context.${phaseKey}.${asked.context}`)}</p>
            {Array.from({ length: view?.talk.tones ?? 4 }, (_, tone) => (
              <button
                key={tone}
                type="button"
                disabled={busy}
                onClick={() => void speak(tone)}
                className="flex min-h-14 w-full flex-col justify-center rounded-xl border border-line bg-surface px-3 py-2 text-left active:bg-surface-2 disabled:opacity-50"
                data-testid="team-talk-tone"
              >
                <span className="flex items-center gap-2 text-[15px] font-medium">
                  {t(`teamTalk.tone.${tone}`)}
                  {asked.suggest === tone && (
                    <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-medium text-accent" data-testid="team-talk-suggest">
                      {t('teamTalk.suggested')}
                    </span>
                  )}
                </span>
                <span className="text-[12px] text-muted">{t(`teamTalk.line.${tone}`)}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-2" data-testid="team-talk-outcome">
            <p className={`text-[15px] leading-relaxed ${outcome.reaction === 'good' ? 'text-tier-3' : outcome.reaction === 'bad' ? 'text-danger' : ''}`}>
              {t(`teamTalk.reaction.${outcome.reaction}`)}
            </p>
            {outcome.phase === 2 && <p className="text-[12px] text-muted">{t('teamTalk.halfNote')}</p>}
            <Button variant="primary" block className="h-12" onClick={close} data-testid="team-talk-close">
              {t('common.close')}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
