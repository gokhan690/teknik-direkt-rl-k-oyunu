import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DealTerms } from '../../engine';
import { formatMoney } from '../i18n/format';
import { Button } from './Button';
import { MoneyInput, niceStep } from './MoneyInput';
import { Segment } from './Tabs';

export type DealKind = 'transfer' | 'loan';

interface DealFormProps {
  kind: DealKind;
  initial: DealTerms;
  /** Oyuncunun piyasa değeri (adımlar ve ipucu için). */
  value: number;
  hint?: string;
  submitLabel: string;
  onSubmit: (terms: DealTerms) => void;
  /**
   * Gönder düğmesinin üstünde, o anki şartlarla çizilen ek blok (ör. transfer masası). Blok, paket gönderilemiyorsa
   * nedenini (çevrilmiş metin) `setBlocked` ile bildirir; düğme o zaman kapalıdır ve neden altında yazar.
   */
  footer?: (terms: DealTerms, setBlocked: (reason: string | null) => void) => ReactNode;
}

const MONTHS = [6, 12, 24] as const;
const SELL_ON = [0, 10, 20, 30] as const;
const SHARES = [50, 75, 100] as const;

/** Anlaşma şartlarının tek satırlık özeti. */
export function DealLine({ terms, kind }: { terms: DealTerms; kind: string }) {
  const { t } = useTranslation();
  const parts =
    kind === 'loan'
      ? [
          t('deal.lineLoan', { fee: formatMoney(t, terms.fee), share: terms.share }),
          terms.option > 0 ? t('deal.lineOption', { value: formatMoney(t, terms.option) }) : '',
        ]
      : [
          t('deal.lineFee', { fee: formatMoney(t, terms.fee) }),
          terms.later > 0 ? t('deal.lineLater', { value: formatMoney(t, terms.later), count: terms.months }) : '',
          terms.sellOn > 0 ? t('deal.lineSellOn', { share: terms.sellOn }) : '',
          terms.bonus > 0 ? t('deal.lineBonus', { value: formatMoney(t, terms.bonus) }) : '',
        ];
  return <>{parts.filter((part) => part !== '').join(' · ')}</>;
}

/** Bonservis ya da kiralama şartları: peşinat, taksit, sonraki satış payı, maç bonusu / maaş payı, opsiyon. */
export function DealForm({ kind, initial, value, hint, submitLabel, onSubmit, footer }: DealFormProps) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState<DealTerms>(initial);
  const [blocked, setBlocked] = useState<string | null>(null);
  const step = niceStep(Math.max(value, initial.fee));
  const set = (patch: Partial<DealTerms>) => setTerms((current) => ({ ...current, ...patch }));
  // Taksit tutarı varsa süre de olmalı (ve tersi).
  const setLater = (later: number) => set({ later, months: later > 0 ? terms.months || 12 : 0 });

  return (
    <div className="flex flex-col gap-4 pb-2">
      {hint !== undefined && <p className="text-sm text-muted">{hint}</p>}
      {kind === 'transfer' ? (
        <>
          <MoneyInput label={t('deal.fee')} value={terms.fee} onChange={(fee) => set({ fee })} step={step} testId="offer-fee" />
          <MoneyInput label={t('deal.later')} value={terms.later} onChange={setLater} step={step} testId="offer-later" />
          {terms.later > 0 && (
            <div>
              <p className="mb-1 text-[13px] text-muted">{t('deal.months')}</p>
              <Segment
                label={t('deal.months')}
                value={terms.months}
                onChange={(months) => set({ months })}
                options={MONTHS.map((count) => ({ value: count, label: t('deal.monthCount', { count }) }))}
              />
            </div>
          )}
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('deal.sellOn')}</p>
            <Segment
              label={t('deal.sellOn')}
              value={terms.sellOn}
              onChange={(sellOn) => set({ sellOn })}
              options={SELL_ON.map((share) => ({ value: share, label: share === 0 ? t('deal.none') : t('deal.percent', { share }) }))}
            />
          </div>
          <MoneyInput label={t('deal.bonus')} value={terms.bonus} onChange={(bonus) => set({ bonus })} step={step} />
          <p className="text-[13px] text-muted">{t('deal.total', { total: formatMoney(t, terms.fee + terms.later) })}</p>
        </>
      ) : (
        <>
          <MoneyInput label={t('deal.loanFee')} value={terms.fee} onChange={(fee) => set({ fee })} step={niceStep(value / 10)} testId="offer-fee" />
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('deal.share')}</p>
            <Segment
              label={t('deal.share')}
              value={terms.share}
              onChange={(share) => set({ share })}
              options={SHARES.map((share) => ({ value: share, label: t('deal.percent', { share }) }))}
            />
          </div>
          <MoneyInput label={t('deal.option')} value={terms.option} onChange={(option) => set({ option })} step={step} />
        </>
      )}
      {footer?.(terms, setBlocked)}
      <Button variant="primary" block className="h-12" onClick={() => onSubmit(terms)} disabled={blocked !== null} data-testid="offer-submit">
        {submitLabel}
      </Button>
      {blocked !== null && (
        <p className="text-[13px] text-warn" data-testid="offer-blocked">
          {blocked}
        </p>
      )}
    </div>
  );
}
