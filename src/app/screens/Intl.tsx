import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { IntlFixtureView } from '../../engine';
import { formatShortDate } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { useQuery } from '../store';
import { OvrBadge, PosTag } from '../ui/badges';
import { ListCard, ListRow } from '../ui/ListRow';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { useReturnState } from '../ui/useReturn';

type Part = 'table' | 'fixtures' | 'squad';
const PARTS: readonly Part[] = ['table', 'fixtures', 'squad'];

/** Milli takımlar: uluslar ligi tablosu, fikstür, ülke seçerek aday kadro ve geçmiş şampiyonlar. */
export function Intl() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [part, setPart] = useReturnState<Part>('intl/part', 'table');
  const [nation, setNation] = useReturnState<number | undefined>('intl/nation', undefined);
  const view = useQuery('intl', { nation });
  const catalog = useQuery('catalog');
  if (!view || !catalog) return <Loading />;

  const side = (f: IntlFixtureView, home: boolean) => {
    const n = home ? f.home : f.away;
    return <span className={`min-w-0 flex-1 truncate text-[14px] ${home ? 'text-right' : ''} ${n?.id === view.nation ? 'font-semibold' : ''}`}>{n ? nationName(t, n.name) : t('intl.tbd')}</span>;
  };

  return (
    <div className="flex flex-col gap-3 p-3" data-testid="intl">
      {view.called > 0 && (
        <p className="rounded-xl bg-accent/15 px-3 py-2 text-[13px] text-accent" data-testid="intl-called">
          {t('intl.called', { count: view.called })}
        </p>
      )}
      <ListCard>
        <ListRow title={t('intl.job.title')} subtitle={t('intl.job.open')} onClick={() => navigate('/game/national')} chevron testId="national-open" />
      </ListCard>
      <div role="group" aria-label={t('intl.title')} className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1">
        {PARTS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={part === p}
            onClick={() => setPart(p)}
            className={`min-h-11 rounded-lg text-[14px] ${part === p ? 'bg-accent font-semibold text-on-accent' : 'text-muted'}`}
            data-testid={`intl-part-${p}`}
          >
            {t(`intl.part.${p}`)}
          </button>
        ))}
      </div>

      {part === 'table' && (
        <>
          <section>
            <SectionTitle>{t('intl.league', { season: view.season })}</SectionTitle>
            <p className="px-1 pb-2 text-[12px] text-muted" data-testid="intl-cycle">
              {t('intl.cycle', { from: view.cycle.from, to: view.cycle.finalsYear, phase: view.cycle.phase, phases: view.cycle.phases })}{' '}
              {t(view.cycle.summer === 2 ? 'intl.summerWorld' : view.cycle.summer === 1 ? 'intl.summerFinals' : 'intl.summerQual', { year: view.season + 1 })}
            </p>
            <div className="overflow-hidden rounded-xl border border-line bg-surface">
              <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-[11px] text-muted">
                <span className="w-5">#</span>
                <span className="flex-1">{t('intl.nation')}</span>
                <span className="w-7 text-right">{t('intl.col.p')}</span>
                <span className="w-9 text-right">{t('intl.col.gd')}</span>
                <span className="w-8 text-right">{t('intl.col.pts')}</span>
              </div>
              {view.table.map((row, i) => (
                <button
                  key={row.nation.id}
                  type="button"
                  onClick={() => {
                    setNation(row.nation.id);
                    setPart('squad');
                  }}
                  className={`flex min-h-11 w-full items-center gap-2 border-b border-line px-3 text-left last:border-b-0 ${row.nation.id === view.nation ? 'bg-surface-2' : ''}`}
                  data-testid="intl-row"
                >
                  <span className={`w-5 text-[13px] tabular-nums ${i < 4 ? 'text-good' : 'text-muted'}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{nationName(t, row.nation.name)}</span>
                  <span className="w-7 text-right text-[13px] tabular-nums text-muted">{row.p}</span>
                  <span className="w-9 text-right text-[13px] tabular-nums text-muted">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</span>
                  <span className="w-8 text-right text-[15px] font-bold tabular-nums">{row.pts}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12px] leading-snug text-muted">{t('intl.format')}</p>
          </section>
          <section>
            <SectionTitle>{t('intl.history')}</SectionTitle>
            {view.history.length === 0 ? (
              <p className="text-[13px] text-muted" data-testid="intl-no-history">{t('intl.noHistory')}</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {view.history.map((h) => (
                  <li key={h.season} className="flex min-h-11 items-center gap-2 px-3" data-testid="intl-champion">
                    <span className="w-12 text-[13px] tabular-nums text-muted">{h.season + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                      {nationName(t, h.winner.name)}
                      <span className="block truncate text-[11px] font-normal text-muted" data-testid="intl-champion-kind">{t(`intl.kind.${h.kind}`)}</span>
                    </span>
                    <span className="truncate text-[12px] text-muted">{t('intl.runnerUp', { nation: nationName(t, h.runnerUp.name) })}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {part === 'fixtures' && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {view.fixtures.map((f) => (
            <li key={f.id} className="px-3 py-1.5" data-testid="intl-fixture">
              <span className="block text-center text-[11px] text-muted">
                {formatShortDate(t, f.date)} · {t(`intl.stage.${f.stage}`)}
              </span>
              <span className="flex min-h-8 items-center gap-2">
                {side(f, true)}
                <span className="w-14 shrink-0 text-center text-[14px] font-bold tabular-nums">
                  {f.played ? `${f.score[0]} - ${f.score[1]}` : '–'}
                  {f.pens >= 0 && <span className="block text-[10px] font-normal text-muted">{t('intl.pens')}</span>}
                </span>
                {side(f, false)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {part === 'squad' && (
        <section>
          <div className="mb-2 flex gap-1 overflow-hidden" role="group" aria-label={t('intl.nation')}>
            {view.nations.map((n) => (
              <button
                key={n.id}
                type="button"
                aria-pressed={n.id === view.nation}
                onClick={() => setNation(n.id)}
                className={`min-h-11 min-w-0 flex-1 rounded-lg border text-[13px] ${n.id === view.nation ? 'border-accent font-semibold text-accent' : 'border-line text-muted'}`}
                data-testid="intl-nation"
              >
                {n.code}
              </button>
            ))}
          </div>
          <SectionTitle>{t('intl.squadOf', { nation: nationName(t, view.nations.find((n) => n.id === view.nation)?.name ?? '') })}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.squad.map((p) => (
              <li key={p.id}>
                <button type="button" disabled={p.filler} onClick={() => navigate(`/game/player/${p.id}`)} className="flex min-h-12 w-full items-center gap-2 px-3 text-left" data-testid="intl-player">
                  <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[14px] ${p.mine ? 'font-semibold text-accent' : ''}`}>{p.name}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {p.filler ? t('intl.job.filler') : t('intl.playerLine', { club: p.club?.name ?? '', caps: p.caps, goals: p.goals })}
                    </span>
                  </span>
                  <OvrBadge value={p.ovr} hi={p.ovrHi} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
