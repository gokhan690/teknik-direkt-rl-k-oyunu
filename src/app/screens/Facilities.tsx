import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { Loading } from '../ui/SubHeader';

const KEYS = ['training', 'youth', 'stadium'] as const;

/** Tesisler: antrenman ve altyapı seviyesi, stadyum kapasitesi; yatırım kararları ve bakım gideri. */
export function Facilities() {
  const { t } = useTranslation();
  const view = useQuery('facilities');
  const cmd = useGame((s) => s.cmd);
  if (!view) return <Loading />;
  return (
    <div className="flex flex-col gap-3 p-3" data-testid="facilities">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-line bg-surface px-3 py-2">
          <p className="truncate text-[12px] text-muted">{t('finance.balance')}</p>
          <p className={`truncate text-base font-semibold tabular-nums ${view.balance < 0 ? 'text-danger' : ''}`}>{formatMoney(t, view.balance)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-3 py-2">
          <p className="truncate text-[12px] text-muted">{t('facility.upkeep')}</p>
          <p className="truncate text-base font-semibold tabular-nums">{formatMoney(t, view.upkeep)}</p>
        </div>
      </div>
      {view.rows.map((row) => {
        const key = KEYS[row.kind]!;
        const stadium = key === 'stadium';
        const maxed = row.gain === 0 && row.running === null;
        return (
          <section key={row.kind} className="rounded-xl border border-line bg-surface p-3" data-testid={`facility-${key}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{t(`facility.${key}`)}</h3>
              <span className="text-[14px] tabular-nums">
                {stadium ? t('facility.seats', { count: row.level.toLocaleString('tr') }) : t('facility.level', { level: row.level, max: row.maxLevel })}
              </span>
            </div>
            {!stadium && (
              <div className="mt-2 flex gap-1" aria-hidden>
                {Array.from({ length: row.maxLevel }, (_, i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i < row.level ? 'bg-accent' : 'bg-line'}`} />
                ))}
              </div>
            )}
            <p className="mt-2 text-[13px] text-muted">
              {t(`facility.${key}Hint`)}
              {stadium && view.avgAttendance > 0 ? ` ${t('facility.attendance', { count: view.avgAttendance.toLocaleString('tr') })}` : ''}
            </p>
            {row.running ? (
              <p className="mt-2 text-[14px] text-warn" data-testid="facility-running">
                {t('facility.running', { date: formatDate(t, row.running) })}
              </p>
            ) : maxed ? (
              <p className="mt-2 text-[14px] text-muted">{t('facility.maxed')}</p>
            ) : (
              <>
                <p className="mt-2 text-[14px]">
                  {stadium
                    ? t('facility.offerSeats', { gain: row.gain.toLocaleString('tr'), cost: formatMoney(t, row.cost), days: row.days })
                    : t('facility.offerLevel', { cost: formatMoney(t, row.cost), days: row.days })}
                </p>
                <Button
                  variant="primary"
                  block
                  className="mt-2 h-12"
                  disabled={!row.canStart}
                  onClick={() => void cmd('startProject', { kind: row.kind })}
                  data-testid="facility-start"
                >
                  {t(row.canStart ? 'facility.start' : 'facility.noCash')}
                </Button>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
