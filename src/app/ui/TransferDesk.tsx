import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DealTerms, DeskPayment, DeskView } from '../../engine';
import { formatDate, formatMoney } from '../i18n/format';
import { useQuery } from '../store';
import { DealSummaryContext } from './DealForm';

/** Paket değiştikçe Worker'a her tıklamada değil, kısa bir duraksamadan sonra sorulur. */
const DEBOUNCE_MS = 250;

function useDebounced<T>(value: T, ms: number): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setShown(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return shown;
}

function Row({ label, value, testId, tone = '', strong = false }: { label: string; value: string; testId?: string; tone?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5 text-sm" data-testid={testId}>
      <span className="min-w-0 text-muted">{label}</span>
      <span className={`shrink-0 tabular-nums ${strong ? 'font-semibold' : ''} ${tone}`}>{value}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-1.5 first:border-t-0 first:pt-0">
      <div className="pb-0.5 text-[11px] uppercase tracking-wide text-muted">{title}</div>
      {children}
    </div>
  );
}

/** Takvim satırları: art arda aynı tutardaki taksitler tek satırda (tarih aralığı, adet × tutar). */
interface CalendarLine {
  key: string;
  label: string;
  when: string;
  amount: number;
  conditional: boolean;
}

function calendarLines(t: ReturnType<typeof useTranslation>['t'], rows: DeskPayment[]): CalendarLine[] {
  const lines: CalendarLine[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (row.kind === 'down') {
      lines.push({ key: `d${i}`, label: t('desk.row.down'), when: formatDate(t, row.date!), amount: row.amount, conditional: false });
    } else if (row.kind === 'bonus') {
      lines.push({ key: `b${i}`, label: t('desk.row.bonus', { apps: row.apps }), when: t('desk.row.noDate'), amount: row.amount, conditional: true });
    } else {
      let j = i;
      while (j + 1 < rows.length && rows[j + 1]!.kind === 'installment' && rows[j + 1]!.amount === row.amount) j++;
      const n = j - i + 1;
      const last = rows[j]!;
      lines.push({
        key: `i${i}`,
        label: n === 1 ? t('desk.row.installment') : t('desk.row.installments', { n, amount: formatMoney(t, row.amount) }),
        when: n === 1 ? formatDate(t, row.date!) : t('desk.row.range', { from: formatDate(t, row.date!), to: formatDate(t, last.date!) }),
        amount: row.amount * n,
        conditional: false,
      });
      i = j;
    }
  }
  return lines;
}

/**
 * Transfer masası (V4): bonservis paketi hazırlanırken piyasa değeri, kulübün talebi ve gerekçeleri, paket, ödeme
 * takvimi, kalan bütçe ve maliyet. Paket değiştikçe (kısa gecikmeyle) Worker'a `desk` sorgusu atılır; yeni yanıt
 * gelene kadar önceki görünüm kalır. Satıcının gizli kabul sınırı görünümde yoktur.
 */
export function TransferDesk({ player, terms, offer, onBlocked }: { player: number; terms: DealTerms; offer?: number; onBlocked?: (reason: string | null, checked: DealTerms) => void }) {
  const { t } = useTranslation();
  const shownTerms = useDebounced(terms, DEBOUNCE_MS);
  const data = useQuery('desk', offer !== undefined ? { player, terms: shownTerms, offer } : { player, terms: shownTerms });
  const [last, setLast] = useState<DeskView | null>(null);
  useEffect(() => {
    if (data) setLast(data);
  }, [data]);
  const desk = data ?? last;
  // Gönderme engeli teklif kuralıyla aynı denetimden gelir (motor `offerBlock`); masa nedeni forma bildirir.
  const blocked = desk?.blocked ?? null;
  const notForSale = desk?.notForSale ?? null;
  const blockedText = blocked === null ? null : blocked === 'notForSale' && notForSale ? t(`player.notForSale.${notForSale}`) : t(`error.reason.${blocked}`);
  // Sonuç, hesaplandığı şartlarla birlikte gider: form yeni şartların sonucu gelene kadar düğmeyi açmaz.
  const settled = data !== undefined;
  useEffect(() => {
    if (settled) onBlocked?.(blockedText, shownTerms);
  }, [settled, blockedText, shownTerms, onBlocked]);
  // Kulübün talebi ve kalan bütçe formun üstünde de durur; aynı sorgudan gelir.
  const report = useContext(DealSummaryContext);
  const ask = desk?.ask;
  const left = desk?.budget.left;
  const sellOn = desk?.sellOnTable;
  useEffect(() => {
    if (report && ask !== undefined && left !== undefined && sellOn !== undefined) report({ ask, left, sellOn });
  }, [report, ask, left, sellOn]);
  if (!desk) return null;
  const money = (v: number) => formatMoney(t, v);
  const tone = (v: number) => (v < 0 ? 'text-danger' : 'text-tier-3');
  const vsTone = desk.package.vsAsk >= 100 ? 'text-tier-3' : desk.package.vsAsk >= 85 ? 'text-warn' : 'text-danger';

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface px-3 py-2" data-testid="desk">
      <div className="text-[13px] font-semibold">{t('desk.title')}</div>

      <Section title={t('desk.value')}>
        <Row label={t('desk.band', { lo: money(desk.band[0]), hi: money(desk.band[1]) })} value={money(desk.value)} testId="desk-value" strong />
      </Section>

      <Section title={t('desk.ask')}>
        <Row label={t('desk.ask')} value={money(desk.ask)} testId="desk-ask" strong />
        {desk.notForSale && <p className="py-0.5 text-[12px] text-warn">{t(`player.notForSale.${desk.notForSale}`)}</p>}
        {desk.clause > 0 && <p className="py-0.5 text-[12px] text-muted">{t('player.askClause', { fee: money(desk.clause) })}</p>}
        {desk.reasons.length > 0 && (
          <ul className="pt-0.5" aria-label={t('desk.why')}>
            <li className="text-[11px] text-muted">{t('desk.why')}</li>
            {desk.reasons.map((key) => (
              <li key={key} className="py-0.5 text-[12px] text-muted" data-testid="desk-reason">
                • {t(`player.askPart.${key}`)}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t('desk.package')}>
        <Row label={t('desk.total')} value={money(desk.package.total)} strong />
        <p className={`text-right text-[12px] tabular-nums ${vsTone}`} data-testid="desk-vs-ask">
          {t(desk.package.sellOnWorth > 0 ? 'desk.vsAskSellOn' : 'desk.vsAsk', { pct: desk.package.vsAsk })}
        </p>
        <Row label={t('desk.dueNow')} value={money(desk.package.dueNow)} testId="desk-due-now" />
        {desk.package.conditional > 0 && <Row label={t('desk.conditional')} value={money(desk.package.conditional)} />}
        {desk.package.sellOn > 0 && (
          <Row label={t('desk.sellOn', { share: desk.package.sellOn })} value={t('desk.sellOnWorth', { value: money(desk.package.sellOnWorth) })} testId="desk-sellon" />
        )}
        {desk.package.planned && (
          <p className="py-0.5 text-[12px] text-muted">{t('desk.planned', { date: formatDate(t, desk.package.dueDate) })}</p>
        )}
      </Section>

      {desk.calendar.length > 0 && (
        <Section title={t('desk.calendar')}>
          <ul>
            {calendarLines(t, desk.calendar).map((line) => (
              <li key={line.key} className="flex items-baseline justify-between gap-2 py-0.5 text-[13px]" data-testid="desk-calendar-row">
                <span className="min-w-0">
                  <span className={line.conditional ? 'text-muted' : ''}>{line.label}</span>
                  <span className="block text-[11px] text-muted">{line.when}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${line.conditional ? 'text-muted' : ''}`}>{money(line.amount)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t('desk.budget')}>
        <Row label={t('desk.budgetNow')} value={money(desk.budget.now)} />
        {desk.budget.reserved > 0 && <Row label={t('desk.reserved')} value={money(desk.budget.reserved)} />}
        <Row label={t('desk.use')} value={money(desk.budget.use)} />
        <Row label={t('desk.left')} value={money(desk.budget.left)} testId="desk-budget-left" tone={tone(desk.budget.left)} strong />
        {desk.budget.otherOffers > 0 && (
          <>
            <Row label={t('desk.otherOffers')} value={money(desk.budget.otherOffers)} />
            <Row label={t('desk.leftAll')} value={money(desk.budget.leftAll)} tone={tone(desk.budget.leftAll)} />
          </>
        )}
        {!desk.budget.fits && <p className="py-0.5 text-[12px] text-danger">{t('desk.overBudget')}</p>}
        <Row
          label={t('desk.wage')}
          value={desk.wage.low !== null && desk.wage.high !== null && desk.wage.low < desk.wage.high
            ? t('desk.wageRange', { low: money(desk.wage.low), high: money(desk.wage.high) })
            : t('player.wagePerWeek', { wage: money(desk.wage.weekly) })}
        />
        {desk.wage.loose && <p className="py-0.5 text-[12px] text-muted" data-testid="desk-wage-loose">{t('desk.wageLoose')}</p>}
        <Row label={t('desk.wageLoad')} value={t('player.wagePerWeek', { wage: money(desk.wage.load) })} testId="desk-wage-load" />
        <Row label={t('desk.wageLeft')} value={money(desk.wage.left)} testId="desk-wage-left" tone={tone(desk.wage.left)} />
        {!desk.wage.fits && <p className="py-0.5 text-[12px] text-danger">{t('desk.overWage')}</p>}
        <p className="py-0.5 text-[11px] text-muted">{t(desk.wage.fromOffer ? 'desk.wageFrom.offer' : 'desk.wageFrom.ask')}</p>
      </Section>

      <Section title={t('desk.cost')}>
        <Row label={t('contract.cost.thisSeason')} value={money(desk.cost.thisSeason)} />
        <Row label={t('contract.cost.annual')} value={money(desk.cost.annual)} testId="desk-annual" />
        <Row label={t('contract.cost.total')} value={money(desk.cost.total)} />
      </Section>
    </div>
  );
}
