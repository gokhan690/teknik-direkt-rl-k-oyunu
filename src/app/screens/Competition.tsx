import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CompRef, StatLine, TableRowView } from '../../engine';
import { formatRating } from '../i18n/format';
import { useQuery } from '../store';
import { ClubBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { FixtureRow, FormDots } from '../ui/FixtureRow';
import { Sheet } from '../ui/Sheet';
import { Loading } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';

type Tab = 'table' | 'fixtures' | 'stats';
const STAT_KINDS = ['goals', 'assists', 'ratings', 'cleanSheets', 'cards'] as const;
type StatKind = (typeof STAT_KINDS)[number];

function CompPicker({ comps, value, onChange }: { comps: CompRef[]; value: number; onChange: (id: number) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (comps.length < 2) return null;
  if (comps.length <= 2) {
    return (
      <div className="px-3 pt-3">
        <Segment label={t('competition.pick')} value={value} onChange={onChange} options={comps.map((c) => ({ value: c.id, label: c.name }))} testId="comp-picker" />
      </div>
    );
  }
  const current = comps.find((c) => c.id === value);
  const nations: { id: number; name: string; comps: CompRef[] }[] = [];
  for (const c of comps) {
    let group = nations.find((n) => n.id === c.nation);
    if (!group) {
      group = { id: c.nation, name: c.nationName, comps: [] };
      nations.push(group);
    }
    group.comps.push(c);
  }
  return (
    <div className="px-3 pt-3">
      <Button className="w-full justify-between" onClick={() => setOpen(true)} data-testid="comp-picker" aria-label={t('competition.pick')}>
        <span className="truncate">{current ? `${current.nationName} · ${current.name}` : t('competition.pick')}</span>
        <span aria-hidden>▾</span>
      </Button>
      <Sheet open={open} title={t('competition.pick')} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3 pb-2">
          {nations.map((n) => (
            <div key={n.id}>
              <div className="px-1 pb-1 text-xs font-semibold uppercase text-slate-400">{n.name}</div>
              <div className="flex flex-col gap-1">
                {n.comps.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid="comp-option"
                    aria-pressed={c.id === value}
                    className={`min-h-11 rounded-lg px-3 text-left text-sm ${c.id === value ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-100'}`}
                    onClick={() => {
                      setOpen(false);
                      onChange(c.id);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function Table({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('table', comp === undefined ? {} : { comp });
  const [open, setOpen] = useState<{ row: TableRowView; pos: number } | null>(null);
  if (!view) return <Loading />;
  return (
    <>
      <CompPicker comps={view.comps} value={view.comp.id} onChange={onComp} />
      <p className="px-3 py-2 text-[12px] text-muted">{t('competition.progress', { played: view.played, rounds: view.rounds })}</p>
      <div className="flex h-8 items-center gap-2 border-y border-line bg-bg px-3 text-[11px] text-muted">
        <span className="w-6 shrink-0 text-center">#</span>
        <span className="min-w-0 flex-1">{t('cols.club')}</span>
        <span className="w-7 shrink-0 text-center">{t('cols.played')}</span>
        <span className="w-9 shrink-0 text-center">{t('cols.goalDiff')}</span>
        <span className="w-8 shrink-0 text-center">{t('cols.points')}</span>
      </div>
      <ul className="divide-y divide-line" data-testid="league-table">
        {view.rows.map((row, i) => {
          const pos = i + 1;
          const zone = pos <= view.promoted ? 'border-l-accent' : pos > view.rows.length - view.relegated ? 'border-l-danger' : 'border-l-transparent';
          const own = row.club.id === view.userClub;
          return (
            <li key={row.club.id}>
              <button
                type="button"
                onClick={() => setOpen({ row, pos })}
                className={`flex min-h-11 w-full items-center gap-2 border-l-4 py-1 pr-3 pl-2 text-left active:bg-surface-2 ${zone} ${own ? 'bg-accent/10' : ''}`}
                data-testid={own ? 'table-row-own' : 'table-row'}
              >
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{pos}</span>
                <ClubBadge club={row.club} size={22} />
                <span className={`min-w-0 flex-1 truncate text-[15px] ${own ? 'font-semibold' : ''}`}>{row.club.short}</span>
                <span className="w-7 shrink-0 text-center text-[13px] tabular-nums">{row.p}</span>
                <span className="w-9 shrink-0 text-center text-[13px] tabular-nums">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</span>
                <span className="w-8 shrink-0 text-center text-[15px] font-bold tabular-nums">{row.pts}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-3 text-[11px] text-muted">
        {view.promoted > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-accent" />
            {t('competition.zoneUp')}
          </span>
        )}
        {view.relegated > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-danger" />
            {t('competition.zoneDown')}
          </span>
        )}
      </p>
      <Sheet open={open !== null} title={open ? t('competition.rowTitle', { pos: open.pos, club: open.row.club.name }) : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex flex-col gap-3 pb-2">
            <div className="grid grid-cols-4 gap-2 text-center">
              {(
                [
                  ['played', open.row.p],
                  ['won', open.row.w],
                  ['drawn', open.row.d],
                  ['lost', open.row.l],
                  ['goalsFor', open.row.gf],
                  ['goalsAgainst', open.row.ga],
                  ['goalDiffLong', open.row.gf - open.row.ga],
                  ['pointsLong', open.row.pts],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-line bg-surface-2 px-1 py-2">
                  <p className="text-base font-semibold tabular-nums">{value}</p>
                  <p className="truncate text-[11px] text-muted">{t(`cols.${key}`)}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">{t('competition.form')}</span>
              <FormDots form={open.row.form} />
            </div>
            <Button variant="primary" block className="h-12" onClick={() => navigate(`/game/club/${open.row.club.id}`)} data-testid="go-club">
              {t('competition.goClub')}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Fixtures({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'club' | 'round'>('club');
  const [round, setRound] = useState<number | null>(null);
  const mine = useQuery('fixtures', {}, mode === 'club');
  const table = useQuery('table', comp === undefined ? {} : { comp }, mode === 'round');
  const compId = table?.comp.id;
  const currentRound = round ?? Math.min(table?.rounds ?? 1, (table?.played ?? 0) + 1);
  const week = useQuery('fixtures', { comp: compId ?? 0, round: currentRound }, mode === 'round' && compId !== undefined);
  const view = mode === 'club' ? mine : week;

  return (
    <>
      <div className="px-3 pt-3">
        <Segment
          label={t('competition.fixtureMode')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'club', label: t('competition.myFixtures') },
            { value: 'round', label: t('competition.byRound') },
          ]}
          testId="fixture-mode"
        />
      </div>
      {mode === 'round' && table && (
        <>
          <CompPicker
            comps={table.comps}
            value={table.comp.id}
            onChange={(id) => {
              setRound(null);
              onComp(id);
            }}
          />
          <div className="flex items-center gap-2 px-3 pt-3">
            <Button className="w-12 px-0" disabled={currentRound <= 1} onClick={() => setRound(currentRound - 1)} aria-label={t('competition.prevRound')}>
              ‹
            </Button>
            <p className="min-w-0 flex-1 text-center text-[15px] font-semibold" data-testid="round-label">
              {t('competition.round', { round: currentRound })}
            </p>
            <Button className="w-12 px-0" disabled={currentRound >= table.rounds} onClick={() => setRound(currentRound + 1)} aria-label={t('competition.nextRound')}>
              ›
            </Button>
          </div>
        </>
      )}
      {!view ? (
        <Loading />
      ) : (
        <ul className="mt-2 divide-y divide-line border-t border-line" data-testid="fixture-list">
          {view.list.map((fixture) => (
            <li key={fixture.id}>
              <FixtureRow fixture={fixture} userClub={view.userClub} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Stats({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('stats', comp === undefined ? {} : { comp });
  const [kind, setKind] = useState<StatKind>('goals');
  if (!view) return <Loading />;
  const lines: StatLine[] = view[kind];
  return (
    <>
      <CompPicker comps={view.comps} value={view.comp.id} onChange={onComp} />
      <div className="px-3 pt-3">
        <Segment label={t('competition.statKind')} value={kind} onChange={setKind} options={STAT_KINDS.map((value) => ({ value, label: t(`competition.stats.${value}`) }))} testId="stat-kind" />
      </div>
      {lines.length === 0 ? (
        <p className="px-4 py-8 text-center text-muted">{t('competition.noStats')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line border-t border-line" data-testid="stat-list">
          {lines.map((line, i) => (
            <li key={line.player}>
              <button type="button" className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2" onClick={() => navigate(`/game/player/${line.player}`)}>
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{line.name}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {line.club?.short ?? '–'} · {t('competition.apps', { count: line.apps })}
                  </span>
                </span>
                <span className="shrink-0 text-base font-bold tabular-nums">{kind === 'ratings' ? formatRating(line.value) : line.value}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Müsabaka sekmesi: puan durumu, fikstür ve istatistikler. */
export function Competition() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('table');
  const [comp, setComp] = useState<number | undefined>(undefined);
  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.competition')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'table', label: t('competition.tab.table') },
          { value: 'fixtures', label: t('competition.tab.fixtures') },
          { value: 'stats', label: t('competition.tab.stats') },
        ]}
      />
      {tab === 'table' && <Table comp={comp} onComp={setComp} />}
      {tab === 'fixtures' && <Fixtures comp={comp} onComp={setComp} />}
      {tab === 'stats' && <Stats comp={comp} onComp={setComp} />}
    </div>
  );
}
