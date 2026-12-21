import { useState } from 'react';
import { Scouting } from './Scouting';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { DealTerms, OfferView, SearchArgs } from '../../engine';
import { formatMoney, formatShortDate } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Chip, ClubBadge, OvrBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { ContractForm, TermsLine } from '../ui/ContractForm';
import { DealForm, DealLine } from '../ui/DealForm';
import { TransferDesk } from '../ui/TransferDesk';
import { COLUMN_SETS, PlayerList, type ColumnSet } from '../ui/PlayerList';
import { joinName } from '../ui/ShortName';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';

type Tab = 'search' | 'scout' | 'offers' | 'lists';
const TABS: readonly Tab[] = ['search', 'scout', 'offers', 'lists'];

const SCOPES = ['all', 'listed', 'free'] as const;
const ORIGINS = ['all', 'home', 'foreign'] as const;
const SORTS = ['ovr', 'pot', 'value', 'age'] as const;
const GROUPS = [-1, 0, 1, 2, 3, 4, 5] as const;
const AGES = [0, 21, 24, 28, 32] as const;
const OVRS = [0, 60, 70, 80, 85] as const;

const inputClass =
  'h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none';

const STATUS_TONE = { pending: 'muted', countered: 'warn', agreed: 'accent', rejected: 'danger', done: 'accent', withdrawn: 'muted' } as const;

function Search() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<{ scope: string; origin: string; sort: string; group: number; maxAge: number; minOvr: number; affordable: boolean }>({
    scope: 'all', origin: 'all', sort: 'ovr', group: -1, maxAge: 0, minOvr: 0, affordable: false,
  });
  const [columns, setColumns] = useState<ColumnSet>('general');
  const [open, setOpen] = useState(false);
  const money = useQuery('offers');
  const budget = money?.transferBudget ?? 0;
  const wageRoom = money ? money.wageBudget - money.wageBill : 0;

  const args: SearchArgs = { scope: filters.scope, sort: filters.sort, limit: 60 };
  if (text.trim().length >= 2) args.text = text.trim();
  if (filters.group >= 0) args.group = filters.group;
  if (filters.maxAge > 0) args.maxAge = filters.maxAge;
  if (filters.minOvr > 0) args.minOvr = filters.minOvr;
  if (filters.affordable) args.affordable = true;
  if (filters.origin !== 'all') args.origin = filters.origin;
  const result = useQuery('search', args);
  const active = filters.scope !== 'all' || filters.origin !== 'all' || filters.sort !== 'ovr' || filters.group >= 0 || filters.maxAge > 0 || filters.minOvr > 0 || filters.affordable;

  return (
    <>
      <div className="flex gap-2 px-3 pt-3">
        <input
          className={`${inputClass} min-w-0 flex-1`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('transfers.searchPlaceholder')}
          aria-label={t('transfers.searchPlaceholder')}
          enterKeyHint="search"
          autoComplete="off"
          data-testid="search-text"
        />
        <Button className={`shrink-0 px-3 ${active ? 'border-accent text-accent' : ''}`} onClick={() => setOpen(true)} data-testid="search-filter">
          {t('common.filter')}
        </Button>
      </div>
      <div className="px-3 pt-2">
        <Segment
          label={t('squad.columns')}
          value={columns}
          onChange={setColumns}
          options={COLUMN_SETS.map((value) => ({ value, label: t(`squad.columnSet.${value}`) }))}
        />
      </div>
      {!result || !catalog ? (
        <Loading />
      ) : (
        <>
          <p className="px-3 py-2 text-[12px] text-muted" data-testid="search-count">
            {t('transfers.found', { count: result.total, shown: result.rows.length })}
            {!result.windowOpen && ` · ${t('transfers.windowClosedShort')}`}
          </p>
          <PlayerList
            rows={result.rows}
            catalog={catalog}
            columns={columns}
            showClub
            empty={t('transfers.noResults')}
            onSelect={(row) => navigate(`/game/player/${row.id}`)}
          />
        </>
      )}
      <Sheet open={open} title={t('transfers.filterTitle')} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('transfers.scope')}</p>
            <Segment
              label={t('transfers.scope')}
              value={filters.scope}
              onChange={(scope) => setFilters({ ...filters, scope })}
              options={SCOPES.map((value) => ({ value, label: t(`transfers.scopes.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('transfers.origin')}</p>
            <Segment
              label={t('transfers.origin')}
              value={filters.origin}
              onChange={(origin) => setFilters({ ...filters, origin })}
              options={ORIGINS.map((value) => ({ value, label: t(`transfers.origins.${value}`) }))}
              testId="filter-origin"
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('transfers.group')}</p>
            <div className="grid grid-cols-4 gap-1.5">
              {GROUPS.map((value) => (
                <Button
                  key={value}
                  variant={filters.group === value ? 'primary' : 'secondary'}
                  className="px-1 text-[13px]"
                  onClick={() => setFilters({ ...filters, group: value })}
                >
                  {t(`transfers.groups.${value < 0 ? 'all' : value}`)}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('transfers.maxAge')}</p>
            <Segment
              label={t('transfers.maxAge')}
              value={filters.maxAge}
              onChange={(maxAge) => setFilters({ ...filters, maxAge })}
              options={AGES.map((value) => ({ value, label: value === 0 ? t('transfers.any') : `≤${value}` }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('transfers.minOvr')}</p>
            <Segment
              label={t('transfers.minOvr')}
              value={filters.minOvr}
              onChange={(minOvr) => setFilters({ ...filters, minOvr })}
              options={OVRS.map((value) => ({ value, label: value === 0 ? t('transfers.any') : `${value}+` }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">{t('squad.sortBy')}</p>
            <Segment
              label={t('squad.sortBy')}
              value={filters.sort}
              onChange={(sort) => setFilters({ ...filters, sort })}
              options={SORTS.map((value) => ({ value, label: t(`transfers.sorts.${value}`) }))}
            />
          </div>
          <CheckRow checked={filters.affordable} onChange={(affordable) => setFilters({ ...filters, affordable })} testId="only-affordable">
            {t('transfers.affordable', { budget: formatMoney(t, budget), wage: formatMoney(t, Math.max(0, wageRoom)) })}
          </CheckRow>
          <Button variant="primary" block className="h-12" onClick={() => setOpen(false)}>
            {t('common.apply')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

interface OfferCardProps {
  offer: OfferView;
  incoming: boolean;
  onContract: (offer: OfferView) => void;
  onTerms: (offer: OfferView) => void;
  /** Sağlık raporu kararı (D10.2); sonucu ekranın bildirim satırına yazılır. */
  onMedical?: (offer: OfferView, choice: number) => void;
}

/** Sağlık raporu kararları (motordaki `MED_CHOICE` ile aynı) ve bulgu bitleri (`MED_FLAG`). */
const MED_SIGN = 0;
const MED_RESTRUCTURE = 1;
const MED_WITHDRAW = 2;
const MED_FLAG_KEYS: readonly (readonly [number, string])[] = [[1, 'injured'], [2, 'recent'], [4, 'prone'], [8, 'wear']];

function OfferCard({ offer, incoming, onContract, onTerms, onMedical }: OfferCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cmd = useGame((s) => s.cmd);
  const open = offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed';
  const negotiable = offer.kind === 'transfer' || offer.kind === 'loan';
  const medical = (choice: number) => onMedical?.(offer, choice);
  return (
    <div className={`rounded-xl border border-line bg-surface p-3 ${open ? '' : 'opacity-60'}`} data-testid={incoming ? 'incoming-offer' : 'outgoing-offer'}>
      <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left" onClick={() => navigate(`/game/player/${offer.player}`)}>
        <OvrBadge value={offer.ovr} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{offer.playerName}</span>
          <span className="flex items-center gap-1.5 text-[12px] text-muted">
            {offer.club ? (
              <>
                <ClubBadge club={offer.club} size={16} />
                <span className="truncate">{offer.club.name}</span>
              </>
            ) : (
              <span>{t('player.freeAgent')}</span>
            )}
            <span className="shrink-0">· {formatShortDate(t, offer.date)}</span>
          </span>
        </span>
        <Chip tone={STATUS_TONE[offer.status]}>{t(`offerStatus.${incoming ? 'in' : 'out'}.${offer.status}`)}</Chip>
      </button>
      <p className="mt-1 text-[14px]">
        <span className="text-muted">{t(`offerKind.${offer.kind}`)} · </span>
        {negotiable ? <DealLine terms={offer.terms} kind={offer.kind} /> : t('transfers.noFee')}
      </p>
      {offer.status === 'countered' && offer.counter && (
        <p className="mt-0.5 text-[14px] text-warn" data-testid="offer-counter">
          {t('transfers.counterLabel')} <DealLine terms={offer.counter} kind={offer.kind} />
        </p>
      )}
      <p className="mt-0.5 text-[12px] text-muted">{t('transfers.valueLine', { value: formatMoney(t, offer.value) })}</p>
      {!incoming && offer.ask !== null && (
        <div className="mt-0.5 text-[12px] leading-snug" data-testid="offer-ask">
          <p>{t('transfers.askLine', { fee: formatMoney(t, offer.ask) })}</p>
          {offer.why.length > 0 && (
            <p className="text-muted" data-testid="offer-why">
              {t('transfers.whyLabel')} {offer.why.slice(0, 3).map((key) => t(`player.askPart.${key}`)).join(' · ')}
            </p>
          )}
        </div>
      )}
      {incoming && open && offer.cover && (
        <div className="mt-2 rounded-lg bg-surface-2 p-2 text-[12px] leading-snug" data-testid="offer-cover">
          <p className={`text-[13px] font-semibold ${['text-accent', 'text-warn', 'text-danger'][offer.cover.level] ?? ''}`}>
            {t('cover.title')} {t(`cover.level.${offer.cover.level}`)}
          </p>
          <p>
            {!offer.cover.starter
              ? t('cover.notStarter')
              : offer.cover.cover
                ? t('cover.starter', { ovr: offer.cover.ovr, name: offer.cover.cover.name, coverOvr: offer.cover.cover.ovr, loss: offer.cover.loss })
                : t('cover.noCover', { ovr: offer.cover.ovr })}
          </p>
          <p className="text-muted">
            {offer.cover.daysLeft < 0 ? t('cover.closed') : t('cover.days', { days: offer.cover.daysLeft })}{' '}
            {offer.cover.starter && t(offer.cover.free + offer.cover.listed > 0 ? 'cover.market' : 'cover.noMarket', { free: offer.cover.free, listed: offer.cover.listed })}
            {offer.cover.thin && ` ${t('cover.thin')}`}
          </p>
        </div>
      )}
      {open && offer.medical && offer.medical.result > 0 && !offer.report && (
        <p className={`mt-1 text-[12px] ${offer.medical.passes ? 'text-warn' : 'text-danger'}`} data-testid="offer-medical">
          {t(`transfers.medical.${incoming ? 'in' : 'out'}.${offer.medical.result === 2 ? 'fail' : offer.medical.passes ? 'doubt' : 'noTime'}`)}
        </p>
      )}
      {!incoming && offer.status === 'agreed' && offer.report && (
        <div className="mt-2 rounded-lg bg-surface-2 p-2 text-[12px] leading-snug" data-testid="offer-medical-report">
          <p className={`text-[13px] font-semibold ${offer.report.finding >= 3 ? 'text-danger' : 'text-warn'}`}>
            {t('medicalReport.title')} {t(`medicalReport.finding.${offer.report.finding}`)}
          </p>
          {MED_FLAG_KEYS.filter(([bit]) => (offer.report!.flags & bit) !== 0).map(([bit, key]) => (
            <p key={bit}>{t(`medicalReport.flag.${key}`)}</p>
          ))}
          <p className="text-muted">{t('medicalReport.noMoney')}</p>
          <div className="mt-2 flex flex-col gap-2">
            <Button variant="primary" block onClick={() => medical(MED_SIGN)} data-testid="medical-sign">
              {t('medicalReport.sign')}
            </Button>
            {negotiable && offer.terms.fee > 0 && !offer.report.restructured && (
              <Button block onClick={() => medical(MED_RESTRUCTURE)} data-testid="medical-restructure">
                {t('medicalReport.restructure', { share: offer.report.share })}
              </Button>
            )}
            {offer.report.restructured && <p className="text-muted">{t('medicalReport.restructureTried')}</p>}
            <Button block onClick={() => medical(MED_WITHDRAW)} data-testid="medical-withdraw">
              {t('medicalReport.withdraw')}
            </Button>
          </div>
        </div>
      )}
      {!incoming && open && offer.rivals.length > 0 && (
        <p className="mt-0.5 text-[12px] text-warn" data-testid="offer-rivals">
          {t('transfers.rivals', { clubs: offer.rivals.map((club) => club.name).join(', ') })}
        </p>
      )}
      {!incoming && open && offer.goal >= 0 && (
        <p className="mt-0.5 text-[12px] text-muted" data-testid="offer-goal">
          {t('contract.goal.label')}: {t(`contract.goal.${offer.goal}`)}
        </p>
      )}
      {offer.talks && offer.status === 'agreed' && (
        <p className="mt-0.5 text-[12px] text-muted">
          {t('contract.asks')} <TermsLine terms={offer.talks.ask} /> · {t('contract.patience', { count: offer.talks.patience })}
        </p>
      )}
      {open && !(!incoming && offer.report) && (
        <div className="mt-2 flex gap-2">
          {incoming ? (
            <>
              <Button variant="primary" block onClick={() => void cmd('respondOffer', { offerId: offer.id, accept: true })} data-testid="offer-accept">
                {t('transfers.accept')}
              </Button>
              <Button block onClick={() => onTerms(offer)} data-testid="offer-counter-open">
                {t('transfers.counter')}
              </Button>
              <Button block onClick={() => void cmd('respondOffer', { offerId: offer.id, accept: false })} data-testid="offer-reject">
                {t('transfers.reject')}
              </Button>
            </>
          ) : (
            <>
              {offer.status === 'countered' && (
                <Button variant="primary" block onClick={() => void cmd('acceptCounter', { offerId: offer.id })} data-testid="counter-accept">
                  {t('transfers.accept')}
                </Button>
              )}
              {negotiable && offer.status !== 'agreed' && (
                <Button block onClick={() => onTerms(offer)} data-testid="offer-revise">
                  {t('transfers.revise')}
                </Button>
              )}
              {offer.status === 'agreed' && (
                <Button variant="primary" block onClick={() => onContract(offer)} data-testid="offer-contract">
                  {t('transfers.offerContract')}
                </Button>
              )}
              <Button block onClick={() => void cmd('withdrawOffer', { offerId: offer.id })} data-testid="offer-withdraw">
                {t('transfers.withdraw')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Offers() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('offers');
  const cmd = useGame((s) => s.cmd);
  const [contract, setContract] = useState<OfferView | null>(null);
  const [terms, setTerms] = useState<{ offer: OfferView; incoming: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const target = useQuery('player', { id: contract?.player ?? 0 }, contract !== null);
  const medicalDecision = async (offer: OfferView, choice: number) => {
    const result = await cmd('medicalDecision', { offerId: offer.id, choice });
    if (result === undefined) return;
    setNotice(result === 'signed' || result === 'restructured' ? t('transfers.signed', { name: offer.playerName }) : t(`medicalReport.result.${result}`, { name: offer.playerName }));
  };

  if (!view) return <Loading />;

  const onTerms = async (next: DealTerms) => {
    if (!terms) return;
    const { offer, incoming } = terms;
    if (incoming) {
      const result = await cmd('counterOffer', { offerId: offer.id, terms: next });
      if (result === undefined) return;
      setNotice(t(`transfers.counterResult.${result}`, { name: offer.playerName }));
    } else if ((await cmd('reviseOffer', { offerId: offer.id, terms: next })) === undefined) return;
    setTerms(null);
  };

  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ['transferBudget', formatMoney(t, view.transferBudget)],
            ['wageRoom', formatMoney(t, view.wageBudget - view.wageBill)],
            ['window', t(`window.${view.window}`)],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-line bg-surface px-1 py-2">
            <p className="truncate text-[14px] font-semibold tabular-nums">{value}</p>
            <p className="truncate text-[11px] text-muted">{t(`transfers.${key}`)}</p>
          </div>
        ))}
      </div>
      {notice !== null && (
        <p role="status" className="rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-sm" data-testid="transfer-notice">
          {notice}
        </p>
      )}
      {view.planned.length > 0 && (
        <section data-testid="planned-moves">
          <SectionTitle>{t('transfers.planned.title')}</SectionTitle>
          <p className="mb-2 text-[12px] leading-snug text-muted">{t('transfers.planned.hint')}</p>
          <ul className="flex flex-col gap-2">
            {view.planned.map((m) => (
              <li key={m.id} className="rounded-xl border border-line bg-surface p-3" data-testid="planned-move">
                <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left" onClick={() => navigate(`/game/player/${m.player}`)}>
                  <OvrBadge value={m.ovr} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{m.name}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {m.from ? m.from.name : t('transfers.planned.free')} → {m.to.name}
                      {m.side !== 0 && <span className="text-accent"> · {t(`transfers.planned.side.${m.side}`)}</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[13px] tabular-nums">
                    {m.fee === null ? t('transfers.planned.feeLater') : m.kind === 'loan' ? t('transfers.planned.loan') : formatMoney(t, m.fee)}
                    {m.est && <span className="block text-[11px] text-warn" data-testid="planned-est">{t('transfers.planned.est')}</span>}
                  </span>
                </button>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-[12px]">
                  <div>
                    <dt className="text-muted">{t('transfers.planned.agreed')}</dt>
                    <dd data-testid="planned-agreed">{t('date.short', { day: m.agreed.day, month: t(`date.months.${m.agreed.month - 1}`) })}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t('transfers.planned.join')}</dt>
                    <dd data-testid="planned-join">{t('date.medium', { day: m.join.day, month: t(`date.months.${m.join.month - 1}`), year: m.join.year })}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t('transfers.planned.eligible')}</dt>
                    <dd className={m.eligibleLater ? 'text-warn' : ''} data-testid="planned-eligible">
                      {t('date.short', { day: m.eligible.day, month: t(`date.months.${m.eligible.month - 1}`) })}
                    </dd>
                  </div>
                </dl>
                {m.origin === 1 && <p className="mt-1 text-[11px] text-muted">{t('transfers.planned.real')}</p>}
                {m.cancellable && (
                  <Button block className="mt-2" onClick={() => void cmd('cancelMove', { moveId: m.id })} data-testid="planned-cancel">
                    {t('transfers.planned.cancel')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <SectionTitle>{t('transfers.incoming')}</SectionTitle>
        {view.incoming.length === 0 ? (
          <p className="text-sm text-muted">{t('transfers.noIncoming')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {view.incoming.map((offer) => (
              <OfferCard key={offer.id} offer={offer} incoming onContract={setContract} onTerms={(o) => setTerms({ offer: o, incoming: true })} />
            ))}
          </div>
        )}
      </section>
      <section>
        <SectionTitle>{t('transfers.outgoing')}</SectionTitle>
        {view.outgoing.length === 0 ? (
          <p className="text-sm text-muted">{t('transfers.noOutgoing')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {view.outgoing.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                incoming={false}
                onContract={setContract}
                onTerms={(o) => setTerms({ offer: o, incoming: false })}
                onMedical={(o, choice) => void medicalDecision(o, choice)}
              />
            ))}
          </div>
        )}
      </section>
      <section>
        <SectionTitle>{t('transfers.loans', { count: view.loansIn, max: view.maxLoansIn })}</SectionTitle>
        {view.loanedOut.length === 0 ? (
          <p className="text-sm text-muted">{t('transfers.noLoanedOut')}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line" data-testid="loaned-out">
            {view.loanedOut.map((p) => (
              <li key={p.id}>
                <button type="button" className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2" onClick={() => navigate(`/game/player/${p.id}`)}>
                  <OvrBadge value={p.ovr} />
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    {joinName(p.first, p.last)}
                  </span>
                  {p.club && (
                    <span className="flex min-w-0 shrink items-center gap-1.5 text-[12px] text-muted">
                      <ClubBadge club={p.club} size={16} />
                      <span className="truncate">{p.club.name}</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Sheet open={contract !== null} title={contract ? t('transfers.contractFor', { name: contract.playerName }) : ''} onClose={() => setContract(null)}>
        {contract && target?.market ? (
          <ContractForm
            key={contract.id}
            initial={contract.talks?.ask ?? target.market.ask}
            demand={target.market.wageDemand}
            low={contract.talks ? undefined : target.market.wageLow}
            byRole={contract.talks ? undefined : target.market.byRole}
            value={target.value}
            submitLabel={t('contract.propose')}
            onSubmit={(next) => cmd('proposeContract', { offerId: contract.id, terms: next }, { quiet: true })}
            onAccepted={() => {
              setNotice(t(contract.kind === 'pre' ? 'transfers.preSigned' : 'transfers.signed', { name: contract.playerName }));
              setContract(null);
            }}
            onWalkedAway={() => setContract(null)}
            cost={{ player: contract.player, offer: contract.id }}
          />
        ) : (
          <Loading />
        )}
      </Sheet>
      <Sheet open={terms !== null} title={terms ? t(terms.incoming ? 'transfers.counterFor' : 'transfers.reviseFor', { name: terms.offer.playerName }) : ''} onClose={() => setTerms(null)}>
        {terms && (
          <DealForm
            key={terms.offer.id}
            kind={terms.offer.kind === 'loan' ? 'loan' : 'transfer'}
            initial={terms.incoming ? terms.offer.terms : (terms.offer.counter ?? terms.offer.terms)}
            value={terms.offer.value}
            submitLabel={t(terms.incoming ? 'transfers.sendCounter' : 'player.sendOffer')}
            onSubmit={(next) => void onTerms(next)}
            footer={
              !terms.incoming && terms.offer.kind === 'transfer'
                ? (next, setBlocked) => <TransferDesk player={terms.offer.player} terms={next} offer={terms.offer.id} onBlocked={setBlocked} />
                : undefined
            }
          />
        )}
      </Sheet>
    </div>
  );
}

function Shortlist() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('offers');
  const catalog = useQuery('catalog');
  const [columns, setColumns] = useState<ColumnSet>('general');
  if (!view || !catalog) return <Loading />;
  return (
    <>
      <div className="px-3 pt-3 pb-2">
        <Segment
          label={t('squad.columns')}
          value={columns}
          onChange={setColumns}
          options={COLUMN_SETS.map((value) => ({ value, label: t(`squad.columnSet.${value}`) }))}
        />
      </div>
      <PlayerList
        rows={view.shortlist}
        catalog={catalog}
        columns={columns}
        showClub
        empty={t('transfers.noShortlist')}
        onSelect={(row) => navigate(`/game/player/${row.id}`)}
      />
    </>
  );
}

function History() {
  const { t } = useTranslation();
  const view = useQuery('offers');
  if (!view) return <Loading />;
  if (view.history.length === 0) return <p className="px-4 py-8 text-center text-muted">{t('transfers.noHistory')}</p>;
  return (
    <ul className="divide-y divide-line" data-testid="transfer-history">
      {view.history.map((record, i) => (
        <li key={i} className="flex min-h-13 items-center gap-2 px-3 py-1.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px]">{record.name}</span>
            <span className="block truncate text-[12px] text-muted">
              {t('transfers.route', { from: record.from?.short ?? t('transfers.nowhere'), to: record.to?.short ?? t('transfers.nowhere') })}
              {' · '}
              {formatShortDate(t, record.date)}
            </span>
          </span>
          <span className="shrink-0 text-[13px] tabular-nums">{record.fee > 0 ? formatMoney(t, record.fee) : t(`transferKind.${record.kind}`)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Takip listesi ve sezonun gerçekleşen işlemleri. */
function Lists() {
  const { t } = useTranslation();
  const [part, setPart] = useState<'shortlist' | 'history'>('shortlist');
  return (
    <>
      <div className="px-3 pt-3 pb-1">
        <Segment
          label={t('transfers.tab.lists')}
          value={part}
          onChange={setPart}
          testId="lists-part"
          options={[
            { value: 'shortlist', label: t('transfers.shortlist') },
            { value: 'history', label: t('transfers.history') },
          ]}
        />
      </div>
      {part === 'shortlist' ? <Shortlist /> : <History />}
    </>
  );
}

/** Transfer sekmesi: oyuncu arama, teklifler, kısa liste ve sezonun işlemleri. */
export function Transfers() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'search';
  const offers = useQuery('offers');
  const waiting = offers ? offers.incoming.filter((o) => o.status === 'pending').length + offers.outgoing.filter((o) => o.status === 'countered' || o.status === 'agreed').length : 0;

  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.transfers')}
        value={tab}
        onChange={(value) => setParams(value === 'search' ? {} : { tab: value }, { replace: true })}
        options={TABS.map((value) => ({ value, label: t(`transfers.tab.${value}`), badge: value === 'offers' ? waiting : undefined }))}
      />
      {tab === 'search' && <Search />}
      {tab === 'offers' && <Offers />}
      {tab === 'scout' && <Scouting />}
      {tab === 'lists' && <Lists />}
    </div>
  );
}
