import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import type { PressOutcome } from '../../engine';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { FixtureRow } from '../ui/FixtureRow';
import { Loading, SubHeader } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

/** Basın toplantısı: maç önü/sonrası iki soru, her biri için yanıt tonu. Etki yanıttan sonra gösterilir. */
export function Press() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('press');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const [tones, setTones] = useState<number[]>([1, 1]);
  const [outcome, setOutcome] = useState<PressOutcome | null>(null);
  // Yanıt gönderilirken sorgu yenilenir (sorular boşalır); sonuç gelene kadar ekranda kalınır.
  const [sending, setSending] = useState(false);

  if (view === undefined) return <Loading />;
  if (outcome === null && !sending && (view === null || view.topics.length === 0)) return <Navigate to="/game/home" replace />;

  const onAnswer = async () => {
    if (!view) return;
    setSending(true);
    const result = await cmd('answerPress', { tones: view.topics.map((_, i) => tones[i] ?? 1) });
    if (result !== undefined) setOutcome(result);
    setSending(false);
  };
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
  const phase = view?.phase ?? 0;

  return (
    <div data-testid="press">
      <SubHeader title={t('press.title')} subtitle={t(`press.phase.${phase}`)} backTo="/game/home" />
      <div className="flex flex-col gap-4 p-3">
        {view && (
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <FixtureRow fixture={view.fixture} userClub={userClub} />
          </div>
        )}
        {outcome !== null ? (
          <div className="flex flex-col gap-3" data-testid="press-outcome">
            <p className="text-[15px] leading-relaxed">{t('press.done')}</p>
            <div className="rounded-xl border border-line bg-surface px-3">
              <div className="flex min-h-11 items-center justify-between border-b border-line">
                <span className="text-[13px] text-muted">{t('press.morale')}</span>
                <span className="tabular-nums" data-testid="press-morale">{signed(outcome.morale)}</span>
              </div>
              <div className="flex min-h-11 items-center justify-between">
                <span className="text-[13px] text-muted">{t('press.board')}</span>
                <span className="tabular-nums">{signed(outcome.board)}</span>
              </div>
            </div>
            {outcome.promised > 0 && <p className="text-[13px] text-warn">{t('press.promised')}</p>}
            <Button variant="primary" block className="h-12" onClick={() => navigate('/game/home', { replace: true })} data-testid="press-close">
              {t('common.close')}
            </Button>
          </div>
        ) : (
          view &&
          view.topics.length > 0 && (
            <>
              {view.topics.map((topic, i) => (
                <section key={topic} className="rounded-xl border border-line bg-surface p-3" data-testid="press-question">
                  <p className="mb-3 text-[15px] leading-snug">{t(`press.topic.${topic}`)}</p>
                  <Segment
                    label={t(`press.topic.${topic}`)}
                    value={tones[i] ?? 1}
                    testId="press-tone"
                    onChange={(value) => setTones((prev) => prev.map((old, k) => (k === i ? value : old)))}
                    options={[0, 1, 2].map((value) => ({ value, label: t(`press.tone.${phase}.${value}`) }))}
                  />
                  <p className="mt-2 text-[12px] leading-snug text-muted">{t(`press.toneHint.${phase}.${tones[i] ?? 1}`)}</p>
                </section>
              ))}
              <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void onAnswer()} data-testid="press-answer">
                {t('press.answer')}
              </Button>
              <p className="text-center text-[12px] text-muted">{t('press.optional')}</p>
            </>
          )
        )}
      </div>
    </div>
  );
}
