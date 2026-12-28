import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { NationalJobView, NationalNoteView, NationalPlayerRow, NationalView } from '../../engine';
import { signed } from '../i18n/board';
import { formatDate, formatPercent, formatShortDate } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { OvrBadge, pctClass, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import { ListCard, ListRow } from '../ui/ListRow';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';

const MOOD_TONE = ['bg-danger', 'bg-warn', 'bg-good', 'bg-good'] as const;
/** Kadro üç başlıkta listelenir: ilk 11, yedekler, maç kadrosuna girmeyenler (`NationalPlayerRow.lineup`). */
const LINEUP = [{ key: 'xi', at: 0 }, { key: 'bench', at: 1 }, { key: 'out', at: 2 }] as const;

function Line({ label, value, testId }: { label: string; value: React.ReactNode; testId?: string }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
      <span className="shrink-0 text-[13px] text-muted">{label}</span>
      <span className="text-right text-[14px] leading-snug" data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

/** Milli takım hocalığı: bekleyen teklif, süren görev (güven, beklenti, kadro), ülkelerin aradığı itibar ve biten görevler. */
export function National() {
  const { t } = useTranslation();
  const view = useQuery('national');
  return (
    <>
      <SubHeader title={t('intl.job.title')} backTo="/game/competition?tab=intl" />
      {view ? <Body view={view} /> : <Loading />}
    </>
  );
}

function Body({ view }: { view: NationalView }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const { job, offer } = view;
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="national">
      {offer && (
        <section className="flex flex-col gap-2 rounded-xl border border-accent bg-surface p-3" data-testid="national-offer">
          <h2 className="text-[16px] font-semibold">{t('intl.job.offerTitle', { nation: nationName(t, offer.nation.name) })}</h2>
          <p className="text-[14px] leading-snug">{t('intl.job.offerBody')}</p>
          <p className="text-[13px] leading-snug text-muted">
            {offer.p > 0 && `${t('intl.job.offerTable', { pos: offer.pos, played: offer.p })} `}
            {t('intl.job.offerUntil', { date: formatDate(t, offer.until, 'medium'), count: offer.days })}
          </p>
          <div className="flex gap-2">
            <Button className="h-12 min-w-0 flex-1" disabled={busy || view.busy} onClick={() => void cmd('refuseNational', {})} data-testid="national-refuse">
              {t('intl.job.refuse')}
            </Button>
            <Button variant="primary" className="h-12 min-w-0 flex-1" disabled={busy || view.busy} onClick={() => void cmd('acceptNational', {})} data-testid="national-accept">
              {t('intl.job.accept')}
            </Button>
          </div>
          {view.busy && <p className="text-[13px] leading-snug text-muted">{t('intl.job.afterMatch')}</p>}
        </section>
      )}
      {job ? <Job job={job} playing={view.busy} /> : !offer && <p className="rounded-xl border border-line bg-surface px-3 py-3 text-[14px] leading-snug" data-testid="national-none">{t('intl.job.none')}</p>}
      {view.report && (
        <ListCard>
          <ListRow title={t('intl.job.lastReport')} onClick={() => navigate('/game/report?intl=1')} chevron testId="national-report" />
        </ListCard>
      )}
      {!job && (
        <section>
          <SectionTitle trailing={<Stars half={view.rep} />}>{t('intl.job.needs')}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.needs.map((n) => (
              <li key={n.nation.id} className="flex min-h-11 items-center gap-3 px-3" data-testid="national-need">
                <span className="min-w-0 flex-1 truncate text-[15px]">{nationName(t, n.nation.name)}</span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <Stars half={n.need} />
                  <span className={`text-[11px] ${n.open ? 'text-good' : 'text-muted'}`}>{t(n.open ? 'intl.job.needOpen' : 'intl.job.needClosed')}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] leading-snug text-muted">{t('intl.job.needsHint')}</p>
        </section>
      )}
      {view.past.length > 0 && (
        <section>
          <SectionTitle>{t('intl.job.past')}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.past.map((x, i) => (
              <li key={i} className="px-3 py-2" data-testid="national-past">
                <p className="text-[15px]">{nationName(t, x.nation.name)}</p>
                <p className="text-[12px] leading-snug text-muted">
                  {t('intl.job.pastLine', { from: formatDate(t, x.from, 'medium'), to: formatDate(t, x.to, 'medium') })} · {t(`intl.job.end.${x.reason}`)}
                </p>
                <p className="text-[12px] text-muted tabular-nums">{t('intl.job.record', { p: x.p, w: x.w, d: x.d, l: x.l })}{x.titles > 0 ? ` · ${t('intl.job.titles', { count: x.titles })}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Job({ job, playing }: { job: NationalJobView; playing: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [out, setOut] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const pick = useQuery('nationalPick', { out: out ?? 0 }, out !== null);
  if (!catalog) return <Loading />;

  const swap = async (into: number) => {
    if (out === null) return;
    const done = await cmd('swapNational', { out, into }, { quiet: true });
    if (done !== undefined) setOut(null);
  };
  const resign = async () => {
    setLeaving(false);
    await cmd('resignNational', {});
  };

  return (
    <>
      <section data-testid="national-job">
        <SectionTitle>{t('intl.job.of', { nation: nationName(t, job.nation.name) })}</SectionTitle>
        {job.turn && (
          <div className="mb-3 flex flex-col gap-2 rounded-xl border border-accent bg-accent/10 p-3" data-testid="national-turn">
            <p className="text-[14px] leading-snug">{t(job.live ? 'intl.job.live' : 'intl.job.turn')}</p>
            <div className="flex gap-2">
              {!job.live && (
                <Button className="h-12 min-w-0 flex-1" onClick={() => navigate('/game/squad?tab=tactic')} data-testid="national-tactic">
                  {t('intl.job.toTactic')}
                </Button>
              )}
              <Button variant="primary" className="h-12 min-w-0 flex-1" onClick={() => navigate('/game/match')} data-testid="national-match">
                {t(job.live ? 'continueBar.backToMatch' : 'continueBar.toMatch')}
              </Button>
            </div>
          </div>
        )}
        <div className="rounded-xl border border-line bg-surface px-3 py-1">
          <Line label={t('intl.job.target')} value={t('intl.job.targetLine', { pos: job.target })} testId="national-target" />
          <Line label={t('intl.job.pos')} value={job.pos > 0 ? t('intl.job.posLine', { pos: job.pos }) : t('intl.job.noPos')} />
          <Line label={t('intl.job.recordLabel')} value={`${t('intl.job.record', { p: job.p, w: job.w, d: job.d, l: job.l })}${job.titles > 0 ? ` · ${t('intl.job.titles', { count: job.titles })}` : ''}`} testId="national-record" />
          <Line label={t('career.since')} value={formatDate(t, job.since, 'medium')} />
          <div className="py-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-muted">{t('intl.job.confidence')}</span>
              <span className="text-[14px]" data-testid="national-mood">
                {t(`career.mood.${job.mood}`)} · {formatPercent(job.confidence)}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <div className={`h-full ${MOOD_TONE[job.mood] ?? 'bg-good'}`} style={{ width: `${job.confidence}%` }} />
            </div>
            {job.warned && <p className="mt-2 text-[13px] text-warn">{t('intl.job.warned', { at: job.fireAt })}</p>}
            <p className="mt-2 text-[12px] leading-snug text-muted">{t('intl.job.review', { year: job.cycleEnd, at: job.renewAt })}</p>
          </div>
        </div>
      </section>

      {(job.leftOut.length > 0 || job.favoured.length > 0) && (
        <section className="flex flex-col gap-1 rounded-xl border border-warn/50 bg-warn/10 px-3 py-2 text-[13px] leading-snug text-warn" data-testid="national-own">
          {job.leftOut.length > 0 && <p>{t('intl.job.leftOut', { names: job.leftOut.join(', ') })}</p>}
          {job.favoured.length > 0 && <p>{t('intl.job.favoured', { names: job.favoured.join(', ') })}</p>}
        </section>
      )}

      <section>
        <SectionTitle trailing={<span className="text-[12px] text-muted">{t('intl.job.squadCount', { count: job.squad.length })}</span>}>{t('intl.part.squad')}</SectionTitle>
        <div className="mb-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-muted" data-testid="national-auto">
            {t(job.auto ? 'intl.job.auto' : 'intl.job.manual')} {!job.live && t('intl.job.swapHint')}
          </p>
          {!job.auto && !job.live && (
            <Button className="shrink-0" disabled={busy} onClick={() => void cmd('assistantNational', {}, { quiet: true })} data-testid="national-assistant">
              {t('intl.job.assistant')}
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-3" data-testid="national-squad">
          {LINEUP.map(({ key, at }) => {
            const rows = job.squad.filter((p) => p.lineup === at);
            return rows.length > 0 && (
              <div key={key}>
                <p className="mb-1 text-[12px] font-semibold text-muted">{t(`intl.job.lineup.${key}`)}</p>
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                  {rows.map((p) => (
                    <li key={p.id}>
                      <PlayerButton row={p} disabled={job.live || busy} onClick={() => setOut(p.id)} testId="national-player" catalogPos={catalog.positions} catalogLine={catalog.posLine} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {job.notes.length > 0 && (
        <section data-testid="national-notes">
          <SectionTitle>{t('intl.job.notes')}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {job.notes.map((n, i) => (
              <li key={i} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] leading-snug">{noteText(t, n)}</span>
                  <span className="block text-[12px] text-muted">{formatShortDate(t, n.date)}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${n.delta > 0 ? 'text-tier-3' : n.delta < 0 ? 'text-danger' : 'text-muted'}`}>{signed(n.delta)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!job.turn && (
        <div className="flex flex-col gap-1">
          <Button block className="h-12" disabled={busy || playing} onClick={() => setLeaving(true)} data-testid="national-resign">
            {t('intl.job.resign')}
          </Button>
          {playing && <p className="text-[13px] leading-snug text-muted">{t('intl.job.afterMatch')}</p>}
        </div>
      )}
      <Sheet open={leaving} title={t('intl.job.resign')} onClose={() => setLeaving(false)}>
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-[14px] leading-snug">{t('intl.job.resignBody', { nation: nationName(t, job.nation.name) })}</p>
          <Button variant="danger" block className="h-12" disabled={busy} onClick={() => void resign()} data-testid="national-resign-ok">
            {t('intl.job.resignOk')}
          </Button>
        </div>
      </Sheet>

      <Sheet open={out !== null} title={t('intl.job.swapTitle')} onClose={() => setOut(null)}>
        {out !== null && pick?.out?.id === out ? (
          <div className="flex flex-col gap-2 pb-2" data-testid="national-pick">
            <p className="text-[14px] leading-snug">{t('intl.job.swapOut', { name: pick.out.name })}</p>
            {!pick.out.filler && (
              <Button block onClick={() => navigate(`/game/player/${pick.out!.id}`)} data-testid="national-page">
                {t('intl.job.playerPage')}
              </Button>
            )}
            {pick.list.length === 0 ? (
              <p className="py-3 text-center text-[13px] text-muted">{t('intl.job.noCandidates')}</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {pick.list.map((p) => (
                  <li key={p.id}>
                    <PlayerButton row={p} disabled={busy} onClick={() => void swap(p.id)} testId="national-candidate" catalogPos={catalog.positions} catalogLine={catalog.posLine} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <Loading />
        )}
      </Sheet>
    </>
  );
}

/** Federasyonun güven notu: maç sonucu rakip ve skorla, ötekiler nedeniyle yazılır. */
function noteText(t: ReturnType<typeof useTranslation>['t'], n: NationalNoteView): string {
  if (n.opponent) return t('intl.job.note.0', { nation: nationName(t, n.opponent.name), gf: n.score[0], ga: n.score[1] });
  return t(`intl.job.note.${n.kind}`, { a: n.a, b: n.b });
}

function PlayerButton({ row, disabled, onClick, testId, catalogPos, catalogLine }: {
  row: NationalPlayerRow;
  disabled: boolean;
  onClick: () => void;
  testId: string;
  catalogPos: readonly string[];
  catalogLine: readonly number[];
}) {
  const { t } = useTranslation();
  const pos = row.positions[0]!;
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="flex min-h-13 w-full items-center gap-2 px-3 py-1 text-left active:bg-surface-2 disabled:opacity-100" data-testid={testId}>
      <PosTag pos={catalogPos[pos]!} line={catalogLine[pos]!} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14px] ${row.mine ? 'font-semibold text-accent' : ''}`}>{row.name}</span>
        <span className={`block text-[12px] leading-snug ${row.injury ? 'text-danger' : 'text-muted'}`}>
          {row.injury ? t('player.injuredDays', { count: row.injury.days }) : row.filler ? t('intl.job.filler') : t('intl.playerLine', { club: row.club?.name ?? '', caps: row.caps, goals: row.goals })}
        </span>
      </span>
      <span className={`w-8 shrink-0 text-right text-[13px] tabular-nums ${pctClass(row.cond)}`}>{row.cond}</span>
      <OvrBadge value={row.ovr} hi={row.ovrHi} />
    </button>
  );
}
