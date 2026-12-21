import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, PlayerRow } from '../../engine';
import { formatMoney, formatNumber, formatRating } from '../i18n/format';
import { Chip, OvrBadge, pctClass, PosTag } from './badges';
import { ShortName } from './ShortName';

/** Seçilebilir sütun setleri: her biri addan sonra en çok üç sütun gösterir (yatay kaydırma yok). */
export const COLUMN_SETS = ['general', 'status', 'stats', 'contract'] as const;
export type ColumnSet = (typeof COLUMN_SETS)[number];

interface Column {
  key: string;
  width: string;
  cell: (row: PlayerRow) => ReactNode;
}

function usePlayerColumns(set: ColumnSet): Column[] {
  const { t } = useTranslation();
  const pct = (value: number) => <span className={`tabular-nums ${pctClass(value)}`}>{value}</span>;
  const num = (value: number) => <span className="tabular-nums">{value}</span>;
  switch (set) {
    case 'general':
      return [
        { key: 'age', width: 'w-9', cell: (r) => num(r.age) },
        {
          key: 'pot',
          width: 'w-11',
          cell: (r) => (
            <span className="text-warn tabular-nums">
              {r.potHi > r.pot
                ? `${formatNumber((r.pot / 2))}–${formatNumber((r.potHi / 2))}`
                : formatNumber(r.pot / 2, 1)}
            </span>
          ),
        },
        { key: 'ovr', width: 'w-12', cell: (r) => <OvrBadge value={r.ovr} hi={r.ovrHi} /> },
      ];
    case 'status':
      return [
        { key: 'cond', width: 'w-10', cell: (r) => pct(r.cond) },
        { key: 'sharp', width: 'w-10', cell: (r) => pct(r.sharp) },
        { key: 'morale', width: 'w-10', cell: (r) => pct(r.morale) },
      ];
    case 'stats':
      return [
        { key: 'apps', width: 'w-9', cell: (r) => num(r.apps) },
        { key: 'goals', width: 'w-9', cell: (r) => num(r.goals) },
        { key: 'avg', width: 'w-10', cell: (r) => <span className="tabular-nums">{formatRating(r.avg)}</span> },
      ];
    case 'contract':
      return [
        { key: 'wage', width: 'w-14', cell: (r) => <span className="tabular-nums">{r.wage > 0 ? formatMoney(t, r.wage) : '–'}</span> },
        { key: 'until', width: 'w-10', cell: (r) => <span className="tabular-nums">{r.contractYear > 0 ? r.contractYear : '–'}</span> },
        { key: 'value', width: 'w-16', cell: (r) => <span className="tabular-nums">{formatMoney(t, r.value)}</span> },
      ];
  }
}

interface PlayerListProps {
  rows: readonly PlayerRow[];
  catalog: CatalogView;
  columns: ColumnSet;
  onSelect: (row: PlayerRow) => void;
  /** Satırın altında kulüp adı gösterilsin mi (arama sonuçlarında). */
  showClub?: boolean;
  /** İlk 11 / yedek ayrımı gösterilsin mi (kendi kadrosunda). */
  showLineup?: boolean;
  empty: string;
}

/** Oyuncu listesi: mevki · ad · seçili sütun setinin üç sütunu. Satıra dokununca detay açılır. */
export function PlayerList({ rows, catalog, columns, onSelect, showClub = false, showLineup = false, empty }: PlayerListProps) {
  const { t } = useTranslation();
  const cols = usePlayerColumns(columns);
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-muted">{empty}</p>;
  return (
    <div data-testid="player-list">
      <div className="flex h-8 items-center gap-2 border-b border-line bg-bg px-3 text-[11px] text-muted">
        <span className="w-10 shrink-0">{t('cols.pos')}</span>
        <span className="min-w-0 flex-1">{t('cols.name')}</span>
        {cols.map((c) => (
          <span key={c.key} className={`${c.width} shrink-0 text-center`}>
            {t(`cols.${c.key}`)}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const pos = row.positions[0]!;
          return (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => onSelect(row)}
                className="flex min-h-13 w-full items-center gap-2 px-3 py-1.5 text-left active:bg-surface-2"
                data-testid="player-row"
              >
                <PosTag pos={catalog.positions[pos]!} line={catalog.posLine[pos]!} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">
                    <ShortName first={row.first} last={row.last} />
                  </span>
                  <span className="flex min-h-4 items-center gap-1 overflow-hidden text-[11px] text-muted">
                    {showLineup && row.lineup === 0 && <Chip tone="accent">{t('squad.xi')}</Chip>}
                    {showLineup && row.lineup === 1 && <Chip>{t('squad.bench')}</Chip>}
                    {row.injury && <Chip tone="danger">{t('player.injuredDays', { count: row.injury.days })}</Chip>}
                    {row.away > 0 && <Chip tone="warn">{t('player.awayDays', { count: row.away })}</Chip>}
                    {row.susp > 0 && <Chip tone="warn">{t('player.suspended', { count: row.susp })}</Chip>}
                    {row.listed && <Chip tone="warn">{t('player.listed')}</Chip>}
                    {showClub && <span className="truncate">{row.club ? row.club.short : t('player.freeAgent')}</span>}
                  </span>
                </span>
                {cols.map((c) => (
                  <span key={c.key} className={`${c.width} flex shrink-0 justify-center text-[13px]`}>
                    {c.cell(row)}
                  </span>
                ))}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
