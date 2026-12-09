import { useTranslation } from 'react-i18next';
import { formatMoney } from '../i18n/format';

/** Tutara uygun, yuvarlak bir adım: 1 234 000 → 50 000; 45 000 → 2 000. */
export function niceStep(base: number): number {
  const raw = Math.max(100, Math.abs(base) * 0.05);
  let unit = 100;
  while (unit * 10 <= raw) unit *= 10;
  const lead = raw / unit;
  return (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * unit;
}

interface MoneyInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step: number;
  min?: number;
  testId?: string;
}

/** Para girişi: klavye açmadan, başparmakla azalt/artır. Büyük düğmeler adımın beş katı kadar değiştirir. */
export function MoneyInput({ label, value, onChange, step, min = 0, testId }: MoneyInputProps) {
  const { t } = useTranslation();
  const change = (delta: number) => onChange(Math.max(min, Math.round((value + delta) / step) * step));
  const button = 'flex h-12 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-lg font-semibold active:bg-line';
  return (
    <div>
      <p className="mb-1 text-[13px] text-muted">{label}</p>
      <div className="flex items-center gap-1.5">
        <button type="button" className={button} onClick={() => change(-5 * step)} aria-label={t('common.decreaseMore')}>
          «
        </button>
        <button type="button" className={button} onClick={() => change(-step)} aria-label={t('common.decrease')} data-testid={testId ? `${testId}-minus` : undefined}>
          −
        </button>
        <output className="min-w-0 flex-1 truncate text-center text-lg font-semibold tabular-nums" data-testid={testId}>
          {formatMoney(t, value)}
        </output>
        <button type="button" className={button} onClick={() => change(step)} aria-label={t('common.increase')} data-testid={testId ? `${testId}-plus` : undefined}>
          +
        </button>
        <button type="button" className={button} onClick={() => change(5 * step)} aria-label={t('common.increaseMore')}>
          »
        </button>
      </div>
    </div>
  );
}
