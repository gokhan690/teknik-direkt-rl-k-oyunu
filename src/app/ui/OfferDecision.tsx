import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { OfferView } from '../../engine';
import { formatDate, formatMoney, formatShortDate } from '../i18n/format';
import { gameStore, useGame, useQuery } from '../store';
import { ClubBadge, OvrBadge } from './badges';
import { Button } from './Button';
import { DealForm, DealLine } from './DealForm';
import { Sheet } from './Sheet';
import { Loading } from './SubHeader';

/** Teklif kapandı ya da yükseltildi; `text` kullanıcıya gösterilecek hazır sonuç cümlesi (reddetmede yok). */
export interface DecisionResult {
  closed: boolean;
  text: string | null;
}

const SETTLE_MS = 400;

/** Anlaşma alıcının sağlık kontrolü ya da ödeme gücü yüzünden sonuçsuz kalabilir: gerçek sonuç durumdan okunur. */
async function dealDone(offerId: number): Promise<boolean> {
  const after = await gameStore.getState().fetch('offers');
  return after?.incoming.find((o) => o.id === offerId)?.status !== 'withdrawn';
}

/** Teklifin okunmamış iletilerini okunmuş sayar. Sayfanın ömrüne bağlı değildir: gelen kutusu yüklenmeden kapatılsa da işlenir. */
async function markOfferRead(offerId: number): Promise<void> {
  const { fetch, cmd } = gameStore.getState();
  const items = (await fetch('inbox')) ?? [];
  for (const item of items) {
    if (!item.read && item.ref?.t === 'offer' && item.ref.id === offerId) await cmd('markInboxRead', { id: item.id }, { quiet: true });
  }
}

/** Oyuncu giderse yerine kim oynar: tek cümle. Buradaki güçler 11'deki mevkinin gücüdür (rozetteki genel güç değil). */
function useCoverLine(offer: OfferView): string | null {
  const { t } = useTranslation();
  const catalog = useQuery('catalog');
  const c = offer.cover;
  if (!c || !catalog) return null;
  const pos = t(`posName.${catalog.positions[c.pos]!}`);
  if (!c.starter) return t('cover.notStarter');
  return c.cover ? t('cover.starter', { pos, ovr: c.ovr, name: c.cover.name, coverOvr: c.cover.ovr, loss: c.loss }) : t('cover.noCover', { pos, ovr: c.ovr });
}

function Figure({ label, value, tone = '', testId }: { label: string; value: string; tone?: string; testId?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2 px-1 py-1.5 text-center">
      <p className={`truncate text-[15px] font-semibold tabular-nums ${tone}`} data-testid={testId}>{value}</p>
      <p className="truncate text-[11px] text-muted">{label}</p>
    </div>
  );
}

/**
 * Oyuncumuza gelen teklifin kararı: kim, ne kadar, değerine oranı, yerine kim oynar, sağlık notu ve üç düğme. "Kabul et"
 * ikinci onay ister. Hem "Devam et" durağında açılan karar sayfası hem Transferler ekranındaki teklif kartı bunu çizer.
 */
export function OfferDecision({ offer, onCounter, onResult, onSending, onLeave, settle = false }: {
  offer: OfferView;
  onCounter: () => void;
  onResult: (result: DecisionResult) => void;
  /** Yanıt yolda (true) ya da reddedildi (false): sonuç gelene kadar aynı teklif çizili kalsın diye. */
  onSending?: (sending: boolean) => void;
  /** Oyuncu sayfasına geçerken (açık alt sayfa kapansın diye). */
  onLeave?: () => void;
  /** Bir önceki kararın yerine geldi: düğmeler kısa süre kapalı durur, çift dokunuş bu teklifi de yanıtlamaz. */
  settle?: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cmd = useGame((s) => s.cmd);
  const [confirm, setConfirm] = useState(false);
  const [sending, setBusy] = useState(false);
  const [settling, setSettling] = useState(settle);
  useEffect(() => {
    if (!settling) return;
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settling]);
  const busy = sending || settling;
  const coverLine = useCoverLine(offer);
  const loan = offer.kind === 'loan';
  const pct = offer.value > 0 ? Math.round((offer.total / offer.value) * 100) : 0;
  const plain = !loan && offer.terms.later === 0 && offer.terms.sellOn === 0 && offer.terms.bonus === 0;
  const club = offer.club?.name ?? '';
  const leaves = offer.leaves ? formatDate(t, offer.leaves) : '';

  const respond = async (accept: boolean, keep = false) => {
    setBusy(true);
    onSending?.(true);
    const answer = await cmd('respondOffer', { offerId: offer.id, accept }, { quiet: true });
    if (answer === undefined) {
      setBusy(false);
      setConfirm(false);
      onSending?.(false);
      return;
    }
    if (keep) await cmd('setKeep', { playerId: offer.player, on: true }, { quiet: true });
    const text = keep ? t('decision.kept', { name: offer.playerName }) : accept ? t((await dealDone(offer.id)) ? 'decision.accepted' : 'decision.fellThrough', { name: offer.playerName }) : null;
    setBusy(false);
    onResult({ closed: true, text });
  };

  return (
    <div className="flex flex-col gap-2" data-testid="offer-decision">
      <button
        type="button"
        className="flex min-h-11 w-full items-center gap-2 text-left"
        onClick={() => {
          onLeave?.();
          navigate(`/game/player/${offer.player}`);
        }}
      >
        <OvrBadge value={offer.ovr} hi={offer.ovrHi} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{offer.playerName}</span>
          <span className="flex items-center gap-1.5 text-[12px] text-muted">
            {offer.club && <ClubBadge club={offer.club} size={16} />}
            <span className="truncate" data-testid="decision-club">{club}</span>
            <span className="shrink-0">· {t(`offerKind.${offer.kind}`)} · {formatShortDate(t, offer.date)}</span>
          </span>
        </span>
      </button>
      <div className="grid grid-cols-3 gap-1.5">
        <Figure label={t(loan ? 'decision.loanFee' : 'decision.offer')} value={formatMoney(t, offer.total)} testId="decision-fee" />
        <Figure label={t('decision.value')} value={formatMoney(t, offer.value)} />
        {loan ? (
          <Figure label={t('decision.wageShare')} value={t('decision.percent', { pct: offer.terms.share })} />
        ) : (
          <Figure
            label={t('decision.ratio')}
            value={t('decision.percent', { pct })}
            tone={pct >= 100 ? 'text-tier-3' : pct >= 85 ? 'text-warn' : 'text-danger'}
            testId="decision-ratio"
          />
        )}
      </div>
      {!plain && (
        <p className="text-[13px]">
          <DealLine terms={offer.terms} kind={offer.kind} />
        </p>
      )}
      {offer.leaves && (
        <p className="text-[13px] leading-snug" data-testid="offer-leaves">
          {t('decision.leavesOn', { name: offer.playerName, date: leaves })}
        </p>
      )}
      {offer.sellOnDue.map((due) => (
        <p key={due.club.id} className="text-[13px] leading-snug text-warn" data-testid="offer-sellon-due">
          {t('decision.sellOnDue', { share: due.share, amount: formatMoney(t, due.amount), club: due.club.name })}
        </p>
      ))}
      {offer.sellOnWaived > 0 && (
        <p className="text-[13px] leading-snug text-muted" data-testid="offer-sellon-waived">
          {t('decision.sellOnWaived', { share: offer.sellOnWaived, club })}
        </p>
      )}
      {offer.cover && (
        <div className="rounded-lg bg-surface-2 p-2 text-[12px] leading-snug" data-testid="offer-cover">
          <p className={`text-[13px] font-semibold ${['text-good', 'text-warn', 'text-danger'][offer.cover.level] ?? ''}`}>
            {t('cover.title')} {t(`cover.level.${offer.cover.level}`)}
          </p>
          <p>{coverLine}</p>
          <p className="text-muted">
            {offer.cover.daysLeft < 0 ? t('cover.closed') : t('cover.days', { days: offer.cover.daysLeft })}{' '}
            {offer.cover.starter && t(offer.cover.free + offer.cover.listed > 0 ? 'cover.market' : 'cover.noMarket', { free: offer.cover.free, listed: offer.cover.listed })}
            {offer.cover.thin && ` ${t('cover.thin')}`}
          </p>
        </div>
      )}
      {offer.medical && offer.medical.result > 0 && (
        <p className={`text-[12px] leading-snug ${offer.medical.passes ? 'text-warn' : 'text-danger'}`} data-testid="offer-medical">
          {t(`transfers.medical.in.${offer.medical.result === 2 ? 'fail' : offer.medical.passes ? 'doubt' : 'noTime'}`)}
        </p>
      )}
      {confirm ? (
        <div className="flex flex-col gap-2 rounded-lg border border-warn/60 p-2" role="alert" data-testid="offer-confirm">
          <p className="text-[14px] leading-snug">
            {loan ? (
              <>
                {t('decision.confirmLoan', { name: offer.playerName, club })} <DealLine terms={offer.terms} kind={offer.kind} />
              </>
            ) : (
              t(offer.leaves ? 'decision.confirmTransferLater' : 'decision.confirmTransfer', { name: offer.playerName, club, fee: formatMoney(t, offer.total), date: leaves })
            )}
          </p>
          {coverLine && <p className={`text-[13px] leading-snug ${offer.cover!.level > 0 ? 'text-warn' : 'text-muted'}`}>{coverLine}</p>}
          {/* Onay düğmesi solda: "Kabul et"in yerinde "Vazgeç" durur, çift dokunuş satışa yol açmaz. */}
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1 px-2" disabled={busy} onClick={() => void respond(true)} data-testid="offer-accept-confirm">
              {t('decision.confirmYes')}
            </Button>
            <Button className="flex-1 px-2" disabled={busy} onClick={() => setConfirm(false)} data-testid="offer-accept-cancel">
              {t('decision.back')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button className="flex-1 px-2" disabled={busy} onClick={() => void respond(false)} data-testid="offer-reject">
              {t('transfers.reject')}
            </Button>
            <Button variant="primary" className="flex-1 px-2" disabled={busy} onClick={() => setConfirm(true)} data-testid="offer-accept">
              {t('transfers.accept')}
            </Button>
          </div>
          <Button block disabled={busy} onClick={onCounter} data-testid="offer-counter-open">
            {t('transfers.counter')}
          </Button>
          {!loan && !offer.keep && (
            <Button block disabled={busy} onClick={() => void respond(false, true)} data-testid="offer-reject-keep">
              {t('decision.rejectKeep')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Gelen teklife karşı teklif formu: üstte onların teklifi, bizim isteğimiz ve oyuncunun değeri. */
export function CounterForm({ offer, onResult, onSending }: {
  offer: OfferView;
  onResult: (result: DecisionResult) => void;
  onSending?: (sending: boolean) => void;
}) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const loan = offer.kind === 'loan';
  return (
    <DealForm
      key={`${offer.id}-${offer.rounds}`}
      kind={loan ? 'loan' : 'transfer'}
      initial={offer.terms}
      value={offer.value}
      wage={loan ? offer.wage : undefined}
      theirs
      sellOnCost={loan ? undefined : offer.sellOnTable}
      facts={
        loan
          ? undefined
          : (terms) => [
            { key: 'them', label: t('decision.theyGive'), value: formatMoney(t, offer.total) },
            { key: 'you', label: t('decision.youAsk'), value: formatMoney(t, terms.fee + terms.later) },
            { key: 'value', label: t('decision.value'), value: formatMoney(t, offer.value) },
          ]
      }
      submitLabel={t('transfers.sendCounter')}
      onSubmit={(terms) => {
        onSending?.(true);
        void cmd('counterOffer', { offerId: offer.id, terms }).then(async (result) => {
          if (result === undefined) return onSending?.(false);
          const key = result === 'accepted' && !(await dealDone(offer.id)) ? 'decision.fellThrough' : `transfers.counterResult.${result}`;
          onResult({ closed: result !== 'improved', text: t(key, { name: offer.playerName }) });
        });
      }}
    />
  );
}

/**
 * Bekleyen teklif kararları alt sayfada sırayla: `first` içindekiler önce. Kapatılan ya da ertelenen karar kaybolmaz; gelen
 * kutusunun "Karar bekleyen" bölümünde ve Transferler ekranında durur.
 */
export function DecisionSheet({ first, onClose }: { first: readonly number[]; onClose: () => void }) {
  const { t } = useTranslation();
  const view = useQuery('offers');
  // Yanıtlanan ya da ertelenen teklifler: yeni görünüm gelene kadar aynı teklif bir daha çizilmez.
  const [passed, setPassed] = useState<readonly number[]>([]);
  const [counter, setCounter] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Yanıtı beklenen teklif: liste komutun yanıtından önce tazelenir; tutulmazsa sayfa sonucu göstermeden kapanırdı.
  const [held, setHeld] = useState<OfferView | null>(null);

  const rank = (id: number) => (first.includes(id) ? 0 : 1);
  const waiting = (view?.incoming ?? []).filter((o) => o.status === 'pending' && !passed.includes(o.id)).sort((a, b) => rank(a.id) - rank(b.id));
  const offer = held ?? waiting[0];
  const others = waiting.filter((o) => o.id !== offer?.id).length;
  const loaded = view !== undefined;

  // Sayfada görülen teklifin iletisi okunmuş sayılır (karar verilene kadar "Karar bekleyen" bölümünde kalır).
  const seen = offer?.id;
  const rounds = offer?.rounds;
  useEffect(() => {
    if (seen !== undefined) void markOfferRead(seen);
  }, [seen, rounds]);

  const finished = loaded && !offer && notice === null;
  useEffect(() => {
    if (finished) onClose();
  }, [finished, onClose]);
  if (finished) return null;

  const pass = () => {
    setPassed([...passed, offer!.id]);
    setCounter(false);
    setNotice(null);
  };
  const onResult = (result: DecisionResult) => {
    if (result.closed && offer) setPassed([...passed, offer.id]);
    setHeld(null);
    setCounter(false);
    setNotice(result.text);
  };
  const onSending = (sending: boolean) => setHeld(sending && offer ? offer : null);
  const title = offer ? t(counter ? 'transfers.counterFor' : 'inbox.offerReceived.title', { name: offer.playerName, player: offer.playerName }) : t('decision.waiting');

  return (
    <Sheet open title={title} onClose={onClose}>
      <div className="flex flex-col gap-2" data-testid="decision-sheet">
        {notice !== null && (
          <p role="status" className="rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-sm" data-testid="decision-notice">
            {notice}
          </p>
        )}
        {!loaded && <Loading />}
        {offer &&
          (counter ? (
            <>
              <button type="button" className="-mt-2 min-h-11 self-start text-[14px] text-accent" onClick={() => setCounter(false)} data-testid="decision-counter-back">
                {t('decision.toOffer')}
              </button>
              <CounterForm offer={offer} onResult={onResult} onSending={onSending} />
            </>
          ) : (
            <>
              <OfferDecision key={`${offer.id}-${offer.rounds}`} offer={offer} onCounter={() => setCounter(true)} onResult={onResult} onSending={onSending} onLeave={onClose} settle={passed.length > 0} />
              <Button variant="ghost" block className="text-[14px] text-muted" disabled={held !== null} onClick={pass} data-testid="decision-later">
                {t('decision.later')}
              </Button>
              {others > 0 && <p className="text-center text-[12px] text-muted">{t('decision.more', { count: others })}</p>}
            </>
          ))}
        {loaded && !offer && (
          <Button block className="h-12" onClick={onClose} data-testid="decision-close">
            {t('common.close')}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
