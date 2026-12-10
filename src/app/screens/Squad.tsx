import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PlayerRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useQuery } from '../store';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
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
  const [columns, setColumns] = useState<ColumnSet>('general');
  const [sort, setSort] = useState<Sort>('lineup');
  const [line, setLine] = useState<number>(-1);
  const [onlyFit, setOnlyFit] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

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
          <PlayerList
            rows={rows}
            catalog={catalog}
            columns={columns}
            showLineup
            empty={t('squad.empty')}
            onSelect={(row) => navigate(`/game/player/${row.id}`)}
          />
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
