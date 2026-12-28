import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { JobRow } from '../../engine';
import { boardNoteText, boardStage, signed } from '../i18n/board';
import { cupName } from '../i18n/cup';
import { formatDate, formatMoney, formatPercent, formatShortDate } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { BoardSources } from '../ui/BoardSources';
import { ClubBadge, Stars } from '../ui/badges';
import { ListCard, ListRow } from '../ui/ListRow';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';

const MOOD_TONE = ['bg-danger', 'bg-warn', 'bg-good', 'bg-good'] as const;

/** Yönetim: sezon beklentisi, yönetimin güveni, menajer itibarı ve açık işler (kulüp değiştirme). */
export function Career() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('career');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [job, setJob] = useState<JobRow | null>(null);
  if (!view) return <Loading />;
  const { board, national } = view;

  const onTake = async () => {
    if (!job) return;
    const done = await cmd('takeJob', { clubId: job.club.id });
    setJob(null);
    if (done !== undefined) navigate('/game/home', { replace: true });
  };

  return (
    <div className="flex flex-col gap-4 p-3" data-testid="career">
      {view.fired && (
        <p role="alert" className="rounded-xl border border-danger bg-surface-2 px-3 py-2 text-[14px]" data-testid="career-fired">
          {t('career.firedNote', { club: view.club.name })}
        </p>
      )}
      <ListCard>
        <ListRow title={t('records.title')} subtitle={t('records.cardHint')} onClick={() => navigate('/game/records')} chevron testId="records-open" />
      </ListCard>
      <section>
        <SectionTitle>{t('career.board')}</SectionTitle>
        <div className="rounded-xl border border-line bg-surface px-3 py-2">
          <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5">
            <span className="text-[13px] text-muted">{t('career.target')}</span>
            <span className="text-[14px]" data-testid="career-target">
              {board.target > 0 ? t(board.overall ? 'career.targetLineOverall' : board.target === 1 ? 'career.targetFirst' : 'career.targetLine', { pos: board.target }) : t('career.noTarget')}
            </span>
          </div>
          <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5">
            <span className="text-[13px] text-muted">{t('career.position')}</span>
            <span className="text-[14px]">{t(board.overall ? 'career.positionLineOverall' : 'career.positionLine', { pos: board.pos, played: board.played })}</span>
          </div>
          {board.danger && (
            <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5">
              <span className="shrink-0 text-[13px] text-muted">{t('career.danger')}</span>
              <span className="text-right text-[14px] leading-snug" data-testid="career-danger">
                {t(board.danger.real ? 'career.dangerReal' : 'career.dangerBottom', { from: board.danger.from })}
              </span>
            </div>
          )}
          <div className="py-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-muted">{t('career.confidence')}</span>
              <span className="text-[14px]" data-testid="career-mood">
                {t(`career.mood.${board.mood}`)} · {formatPercent(board.confidence)}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <div className={`h-full ${MOOD_TONE[board.mood] ?? 'bg-good'}`} style={{ width: `${board.confidence}%` }} />
            </div>
            {board.warned && <p className="mt-2 text-[13px] text-warn">{t('career.warned')}</p>}
          </div>
        </div>
      </section>
      {(board.europe || board.wages) && (
        <section data-testid="career-goals">
          <SectionTitle>{t('career.goals')}</SectionTitle>
          <div className="divide-y divide-line rounded-xl border border-line bg-surface px-3">
            {board.europe && (
              <>
                <div className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                  <span className="shrink-0 text-[13px] text-muted">{t('career.euroGoal')}</span>
                  <span className="text-right text-[14px] leading-snug" data-testid="career-euro-goal">
                    {t('career.euroGoalLine', { cup: cupName(t, { kind: board.europe.cup, nationName: '' }), stage: boardStage(t, board.europe.goal) })}
                  </span>
                </div>
                <div className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                  <span className="shrink-0 text-[13px] text-muted">{t('career.euroNow')}</span>
                  <span className="text-right text-[14px] leading-snug">
                    {t(board.europe.out ? 'career.euroOutLine' : 'career.euroNowLine', { cup: cupName(t, { kind: board.europe.nowCup, nationName: '' }), stage: boardStage(t, board.europe.now) })}
                  </span>
                </div>
              </>
            )}
            {board.wages && (
              <div className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                <span className="shrink-0 text-[13px] text-muted">{t('career.wageGoal')}</span>
                <span className={`text-right text-[14px] tabular-nums ${board.wages.bill > board.wages.goal ? 'text-danger' : ''}`} data-testid="career-wage-goal">
                  {t('career.wageLine', { bill: formatMoney(t, board.wages.bill), goal: formatMoney(t, board.wages.goal) })}
                </span>
              </div>
            )}
          </div>
        </section>
      )}
      <section data-testid="career-notes">
        <SectionTitle>{t('career.notes')}</SectionTitle>
        <BoardSources sources={board.sources} since={board.since} />
        {board.target > 0 && !view.fired && !board.notes.some((n) => n.kind === 0) && (
          <p className="mb-2 text-[13px] leading-snug text-muted" data-testid="career-first-review">
            {t('career.firstReview', { matches: board.firstAt, played: board.played })}
          </p>
        )}
        {board.notes.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-3 text-[13px] text-muted">{t('career.noNotes')}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {board.notes.map((note, i) => (
              <li key={i} className="flex min-h-11 items-center gap-3 px-3 py-1.5" data-testid="career-note">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] leading-snug">{boardNoteText(t, note)}</span>
                  <span className="block text-[12px] text-muted">{formatShortDate(t, note.date)}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${note.delta > 0 ? 'text-tier-3' : note.delta < 0 ? 'text-danger' : 'text-muted'}`}>{signed(note.delta)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <SectionTitle>{t('career.manager')}</SectionTitle>
        <div className="rounded-xl border border-line bg-surface px-3">
          <div className="flex min-h-11 items-center justify-between gap-3 border-b border-line">
            <span className="text-[13px] text-muted">{t('career.rep')}</span>
            <Stars half={view.rep} />
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-[13px] text-muted">{t('career.since')}</span>
            <span className="text-[14px]">{formatDate(t, view.since, 'medium')}</span>
          </div>
        </div>
      </section>
      <section data-testid="career-national">
        <SectionTitle>{t('intl.job.title')}</SectionTitle>
        <ListCard>
          <ListRow
            title={national.job ? nationName(t, national.job.nation.name) : national.offer ? t('intl.job.offerTitle', { nation: nationName(t, national.offer.nation.name) }) : t('intl.job.noJob')}
            subtitle={
              national.job
                ? `${t(`career.mood.${national.job.mood}`)} · ${formatPercent(national.job.confidence)} · ${t('intl.job.record', national.job)}`
                : national.offer
                  ? t('intl.job.offerDays', { count: national.offer.days })
                  : t('intl.job.open')
            }
            onClick={() => navigate('/game/national')}
            chevron
            testId="career-national-open"
          />
          {national.past.map((x, i) => (
            <ListRow
              key={i}
              title={nationName(t, x.nation.name)}
              subtitle={`${t('intl.job.pastLine', { from: formatDate(t, x.from, 'medium'), to: formatDate(t, x.to, 'medium') })} · ${t('intl.job.record', { p: x.p, w: x.w, d: x.d, l: x.l })}`}
              testId="career-national-past"
            />
          ))}
        </ListCard>
      </section>
      <section>
        <SectionTitle>{t(view.fired ? 'career.offers' : 'career.jobs')}</SectionTitle>
        {view.jobs.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-4 text-center text-[14px] text-muted" data-testid="jobs-empty">
            {t('career.noJobs')}
          </p>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.jobs.map((row) => (
              <button
                key={row.club.id}
                type="button"
                onClick={() => setJob(row)}
                data-testid="job-row"
                className="flex min-h-14 w-full items-center gap-3 px-3 text-left active:bg-surface-2"
              >
                <ClubBadge club={row.club} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{row.club.name}</span>
                  <span className="block truncate text-[12px] text-muted">{t('career.jobLine', { comp: row.comp.name, pos: row.pos })}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <Stars half={row.rep} />
                  {!row.open && <span className="text-[11px] text-muted">{t('career.outOfReach')}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[12px] leading-snug text-muted">{t(view.fired ? 'career.offersHint' : 'career.jobsHint')}</p>
      </section>
      <Sheet open={job !== null} title={job?.club.name ?? ''} onClose={() => setJob(null)}>
        {job && (
          <div className="flex flex-col gap-3 pb-2" data-testid="job-sheet">
            <p className="text-[14px] text-muted">{t('career.jobLine', { comp: job.comp.name, pos: job.pos })}</p>
            <p className="text-[14px] leading-snug">{t(job.open ? 'career.takeHint' : 'career.closedHint')}</p>
            <Button variant="primary" block className="h-12" disabled={busy || !job.open} onClick={() => void onTake()} data-testid="job-take">
              {t('career.take')}
            </Button>
            <Button block className="h-12" onClick={() => navigate(`/game/club/${job.club.id}`)} data-testid="job-club">
              {t('career.viewClub')}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
