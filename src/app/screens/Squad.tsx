import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PlayerRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { ChevronIcon } from '../ui/icons';
import { COLUMN_SETS, PlayerList, type ColumnSet } from '../ui/PlayerList';
import { Sheet } from '../ui/Sheet';
import { Loading } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { Tactics } from './Tactics';
import { Dynamics } from './Dynamics';
import { Training } from './Training';
import { Youth } from './Youth';

const SQUAD_TABS = ['players', 'tactic', 'dynamics', 'training', 'youth'] as const;
type SquadTab = (typeof SQUAD_TABS)[number];

const SORTS = ['lineup', 'ovr', 'age', 'value', 'wage', 'cond', 'goals'] as const;
type Sort = (typeof SORTS)[number];

const LINES = [-1, 0, 1, 2, 3] as const;

function sortRows(rows: PlayerRow[], sort: Sort): PlayerRow[] {
  if (sort === 'lineup') return rows;
  const value = (r: PlayerRow): number => {
    switch (sort) {
      case 'ovr':
        return -r.ovr;
      case 'age':
        return r.age;
      case 'value':
        return -r.value;
      case 'wage':
        return -r.wage;
      case 'cond':
        return r.cond;
      case 'goals':
        return -r.goals;
    }
  };
  return [...rows].sort((a, b) => value(a) - value(b) || a.id - b.id);
}

/** Kadro sekmesi: oyuncu listesi (seçilebilir sütun setleri, filtre ve sıralama alt sayfada) ve taktik. */
export function Squad() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: SquadTab = raw === 'tactic' || raw === 'dynamics' || raw === 'training' || raw === 'youth' ? raw : 'players';
  const squad = useQuery('squad', {});
  const catalog = useQuery('catalog');
  const expiring = useQuery('expiring', {}, tab === 'players');
  const [columns, setColumns] = useState<ColumnSet>('general');
  const [sort, setSort] = useState<Sort>('lineup');
  const [line, setLine] = useState<number>(-1);
  const [onlyFit, setOnlyFit] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const cmd = useGame((s) => s.cmd);
  const [reserveOpen, setReserveOpen] = useState<number | null>(null);

  const rows = useMemo(() => {
    if (!squad || !catalog) return [];
    const filtered = squad.players.filter(
      (p) => (line < 0 || catalog.posLine[p.positions[0]!] === line) && (!onlyFit || (p.injury === null && p.susp === 0)),
    );
    return sortRows(filtered, sort);
  }, [squad, catalog, sort, line, onlyFit]);

  const filterActive = sort !== 'lineup' || line >= 0 || onlyFit;

  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.squad')}
        value={tab}
        onChange={(value) => setParams(value === 'players' ? {} : { tab: value }, { replace: true })}
        options={SQUAD_TABS.map((value) => ({ value, label: t(`squad.${value}`) }))}
      />
      {tab === 'tactic' ? (
        <Tactics />
      ) : tab === 'dynamics' ? (
        <Dynamics />
      ) : tab === 'training' ? (
        <Training />
      ) : tab === 'youth' ? (
        <Youth />
      ) : !squad || !catalog ? (
        <Loading />
      ) : (
        <>
          <div className="flex items-center gap-2 px-3 pt-3">
            <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted" data-testid="squad-summary">
              {t('squad.summary', {
                count: rows.length,
                total: squad.players.length,
                bill: formatMoney(t, squad.wageBill),
                budget: formatMoney(t, squad.wageBudget),
              })}
              {squad.foreignLimit > 0 && (
                <span data-testid="squad-foreign"> · {t('squad.foreign', { count: squad.foreign, limit: squad.foreignLimit })}</span>
              )}
              {squad.surplus > 0 && (
                <span data-testid="squad-surplus"> · {t('squad.surplus', { plan: squad.plan, count: squad.surplus })}</span>
              )}
            </p>
            <Button className={`shrink-0 px-3 ${filterActive ? 'border-accent text-accent' : ''}`} onClick={() => setFilterOpen(true)} data-testid="open-filter">
              {t('common.filter')}
            </Button>
          </div>
          <div className="px-3 py-2">
            <Segment
              label={t('squad.columns')}
              value={columns}
              onChange={setColumns}
              testId="column-sets"
              options={COLUMN_SETS.map((value) => ({ value, label: t(`squad.columnSet.${value}`) }))}
            />
          </div>
          {expiring && expiring.rows.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/game/expiring')}
              className="mx-3 mb-2 flex min-h-11 items-center gap-2 rounded-xl border border-warn/50 bg-warn/10 px-3 py-1 text-left active:bg-surface-2"
              data-testid="squad-expiring"
            >
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[14px] font-semibold">{t('squad.expiring', { count: expiring.rows.length })}</span>
                {expiring.after < expiring.squad && (
                  <span className="block truncate text-[12px] text-muted">{t('squad.expiringSub', { squad: expiring.squad, after: expiring.after })}</span>
                )}
              </span>
              <ChevronIcon className="size-5 shrink-0 text-muted" />
            </button>
          )}
          <PlayerList
            rows={rows}
            catalog={catalog}
            columns={columns}
            showLineup
            grouped={sort === 'lineup'}
            empty={t('squad.empty')}
            onSelect={(row) => navigate(`/game/player/${row.id}`)}
          />
          {squad.reserveList.length > 0 && (
            <section className="px-3 pb-3" data-testid="squad-reserve">
              <h3 className="px-1 pb-1 pt-3 text-[13px] font-semibold text-muted">{t('squad.reserveTitle', { count: squad.reserveList.length })}</h3>
              <p className="px-1 pb-2 text-[12px] leading-snug text-muted">{t('squad.reserveHint')}</p>
              <PlayerList
                rows={squad.reserveList}
                catalog={catalog}
                columns={columns}
                empty=""
                onSelect={(row) => setReserveOpen(row.id)}
              />
            </section>
          )}
          <Sheet open={reserveOpen !== null} title={t('squad.reserveTitle', { count: squad.reserveList.length })} onClose={() => setReserveOpen(null)}>
            <div className="flex flex-col gap-3 pb-2" data-testid="reserve-sheet">
              <p className="text-[14px]">{squad.reserveList.find((p) => p.id === reserveOpen)?.first} {squad.reserveList.find((p) => p.id === reserveOpen)?.last}</p>
              <Button
                variant="primary"
                block
                className="h-12"
                disabled={squad.players.length >= squad.max}
                data-testid="reserve-promote"
                onClick={() =>
                  void cmd('promoteReserve', { playerId: reserveOpen! }).then((r) => {
                    if (r !== undefined) { setReserveOpen(null); navigate(`/game/player/${r}`); }
                  })
                }
              >
                {squad.players.length >= squad.max ? t('squad.reserveFull') : t('squad.reservePromote')}
              </Button>
              <Button
                variant="danger"
                block
                className="h-12"
                data-testid="reserve-release"
                onClick={() => void cmd('releaseReserve', { playerId: reserveOpen! }).then((r) => { if (r !== undefined) setReserveOpen(null); })}
              >
                {t('squad.reserveRelease')}
              </Button>
            </div>
          </Sheet>
          <Sheet open={filterOpen} title={t('squad.filterTitle')} onClose={() => setFilterOpen(false)}>
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <p className="mb-1.5 text-sm text-muted">{t('squad.sortBy')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {SORTS.map((value) => (
                    <Button
                      key={value}
                      variant={sort === value ? 'primary' : 'secondary'}
                      onClick={() => setSort(value)}
                      data-testid={`sort-${value}`}
                    >
                      {t(`squad.sort.${value}`)}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-sm text-muted">{t('squad.line')}</p>
                <Segment
                  label={t('squad.line')}
                  value={line}
                  onChange={setLine}
                  options={LINES.map((value) => ({ value, label: t(`squad.lines.${value < 0 ? 'all' : value}`) }))}
                />
              </div>
              <CheckRow checked={onlyFit} onChange={setOnlyFit} testId="only-fit">
                {t('squad.onlyFit')}
              </CheckRow>
              <Button variant="primary" block className="h-12" onClick={() => setFilterOpen(false)}>
                {t('common.apply')}
              </Button>
            </div>
          </Sheet>
        </>
      )}
    </div>
  );
}
