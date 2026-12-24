import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView } from '../../engine';
import { OvrBadge, pctClass, PosTag } from './badges';

/** Mevkiye uygunluk rengi (0 yabancı, 1 idare eder, 2 doğal). */
const FAM_TEXT = ['text-danger', 'text-warn', 'text-good'];
const FAM_DOT = ['bg-danger', 'bg-warn', 'bg-good'];

/** "Yerine kim" listesinin başlığı: sayıların ne olduğu (kondisyon ve o mevkideki güç). */
export function CandidateHead({ pos, catalog }: { pos: number; catalog: CatalogView }) {
  const { t } = useTranslation();
  return (
    <p className="mb-1 flex justify-end gap-2 px-3 text-[11px] text-muted">
      <span>{t('cols.condLong')}</span>·<span>{t('tactic.powerHere', { pos: t(`pos.${catalog.positions[pos]!}`) })}</span>
    </p>
  );
}

/** Aday satırı (taktikte ve maçta değişiklik): asıl mevkisi, adı, bu mevkiye uygunluğu, kondisyonu ve bu mevkideki gücü. */
export function CandidateRow({ name, bestPos, fam, cond, ovr, catalog, onPick, testId, current = false, chips }: {
  name: string;
  bestPos: number;
  fam: number;
  cond: number;
  ovr: number;
  catalog: CatalogView;
  onPick: () => void;
  testId: string;
  /** Şu an bu mevkide oynayan oyuncu: seçilemez, işaretlidir. */
  current?: boolean;
  chips?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <li>
      <button
        type="button"
        disabled={current}
        onClick={onPick}
        className={`flex min-h-13 w-full items-center gap-2 px-3 py-1 text-left active:bg-surface-2 ${current ? 'bg-accent/10' : ''}`}
        data-testid={testId}
      >
        <PosTag pos={catalog.positions[bestPos]!} line={catalog.posLine[bestPos]!} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-tight">{name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className={`flex items-center gap-1 text-[12px] leading-tight ${FAM_TEXT[fam]}`} data-testid="candidate-fam" data-fam={fam}>
              <span className={`size-2 shrink-0 rounded-full ${FAM_DOT[fam]}`} aria-hidden="true" />
              {t(`tactic.famLevel.${fam}`)}
            </span>
            {chips}
          </span>
        </span>
        <span className={`w-7 shrink-0 text-center text-[13px] tabular-nums ${pctClass(cond)}`}>{cond}</span>
        <OvrBadge value={ovr} testId="candidate-ovr" />
      </button>
    </li>
  );
}
