import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TeamTalkOutcome } from '../../engine';
import { useGame, useQuery } from '../store';

const PHASE_KEY: Record<number, string> = { 1: 'pre', 2: 'half', 4: 'post' };

/**
 * Takım konuşması: şu an konuşulabiliyorsa görünür (maç önü, devre arası, maç sonu). Tona dokunmak yeter; düğmelerin
 * yerine oyuncuların tepkisi yazılır. `compact`: tonların örnek cümleleri yazılmaz (devre arası ekranı sıkışık).
 */
export function TeamTalk({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const view = useQuery('dynamics');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [outcome, setOutcome] = useState<TeamTalkOutcome | null>(null);

  const phase = view?.talk.phase ?? 0;
  // Aynı ekranda sonraki konuşma sırası gelirse eski tepki yerini yeni düğmelere bırakır.
  const said = outcome !== null && (phase === 0 || phase === outcome.phase) ? outcome : null;
  if (!view || (phase === 0 && said === null)) return null;
  const phaseKey = PHASE_KEY[said ? said.phase : phase] ?? 'pre';

  const speak = async (tone: number) => {
    const result = await cmd('teamTalk', { tone }, { quiet: true });
    if (result !== undefined) setOutcome(result);
  };

  return (
    <section className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="team-talk">
      <p className="text-[13px] leading-snug">
        <span className="font-semibold">{t(`teamTalk.title.${phaseKey}`)}</span>
        {!said && <span className="text-[12px] text-muted"> · {t(`teamTalk.context.${phaseKey}.${view.talk.context}`)}</span>}
      </p>
      {said ? (
        <div data-testid="team-talk-outcome" role="status">
          <p className={`text-[14px] leading-snug ${said.reaction === 'good' ? 'text-tier-3' : said.reaction === 'bad' ? 'text-danger' : ''}`}>
            {t(`teamTalk.reaction.${said.reaction}`)}
          </p>
          {said.phase === 2 && <p className="text-[12px] text-muted">{t('teamTalk.halfNote')}</p>}
        </div>
      ) : (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {Array.from({ length: view.talk.tones }, (_, tone) => {
            const suggested = view.talk.suggest === tone;
            return (
              <button
                key={tone}
                type="button"
                disabled={busy}
                onClick={() => void speak(tone)}
                className={`flex min-h-11 flex-col items-center justify-center rounded-lg border px-1 py-1 text-center leading-tight active:bg-line disabled:opacity-50 ${suggested ? 'border-accent bg-accent/10' : 'border-line bg-surface-2'}`}
                data-testid="team-talk-tone"
              >
                <span className="text-[14px] font-medium">{t(`teamTalk.tone.${tone}`)}</span>
                {!compact && <span className="text-[11px] text-muted">{t(`teamTalk.line.${tone}`)}</span>}
                {suggested && (
                  <span className="text-[11px] font-medium text-accent" data-testid="team-talk-suggest">
                    {t('teamTalk.suggested')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
