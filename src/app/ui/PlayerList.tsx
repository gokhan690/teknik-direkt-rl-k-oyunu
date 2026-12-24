import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, PlayerRow } from '../../engine';
import { formatMoney, formatNumber, formatRating } from '../i18n/format';
import { Chip, OvrBadge, pctClass, PosCell } from './badges';
import { ShortName } from './ShortName';

/** Seçilebilir sütun setleri: her biri addan sonra en çok üç, kendi kadromuzun genel setinde dört dar sütun gösterir (yatay kaydırma yok). */
export const COLUMN_SETS = ['general', 'status', 'stats', 'contract'] as const;
export type ColumnSet = (typeof COLUMN_SETS)[number];

/** Sütunun gizlendiği liste genişliği: `narrow` büyük yazıda, `tight` büyük yazıda kart içindeki listede. */
const HIDE = { narrow: '@max-[330px]:hidden', tight: '@max-[285px]:hidden' } as const;

interface Column {
  key: string;
  width: string;
  /** Yazı büyütülüp yer daraldığında gizlenir: ada yer kalsın. */
  hide?: keyof typeof HIDE;
  cell: (row: PlayerRow) => ReactNode;
}

/** Potansiyel, yarım yıldızdan beşlik ölçekte; az tanınan oyuncuda aralık. */
function potText(row: PlayerRow): string {
  return row.potHi > row.pot ? `${formatNumber(row.pot / 2)}–${formatNumber(row.potHi / 2)}` : formatNumber(row.pot / 2, 1);
}

/** `market`: transfer listelerinde genel sütunlar yaş · değer · güç olur; potansiyel adın altına iner. `own`: kendi kadromuzda kondisyon da görünür. */
function usePlayerColumns(set: ColumnSet, market: boolean, own: boolean): Column[] {
  const { t } = useTranslation();
  const pct = (value: number) => <span className={`tabular-nums ${pctClass(value)}`}>{value}</span>;
  const num = (value: number) => <span className="tabular-nums">{value}</span>;
  switch (set) {
    case 'general':
      return [
        { key: 'age', width: 'w-7', hide: 'tight', cell: (r) => num(r.age) },
        ...(own ? [{ key: 'cond', width: 'w-7', hide: 'narrow' as const, cell: (r: PlayerRow) => pct(r.cond) }] : []),
        market
          ? { key: 'value', width: 'w-16', hide: 'narrow', cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatMoney(t, r.value)}</span> }
          : { key: 'pot', width: own ? 'w-10' : 'w-11', cell: (r) => <span className="whitespace-nowrap text-warn tabular-nums">{potText(r)}</span> },
        { key: 'ovr', width: own ? 'w-10' : 'w-12', cell: (r) => <OvrBadge value={r.ovr} hi={r.ovrHi} /> },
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
        { key: 'wage', width: 'w-15', cell: (r) => <span className="whitespace-nowrap tabular-nums">{r.wage > 0 ? formatMoney(t, r.wage) : '–'}</span> },
        { key: 'until', width: 'w-9', cell: (r) => <span className="tabular-nums">{r.contractYear > 0 ? r.contractYear : '–'}</span> },
        { key: 'value', width: 'w-15', hide: 'narrow', cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatMoney(t, r.value)}</span> },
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
  /** Kendi kadromuz: ilk 11 / yedek ayrımı ve kondisyon gösterilir. */
  showLineup?: boolean;
  /** Satırlar kadro sırasında: ayrım satırdaki etiket yerine "İlk 11 / Yedekler" ara başlığıyla gösterilir. */
  grouped?: boolean;
  empty: string;
}

/** Oyuncu listesi: mevki (altında oynayabildiği öteki mevkiler) · ad · seçili sütun seti. Satıra dokununca detay açılır. */
export function PlayerList({ rows, catalog, columns, onSelect, showClub = false, showLineup = false, grouped = false, empty }: PlayerListProps) {
  const { t } = useTranslation();
  const cols = usePlayerColumns(columns, showClub, showLineup);
  const counts = [0, 1, 2].map((g) => rows.reduce((n, r) => n + (r.lineup === g ? 1 : 0), 0));
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-muted">{empty}</p>;
  return (
    <div className="@container" data-testid="player-list">
      <div className={`flex h-8 items-center border-b border-line bg-bg pr-3 pl-2 text-[11px] text-muted ${showLineup ? 'gap-1.5' : 'gap-2'}`}>
        <span className="w-12 shrink-0 text-center">{t('cols.pos')}</span>
        <span className="min-w-0 flex-1">{t('cols.name')}</span>
        {cols.map((c) => (
          <span key={c.key} className={`${c.width} shrink-0 text-center ${c.hide ? HIDE[c.hide] : ''}`}>
            {t(`cols.${c.key}`)}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row, i) => {
          const chip = showLineup && !grouped && row.lineup < 2;
          // İkinci satır yalnız yazacak bir şey varsa açılır: ekrana daha çok oyuncu sığar.
          const note = showClub || chip || row.injury !== null || row.away > 0 || row.susp > 0 || row.listed || row.keep;
          return (
            <Fragment key={row.id}>
            {grouped && row.lineup !== rows[i - 1]?.lineup && (
              <li className="flex min-h-7 items-end justify-between bg-bg px-3 pb-1 text-[12px] font-semibold text-muted" data-testid="player-group">
                <span>{t(`squad.group.${row.lineup}`)}</span>
                <span className="tabular-nums">{counts[row.lineup]}</span>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => onSelect(row)}
                className={`flex w-full items-center pr-3 pl-2 text-left active:bg-surface-2 ${showLineup ? 'min-h-11 gap-1.5 py-1' : 'min-h-13 gap-2 py-1.5'}`}
                data-testid="player-row"
              >
                <PosCell pos={row.positions[0]!} also={row.also} catalog={catalog} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]" data-testid="player-row-name">
                    <ShortName first={row.first} last={row.last} />
                  </span>
                  {note && <span className={`flex min-h-4 items-center gap-x-1 overflow-hidden text-[11px] text-muted ${showClub ? 'flex-wrap' : ''}`}>
                    {chip && <Chip tone={row.lineup === 0 ? 'accent' : 'muted'}>{t(row.lineup === 0 ? 'squad.xi' : 'squad.bench')}</Chip>}
                    {row.injury && <Chip tone="danger">{t('player.injuredDays', { count: row.injury.days })}</Chip>}
                    {row.away > 0 && <Chip tone="warn">{t('player.awayDays', { count: row.away })}</Chip>}
                    {row.susp > 0 && <Chip tone="warn">{t('player.suspended', { count: row.susp })}</Chip>}
                    {row.listed && <Chip tone="warn">{t('player.listed')}</Chip>}
                    {row.keep && <Chip tone="muted">{t('player.keep')}</Chip>}
                    {showClub && <span className="truncate">{row.club ? row.club.short : t('player.freeAgent')}</span>}
                    {showClub && columns === 'general' && <span className="hidden shrink-0 tabular-nums @max-[330px]:inline">{formatMoney(t, row.value)}</span>}
                    {showClub && columns === 'general' && (
                      <span className="shrink-0 text-warn tabular-nums">
                        <span aria-hidden="true">{t('transfers.potLine', { pot: potText(row) })}</span>
                        <span className="sr-only">{t('transfers.potLabel', { pot: potText(row) })}</span>
                      </span>
                    )}
                  </span>}
                  {columns === 'contract' && (
                    <span className="hidden text-[11px] text-muted tabular-nums @max-[330px]:block">{`${t('cols.value')} ${formatMoney(t, row.value)}`}</span>
                  )}
                </span>
                {cols.map((c) => (
                  <span key={c.key} className={`${c.width} flex shrink-0 justify-center text-[13px] ${c.hide ? HIDE[c.hide] : ''}`}>
                    {c.cell(row)}
                  </span>
                ))}
              </button>
            </li>
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}
