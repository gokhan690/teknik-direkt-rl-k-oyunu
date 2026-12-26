import { useTranslation } from 'react-i18next';
import type { SetPieces } from '../../engine';
import { Segment } from './Tabs';

/** Duran top düzeninin ayarları ve seçenek sayıları (0 her zaman "karışık"). */
const DIALS = [
  { key: 'att', count: 4 },
  { key: 'men', count: 3 },
  { key: 'def', count: 3 },
  { key: 'fk', count: 3 },
] as const;

/** Korner ve frikik düzeni (şema v23): taktik ekranında kalıcı, canlı maçta yalnız o maç için. */
export function PieceDials({ value, disabled, onChange }: { value: SetPieces; disabled: boolean; onChange: (next: SetPieces) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3" data-testid="piece-dials">
      {DIALS.map(({ key, count }) => (
        <div key={key}>
          <p className="mb-1 text-[13px] text-muted">{t(`tactic.pieces.${key}.label`)}</p>
          <Segment
            label={t(`tactic.pieces.${key}.label`)}
            value={value[key]}
            testId={`piece-${key}`}
            onChange={(next) => !disabled && onChange({ ...value, [key]: next })}
            options={Array.from({ length: count }, (_, i) => ({ value: i, label: t(`tactic.pieces.${key}.${i}`) }))}
          />
          <p className="mt-1 text-[12px] leading-snug text-muted">{t(`tactic.pieces.${key}.hint.${value[key]}`)}</p>
        </div>
      ))}
    </div>
  );
}
