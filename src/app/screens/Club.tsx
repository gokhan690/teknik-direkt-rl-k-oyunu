import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { ClubOverview } from '../ui/ClubOverview';
import { ListCard, ListRow } from '../ui/ListRow';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Tabs } from '../ui/Tabs';

type Tab = 'overview' | 'finance' | 'game';
const TABS: readonly Tab[] = ['overview', 'finance', 'game'];

function Finance() {
  const { t } = useTranslation();
  const view = useQuery('finance');
  const catalog = useQuery('catalog');
  if (!view || !catalog) return <Loading />;
  const rows = (from: number, to: number) =>
    catalog.ledger.slice(from, to).map((key, i) => (
      <div key={key} className="flex min-h-9 items-center gap-2 border-t border-line px-3 text-[13px]">
        <span className="min-w-0 flex-1 truncate">{t(`ledger.${key}`)}</span>
        <span className="w-20 shrink-0 text-right tabular-nums">{formatMoney(t, view.ledger[from + i] ?? 0)}</span>
        <span className="w-20 shrink-0 text-right text-muted tabular-nums">{formatMoney(t, view.prev[from + i] ?? 0)}</span>
      </div>
    ));
  const total = (label: string, now: number, prev: number) => (
    <div className="flex min-h-10 items-center gap-2 border-t border-line bg-surface-2 px-3 text-[13px] font-semibold">
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="w-20 shrink-0 text-right tabular-nums">{formatMoney(t, now)}</span>
      <span className="w-20 shrink-0 text-right text-muted tabular-nums">{formatMoney(t, prev)}</span>
    </div>
  );
  const cards: [string, string, boolean][] = [
    ['balance', formatMoney(t, view.balance), view.balance < 0],
    ['transferBudget', formatMoney(t, view.transferBudget), false],
    ['wageBill', t('finance.perWeek', { amount: formatMoney(t, view.wageBill) }), view.wageBill > view.wageBudget],
    ['wageBudget', t('finance.perWeek', { amount: formatMoney(t, view.wageBudget) }), false],
  ];
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="finance">
      <div className="grid grid-cols-2 gap-2">
        {cards.map(([key, value, bad]) => (
          <div key={key} className="rounded-xl border border-line bg-surface px-3 py-2">
            <p className="truncate text-[12px] text-muted">{t(`finance.${key}`)}</p>
            <p className={`truncate text-base font-semibold tabular-nums ${bad ? 'text-danger' : ''}`}>{value}</p>
          </div>
        ))}
      </div>
      <section>
        <SectionTitle>{t('finance.ledger')}</SectionTitle>
        <div className="overflow-hidden rounded-xl border border-line">
          <div className="flex h-8 items-center gap-2 bg-bg px-3 text-[11px] text-muted">
            <span className="min-w-0 flex-1">{t('finance.item')}</span>
            <span className="w-20 shrink-0 text-right">{t('finance.thisSeason')}</span>
            <span className="w-20 shrink-0 text-right">{t('finance.lastSeason')}</span>
          </div>
          {rows(0, catalog.ledgerIncomeCount)}
          {total(t('finance.income'), view.income, view.prevIncome)}
          {rows(catalog.ledgerIncomeCount, catalog.ledger.length)}
          {total(t('finance.expense'), view.expense, view.prevExpense)}
          {total(t('finance.net'), view.income - view.expense, view.prevIncome - view.prevExpense)}
        </div>
        <p className="mt-2 text-[12px] text-muted">{t('finance.expected', { amount: formatMoney(t, view.expected) })}</p>
        {(view.installmentsOwed > 0 || view.installmentsDue > 0) && (
          <div className="mt-2 overflow-hidden rounded-xl border border-line text-[13px]" data-testid="installments">
            <div className="flex min-h-9 items-center justify-between gap-2 px-3">
              <span className="text-muted">{t('finance.installmentsOwed')}</span>
              <span className="tabular-nums">{formatMoney(t, view.installmentsOwed)}</span>
            </div>
            <div className="flex min-h-9 items-center justify-between gap-2 border-t border-line px-3">
              <span className="text-muted">{t('finance.installmentsDue')}</span>
              <span className="tabular-nums">{formatMoney(t, view.installmentsDue)}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Game() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shell = useGame((s) => s.shell);
  const busy = useGame((s) => s.busy);
  const saveGame = useGame((s) => s.saveGame);
  const closeGame = useGame((s) => s.closeGame);
  const debug = useQuery('debug');
  const summary = useQuery('seasonSummary', {});
  const [notice, setNotice] = useState<string | null>(null);
  if (!shell) return null;

  const onSave = async () => {
    const slot = await saveGame();
    if (slot) setNotice(t('club.saved', { name: slot.name }));
  };
  const onMenu = async () => {
    await closeGame();
    navigate('/', { replace: true });
  };

  return (
    <div className="flex flex-col gap-5 p-3">
      <section>
        <SectionTitle>{t('club.saveSection')}</SectionTitle>
        <div className="flex flex-col gap-3">
          {notice !== null && (
            <p role="status" className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm" data-testid="notice">
              {notice}
            </p>
          )}
          <Button variant="secondary" block className="h-12" disabled={busy} onClick={() => void onSave()} data-testid="save-new">
            {t('club.saveNew')}
          </Button>
          <Button block className="h-12" onClick={() => navigate('/saves')} data-testid="manage-saves">
            {t('club.manageSaves')}
          </Button>
          {summary && (
            <Button block className="h-12" onClick={() => navigate('/game/season')} data-testid="past-seasons">
              {t('club.pastSeasons')}
            </Button>
          )}
          <Button block className="h-12" disabled={busy} onClick={() => void onMenu()} data-testid="to-menu">
            {t('club.toMenu')}
          </Button>
          <p className="text-center text-xs text-muted">{t('club.toMenuHint')}</p>
        </div>
      </section>
      <section>
        <SectionTitle>{t('club.diagnostics')}</SectionTitle>
        <ListCard>
          <ListRow title={t('club.seed')} trailing={<span className="font-mono" data-testid="seed-value">{shell.seed}</span>} />
          <ListRow
            title={t('club.stateHash')}
            subtitle={
              <span className="font-mono text-xs" data-testid="state-hash">
                {debug?.stateHash ?? '…'}
              </span>
            }
          />
          <ListRow title={t('club.schema')} trailing={debug ? `v${debug.schemaVersion}` : '…'} />
          <ListRow title={t('club.engine')} trailing={debug?.engineVersion ?? '…'} />
          <ListRow title={t('club.players')} trailing={debug?.players ?? '…'} />
        </ListCard>
        <p className="mt-2 text-xs text-muted">{t('club.hashHint')}</p>
      </section>
    </div>
  );
}

/** Kulüp sekmesi: kulüp özeti, finans ve oyun (kayıt, menü, tanılama). */
export function Club() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'overview';
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const view = useQuery('club', {}, tab === 'overview');
  const catalog = useQuery('catalog');
  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.club')}
        value={tab}
        onChange={(value) => setParams(value === 'overview' ? {} : { tab: value }, { replace: true })}
        options={TABS.map((value) => ({ value, label: t(`club.tab.${value}`) }))}
      />
      {tab === 'overview' && (view && catalog ? <ClubOverview view={view} catalog={catalog} userClub={userClub} /> : <Loading />)}
      {tab === 'finance' && <Finance />}
      {tab === 'game' && <Game />}
    </div>
  );
}
