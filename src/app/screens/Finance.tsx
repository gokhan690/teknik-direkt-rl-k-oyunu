import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FinanceView } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { MoneyInput, niceStep } from '../ui/MoneyInput';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';
import { useReturnState } from '../ui/useReturn';

type Part = 'summary' | 'ledger' | 'decisions';
const PARTS: readonly Part[] = ['summary', 'ledger', 'decisions'];

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line px-3 py-1.5 text-[13px] last:border-b-0">
      <span className="max-w-[60%] shrink-0 text-muted">{label}</span>
      <span className={`min-w-0 text-right tabular-nums ${tone ?? ''}`}>{value}</span>
    </div>
  );
}

function Summary({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const cards: [string, string, boolean][] = [
    ['balance', formatMoney(t, view.balance), view.balance < 0],
    ['transferBudget', formatMoney(t, view.transferBudget), false],
    ['wageBill', t('finance.perWeek', { amount: formatMoney(t, view.wageBill) }), view.wageBill > view.wageBudget],
    ['wageBudget', t('finance.perWeek', { amount: formatMoney(t, view.wageBudget) }), false],
  ];
  const months = view.months.slice(-12).reverse();
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {cards.map(([key, value, bad]) => (
          <div key={key} className="rounded-xl border border-line bg-surface px-3 py-2">
            <p className="text-[12px] leading-tight text-muted">{t(`finance.${key}`)}</p>
            <p className={`text-base leading-tight font-semibold tabular-nums ${bad ? 'text-danger' : ''}`}>{value}</p>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line" data-testid="finance-rule">
        <Row
          label={t('finance.wageRatio', { limit: view.wageRule })}
          value={t('deal.percent', { share: view.wageRatio })}
          tone={view.wageRatio > view.wageRule ? 'text-danger' : ''}
        />
        {view.debt > 0 && <Row label={t('finance.debt')} value={formatMoney(t, view.debt)} tone="text-warn" />}
        {view.longDebt > 0 && (
          <>
            <Row label={t('finance.longDebt')} value={<span data-testid="long-debt">{formatMoney(t, view.longDebt)}</span>} tone="text-warn" />
            <Row label={t('finance.longMonthly')} value={formatMoney(t, view.longInterest + view.longPrincipal)} />
            <Row label={t('finance.longYear')} value={formatMoney(t, view.longYear)} />
          </>
        )}
        {view.installmentsOwed > 0 && <Row label={t('finance.installmentsOwed')} value={formatMoney(t, view.installmentsOwed)} />}
        {view.installmentsDue > 0 && <Row label={t('finance.installmentsDue')} value={formatMoney(t, view.installmentsDue)} />}
        {(view.debt > 0 || view.longDebt > 0 || view.installmentsOwed > 0 || view.installmentsDue > 0) && (
          <Row
            label={t('finance.netPosition')}
            value={<span data-testid="net-position">{formatMoney(t, view.netPosition)}</span>}
            tone={view.netPosition < 0 ? 'text-danger' : ''}
          />
        )}
      </div>
      {view.warned && <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger">{t('finance.warned')}</p>}
      <Owner view={view} />
      <section>
        <SectionTitle>{t('finance.months')}</SectionTitle>
        {months.length === 0 ? (
          <p className="text-sm text-muted">{t('finance.noMonths')}</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line" data-testid="finance-months">
            <div className="flex h-8 items-center gap-2 bg-bg px-3 text-[11px] text-muted">
              <span className="min-w-0 flex-1">{t('finance.monthEnd')}</span>
              <span className="w-[72px] shrink-0 text-right">{t('finance.net')}</span>
              <span className="w-[72px] shrink-0 text-right">{t('finance.balance')}</span>
            </div>
            {months.map((m, i) => {
              const net = m.income - m.expense;
              return (
                <div key={i} className="flex min-h-9 items-center gap-2 border-t border-line px-3 text-[13px]">
                  <span className="min-w-0 flex-1 truncate">{t('finance.monthLabel', { month: t(`date.months.${m.date.month - 1}`), year: m.date.year })}</span>
                  <span className={`w-[72px] shrink-0 text-right tabular-nums ${net < 0 ? 'text-danger' : 'text-good'}`}>{formatMoney(t, net)}</span>
                  <span className={`w-[72px] shrink-0 text-right tabular-nums ${m.balance < 0 ? 'text-danger' : ''}`}>{formatMoney(t, m.balance)}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

/** Kulüp sahibi, mali durum, kıta geliri ve sahibin son sezon devrindeki kararı (gerekçeleriyle). */
function Owner({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const note = view.ownerNote;
  const stressTone = view.stress === 2 ? 'text-danger' : view.stress === 1 ? 'text-warn' : '';
  const money = (amount: number) => formatMoney(t, amount);
  return (
    <section data-testid="finance-owner">
      <SectionTitle>{t('finance.owner.title')}</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-line">
        <Row label={t('finance.owner.kind')} value={t(`finance.owner.kinds.${view.owner}`)} />
        <Row label={t('finance.owner.stress')} value={t(`finance.owner.stresses.${view.stress}`)} tone={stressTone} />
        {view.mustSell > 0 && <Row label={t('finance.owner.mustSell')} value={`${money(view.sellLeft)} / ${money(view.mustSell)}`} tone="text-danger" />}
        {view.reinvest > 0 && <Row label={t('finance.owner.reinvest')} value={money(view.reinvest)} tone="text-good" />}
        {view.prevEuro > 0 && <Row label={t('finance.owner.prevEuro')} value={money(view.prevEuro)} />}
        {view.euro > 0 && <Row label={t('finance.owner.euro')} value={money(view.euro)} />}
      </div>
      {note && (
        <div className="mt-2 overflow-hidden rounded-xl border border-line" data-testid="finance-owner-note">
          <p className="bg-bg px-3 py-1.5 text-[12px] text-muted">
            {t('finance.owner.last', { season: t('common.seasonShort', { from: (note.season - 1) % 100, to: note.season % 100 }) })}
          </p>
          <Row label={t('finance.owner.before')} value={money(note.before)} />
          <Row label={t('finance.owner.limits')} value={`${money(note.cap)} / ${money(note.floor)}`} />
          {note.take > 0 && <Row label={t('finance.owner.take')} value={money(-note.take)} tone="text-danger" />}
          {note.kept > 0 && <Row label={t('finance.owner.kept')} value={money(note.kept)} tone="text-good" />}
          {note.repaid > 0 && <Row label={t('finance.owner.repaid')} value={money(note.repaid)} tone="text-good" />}
          {note.give > 0 && <Row label={t('finance.owner.give')} value={money(note.give)} tone="text-good" />}
          {note.loan > 0 && <Row label={t('finance.owner.loan')} value={money(note.loan)} tone="text-warn" />}
          {note.owed > 0 && <Row label={t('finance.owner.owed')} value={money(note.owed)} />}
          {note.due > 0 && <Row label={t('finance.owner.due')} value={money(note.due)} />}
          <Row label={t('finance.owner.sales')} value={`${money(note.sales)} / ${money(note.purchases)}`} />
          <ul className="border-t border-line px-3 py-2 text-[12px] text-muted">
            {note.reasons.map((r) => (
              <li key={r}>{t(`finance.owner.reasons.${r}`)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Sonraki satış payları: bu sezon alınan ve ödenen tutar, süren alacak ve borç maddeleri. */
function SellOn({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const { received, paid, open } = view.sellOn;
  if (received === 0 && paid === 0 && open.length === 0) return null;
  return (
    <div className="mt-3" data-testid="finance-sellon">
      <SectionTitle>{t('finance.sellOn.title')}</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-line">
        {received > 0 && <Row label={t('finance.sellOn.received')} value={formatMoney(t, received)} tone="text-good" />}
        {paid > 0 && <Row label={t('finance.sellOn.paid')} value={formatMoney(t, paid)} tone="text-danger" />}
        {open.map((row) => (
          <Row
            key={`${row.player}-${row.club.id}-${row.mine}`}
            label={row.name}
            value={t(row.mine ? 'finance.sellOn.mine' : 'finance.sellOn.owed', { share: row.share, club: row.club.name })}
          />
        ))}
      </div>
    </div>
  );
}

function Ledger({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const catalog = useQuery('catalog');
  if (!catalog) return <Loading />;
  const rows = (list: readonly number[]) =>
    list.map((i) => (
      <div key={i} data-testid={`ledger-${catalog.ledger[i]}`} className="flex min-h-9 items-center gap-2 border-t border-line px-3 text-[13px]">
        <span className="min-w-0 flex-1 leading-tight">{t(`ledger.${catalog.ledger[i]}`)}</span>
        <span className="w-20 shrink-0 text-right tabular-nums">{formatMoney(t, view.ledger[i] ?? 0)}</span>
        <span className="w-20 shrink-0 text-right text-muted tabular-nums">{formatMoney(t, view.prev[i] ?? 0)}</span>
      </div>
    ));
  const total = (label: string, now: number, prev: number) => (
    <div className="flex min-h-9 items-center gap-2 border-t border-line bg-surface-2 px-3 text-[13px] font-semibold">
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="w-20 shrink-0 text-right tabular-nums">{formatMoney(t, now)}</span>
      <span className="w-20 shrink-0 text-right text-muted tabular-nums">{formatMoney(t, prev)}</span>
    </div>
  );
  return (
    <section>
      <div className="overflow-hidden rounded-xl border border-line">
        <div className="flex h-8 items-center gap-2 bg-bg px-3 text-[11px] text-muted">
          <span className="min-w-0 flex-1">{t('finance.item')}</span>
          <span className="w-20 shrink-0 text-right">{t('finance.thisSeason')}</span>
          <span className="w-20 shrink-0 text-right">{t('finance.lastSeason')}</span>
        </div>
        {rows(catalog.ledgerIn)}
        {total(t('finance.income'), view.income, view.prevIncome)}
        {rows(catalog.ledgerOut)}
        {total(t('finance.expense'), view.expense, view.prevExpense)}
        {total(t('finance.net'), view.income - view.expense, view.prevIncome - view.prevExpense)}
      </div>
      <p className="mt-2 text-[12px] text-muted">{t('finance.expected', { amount: formatMoney(t, view.expected) })}</p>
      <SellOn view={view} />
    </section>
  );
}

/** Transfer bütçesinin bir kısmını maaş bütçesine kaydırma (ve kullanılmayan payı geri alma). */
function BudgetShift({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const { shift } = view;
  const step = niceStep(shift.toWage);
  const [wanted, setWanted] = useState(step * 2);
  const amount = Math.min(wanted, shift.toWage);
  const weekly = Math.floor(amount / shift.weeks);
  const back = Math.min(Math.max(wanted, shift.weeks), shift.toTransfer);
  const perWeek = (value: number) => t('finance.perWeek', { amount: formatMoney(t, value) });
  const pct = view.expected > 0 ? Math.round(((view.wageBudget + weekly) * shift.weeks * 100) / view.expected) : 0;
  return (
    <section data-testid="budget-shift">
      <SectionTitle>{t('finance.shift.title')}</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-line">
        <Row label={t('finance.transferBudget')} value={<span data-testid="shift-budget">{formatMoney(t, view.transferBudget)}</span>} />
        <Row label={t('finance.shift.room')} value={<span data-testid="shift-room">{perWeek(view.wageBudget - view.wageBill)}</span>} tone={view.wageBill > view.wageBudget ? 'text-danger' : ''} />
        {shift.moved > 0 && <Row label={t('finance.shift.moved')} value={<span data-testid="shift-moved">{perWeek(shift.moved)}</span>} />}
      </div>
      {shift.frozen ? (
        <p className="mt-2 text-[13px] text-warn" data-testid="shift-frozen">{t('finance.shift.frozen')}</p>
      ) : (
        <>
          {shift.toWage > 0 ? (
            <div className="mt-3">
              <MoneyInput label={t('finance.shift.amount')} value={amount} onChange={(v) => setWanted(Math.min(v, shift.toWage))} step={step} min={step} testId="shift-amount" />
              <p className="mt-2 text-center text-[14px] leading-snug font-semibold" data-testid="shift-rate">
                {t('finance.shift.rate', { amount: formatMoney(t, amount), weekly: formatMoney(t, weekly) })}
              </p>
              {pct > view.wageRule && <p className="mt-1 text-[12px] leading-snug text-warn">{t('finance.shift.rule', { pct, limit: view.wageRule })}</p>}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-muted">{t('finance.shift.none')}</p>
          )}
          <div className="mt-2 flex gap-2">
            <Button block className="h-12" disabled={busy || weekly <= 0} onClick={() => void cmd('shiftBudget', { amount, back: false })} data-testid="shift-to-wage">
              {t('finance.shift.toWage')}
            </Button>
            {shift.moved > 0 && (
              <Button block className="h-12" disabled={busy || shift.toTransfer <= 0} onClick={() => void cmd('shiftBudget', { amount: back, back: true })} data-testid="shift-back">
                {t('finance.shift.back', { amount: formatMoney(t, back) })}
              </Button>
            )}
          </div>
          <p className="mt-2 text-[12px] leading-snug text-muted">{t('finance.shift.hint', { weeks: shift.weeks })}</p>
          {(shift.covered > 0 || view.wageBill > view.wageBudget) && (
            <p className="mt-1 text-[12px] leading-snug text-warn" data-testid="shift-over">{t('finance.shift.over')}</p>
          )}
        </>
      )}
    </section>
  );
}

function Decisions({ view }: { view: FinanceView }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const step = niceStep(view.debtLimit);
  const [amount, setAmount] = useState(step * 2);
  const season = useGame((s) => s.shell?.season ?? 0);
  const chosen = view.sponsorOffers.length === 1;
  const sponsorLine = (s: FinanceView['sponsor']) =>
    [
      t('finance.sponsorLine', { amount: formatMoney(t, s.amount), until: t('common.seasonShort', { from: s.until % 100, to: (s.until + 1) % 100 }) }),
      s.bonus > 0 ? t('finance.sponsorBonus', { bonus: formatMoney(t, s.bonus) }) : '',
    ]
      .filter((part) => part !== '')
      .join(' · ');
  return (
    <>
      <section>
        <SectionTitle>{t('finance.tickets')}</SectionTitle>
        <Segment
          label={t('finance.tickets')}
          value={view.ticket}
          onChange={(level) => void cmd('setTicketPrice', { level }, { quiet: true })}
          options={view.ticketPrices.map((price, level) => ({ value: level, label: formatMoney(t, price) }))}
          testId="ticket-price"
        />
        <p className="mt-2 text-[12px] text-muted">{t('finance.ticketHint', { season: formatNumber(view.seasonTickets), stadium: formatNumber(view.stadium) })}</p>
      </section>
      <section>
        <SectionTitle>{t('finance.sponsor')}</SectionTitle>
        <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[14px]" data-testid="sponsor-current">
          {sponsorLine(view.sponsor)}
          {view.sponsor.until < season && <span className="text-warn"> · {t('finance.sponsorEnded')}</span>}
        </div>
        {view.sponsorOffers.length > 0 && (
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[13px] text-muted">{t(chosen ? 'finance.sponsorChosen' : 'finance.sponsorPick')}</p>
            {view.sponsorOffers.map((offer, index) => (
              <div key={index} className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pr-1 pl-3" data-testid="sponsor-offer">
                <span className="min-w-0 flex-1 text-[13px]">{sponsorLine(offer)}</span>
                {!chosen && (
                  <Button className="shrink-0 px-3" onClick={() => void cmd('chooseSponsor', { index })} data-testid="sponsor-choose">
                    {t('finance.choose')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <BudgetShift view={view} />
      <section>
        <SectionTitle>{t('finance.loan')}</SectionTitle>
        <div className="overflow-hidden rounded-xl border border-line">
          <Row label={t('finance.debt')} value={<span data-testid="debt">{formatMoney(t, view.debt)}</span>} />
          <Row label={t('finance.debtLimit')} value={formatMoney(t, view.debtLimit)} />
          <Row label={t('finance.debtMonthly')} value={formatMoney(t, view.debtInterest + view.debtPrincipal)} />
        </div>
        <p className="mt-2 text-[12px] text-muted">{t('finance.loanHint', { rate: view.debtRate, overdraft: view.overdraftRate })}</p>
        {view.longDebt > 0 && (
          <div className="mt-3" data-testid="long-debt-detail">
            <div className="overflow-hidden rounded-xl border border-line">
              <Row label={t('finance.longDebt')} value={formatMoney(t, view.longDebt)} />
              <Row label={t('finance.longInterest')} value={formatMoney(t, view.longInterest)} />
              <Row label={t('finance.longPrincipal')} value={formatMoney(t, view.longPrincipal)} />
              {view.longAdded > 0 && <Row label={t('finance.longAdded')} value={formatMoney(t, view.longAdded)} tone="text-danger" />}
              <Row label={t('finance.longYearInterest')} value={formatMoney(t, view.longYearInterest)} />
              <Row label={t('finance.longYearPrincipal')} value={formatMoney(t, view.longYearPrincipal)} />
              <Row label={t('finance.longYear')} value={formatMoney(t, view.longYear)} />
            </div>
            <p className="mt-2 text-[12px] text-muted">{t('finance.longHint', { rate: formatNumber(view.longRate), cap: formatNumber(view.longCap) })}</p>
            {view.longCapped > 0 && (
              <p className="mt-2 text-[12px] text-warn" data-testid="long-debt-capped">
                {t('finance.longCapped', { amount: formatMoney(t, view.longCapped), left: formatMoney(t, view.longDebt - view.longCapped) })}
              </p>
            )}
          </div>
        )}
        <div className="mt-3">
          <MoneyInput label={t('finance.amount')} value={amount} onChange={setAmount} step={step} min={step} testId="loan-amount" />
        </div>
        <div className="mt-2 flex gap-2">
          <Button block className="h-12" disabled={view.debt + amount > view.debtLimit} onClick={() => void cmd('takeLoan', { amount })} data-testid="loan-take">
            {t('finance.takeLoan')}
          </Button>
          <Button block className="h-12" disabled={view.debt + view.longDebt <= 0} onClick={() => void cmd('repayLoan', { amount })} data-testid="loan-repay">
            {t('finance.repayLoan')}
          </Button>
        </div>
      </section>
    </>
  );
}

/** Mali durum: özet ve aylık geçmiş, gelir/gider defteri, kararlar (bilet fiyatı, sponsor, kredi). */
export function Finance() {
  const { t } = useTranslation();
  const view = useQuery('finance');
  const [part, setPart] = useReturnState<Part>('finance/part', 'summary');
  if (!view) return <Loading />;
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="finance">
      <Segment
        label={t('club.tab.finance')}
        value={part}
        onChange={setPart}
        options={PARTS.map((value) => ({ value, label: t(`finance.part.${value}`) }))}
        testId="finance-part"
      />
      {part === 'summary' && <Summary view={view} />}
      {part === 'ledger' && <Ledger view={view} />}
      {part === 'decisions' && <Decisions view={view} />}
    </div>
  );
}
