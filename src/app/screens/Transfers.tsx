import { useState } from 'react';
import { Scouting } from './Scouting';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { DealTerms, OfferView, SearchArgs } from '../../engine';
import { formatMoney, formatNumber, formatShortDate } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { useKept } from '../store/kept';
import { Chip, ClubBadge, OvrBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { ContractForm, TermsLine } from '../ui/ContractForm';
import { DealForm, DealLine } from '../ui/DealForm';
import { CounterForm, OfferDecision, type DecisionResult } from '../ui/OfferDecision';
import { TransferDesk } from '../ui/TransferDesk';
import { CloseIcon } from '../ui/icons';
import { COLUMN_SETS, PlayerList, type ColumnSet } from '../ui/PlayerList';
import { FilterStrip } from '../ui/FilterStrip';
import { ANY_POSITION, PlayableMore, PositionFilter, positionText, type PositionPick } from '../ui/PositionFilter';
import { joinName } from '../ui/ShortName';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';

type Tab = 'search' | 'scout' | 'offers' | 'lists';
const TABS: readonly Tab[] = ['search', 'scout', 'offers', 'lists'];

const SCOPES = ['all', 'listed', 'free'] as const;
const ORIGINS = ['all', 'home', 'foreign'] as const;
const SORTS = ['ovr', 'pot', 'value', 'age'] as const;
const AGES = [0, 21, 24, 28, 32] as const;
const OVRS = [0, 60, 70, 80, 85] as const;

const inputClass =
  'h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none';

const STATUS_TONE = { pending: 'muted', countered: 'warn', agreed: 'good', rejected: 'danger', done: 'good', withdrawn: 'muted' } as const;

interface SearchFilters {
  scope: string;
  origin: string;
  sort: string;
  pos: PositionPick;
  maxAge: number;
  minOvr: number;
  affordable: boolean;
}

const NO_FILTERS: SearchFilters = { scope: 'all', origin: 'all', sort: 'ovr', pos: ANY_POSITION, maxAge: 0, minOvr: 0, affordable: false };

/** Mali cezayla gelen transfer yasağı: neyin kapalı olduğu. */
function BanNote({ flush = false }: { flush?: boolean }) {
  const { t } = useTranslation();
  return <p className={`rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-[13px] leading-snug text-danger ${flush ? '' : 'mx-3 mt-2'}`} data-testid="transfer-ban">{t('finance.penalty.ban')}</p>;
}

/** Oyuncu araması. Metin, süzgeçler, sıralama ve sütun seti kariyer oturumu boyunca durur (`store/kept.ts`). */
function Search() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  const [text, setText] = useKept('search/text', '');
  const [filters, setFilters] = useKept('search/filters', NO_FILTERS);
  const [columns, setColumns] = useKept<ColumnSet>('search/columns', 'general');
  const [open, setOpen] = useState(false);
  const money = useQuery('offers');
  const budget = money?.transferBudget ?? 0;
  const wageRoom = money ? money.wageBudget - money.wageBill : 0;

  const args: SearchArgs = { scope: filters.scope, sort: filters.sort, limit: 60 };
  if (text.trim().length >= 2) args.text = text.trim();
  if (filters.pos.positions.length > 0) {
    args.positions = [...filters.pos.positions];
    if (filters.pos.playable) args.playable = true;
  }
  if (filters.maxAge > 0) args.maxAge = filters.maxAge;
  if (filters.minOvr > 0) args.minOvr = filters.minOvr;
  if (filters.affordable) args.affordable = true;
  if (filters.origin !== 'all') args.origin = filters.origin;
  const result = useQuery('search', args);
  // Liste sonuna kadar göründüyse aynı mevkide oynayabilen kaç oyuncu daha olduğu da sorulur (liste sonundaki düğme).
  const allShown = result !== undefined && result.total <= result.rows.length;
  const wider = useQuery('search', { ...args, playable: true, limit: 1 }, allShown && args.positions !== undefined && args.playable !== true);
  // Süzgeç ekrandan çıkınca da durduğundan kaç ölçütün açık olduğu düğmede yazar.
  const active = [
    filters.scope !== 'all', filters.origin !== 'all', filters.sort !== 'ovr', filters.pos.positions.length > 0, filters.maxAge > 0, filters.minOvr > 0, filters.affordable,
  ].filter(Boolean).length;

  // Şerit süzgeç sayfasındaki ölçütleri yazar; uzayabilen mevki listesi sondadır, kesilirse yalnız o kesilir. "Bütçeme uyan" tek başınaysa kendi düğmesinde zaten görünür: şerit açılmaz.
  const parts = [
    filters.scope !== 'all' && t(`transfers.scopes.${filters.scope}`),
    filters.origin !== 'all' && t(`transfers.origins.${filters.origin}`),
    filters.maxAge > 0 && `${t('transfers.sorts.age')} ≤${filters.maxAge}`,
    filters.minOvr > 0 && `${t('transfers.sorts.ovr')} ${filters.minOvr}+`,
    filters.sort !== 'ovr' && t('posFilter.sortOf', { sort: t(`transfers.sorts.${filters.sort}`) }),
    catalog && positionText(t, catalog, filters.pos),
  ].filter((part) => typeof part === 'string');
  if (parts.length > 0 && filters.affordable) parts.unshift(t('transfers.affordableChip'));

  // Kapalı başlar: bütçeye uyanlar süzülünce liste yaşlı oyunculara kayıyor.
  const chip = (
    <button
      type="button"
      aria-pressed={filters.affordable}
      onClick={() => setFilters({ ...filters, affordable: !filters.affordable })}
      className={`min-h-11 shrink-0 rounded-full border px-4 text-[13px] ${filters.affordable ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-surface-2 text-ink active:bg-line'}`}
      data-testid="chip-affordable"
    >
      {t('transfers.affordableChip')}
    </button>
  );

  return (
    <>
      <div className="flex gap-2 px-3 pt-3">
        <div className="relative min-w-0 flex-1">
          <input
            className={`${inputClass} ${text !== '' ? 'pr-11' : ''}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('transfers.searchPlaceholder')}
            aria-label={t('transfers.searchPlaceholder')}
            enterKeyHint="search"
            autoComplete="off"
            data-testid="search-text"
          />
          {text !== '' && (
            <button
              type="button"
              aria-label={t('transfers.clearSearch')}
              onClick={() => setText('')}
              className="absolute inset-y-0 right-0 flex size-11 items-center justify-center text-muted"
              data-testid="search-clear"
            >
              <CloseIcon />
            </button>
          )}
        </div>
        <Button className={`shrink-0 px-3 ${active > 0 ? 'border-accent text-accent' : ''}`} onClick={() => setOpen(true)} data-testid="search-filter">
          {active > 0 ? t('common.filterCount', { count: active }) : t('common.filter')}
        </Button>
      </div>
      {money?.banned && <BanNote />}
      <FilterStrip parts={parts} onOpen={() => setOpen(true)} onClear={() => setFilters(NO_FILTERS)} />
      <div className="px-3 pt-2">
        <Segment
          label={t('squad.columns')}
          value={columns}
          onChange={setColumns}
          options={COLUMN_SETS.map((value) => ({ value, label: t(`squad.columnSet.${value}`) }))}
        />
      </div>
      {!result || !catalog ? (
        <>
          <div className="flex justify-end px-3 py-1">{chip}</div>
          <Loading />
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 px-3 py-1">
            <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted" data-testid="search-count">
              {t('transfers.foundShort', { count: result.total, total: formatNumber(result.total), shown: result.rows.length })}
              {!result.windowOpen && ` · ${t('transfers.windowClosedShort')}`}
            </p>
            {chip}
          </div>
          <PlayerList
            rows={result.rows}
            catalog={catalog}
            columns={columns}
            showClub
            empty={t('transfers.noResults')}
            onSelect={(row) => navigate(`/game/player/${row.id}`)}
          />
          {wider && <PlayableMore count={wider.total - result.total} pick={filters.pos} onChange={(pos) => setFilters({ ...filters, pos })} />}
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
          {catalog && <PositionFilter catalog={catalog} value={filters.pos} onChange={(pos) => setFilters({ ...filters, pos })} />}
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
          <div className="flex gap-2">
            <Button className="h-12 shrink-0 text-[15px]" disabled={active === 0} onClick={() => setFilters(NO_FILTERS)} data-testid="filter-clear">
              {t('common.clearFilter')}
            </Button>
            <Button variant="primary" block className="h-12" onClick={() => setOpen(false)}>
              {t('common.apply')}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

interface OfferCardProps {
  offer: OfferView;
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

/** Adım şeridi: hangi aşamadayız (0 bonservis, 1 sözleşme, 2 imza). Serbest oyuncuda ve ön anlaşmada bonservis adımı yoktur. */
function OfferSteps({ offer }: { offer: OfferView }) {
  const { t } = useTranslation();
  const now = offer.status !== 'agreed' ? 0 : offer.report ? 2 : 1;
  const steps = (['fee', 'contract', 'sign'] as const).map((key, i) => ({ key, i })).filter(({ i }) => i > 0 || (offer.kind === 'transfer' && offer.club !== null));
  return (
    <ol className="mt-1.5 flex gap-1" aria-label={t('transfers.step.label')} data-testid="offer-steps">
      {steps.map(({ key, i }) => (
        <li key={key} className="min-w-0 flex-1" aria-current={i === now ? 'step' : undefined}>
          <span className={`block h-1 rounded-full ${i <= now ? 'bg-accent' : 'bg-line'}`} aria-hidden="true" />
          <span className={`mt-0.5 block truncate text-center text-[12px] ${i === now ? 'font-semibold text-ink' : 'text-muted'}`}>{t(`transfers.step.${key}`)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Kartta tek cümle: şimdi ne olacak. Satıcı bekleyen teklifi ertesi gün yanıtlar (motor `resolveOffers`). */
function NextLine({ offer, incoming }: { offer: OfferView; incoming: boolean }) {
  const { t } = useTranslation();
  const key = incoming ? 'incoming' : offer.status === 'agreed' && offer.report ? 'report' : offer.status;
  return (
    <p className={`mt-1 text-[13px] ${key === 'pending' ? 'text-muted' : 'font-medium text-warn'}`} data-testid="offer-next">
      {t(`transfers.next.${key}`)}
    </p>
  );
}

const isOpen = (offer: OfferView) => offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed';

/** Oyuncumuza gelen teklif: yanıt bekliyorsa karar bileşeni, kapandıysa tek satırlık sonuç. */
function IncomingCard({ offer, onCounter, onResult }: { offer: OfferView; onCounter: (offer: OfferView) => void; onResult: (result: DecisionResult) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (offer.status === 'pending') {
    return (
      <div className="rounded-xl border border-line bg-surface p-3" data-testid="incoming-offer">
        <OfferDecision key={offer.rounds} offer={offer} onCounter={() => onCounter(offer)} onResult={onResult} />
        <NextLine offer={offer} incoming />
      </div>
    );
  }
  return (
    <button
      type="button"
      className="flex min-h-14 w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left opacity-60"
      onClick={() => navigate(`/game/player/${offer.player}`)}
      data-testid="incoming-offer"
    >
      <OvrBadge value={offer.ovr} hi={offer.ovrHi} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{offer.playerName}</span>
        <span className="block text-[12px] leading-snug text-muted">
          {offer.club?.name} · {offer.kind === 'loan' ? t('offerKind.loan') : formatMoney(t, offer.total)} · {formatShortDate(t, offer.date)}
        </span>
      </span>
      <Chip tone={STATUS_TONE[offer.status]}>{t(`offerStatus.in.${offer.status}`)}</Chip>
    </button>
  );
}

/** Bizim yaptığımız teklif. */
function OfferCard({ offer, onContract, onTerms, onMedical }: OfferCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cmd = useGame((s) => s.cmd);
  const open = isOpen(offer);
  const negotiable = offer.kind === 'transfer' || offer.kind === 'loan';
  const medical = (choice: number) => onMedical?.(offer, choice);
  return (
    <div className={`rounded-xl border border-line bg-surface p-3 ${open ? '' : 'opacity-60'}`} data-testid="outgoing-offer">
      <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left" onClick={() => navigate(`/game/player/${offer.player}`)}>
        <OvrBadge value={offer.ovr} hi={offer.ovrHi} />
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
        <Chip tone={STATUS_TONE[offer.status]}>{t(`offerStatus.${offer.club || offer.status !== 'agreed' ? 'out' : 'in'}.${offer.status}`)}</Chip>
      </button>
      {open && offer.kind !== 'loan' && <OfferSteps offer={offer} />}
      {open && <NextLine offer={offer} incoming={false} />}
      <p className="mt-1 text-[14px]">
        {offer.club && <span className="text-muted">{t(`offerKind.${offer.kind}`)} · </span>}
        {negotiable && offer.club ? <DealLine terms={offer.terms} kind={offer.kind} /> : t('transfers.noFee')}
      </p>
      {offer.status === 'countered' && offer.counter && (
        <p className="mt-0.5 text-[14px] text-warn" data-testid="offer-counter">
          {t('transfers.counterLabel')} <DealLine terms={offer.counter} kind={offer.kind} />
        </p>
      )}
      <p className="mt-0.5 text-[12px] text-muted">{t('transfers.valueLine', { value: formatMoney(t, offer.value) })}</p>
      {offer.ask !== null && (
        <div className="mt-0.5 text-[12px] leading-snug" data-testid="offer-ask">
          <p>{t('transfers.askLine', { fee: formatMoney(t, offer.ask) })}</p>
          {offer.why.length > 0 && (
            <p className="text-muted" data-testid="offer-why">
              {t('transfers.whyLabel')} {offer.why.slice(0, 3).map((key) => t(`player.askPart.${key}`)).join(' · ')}
            </p>
          )}
        </div>
      )}
      {offer.kind === 'loan' && offer.why.length > 0 && (
        <p className="mt-0.5 text-[12px] leading-snug text-muted" data-testid="offer-why">
          {t('transfers.whyLabel')} {offer.why.map((key) => t(`player.askPart.${key}`)).join(' · ')}
        </p>
      )}
      {open && offer.medical && offer.medical.result > 0 && !offer.report && (
        <p className={`mt-1 text-[12px] ${offer.medical.passes ? 'text-warn' : 'text-danger'}`} data-testid="offer-medical">
          {t(`transfers.medical.out.${offer.medical.result === 2 ? 'fail' : offer.medical.passes ? 'doubt' : 'noTime'}`)}
        </p>
      )}
      {offer.status === 'agreed' && offer.report && (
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
      {open && offer.rivals.length > 0 && (
        <p className="mt-0.5 text-[12px] text-warn" data-testid="offer-rivals">
          {t('transfers.rivals', { clubs: offer.rivals.map((club) => club.name).join(', ') })}
        </p>
      )}
      {open && offer.goal >= 0 && (
        <p className="mt-0.5 text-[12px] text-muted" data-testid="offer-goal">
          {t('contract.goal.label')}: {t(`contract.goal.${offer.goal}`)}
        </p>
      )}
      {offer.talks && offer.status === 'agreed' && (
        <p className="mt-0.5 text-[12px] text-muted">
          {t('contract.asks')} <TermsLine terms={offer.talks.ask} /> · {t('contract.patience', { count: offer.talks.patience })}
        </p>
      )}
      {open && !offer.report && (
        <div className="mt-2 flex gap-2">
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
  const [terms, setTerms] = useState<OfferView | null>(null);
  const [counter, setCounter] = useState<OfferView | null>(null);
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
    if ((await cmd('reviseOffer', { offerId: terms.id, terms: next })) === undefined) return;
    setTerms(null);
  };
  const onDecision = (result: DecisionResult) => {
    setCounter(null);
    setNotice(result.text);
  };

  return (
    <div className="flex flex-col gap-4 p-3">
      {view.banned && <BanNote flush />}
      <div className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ['transferBudget', formatMoney(t, view.transferBudget)],
            ['wageRoom', formatMoney(t, view.wageBudget - view.wageBill)],
            ['window', t(`window.${view.window}`)],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-line bg-surface px-1 py-2">
            <p className="truncate text-[13px] font-semibold tabular-nums">{value}</p>
            <p className="text-[11px] leading-tight text-balance text-muted">{t(`transfers.${key}`)}</p>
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
                  <OvrBadge value={m.ovr} hi={m.ovrHi} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{m.name}</span>
                    <span className="block text-[12px] leading-snug text-muted">
                      {m.from ? m.from.name : t('transfers.planned.free')} → {m.to.name}
                      {m.side !== 0 && <span className="text-accent"> · {t(`transfers.planned.side.${m.side}`)}</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[13px] tabular-nums">
                    {m.fee === null ? t('transfers.planned.feeLater') : m.kind === 'loan' ? t('transfers.planned.loan') : formatMoney(t, m.fee)}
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
              <IncomingCard key={offer.id} offer={offer} onCounter={setCounter} onResult={onDecision} />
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
                onContract={setContract}
                onTerms={setTerms}
                onMedical={(o, choice) => void medicalDecision(o, choice)}
              />
            ))}
          </div>
        )}
      </section>
      <section>
        <SectionTitle>{t('transfers.loans')}</SectionTitle>
        <p className="mb-1.5 text-[12px] text-muted" data-testid="loans-in">{t('transfers.loansIn', { count: view.loansIn, max: view.maxLoansIn })}</p>
        {view.loanedOut.length === 0 ? (
          <p className="text-sm text-muted">{t('transfers.noLoanedOut')}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line" data-testid="loaned-out">
            {view.loanedOut.map((p) => (
              <li key={p.id}>
                <button type="button" className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2" onClick={() => navigate(`/game/player/${p.id}`)}>
                  <OvrBadge value={p.ovr} hi={p.ovrHi} />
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
            initial={target.market.rival?.ask ?? contract.talks?.ask ?? target.market.ask}
            demand={target.market.wageDemand}
            low={contract.talks ? undefined : target.market.wageLow}
            byRole={contract.talks ? undefined : target.market.byRole}
            rival={target.market.rival}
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
      <Sheet open={counter !== null} title={counter ? t('transfers.counterFor', { name: counter.playerName }) : ''} onClose={() => setCounter(null)}>
        {counter && <CounterForm offer={counter} onResult={onDecision} />}
      </Sheet>
      <Sheet open={terms !== null} title={terms ? t('transfers.reviseFor', { name: terms.playerName }) : ''} onClose={() => setTerms(null)}>
        {terms && (
          <DealForm
            key={terms.id}
            kind={terms.kind === 'loan' ? 'loan' : 'transfer'}
            initial={terms.counter ?? terms.terms}
            value={terms.value}
            wage={terms.kind === 'loan' ? terms.wage : undefined}
            submitLabel={t('player.sendOffer')}
            onSubmit={(next) => void onTerms(next)}
            footer={terms.kind === 'transfer' ? (next, setBlocked) => <TransferDesk player={terms.player} terms={next} offer={terms.id} onBlocked={setBlocked} /> : undefined}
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
  const [columns, setColumns] = useKept<ColumnSet>('shortlist/columns', 'general');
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
  const [part, setPart] = useKept<'shortlist' | 'history'>('lists/part', 'shortlist');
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
  const waiting = useGame((s) => s.shell?.decisions ?? 0);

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
