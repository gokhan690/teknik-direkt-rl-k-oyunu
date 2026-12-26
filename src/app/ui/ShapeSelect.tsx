/** Diziliş seçici: savunma hattına göre öbeklenmiş liste. `same` verilirse ilk seçenek "tek diziliş"tir (değer -1). */

import { useTranslation } from 'react-i18next';
import type { CatalogView } from '../../engine';

const selectClass = 'h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink focus:border-accent focus:outline-none';

export function ShapeSelect({
  catalog, label, value, onChange, same, hideLabel = false, disabled = false, testId,
}: {
  catalog: Pick<CatalogView, 'formations'>;
  label: string;
  value: number;
  onChange: (formation: number) => void;
  same?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  testId: string;
}) {
  const { t } = useTranslation();
  return (
    <label className="min-w-0 flex-1">
      <span className={hideLabel ? 'sr-only' : 'mb-1 block text-[12px] text-muted'}>{label}</span>
      <select className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} data-testid={testId}>
        {same !== undefined && <option value={-1}>{same}</option>}
        {['4', '3', '5'].map((back) => (
          <optgroup key={back} label={t(`tactic.back.${back}`)}>
            {catalog.formations.map((f, i) =>
              f.key.startsWith(back) ? (
                <option key={f.key} value={i}>
                  {f.key}
                </option>
              ) : null,
            )}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
