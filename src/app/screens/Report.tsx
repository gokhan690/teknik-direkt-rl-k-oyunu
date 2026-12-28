import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { matchMeta } from '../i18n/cup';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { eventMinute, goalSide } from '../i18n/commentary';
import { formatDate, formatNumber, formatRating } from '../i18n/format';
import { teamNames } from '../i18n/nations';
import { useQuery } from '../store';
import { Chip, PosTag } from '../ui/badges';
import { Diagnosis } from '../ui/Diagnosis';
import { Fold, KeeperCompare, Scoreboard, StatCompare } from '../ui/MatchParts';
import { Loading, SubHeader } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { TeamTalk } from '../ui/TeamTalk';
import { TieNote } from '../ui/TieNote';
import { useReturnState } from '../ui/useReturn';
import { PayoffCard } from '../ui/MatchBrief';
import { ChangeList } from '../ui/PlanParts';
import { changeLines } from '../ui/planText';
import { PostMatch } from '../ui/PostMatch';

/** Maç raporu: skor, goller, istatistikler ve oyuncu puanları. */
export function Report() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // `?intl=1`: yönetilen milli takımın son maçı; kulübe özgü bölümler (konuşma, analiz, rotasyon) orada yoktur.
  const [params] = useSearchParams();
  const intl = params.get('intl') === '1';
  const raw = useQuery('report', intl ? { intl } : {});
  const report = useMemo(() => raw && { ...raw, clubs: teamNames(t, raw.clubs) }, [raw, t]);
  const catalog = useQuery('catalog');
  const [tab, setTab] = useReturnState<'summary' | 'stats' | 'diag' | 'ratings'>(intl ? 'report/intl/tab' : 'report/tab', 'summary');
  const [side, setSide] = useReturnState<number | null>(intl ? 'report/intl/side' : 'report/side', null);
  // Uzun analizler kapalı satırlarda durur; içeriği olmayan satır hiç gösterilmez.
  const [open, setOpen] = useState<'plans' | 'analysis' | 'rotation' | null>(null);
  const toggle = (id: 'plans' | 'analysis' | 'rotation') => setOpen(open === id ? null : id);
  const postMatch = useQuery('postMatch');
  const brief = useQuery('brief');

  if (report === null) return <Navigate to={intl ? '/game/national' : '/game/home'} replace />;
  if (!report || !catalog) {
    return (
      <>
        <SubHeader title={t('report.title')} backTo={intl ? '/game/national' : '/game/home'} />
        <Loading />
      </>
    );
  }

  const shownSide = side ?? report.userSide;
  const names = new Map(report.players.map((p) => [p.id, p.name]));
  const goalKinds = new Set(['goal', 'ownGoal']);
  const keyKinds = new Set(['goal', 'ownGoal', 'red', 'secondYellow', 'penaltyMissed']);
  const keyEvents = report.events.filter((e) => keyKinds.has(catalog.events[e.t] ?? ''));
  const players = report.players.filter((p) => p.side === shownSide && p.mins > 0).sort((a, b) => Number(b.started) - Number(a.started) || a.pos - b.pos);
  const motm = names.get(report.motm);
  const fillers = new Set(report.players.filter((p) => p.filler).map((p) => p.id));
  const analysis = !intl && postMatch != null && postMatch.available && postMatch.findings.length > 0;
  const payoff = !intl && brief?.payoff != null && brief.payoff.following.id === report.fixture;

  return (
    <div data-testid="report">
      <SubHeader title={t('report.title')} subtitle={formatDate(t, report.date)} backTo={intl ? '/game/national' : '/game/home'} />
      <Scoreboard
        clubs={report.clubs}
        score={report.score}
        meta={matchMeta(t, report)}
        status={`${t(report.reg.length === 2 ? 'match.afterExtra' : 'match.fullTime')}${report.cup && report.cup.pens.length === 2 ? ` · ${t('cup.pens', { home: report.cup.pens[0], away: report.cup.pens[1] })}` : report.intl && report.shootout ? ` · ${t('cup.pens', { home: report.shootout.score[0], away: report.shootout.score[1] })}` : ''}`}
      />
      <TieNote cup={report.cup} clubs={report.clubs} userSide={report.userSide} />
      <Tabs
        label={t('report.title')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'summary', label: t('report.tab.summary') },
          { value: 'stats', label: t('report.tab.stats') },
          { value: 'diag', label: t('report.tab.diag') },
          { value: 'ratings', label: t('report.tab.ratings') },
        ]}
      />
      {tab === 'summary' && (
        <div className="flex flex-col gap-3 p-3">
          {keyEvents.length === 0 ? (
            <p className="py-4 text-center text-muted">{t('report.noGoals')}</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface" data-testid="report-events">
              {keyEvents.map((e, i) => {
                const kind = catalog.events[e.t] ?? '';
                // Kendi kalesine gol karşı takımın hanesine yazılır.
                const home = (kind === 'ownGoal' ? 1 - e.s : e.s) === 0;
                return (
                  <li key={i} className={`flex min-h-10 items-center gap-2 px-3 text-[14px] ${home ? '' : 'flex-row-reverse text-right'}`}>
                    <span className="w-11 shrink-0 text-[13px] text-muted tabular-nums">{eventMinute(e)}</span>
                    <span className="min-w-0 flex-1 py-1 leading-snug">
                      {names.get(e.p) ?? ''}
                      {goalKinds.has(kind) && e.q >= 0 && names.has(e.q) && <span className="text-muted"> ({names.get(e.q)})</span>}
                    </span>
                    <Chip tone={!goalKinds.has(kind) ? 'danger' : goalSide(kind, e.s) === report.userSide ? 'accent' : 'warn'}>
                      {t(`report.event.${kind}`)}
                      {kind === 'goal' && catalog.shots[e.x] === 'penalty' ? ` ${t('match.penMark')}` : ''}
                    </Chip>
                  </li>
                );
              })}
            </ul>
          )}
          {report.shootout && (
            <section data-testid="report-shootout">
              <div className="flex min-h-10 items-center justify-between gap-3 px-1">
                <h2 className="text-[13px] font-semibold">{t('report.shootout.title')}</h2>
                <span className="text-[14px] font-semibold tabular-nums">
                  {report.shootout.score[0]}–{report.shootout.score[1]}
                </span>
              </div>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {report.shootout.kicks.map((k, i) => (
                  <li key={i} className={`flex min-h-10 items-center gap-2 px-3 text-[14px] ${k.s === 0 ? '' : 'flex-row-reverse text-right'}`}>
                    <span className="w-6 shrink-0 text-[13px] text-muted tabular-nums">{Math.floor(i / 2) + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{names.get(k.p) ?? ''}</span>
                    <Chip tone={k.ok ? 'good' : 'danger'}>{t(k.ok ? 'report.shootout.scored' : 'report.shootout.missed')}</Chip>
                  </li>
                ))}
              </ul>
              <p className="px-1 pt-2 text-[12px] text-muted">{t('report.shootout.note')}</p>
            </section>
          )}
          <div className="rounded-xl border border-line bg-surface px-3">
            {motm !== undefined && (
              <div className="flex min-h-10 items-center justify-between gap-3 border-b border-line last:border-b-0">
                <span className="text-[13px] text-muted">{t('report.motm')}</span>
                <button type="button" className="min-h-11 min-w-11 truncate text-[14px] text-accent" disabled={fillers.has(report.motm)} onClick={() => navigate(`/game/player/${report.motm}`)}>
                  {motm}
                </button>
              </div>
            )}
            {!report.intl && (
              <div className="flex min-h-10 items-center justify-between gap-3">
                <span className="text-[13px] text-muted">{t('report.attendance')}</span>
                <span className="text-[14px] tabular-nums">{formatNumber(report.att)}</span>
              </div>
            )}
          </div>
          {report.friendly && (
            <section className="rounded-xl border border-line bg-surface p-3" data-testid="report-friendly">
              <h2 className="text-[13px] font-semibold">{t('report.friendly.title')}</h2>
              <p className="mt-1 text-[13px] leading-snug text-muted">{t('report.friendly.note', { cap: report.prepCap })}</p>
              <div className="mt-2 flex items-end gap-2 text-[11px] text-muted">
                <span className="min-w-0 flex-1">{t('cols.name')}</span>
                <span className="w-8 shrink-0 text-center">{t('cols.mins')}</span>
                <span className="w-18 shrink-0 text-center">{t('cols.sharpLong')}</span>
                <span className="w-18 shrink-0 text-center">{t('cols.condLong')}</span>
              </div>
              <ul className="divide-y divide-line">
                {report.prep.map((p) => (
                  <li key={p.id} className="flex min-h-9 items-center gap-2 text-[13px]" data-testid="friendly-row">
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="w-8 shrink-0 text-center text-muted tabular-nums">{p.mins}</span>
                    <span className="w-18 shrink-0 text-center tabular-nums">
                      {p.sharp[0]} → {p.sharp[1]}
                    </span>
                    <span className="w-18 shrink-0 text-center tabular-nums">
                      {p.cond[0]} → {p.cond[1]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!intl && <TeamTalk />}
          {(report.plans.length > 0 || report.rivalPlans.length > 0) && (
            <Fold title={t('tactic.plan.change.title')} open={open === 'plans'} onToggle={() => toggle('plans')} testId="fold-plans">
              <ChangeList lines={changeLines(t, catalog, report.plans)} testId="report-plan-changes" />
              {report.rivalPlans.length > 0 && (
                <>
                  <p className="mt-2 mb-1 text-[13px] font-semibold">{t('tactic.plan.change.rival')}</p>
                  <ChangeList lines={changeLines(t, catalog, report.rivalPlans)} testId="report-rival-plans" />
                </>
              )}
            </Fold>
          )}
          {analysis && (
            <Fold title={t('postMatch.title')} open={open === 'analysis'} onToggle={() => toggle('analysis')} testId="fold-post-match">
              <PostMatch />
            </Fold>
          )}
          {payoff && (
            <Fold title={t('report.rotation')} open={open === 'rotation'} onToggle={() => toggle('rotation')} testId="fold-payoff">
              <PayoffCard fixture={report.fixture} />
            </Fold>
          )}
        </div>
      )}
      {tab === 'stats' && (
        <>
          <StatCompare stats={report.stats} clubs={report.clubs} />
          {report.keeper && <KeeperCompare keeper={report.keeper} />}
        </>
      )}
      {tab === 'diag' && <Diagnosis diag={report.diagnosis} names={names} catalog={catalog} />}
      {tab === 'ratings' && (
        <div className="p-3">
          <Segment
            label={t('report.team')}
            value={shownSide}
            onChange={setSide}
            options={[
              { value: 0, label: report.clubs[0].short },
              { value: 1, label: report.clubs[1].short },
            ]}
          />
          <div className="mt-3 flex h-8 items-center gap-2 px-3 text-[11px] text-muted">
            <span className="w-10 shrink-0">{t('cols.pos')}</span>
            <span className="min-w-0 flex-1">{t('cols.name')}</span>
            <span className="w-8 shrink-0 text-center">{t('cols.mins')}</span>
            <span className="w-8 shrink-0 text-center">{t('cols.goals')}</span>
            <span className="w-9 shrink-0 text-center">{t('cols.rating')}</span>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface" data-testid="report-ratings">
            {players.map((p) => (
              <li key={p.id}>
                <button type="button" disabled={p.filler} className="flex min-h-11 w-full items-center gap-2 px-3 text-left active:bg-surface-2" onClick={() => navigate(`/game/player/${p.id}`)}>
                  {p.pos >= 0 ? <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} /> : <span className="w-10 shrink-0" />}
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${p.id === report.motm ? 'font-semibold text-accent' : ''}`}>{p.name}</span>
                  <span className="w-8 shrink-0 text-center text-[13px] text-muted tabular-nums">{p.mins}</span>
                  <span className="w-8 shrink-0 text-center text-[13px] tabular-nums">{p.goals > 0 ? p.goals : ''}</span>
                  <span className="w-9 shrink-0 text-center text-[14px] font-semibold tabular-nums">{formatRating(p.rating)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
