import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import type { PressOutcome } from '../../engine';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { formatDate } from '../i18n/format';
import { FixtureRow } from '../ui/FixtureRow';
import { planParams, PressPlanNote } from '../ui/PressPlanNote';
import { Loading, SubHeader } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

/** Basın masası konuları (motor: career/pressDesk.ts `DESK`): metni haberin aşamasına ya da sözün türüne göre seçilenler. */
const DESK_RUMOUR = 23;
const DESK_BID = 24;
const DESK_VOW_BROKEN = 31;

/** Kadro geneline dönük sorular (genel sorular, seriler, ağır mağlubiyet, tutmayan iddia): gruplar farklı karşılar. */
const AUDIENCE_TOPICS = new Set([0, 1, 2, 3, 4, 5, 9, 10, 15, 16]);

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
  // Tepkiler: doğrudan ilgili oyuncular tek tek; aynı açıklamayı kendi gözüyle dinleyen gruplar başlık altında.
  const groups = [-1, 0, 1, 2, 3]
    .map((group) => ({ group, rows: (outcome?.reactions ?? []).filter((r) => r.group === group) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div data-testid="press">
      <SubHeader title={t('press.title')} subtitle={t(`press.phase.${phase}`)} backTo="/game/home" />
      <div className="flex flex-col gap-4 p-3">
        {view && (
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <FixtureRow fixture={view.fixture} userClub={userClub} />
          </div>
        )}
        {view && view.phase === 1 && view.story > 0 && (
          <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px] leading-snug" data-testid="press-story">
            {t(`press.story.${view.story}`)}
            {view.final && ` ${t(view.result === 2 ? 'press.storyFinal.won' : 'press.storyFinal.lost')}`}
          </p>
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
            {(outcome.vows ?? []).map((vow) => (
              <p key={`${vow.kind}-${vow.player}`} className="text-[13px] text-warn" data-testid="press-vow">
                {t(`press.desk.vowMade.${vow.kind}`, { player: vow.name, n: vow.target, date: vow.date ? formatDate(t, vow.date, 'long') : '' })}
              </p>
            ))}
            {(outcome.flips ?? []).map((name) => (
              <p key={name} className="text-[13px] text-danger" data-testid="press-flip">{t('press.desk.flip', { journalist: name })}</p>
            ))}
            {outcome.pledge && (
              <p className="text-[13px] text-warn" data-testid="press-pledge">
                {t('press.pledgeMade', { player: outcome.pledge.name, date: formatDate(t, outcome.pledge.date, 'long') })}
              </p>
            )}
            {groups.map(({ group, rows }) => (
              <section key={group} data-testid={group < 0 ? 'press-reactions' : 'press-group'}>
                <p className="mb-1 text-[13px] text-muted">{group < 0 ? t('press.reactions') : t(`press.group.${group}`)}</p>
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                  {(group < 0 ? rows : rows.slice(0, 2)).map((r) => (
                    <li key={r.player} className="flex min-h-11 items-center gap-2 px-3 py-1.5">
                      <span className="min-w-0 flex-1 text-[14px] leading-snug">
                        {r.name}: {t(`press.reaction.${r.key}`)}
                      </span>
                      <span className={`tabular-nums ${r.delta > 0 ? 'text-tier-3' : r.delta < 0 ? 'text-danger' : 'text-muted'}`}>{signed(r.delta)}</span>
                    </li>
                  ))}
                  {group >= 0 && rows.length > 2 && (
                    <li className="flex min-h-9 items-center px-3 text-[12px] text-muted">{t('press.groupMore', { count: rows.length - 2 })}</li>
                  )}
                </ul>
              </section>
            ))}
            <Button variant="primary" block className="h-12" onClick={() => navigate('/game/home', { replace: true })} data-testid="press-close">
              {t('common.close')}
            </Button>
          </div>
        ) : (
          view &&
          view.topics.length > 0 && (
            <>
              {view.topics.map((topic, i) => {
                const q = view.questions[i];
                const event = q?.event ?? false;
                const tone = tones[i] ?? 1;
                const params = {
                  player: q?.player?.name ?? '', n: q?.n ?? 0, journalist: q?.journalist?.name ?? '', club: q?.club ?? '',
                  why: q && q.why >= 0 ? t(`press.why.${q.why}`) : '', ...planParams(t, q?.plan ?? null),
                };
                // Basın masası soruları: metin haberin aşamasına ya da sözün türüne göre seçilir (yoksa konunun genel metni).
                const deskKey = q?.vow && topic === DESK_VOW_BROKEN
                  ? `press.desk.vowAsk.${q.vow.kind}`
                  : q?.story && topic === DESK_RUMOUR
                    ? `press.desk.rumour.${q.story.stage}`
                    : q?.story && topic === DESK_BID
                      ? `press.desk.bid.${q.story.stage}`
                      : null;
                const text = t(deskKey ? [deskKey, `press.topic.${topic}`] : `press.topic.${topic}`, params);
                return (
                  <section key={`${topic}-${i}`} className="rounded-xl border border-line bg-surface p-3" data-testid="press-question">
                    {q?.journalist && (
                      <p className="mb-1 text-[12px] text-muted" data-testid="press-journalist">
                        {t('press.asks', { journalist: q.journalist.name })} · {t(`press.beat.${q.journalist.beat}`)} · {t(`press.outlet.${q.journalist.outlet}`)} ·{' '}
                        <span className={q.journalist.mood === 2 ? 'text-danger' : q.journalist.mood === 0 ? 'text-tier-3' : ''}>{t(`press.mood.${q.journalist.mood}`)}</span>
                      </p>
                    )}
                    {q?.journalist && event && (
                      <p className="mb-2 text-[12px] leading-snug text-muted" data-testid="press-beat">{t(`press.beatHint.${q.journalist.beat}`)}</p>
                    )}
                    <p className="mb-3 text-[15px] leading-snug">{text}</p>
                    {q?.story && (
                      <p className="mb-2 text-[12px] leading-snug text-muted" data-testid="press-story-stage">
                        {t(`press.desk.source.${q.story.sure ? 1 : 0}`, { stage: t(`press.stage.${q.story.stage}`) })}
                      </p>
                    )}
                    {q?.vow && q.vow.dodged > 0 && (
                      <p className="mb-2 text-[12px] leading-snug text-danger" data-testid="press-again">
                        {t('press.desk.again', { journalist: q.journalist?.name ?? '', times: q.vow.dodged + 1 })}
                      </p>
                    )}
                    {q?.earlier && (
                      <p className="mb-2 text-[12px] leading-snug text-warn" data-testid="press-earlier">
                        {t('press.desk.earlier', {
                          journalist: q.journalist?.name ?? '', date: formatDate(t, q.earlier.date, 'long'), reply: t(`press.reply.${topic}.${q.earlier.tone}`),
                        })}
                      </p>
                    )}
                    {q?.plan && <PressPlanNote plan={q.plan} journalist={q.journalist?.name ?? ''} />}
                    {event ? (
                      <div className="flex flex-col gap-2" role="radiogroup" aria-label={text}>
                        {[0, 1, 2].map((value) => (
                          <Button
                            key={value}
                            block
                            variant={tone === value ? 'primary' : 'secondary'}
                            className="min-h-11 px-3 py-2 text-left text-[14px] leading-snug"
                            role="radio"
                            aria-checked={tone === value}
                            onClick={() => setTones((prev) => prev.map((old, k) => (k === i ? value : old)))}
                            data-testid={`press-reply-${value}`}
                          >
                            {t(`press.reply.${topic}.${value}`)}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <Segment
                        label={text}
                        value={tone}
                        testId="press-tone"
                        onChange={(value) => setTones((prev) => prev.map((old, k) => (k === i ? value : old)))}
                        options={[0, 1, 2].map((value) => ({ value, label: t(`press.tone.${phase}.${value}`) }))}
                      />
                    )}
                    <p className="mt-2 text-[12px] leading-snug text-muted">
                      {event ? t(`press.replyHint.${topic}.${tone}`, params) : t(`press.toneHint.${phase}.${tone}`)}
                    </p>
                  </section>
                );
              })}
              <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void onAnswer()} data-testid="press-answer">
                {t('press.answer')}
              </Button>
              {view.topics.some((topic) => AUDIENCE_TOPICS.has(topic)) && (
                <p className="text-center text-[12px] text-muted">{t('press.audienceHint')}</p>
              )}
              <p className="text-center text-[12px] text-muted">{t('press.optional')}</p>
            </>
          )
        )}
      </div>
    </div>
  );
}
