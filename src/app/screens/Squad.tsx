import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PlayerRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { useKept } from '../store/kept';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { ChevronIcon } from '../ui/icons';
import { COLUMN_SETS, PlayerList, type ColumnSet } from '../ui/PlayerList';
import { FilterStrip } from '../ui/FilterStrip';
import { ANY_POSITION, fitsPositions, PlayableMore, PositionFilter, positionText, type PositionPick } from '../ui/PositionFilter';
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

/** Kadro süzgeci ve sıralaması; oyuncuya girip dönünce de durur (`store/kept.ts`). */
interface SquadFilters {
  sort: Sort;
  pos: PositionPick;
  onlyFit: boolean;
  /** Yalnız yabancı sayılan oyuncular (yabancı sınırında yer açmak için; oyuncu ekranındaki "Yer aç" bunu açar). */
  onlyForeign: boolean;
}

export const NO_FILTERS: SquadFilters = { sort: 'lineup', pos: ANY_POSITION, onlyFit: false, onlyForeign: false };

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
  const [columns, setColumns] = useKept<ColumnSet>('squad/columns', 'general');
  const [filters, setFilters] = useKept('squad/filters', NO_FILTERS);
  const { sort, pos, onlyFit, onlyForeign } = filters;
  const [filterOpen, setFilterOpen] = useState(false);
  const cmd = useGame((s) => s.cmd);
  const [reserveOpen, setReserveOpen] = useState<number | null>(null);

  // Süzgeç ve sıralama ekrandaki iki listeye birden uygulanır: A takım ve altındaki rezerv.
  const { rows, reserve, more } = useMemo(() => {
    if (!squad) return { rows: [], reserve: [], more: 0 };
    const pick = (list: PlayerRow[], by: PositionPick) => list.filter((p) => fitsPositions(p, by) && (!onlyFit || (p.injury === null && p.susp === 0)) && (!onlyForeign || p.nation !== squad.nation));
    const main = pick(squad.players, pos);
    const second = pick(squad.reserveList, pos);
    const wide: PositionPick = { ...pos, playable: true };
    return {
      rows: sortRows(main, sort),
      reserve: sortRows(second, sort),
      more: pick(squad.players, wide).length + pick(squad.reserveList, wide).length - main.length - second.length,
    };
  }, [squad, sort, pos, onlyFit, onlyForeign]);

  const active = [sort !== 'lineup', pos.positions.length > 0, onlyFit, onlyForeign].filter(Boolean).length;
  const parts = [
    sort !== 'lineup' && t('posFilter.sortOf', { sort: t(`squad.sort.${sort}`) }),
    onlyFit && t('squad.onlyFit'),
    onlyForeign && t('squad.onlyForeign'),
    catalog && positionText(t, catalog, pos),
  ].filter((part) => typeof part === 'string');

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
              {t(pos.positions.length > 0 || onlyFit || onlyForeign ? 'squad.summaryFiltered' : 'squad.summary', {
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
            <Button className={`shrink-0 px-3 ${active > 0 ? 'border-accent text-accent' : ''}`} onClick={() => setFilterOpen(true)} data-testid="open-filter">
              {active > 0 ? t('common.filterCount', { count: active }) : t('common.filter')}
            </Button>
          </div>
          <FilterStrip parts={parts} onOpen={() => setFilterOpen(true)} onClear={() => setFilters(NO_FILTERS)} />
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
                  <span className="block text-[12px] leading-snug text-muted">{t('squad.expiringSub', { squad: expiring.squad, after: expiring.after })}{expiring.back > 0 && ` · ${t('squad.expiringBack', { count: expiring.back })}`}{expiring.gone > 0 && ` · ${t('squad.expiringGone', { count: expiring.gone })}`}</span>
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
          <PlayableMore count={more} pick={pos} onChange={(next) => setFilters({ ...filters, pos: next })} />
          {reserve.length > 0 && (
            <section className="px-3 pb-3" data-testid="squad-reserve">
              <h3 className="px-1 pb-1 pt-3 text-[13px] font-semibold text-muted">{t('squad.reserveTitle', { count: reserve.length })}</h3>
              <p className="px-1 pb-2 text-[12px] leading-snug text-muted">{t('squad.reserveHint')}</p>
              <PlayerList
                rows={reserve}
                catalog={catalog}
                columns={columns}
                empty=""
                onSelect={(row) => setReserveOpen(row.id)}
              />
            </section>
          )}
          <Sheet open={reserveOpen !== null} title={t('squad.reserveTitle', { count: reserve.length })} onClose={() => setReserveOpen(null)}>
            <div className="flex flex-col gap-3 pb-2" data-testid="reserve-sheet">
              <p className="text-[14px]">{squad.reserveList.find((p) => p.id === reserveOpen)?.first} {squad.reserveList.find((p) => p.id === reserveOpen)?.last}</p>
              <p className="text-[13px] leading-snug text-muted" data-testid="reserve-no-deal">{t('squad.reserveNoDeal')}</p>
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
                      onClick={() => setFilters({ ...filters, sort: value })}
                      data-testid={`sort-${value}`}
                    >
                      {t(`squad.sort.${value}`)}
                    </Button>
                  ))}
                </div>
              </div>
              <PositionFilter catalog={catalog} value={pos} onChange={(next) => setFilters({ ...filters, pos: next })} />
              <CheckRow checked={onlyFit} onChange={(next) => setFilters({ ...filters, onlyFit: next })} testId="only-fit">
                {t('squad.onlyFit')}
              </CheckRow>
              <CheckRow checked={onlyForeign} onChange={(next) => setFilters({ ...filters, onlyForeign: next })} testId="only-foreign">
                {t('squad.onlyForeign')}
              </CheckRow>
              <div className="flex gap-2">
                <Button className="h-12 shrink-0 text-[15px]" disabled={active === 0} onClick={() => setFilters(NO_FILTERS)} data-testid="filter-clear">
                  {t('common.clearFilter')}
                </Button>
                <Button variant="primary" block className="h-12" onClick={() => setFilterOpen(false)}>
                  {t('common.apply')}
                </Button>
              </div>
            </div>
          </Sheet>
        </>
      )}
    </div>
  );
}
