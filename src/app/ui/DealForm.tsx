import { createContext, useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DealTerms, SellOnRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { Button } from './Button';
import { ChevronIcon } from './icons';
import { MoneyInput, niceStep } from './MoneyInput';
import { Segment } from './Tabs';

/**
 * Alt sayfanın altına yapışan düğme şeridi. Sayfanın alt iç boşluğunu da kaplar (negatif pay): kaydırılan içerik düğmenin
 * altından görünmez. Şerit formun son öğesi olmalıdır.
 */
export const STICKY_FOOT =
  'sticky -bottom-[calc(1rem+env(safe-area-inset-bottom))] -mb-[calc(1rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-surface px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]';

export type DealKind = 'transfer' | 'loan';

/** Transfer masasının forma bildirdikleri: kulübün talebi, bu paketten sonra kalan bütçe ve satış payının karşılığı. */
export interface DealSummary {
  ask: number;
  left: number;
  sellOn: readonly SellOnRow[];
}
export const DealSummaryContext = createContext<((summary: DealSummary) => void) | null>(null);

/** Formun üstünde sabit duran sayılardan biri. */
export interface DealFact {
  key: string;
  label: string;
  value: string;
  tone?: string;
}

interface DealFormProps {
  kind: DealKind;
  initial: DealTerms;
  /** Oyuncunun piyasa değeri (adımlar ve ipucu için). */
  value: number;
  hint?: string;
  /** Üstteki üç sayının yerine geçer (gelen teklife karşı teklifte: onların teklifi, isteğimiz, değer). */
  facts?: (terms: DealTerms) => DealFact[];
  /** Kiralamada oyuncunun haftalık maaşı: seçilen payla kimin ne ödeyeceği yazılır (`theirs`: maaş payını karşı kulüp öder). */
  wage?: number;
  theirs?: boolean;
  /** Sattığımız oyuncuda satış payının alıcının gözündeki karşılığı; alımda aynı tablo transfer masasından gelir. */
  sellOnCost?: readonly SellOnRow[];
  submitLabel: string;
  onSubmit: (terms: DealTerms) => void;
  /** Bu tür teklif şu an hiç gönderilemiyorsa nedeni (çevrilmiş metin): düğme kapalıdır, neden üstünde yazar. */
  stop?: string;
  /**
   * Gönder düğmesinin üstünde, o anki şartlarla çizilen ek blok (ör. transfer masası). Blok, paket gönderilemiyorsa
   * nedenini (çevrilmiş metin) `setBlocked` ile bildirir; düğme o zaman kapalıdır ve neden altında yazar.
   */
  footer?: (terms: DealTerms, setBlocked: (reason: string | null, checked: DealTerms) => void) => ReactNode;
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

/** Payın bedeldeki karşılığı değerin bu payının altındaysa (yaşlı oyuncu) tutar yerine "neredeyse etkisiz" yazılır. */
const SELL_ON_LOW = 0.03;

/** Satış payı seçiminin altındaki tek cümle: seçilen payı karşı tarafın kaç para saydığı (seçim 0 ise %10 örneği). */
function SellOnHint({ rows, share, value, selling }: { rows: readonly SellOnRow[]; share: number; value: number; selling: boolean }) {
  const { t } = useTranslation();
  const amount = (s: number) => rows.find((row) => row.share === s)?.amount ?? 0;
  if (rows.length === 0) return null;
  const side = selling ? 'sell' : 'buy';
  const low = amount(20) < value * SELL_ON_LOW;
  const shown = share > 0 ? share : 10;
  return (
    <p className="mt-1 text-[12px] leading-snug text-muted" data-testid="sellon-hint">
      {low ? t(`deal.sellOnHint.${side}Low`) : t(`deal.sellOnHint.${side}`, { share: shown, value: formatMoney(t, amount(shown)) })}
    </p>
  );
}

/** Bonservis ya da kiralama şartları: peşinat, taksit, sonraki satış payı, maç bonusu / maaş payı, opsiyon. */
export function DealForm({ kind, initial, value, hint, facts, wage, theirs = false, sellOnCost, submitLabel, onSubmit, stop, footer }: DealFormProps) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState<DealTerms>(initial);
  const [verdict, setVerdict] = useState<{ reason: string | null; terms: DealTerms } | null>(null);
  const setBlocked = useCallback((reason: string | null, checked: DealTerms) => setVerdict({ reason, terms: checked }), []);
  const blocked = stop ?? verdict?.reason ?? null;
  // Masa ekrandaki şartları henüz denetlemediyse (açılış ya da son değişiklik) düğme kapalı bekler: önceki şartların sonucuyla açılmaz.
  const checking = footer !== undefined && stop === undefined && verdict?.terms !== terms;
  const [summary, setSummary] = useState<DealSummary | null>(null);
  const [extras, setExtras] = useState(initial.later > 0 || initial.sellOn > 0 || initial.bonus > 0);
  const step = niceStep(Math.max(value, initial.fee));
  const set = (patch: Partial<DealTerms>) => setTerms((current) => ({ ...current, ...patch }));
  // Taksit tutarı varsa süre de olmalı (ve tersi).
  const setLater = (later: number) => set({ later, months: later > 0 ? terms.months || 12 : 0 });

  const money = (amount: number) => formatMoney(t, amount);
  const top: DealFact[] | null = facts
    ? facts(terms)
    : kind === 'transfer' && footer
      ? [
        { key: 'ask', label: t('deal.sumAsk'), value: summary ? money(summary.ask) : '…' },
        { key: 'give', label: t('deal.sumGive'), value: money(terms.fee + terms.later) },
        { key: 'left', label: t('deal.sumLeft'), value: summary ? money(summary.left) : '…', tone: summary && summary.left < 0 ? 'text-danger' : '' },
      ]
      : null;

  return (
    <div className="flex flex-col gap-4">
      {top && (
        // Alt sayfanın 52 px'lik başlığının altında sabit kalır: şartlar değişirken üç sayı hep görünür.
        <div className="sticky top-[52px] z-10 -mx-4 grid grid-cols-3 gap-1.5 bg-surface px-4 py-1.5" data-testid="deal-summary">
          {top.map((fact) => (
            <div key={fact.key} className="min-w-0 rounded-lg bg-surface-2 px-1 py-1.5 text-center">
              <p className={`truncate text-[15px] font-semibold tabular-nums ${fact.tone ?? ''}`} data-testid={`deal-${fact.key}`}>{fact.value}</p>
              <p className="truncate text-[11px] text-muted">{fact.label}</p>
            </div>
          ))}
        </div>
      )}
      {hint !== undefined && <p className="text-sm text-muted">{hint}</p>}
      {kind === 'transfer' ? (
        <>
          <MoneyInput label={t('deal.fee')} value={terms.fee} onChange={(fee) => set({ fee })} step={step} testId="offer-fee" />
          <div className="-my-1">
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-2 text-left text-[14px] text-accent"
              onClick={() => setExtras(!extras)}
              aria-expanded={extras}
              data-testid="offer-extras"
            >
              <span className="min-w-0 flex-1">{t('deal.extras')}</span>
              <ChevronIcon className={`size-4 shrink-0 transition-transform ${extras ? '-rotate-90' : 'rotate-90'}`} />
            </button>
            {!extras && terms.later + terms.sellOn + terms.bonus > 0 && (
              <p className="pb-1 text-[13px] text-muted">
                <DealLine terms={terms} kind={kind} />
              </p>
            )}
          </div>
          {extras && (
            <>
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
              {top && !facts && <p className="mt-1 text-[12px] leading-snug text-muted">{t('deal.laterHint')}</p>}
            </div>
          )}
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('deal.sellOn')}</p>
            <Segment
              label={t('deal.sellOn')}
              value={terms.sellOn}
              onChange={(sellOn) => set({ sellOn })}
              options={SELL_ON.map((share) => ({ value: share, label: share === 0 ? t('deal.none') : t('deal.percent', { share }) }))}
              testId="offer-sellon"
            />
            <SellOnHint rows={sellOnCost ?? summary?.sellOn ?? []} share={terms.sellOn} value={value} selling={sellOnCost !== undefined} />
          </div>
          <MoneyInput label={t('deal.bonus')} value={terms.bonus} onChange={(bonus) => set({ bonus })} step={step} />
            </>
          )}
          {!top && <p className="text-[13px] text-muted">{t('deal.total', { total: formatMoney(t, terms.fee + terms.later) })}</p>}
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
            {wage !== undefined && (
              <p className="mt-1 text-[13px] leading-snug" data-testid="loan-wage">
                {t(theirs ? 'deal.loanWageTheirs' : 'deal.loanWage', {
                  wage: formatMoney(t, wage), pay: formatMoney(t, Math.round((wage * terms.share) / 100)), rest: formatMoney(t, wage - Math.round((wage * terms.share) / 100)),
                })}
              </p>
            )}
          </div>
          <MoneyInput label={t('deal.option')} value={terms.option} onChange={(option) => set({ option })} step={step} />
        </>
      )}
      {footer && <DealSummaryContext.Provider value={setSummary}>{footer(terms, setBlocked)}</DealSummaryContext.Provider>}
      {/* Gönder düğmesi alt sayfanın altına yapışık: form ne kadar uzun olursa olsun görünür. */}
      <div className={`${STICKY_FOOT} flex flex-col gap-1.5`}>
        {blocked !== null && (
          <p className="text-[13px] leading-snug text-warn" data-testid="offer-blocked">
            {blocked}
          </p>
        )}
        <Button variant="primary" block className="h-12" onClick={() => onSubmit(terms)} disabled={blocked !== null || checking} aria-busy={checking} data-testid="offer-submit">
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
