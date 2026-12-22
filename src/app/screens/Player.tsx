import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { cupName, cupShort } from '../i18n/cup';
import { formatDate, formatDisclosed, formatMoney, formatNumber, formatRating } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { AttrBadge, Chip, ClubBadge, OvrBadge, pctClass, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import type { DealTerms, PlayerView } from '../../engine';
import { WageSummary } from '../ui/WageCost';
import { DealForm, type DealKind } from '../ui/DealForm';
import { TransferDesk } from '../ui/TransferDesk';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { joinName } from '../ui/ShortName';
import { RenewSheet } from './Expiring';

type Tab = 'attrs' | 'stats' | 'deal';

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-1">
        <span className="text-[12px] text-muted">{label}</span>
        <span className={`text-[13px] font-semibold tabular-nums ${pctClass(value)}`}>{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full bg-current ${pctClass(value)}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
      <span className="max-w-[60%] shrink-0 text-[13px] text-muted">{label}</span>
      <span className="min-w-0 text-right text-[14px]">{value}</span>
    </div>
  );
}

const LABEL_TONE: Record<string, string> = { disclosed: 'text-good', computed: 'text-good', editor: 'text-warn', cited: 'text-warn', model: 'text-muted', unknown: 'text-muted', derived: 'text-warn' };

/** Alan bazında veri etiketleri (V4 A2): her satır bir alan ve onun beş etiketten biri; değer göstermez. */
function LabelsBlock({ labels, keeper }: { labels: PlayerView['labels']; keeper: boolean }) {
  const { t } = useTranslation();
  const row = (key: string, name: string, label: string, extra?: string) => (
    <div key={key} className="flex min-h-7 items-baseline justify-between gap-2 border-b border-line py-1 last:border-b-0" data-testid={`player-label-${key}`}>
      <span className="min-w-0 truncate text-[13px] text-muted">{name}</span>
      <span className={`shrink-0 text-right text-[13px] ${LABEL_TONE[label] ?? ''}`} data-label={label}>
        {t(`player.data.labels.label.${label}`)}
        {extra && <span className="block text-[11px] text-muted">{extra}</span>}
      </span>
    </div>
  );
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-labels">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.data.labels.title')}</div>
      {labels.pack ? (
        <>
          {labels.fields.map((f) => row(f.field, t(`player.data.labels.field.${f.field}`), f.label))}
          {labels.groups
            .filter((g) => (keeper ? g.group !== 'technical' : g.group !== 'goalkeeping'))
            .map((g) =>
              row(
                g.group,
                t('player.data.labels.group', { group: t(`attrGroup.${g.group}`) }),
                g.label,
                g.counts
                  .filter((c) => c.label !== g.label)
                  .map((c) => t(`player.data.labels.count.${c.label}`, { count: c.count }))
                  .join(' · '),
              ),
            )}
        </>
      ) : (
        <p className="py-1 text-sm text-muted" data-testid="player-labels-generated">{t('player.data.labels.generated')}</p>
      )}
      <p className="pt-1 text-[11px] text-muted">{t('player.data.labels.hint')}</p>
    </div>
  );
}

/** V4.1: değer neden değişti — en çok birkaç etken, işaretli katkısıyla; değer her zaman tahmin etiketlidir. */
function ValueWhyBlock({ why }: { why: PlayerView['valueWhy'] }) {
  const { t } = useTranslation();
  return (
    <div className="border-t border-line py-1.5 text-[13px]" data-testid="player-value-why">
      <div className="text-muted">{t('player.valueWhy.title')}</div>
      {why && (
        <>
          <div className="tabular-nums" data-testid="player-value-why-basis">
            {t(`player.valueWhy.${why.basis}`, { season: seasonLabel(why.fromSeason), from: formatMoney(t, why.from), to: formatMoney(t, why.to) })}
          </div>
          {why.reasons.length === 0 && why.other === 0 ? (
            <div className="text-muted">{t('player.valueWhy.none')}</div>
          ) : (
            <ul>
              {why.reasons.map((r) => (
                <li key={r.key} className="flex min-h-7 items-center justify-between gap-3" data-testid={`player-value-why-${r.key}`}>
                  <span>{t(`player.valueWhy.reason.${r.key}`)}</span>
                  <span className={`tabular-nums ${r.amount > 0 ? 'text-good' : 'text-danger'}`}>{r.amount > 0 ? '+' : ''}{formatMoney(t, r.amount)}</span>
                </li>
              ))}
              {why.other !== 0 && (
                <li className="flex min-h-7 items-center justify-between gap-3 text-muted">
                  <span>{t('player.valueWhy.other')}</span>
                  <span className="tabular-nums">{why.other > 0 ? '+' : ''}{formatMoney(t, why.other)}</span>
                </li>
              )}
            </ul>
          )}
        </>
      )}
      <p className="pt-1 text-[11px] text-muted" data-testid="player-value-estimate">{t('player.valueWhy.estimate')}</p>
    </div>
  );
}

/**
 * Veri kaynağı satırı: adresi varsa bağlantı; yoksa kaynak adı ve tarihi. Adresi paketlenmeyen kaynakta (K1) tür, nötr
 * kayıt kimliği ve parmak izinin başı ayrıca gösterilir (özgün bağlantıyı elinde tutan biri özetiyle eşleştirir).
 */
function SourceNote({ source, date, url, rec, fp, kind, link }: {
  source: string;
  date: string;
  url?: string | null;
  rec?: string;
  fp?: string;
  kind?: string;
  link: string;
}) {
  const { t } = useTranslation();
  const label = t('player.data.source', { source, date });
  return (
    <>
      {url ? (
        <a className={link} href={url} target="_blank" rel="noreferrer">{label}</a>
      ) : (
        label
      )}
      {rec !== undefined && fp !== undefined && (
        <span className="block min-h-11 truncate font-mono text-[11px] leading-[44px] text-muted" data-testid="player-data-record">
          {t('player.data.record', { kind: t(`player.data.kind.${kind ?? 'press'}`), id: rec, fp })}
        </span>
      )}
    </>
  );
}

/** Sezon etiketi: 2027 → "2027/28". */
function seasonLabel(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
}

/** Açıklanan sözleşme: tutarlar açıklandığı para biriminde ve net/brüt etiketiyle; doğrulanmamışsa tahmin olarak. */
function DisclosedDealBlock({ deal, cost }: {
  deal: NonNullable<NonNullable<PlayerView['data']>['deal']>;
  cost: NonNullable<PlayerView['data']>['dealWage'];
}) {
  const { t } = useTranslation();
  const basis = t(deal.net === null ? 'player.data.unstated' : deal.net ? 'player.data.net' : 'player.data.gross');
  const amount = (value: number) => `${formatDisclosed(value, deal.cur)} · ${basis}`;
  const yesNo = (value: boolean) => t(value ? 'player.data.yes' : 'player.data.no');
  return (
    <div className="border-t border-line pt-1" data-testid="player-data-deal">
      <div className="flex items-baseline justify-between gap-2 py-1 text-sm">
        <span className={deal.verified ? '' : 'text-warn'}>{t(deal.verified ? 'player.data.dealVerified' : 'player.data.dealEstimate')}</span>
        <span className="min-w-0 text-right text-[12px] text-muted">
          <SourceNote source={deal.source} date={deal.date} url={deal.url} rec={deal.rec} fp={deal.fp} kind={deal.kind} link="inline-flex min-h-11 items-center underline" />
        </span>
      </div>
      {deal.wage !== null && <Fact label={t(deal.per === 'week' ? 'player.data.wageWeek' : 'player.data.wage')} value={amount(deal.wage)} />}
      {deal.wages.length > 1 && (
        <Fact
          label={t('player.data.wages')}
          value={deal.wages.map((w) => t('player.data.seasonWage', { season: seasonLabel(w.season), wage: formatDisclosed(w.wage, deal.cur) })).join(' · ')}
        />
      )}
      {deal.guaranteed !== null && <Fact label={t('player.data.guaranteed')} value={yesNo(deal.guaranteed)} />}
      {deal.signing !== null && <Fact label={t('player.data.signing')} value={amount(deal.signing)} />}
      {deal.bonus !== null && <Fact label={t('player.data.bonus')} value={amount(deal.bonus)} />}
      {deal.appFee !== null && <Fact label={t('player.data.appFee')} value={amount(deal.appFee)} />}
      {deal.goalBonus !== null && <Fact label={t('player.data.goalBonus')} value={amount(deal.goalBonus)} />}
      {deal.agentPct !== null && <Fact label={t('player.data.agentFee')} value={t('player.data.agentPct', { value: deal.agentPct })} />}
      {deal.fee !== null && <Fact label={t('player.data.fee')} value={formatDisclosed(deal.fee, deal.feeCur ?? deal.cur)} />}
      {deal.until !== null && <Fact label={t('player.data.until')} value={deal.until} />}
      {deal.option !== null && <Fact label={t('player.data.option')} value={t('player.data.optionYears', { count: deal.option })} />}
      {deal.rate !== null && deal.cur !== 'EUR' && (
        <div data-testid="player-data-rate">
          <Fact
            label={t('player.data.rate')}
            value={t(deal.rateDate ? 'player.data.rateValue' : 'player.data.rateUndated', { rate: formatNumber(deal.rate, 4), cur: deal.cur, date: deal.rateDate ?? '' })}
          />
        </div>
      )}
      {cost && cost.inForce && (
        <div data-testid="player-data-cost">
          {cost.disclosed !== null && deal.wages.length > 1 && (
            <Fact label={t('player.data.seasonDisclosed', { season: seasonLabel(cost.season) })} value={amount(cost.disclosed)} />
          )}
          <Fact
            label={t(cost.basis.exactGross ? 'player.data.costApplied' : 'player.data.costEstimate')}
            value={t('player.data.perWeek', { amount: formatMoney(t, cost.weekly) })}
          />
          {cost.applied === false && (
            <Fact label={t('player.data.cost')} value={t(`player.data.costMethod.${deal.costMethod}`, { amount: formatMoney(t, cost.weekly) })} />
          )}
          {cost.applied === false && <p className="py-1 text-[12px] text-muted">{t('player.data.costHint')}</p>}
          {cost.applied === true && !cost.basis.exactGross && <p className="py-1 text-[12px] text-muted">{t('player.data.costHintConverted')}</p>}
          <div data-testid="player-data-basis" data-basis={cost.basis.kind}>
            <Fact label={t('player.data.basisTitle')} value={t(`player.data.basis.${cost.basis.kind}`)} />
          </div>
        </div>
      )}
      {cost && !cost.inForce && <p className="py-1 text-[12px] text-warn" data-testid="player-data-not-in-force">{t('player.data.notInForce')}</p>}
    </div>
  );
}

/** Kaynaklı biyografi: forma no, kulübe katılış, ikinci uyruk, milli takım ve A takım kariyeri (kaynağıyla). */
function BioBlock({ bio }: { bio: NonNullable<NonNullable<PlayerView['data']>['bio']> }) {
  const { t } = useTranslation();
  const since = bio.since === null ? null : bio.since.length === 10
    ? t('date.medium', { day: Number(bio.since.slice(8, 10)), month: t(`date.months.${Number(bio.since.slice(5, 7)) - 1}`), year: bio.since.slice(0, 4) })
    : bio.since;
  return (
    <div className="mt-1 border-t border-line pt-2" data-testid="player-data-bio">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.data.bio.title')}</div>
      {bio.no !== null && <Fact label={t('player.data.bio.no')} value={bio.no} />}
      {since !== null && <Fact label={t('player.data.bio.since')} value={bio.sinceEst ? t('player.data.bio.sinceEst', { value: since }) : since} />}
      {bio.nat2 !== null && <Fact label={t('player.data.bio.nat2')} value={bio.nat2} />}
      {bio.intl && (
        <p className="py-1 text-sm" data-testid="player-data-intl">
          {t('player.data.bio.intl', { caps: bio.intl.caps, goals: bio.intl.goals })}
          {bio.intl.youth !== null && <span className="text-muted"> · {t('player.data.bio.youth', { count: bio.intl.youth })}</span>}
        </p>
      )}
      {bio.career.length > 0 && (
        <div className="py-1" data-testid="player-data-career">
          <div className="text-[12px] text-muted">{t('player.data.bio.career')}</div>
          {bio.career.map((c, i) => (
            <div key={i} className="flex items-baseline justify-between gap-2 py-0.5 text-[13px]">
              <span className="min-w-0 truncate">
                <span className="tabular-nums text-muted">
                  {c.to === null ? t('player.data.bio.yearsOpen', { from: c.from }) : t('player.data.bio.years', { from: c.from, to: c.to })}
                </span>{' '}
                {c.club ?? <span className="text-muted">{t('player.data.bio.otherClub')}</span>}
                {c.loan && <span className="text-muted"> · {t('player.data.bio.loan')}</span>}
              </span>
              {c.apps !== null && <span className="shrink-0 tabular-nums text-muted">{t('player.data.bio.apps', { apps: c.apps, goals: c.goals ?? 0 })}</span>}
            </div>
          ))}
        </div>
      )}
      <div className="text-[12px] text-muted">
        <SourceNote source={bio.source} date={bio.date} url={bio.url} rec={bio.rec} fp={bio.fp} link="block min-h-11 truncate leading-[44px] underline" />
      </div>
    </div>
  );
}

/** Kulübün istediği bedelin dökümü: piyasa tahmini, her çarpan adıyla, bugün istenecek bedel ya da satmama nedeni. */
function AskBreakdown({ price }: { price: NonNullable<NonNullable<PlayerView['market']>['price']> }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-ask">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.askBreakdown')}</div>
      <div className="flex items-baseline justify-between gap-2 py-1 text-sm">
        <span className="min-w-0 truncate">{t('player.value')}</span>
        <span className="shrink-0 tabular-nums">{formatMoney(t, price.value)}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 pb-1 text-[12px] text-muted" data-testid="player-ask-band">
        <span className="min-w-0 truncate">{t('player.askBand')}</span>
        <span className="shrink-0 tabular-nums">
          {t('player.askBandValue', { low: formatMoney(t, price.band[0]), high: formatMoney(t, price.band[1]) })}
        </span>
      </div>
      {price.parts.map((part) => (
        <div key={part.key} className="flex items-baseline justify-between gap-2 py-1 text-sm">
          <span className="min-w-0 truncate">{t(`player.askPart.${part.key}`)}</span>
          <span className="shrink-0 tabular-nums">{t('player.askFactor', { factor: formatNumber(part.factor, 2) })}</span>
        </div>
      ))}
      {price.notes.map((note) => (
        <p key={note} className="py-0.5 text-[12px] text-muted" data-testid="player-ask-note">{t(`player.askPart.${note}`)}</p>
      ))}
      {price.clause > 0 && (
        <p className="py-0.5 text-[12px] text-muted" data-testid="player-ask-clause">{t('player.askClause', { fee: formatMoney(t, price.clause) })}</p>
      )}
      {price.notForSale ? (
        <p className="py-1 text-sm text-warn" data-testid="player-not-for-sale">{t(`player.notForSale.${price.notForSale}`)}</p>
      ) : (
        <div className="flex items-baseline justify-between gap-2 border-t border-line py-1 text-sm font-semibold">
          <span>{t('player.askToday')}</span>
          <span className="shrink-0 tabular-nums">{formatMoney(t, price.price)}</span>
        </div>
      )}
    </div>
  );
}

interface Warning {
  text: string;
  testId?: string;
}

function Warnings({ list }: { list: readonly Warning[] }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2">
      {list.map((w) => (
        <p key={w.text} className="text-[13px] leading-snug text-warn" data-testid={w.testId}>{w.text}</p>
      ))}
    </div>
  );
}

/** Sekmelerin üstündeki ana işlem: solda pazarlığın tek sayısı, sağda tek dokunuşluk düğme; altında varsa engelin nedeni. */
function DealBar({ player, borrowed, warning, onRenew, onOffer, onPre, onView }: {
  player: PlayerView;
  /** Kiraladığımız oyuncu: yalnız satın alma opsiyonu kullanılabilir. */
  borrowed: boolean;
  warning: Warning | null;
  onRenew: () => void;
  onOffer: () => void;
  onPre: () => void;
  onView: () => void;
}) {
  const { t } = useTranslation();
  const market = player.market;
  const main = 'min-w-0 flex-1 px-3 text-[15px]';
  let label = '';
  let value = '';
  let buttons: ReactNode = null;
  if (borrowed) {
    if (!market || !player.loan || player.loan.option <= 0) return null;
    buttons = (
      <Button variant="primary" className={main} onClick={player.offerId > 0 ? onView : onOffer} data-testid="buy-option">
        {t(player.offerId > 0 ? 'player.viewOffer' : 'player.buyOption', { value: formatMoney(t, player.loan.option) })}
      </Button>
    );
  } else if (player.own && player.renewal) {
    label = t('player.untilShort');
    value = player.contract ? formatDate(t, player.contract.end) : '–';
    buttons = (
      <Button variant="primary" className={main} disabled={player.renewal.cooldown || player.pre !== null} onClick={onRenew} data-testid="renew">
        {t('player.renew')}
      </Button>
    );
  } else if (market) {
    const closed = market.price?.notForSale != null;
    label = t(!player.club ? 'player.demandShort' : closed ? 'player.clubShort' : 'player.askShort');
    value = closed ? t('player.notForSaleShort') : player.club ? formatMoney(t, market.asking) : t('player.wagePerWeek', { wage: formatMoney(t, market.wageDemand) });
    buttons =
      player.offerId > 0 ? (
        <Button variant="primary" className={main} onClick={onView} data-testid="view-offer">
          {t('player.viewOffer')}
        </Button>
      ) : (
        <Button
          variant="primary"
          className={main}
          disabled={market.cooldown || market.foreignFull || (player.club !== null && (!market.windowOpen || player.loan !== null))}
          onClick={onOffer}
          data-testid="make-offer"
        >
          {t(player.club ? 'player.makeOffer' : 'player.offerContract')}
        </Button>
      );
  }
  if (buttons === null) return null;
  return (
    <div className="flex flex-col gap-2 px-3 pt-3" data-testid="player-action">
      <div className="flex items-center gap-3">
        {value !== '' && (
          <p className="min-w-0 max-w-[45%] shrink-0 leading-tight">
            <span className="block truncate text-[11px] text-muted">{label}</span>
            <span className="block text-[14px] leading-tight font-semibold tabular-nums">{value}</span>
          </p>
        )}
        {buttons}
      </div>
      {market?.canPre && player.club && !borrowed && player.offerId === 0 && (
        <Button block disabled={market.cooldown || market.foreignFull} onClick={onPre} data-testid="make-pre">
          {t('player.preContract')}
        </Button>
      )}
      {warning && <p className="text-[12px] leading-snug text-warn" data-testid={warning.testId}>{warning.text}</p>}
    </div>
  );
}

/** Oyuncu ekranı; başka bir oyuncuya geçilince sekme, form ve karşılaştırma durumu sıfırlanır. */
export function Player() {
  const { id } = useParams();
  return <PlayerScreen key={id} />;
}

/** Oyuncu detayı: özellikler (sayı + renk), durum, istatistik ve sözleşme/transfer işlemleri. */
function PlayerScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const id = Number(useParams().id);
  const player = useQuery('player', { id }, Number.isInteger(id));
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [tab, setTab] = useState<Tab>('attrs');
  const [sheet, setSheet] = useState<'renew' | 'offer' | 'release' | null>(null);
  const [kind, setKind] = useState<DealKind>('transfer');
  const [notice, setNotice] = useState<string | null>(null);
  // Karşılaştırma: kendi kadrodan seçilen ikinci oyuncunun özellikleri yan yana gösterilir.
  const [compareId, setCompareId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const other = useQuery('player', { id: compareId ?? 0 }, compareId !== null);
  const squad = useQuery('squad', {}, picking);

  if (!player || !catalog) {
    return (
      <>
        <SubHeader title="" />
        <Loading />
      </>
    );
  }

  const isKeeper = player.bestPos === 0;
  // İlk ekranda oyuncunun asıl işi görünsün: kalecide kalecilik grubu öne gelir.
  const groups = catalog.attrGroups
    .filter((g) => (isKeeper ? g.group !== 'technical' : g.group !== 'goalkeeping'))
    .sort((a, b) => Number(b.group === 'goalkeeping') - Number(a.group === 'goalkeeping'));
  const naturals = player.positions.map((fam, pos) => ({ fam, pos })).filter((p) => p.fam >= 10).sort((a, b) => b.fam - a.fam || a.pos - b.pos);
  const measured = new Set(player.data?.measured ?? []);
  const citedDir = new Map((player.data?.cited ?? []).map((c) => [c.attr, c.dir]));
  const market = player.market;
  const stats = player.stats;

  const cash: DealTerms = { fee: 0, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 };
  // Kiraladığımız oyuncu: yalnızca satın alma opsiyonu kullanılabilir.
  const borrowed = player.own && player.loan !== null;
  const onOffer = async (offerKind: 'transfer' | 'loan' | 'pre', terms?: DealTerms) => {
    const result = await cmd('makeOffer', terms ? { playerId: player.id, kind: offerKind, terms } : { playerId: player.id, kind: offerKind });
    if (result === undefined) return;
    setSheet(null);
    navigate('/game/transfers?tab=offers');
  };

  // Anlaşmayı zorlaştıran ya da engelleyen durumlar, önemlisi önce: ilki üstteki işlem satırının altında, kalanı sözleşme sekmesinde.
  const warnings: Warning[] = [];
  const warn = (on: boolean, text: string, testId?: string) => on && warnings.push({ text, ...(testId ? { testId } : {}) });
  if (player.pre && player.renewal) warn(true, t('player.preLeaving', { club: player.pre.name }));
  if (player.renewal?.cooldown || (market?.cooldown && !borrowed)) warn(true, t('player.cooldown'));
  if (market && !borrowed) {
    warn(market.foreignFull, t('player.foreignFull'), 'foreign-full');
    warn(player.club !== null && !market.windowOpen, t('player.windowClosed'));
    warn(player.club !== null && player.loan !== null, t('player.loanOut'));
    if (market.price?.notForSale) warn(true, t(`player.notForSale.${market.price.notForSale}`));
    warn(!market.interested, t('player.notInterested'));
    warn(market.euro > 0, t(`player.euroRegistration.${market.euro}`), 'euro-registration');
  }
  // Kiraya verdiğimiz oyuncuda üstte işlem satırı yoktur: engellerin hepsi sekmede kalır.
  const rest = player.renewal && !player.own ? warnings : warnings.slice(1);

  return (
    <div className="pb-4">
      <SubHeader
        title={joinName(player.first, player.last)}
        subtitle={player.club ? player.club.name : t('player.freeAgent')}
        trailing={
          !player.own && (
            <button
              type="button"
              aria-pressed={player.shortlisted}
              onClick={() => void cmd('toggleShortlist', { playerId: player.id }, { quiet: true })}
              className={`flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[13px] ${player.shortlisted ? 'text-warn' : 'text-accent'}`}
              data-testid="shortlist-toggle"
            >
              {t(player.shortlisted ? 'player.shortlisted' : 'player.addShortlist')}
            </button>
          )
        }
      />

      <div className="flex items-center gap-3 px-3 pt-3">
        {player.club ? <ClubBadge club={player.club} size={44} /> : <span className="size-11 shrink-0 rounded-full border border-dashed border-line" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1">
            {naturals.slice(0, 4).map((p) => (
              <PosTag key={p.pos} pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
            ))}
          </div>
          <p className="mt-1 text-[13px] leading-snug text-muted">
            {t('player.bio', { age: player.age, nation: player.nationName, height: player.height, weight: player.weight, foot: t(`foot.${player.foot}`) })}
            {player.caps > 0 && <span data-testid="player-caps"> · {t('player.caps', { caps: player.caps, goals: player.intGoals })}</span>}
          </p>
          {player.fullName && (
            <p className="mt-0.5 text-[13px] leading-snug text-muted" data-testid="player-fullname">
              {t('player.fullNameLabel', { name: player.fullName })}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <OvrBadge value={player.ovr} hi={player.ovrHi} testId="player-ovr" />
          <span className="flex items-center gap-1">
            <Stars half={player.pot} />
            {player.potHi > player.pot && (
              <span className="text-[11px] text-warn tabular-nums">–{formatNumber((player.potHi / 2))}</span>
            )}
          </span>
        </div>
      </div>

      <div className="flex gap-3 px-3 pt-3">
        <Meter label={t('cols.condLong')} value={player.cond} />
        <Meter label={t('cols.sharpLong')} value={player.sharp} />
        <Meter label={t('cols.moraleLong')} value={player.morale} />
      </div>

      {(player.injury || player.away > 0 || player.bans.some((n) => n > 0) || player.listed || player.forLoan || player.loan || player.pre) && (
        <div className="flex flex-wrap gap-1.5 px-3 pt-3">
          {player.injury && (
            <Chip tone="danger">
              {t('player.injuryDetail', { kind: t(`injury.${catalog.injuries[player.injury.kind]!}`), count: player.injury.days })}
            </Chip>
          )}
          {player.away > 0 && <Chip tone="warn">{t('player.awayDetail', { count: player.away })}</Chip>}
          {player.bans.map((n, disc) => n > 0 && <Chip key={disc} tone="warn">{t(`player.bannedIn.${disc}`, { count: n })}</Chip>)}
          {player.listed && <Chip tone="warn">{t('player.listed')}</Chip>}
          {player.forLoan && <Chip tone="warn">{t('player.forLoan')}</Chip>}
          {player.loan && (
            <Chip tone="accent">
              {player.loan.from ?? player.loan.owner
                ? t('player.onLoanFrom', { club: player.loan.from?.name ?? player.loan.owner ?? '' })
                : t('player.onLoanExternal')}
            </Chip>
          )}
          {player.pre && <Chip tone="warn">{t('player.preTo', { club: player.pre.name })}</Chip>}
        </div>
      )}

      {notice !== null && (
        <p role="status" className="mx-3 mt-3 rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-sm" data-testid="player-notice">
          {notice}
        </p>
      )}

      <DealBar
        player={player}
        borrowed={borrowed}
        warning={warnings[0] ?? null}
        onRenew={() => setSheet('renew')}
        onOffer={() => (player.club && !borrowed ? setSheet('offer') : void onOffer('transfer'))}
        onPre={() => void onOffer('pre')}
        onView={() => navigate('/game/transfers?tab=offers')}
      />

      <div className="mt-2">
        <Tabs
          label={t('player.sections')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'attrs', label: t('player.tab.attrs') },
            { value: 'stats', label: t('player.tab.stats') },
            { value: 'deal', label: t(player.own ? 'player.tab.contract' : 'player.tab.transfer') },
          ]}
        />
      </div>

      {tab === 'attrs' && (
        <div className="flex flex-col gap-3 p-3" data-testid="player-attrs">
          {!player.own && player.known < 90 && (
            <div className="flex flex-col gap-1.5" data-testid="player-fog">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex justify-between gap-2 text-[13px]">
                    <span className="min-w-0 leading-tight">{t('player.known')}</span>
                    <span className="tabular-nums">%{player.known}</span>
                  </p>
                  <div className="mt-1 h-1.5 rounded-full bg-line" aria-hidden>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${player.known}%` }} />
                  </div>
                </div>
                {!player.scouted && (
                  <Button className="shrink-0 px-3 text-[14px]" onClick={() => void cmd('startScouting', { kind: 0, target: player.id })} data-testid="scout-player">
                    {t('scout.sendScout')}
                  </Button>
                )}
              </div>
              {player.scouted && <p className="text-[13px] text-warn" data-testid="scout-running">{t('scout.watching')}</p>}
            </div>
          )}
          {compareId !== null && other && (
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pr-1 pl-3" data-testid="compare-bar">
              <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">
                {t('player.comparedWith', { name: joinName(other.first, other.last) })}
              </span>
              <OvrBadge value={other.ovr} />
              <Button className="shrink-0 px-3" onClick={() => setCompareId(null)} data-testid="compare-clear">
                {t('player.compareClear')}
              </Button>
            </div>
          )}
          {groups.map((g) => (
            <section key={g.group}>
              <SectionTitle>{t(`attrGroup.${g.group}`)}</SectionTitle>
              <div className={`grid gap-x-4 gap-y-0.5 ${compareId !== null && other ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {g.list.map((index) => (
                  <div key={index} className="flex min-h-8 items-center justify-between gap-2">
                    <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">
                      {t(`attr.${catalog.attrs[index]!}`)}
                      {measured.has(index) && (
                        <span className="ml-1 text-good" title={t('player.data.measuredMark')} data-testid="attr-measured">●</span>
                      )}
                      {!measured.has(index) && citedDir.has(index) && (
                        <span className="ml-1 text-warn" title={t('player.data.citedMark')} data-testid="attr-cited" data-dir={citedDir.get(index)}>
                          {citedDir.get(index)! > 0 ? '▲' : '▼'}
                        </span>
                      )}
                    </span>
                    <AttrBadge value={player.attrs[index]!} hi={player.attrsHi[index]!} invert={catalog.invertedAttrs.includes(index)} />
                    {compareId !== null && other && (
                      <span className="opacity-70">
                        <AttrBadge value={other.attrs[index]!} invert={catalog.invertedAttrs.includes(index)} />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
          {!player.own && player.known < 90 && <p className="text-[12px] leading-snug text-muted">{t('scout.fogHint')}</p>}
          {compareId !== null && other && (
            <section data-testid="compare-summary">
              <SectionTitle>{t('player.compareSummary')}</SectionTitle>
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                {(
                  [
                    ['age', player.age, other.age, false],
                    ['value', player.value, other.value, true],
                    ['apps', player.stats.apps, other.stats.apps, false],
                    ['goals', player.stats.goals, other.stats.goals, false],
                    ['assists', player.stats.assists, other.stats.assists, false],
                    ['caps', player.caps, other.caps, false],
                  ] as const
                ).map(([key, mine, theirs, money]) => (
                  <div key={key} className="flex min-h-9 items-center gap-2 border-b border-line px-3 last:border-b-0">
                    <span className={`w-24 text-[13px] tabular-nums ${key !== 'age' && mine > theirs ? 'font-semibold text-tier-3' : ''}`}>{money ? formatMoney(t, mine) : mine}</span>
                    <span className="min-w-0 flex-1 truncate text-center text-[12px] text-muted">{t(`player.cmp.${key}`)}</span>
                    <span className={`w-24 text-right text-[13px] tabular-nums ${key !== 'age' && theirs > mine ? 'font-semibold text-tier-3' : ''}`}>{money ? formatMoney(t, theirs) : theirs}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          <div className="flex gap-2">
            {(compareId === null || !other) && (
              <Button className="min-w-0 flex-1 px-1 text-[13px]" onClick={() => setPicking(true)} aria-label={t('player.compare')} data-testid="compare-open">
                {t('player.compareShort')}
              </Button>
            )}
            <Button className="min-w-0 flex-1 px-1 text-[13px]" onClick={() => navigate(`/game/compare/${player.id}`)} aria-label={t('compare.open')} data-testid="compare-role-open">
              {t('player.compareRoleShort')}
            </Button>
          </div>
          <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-rating">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">
                {t('player.rating.overall', { pos: t(`posName.${catalog.positions[player.bestPos]!}`) })}
              </span>
              <OvrBadge value={player.ovr} hi={player.ovrHi} />
            </div>
            <div className="flex items-baseline justify-between gap-2 py-1 text-[13px]" data-testid="player-rating-observe">
              <span className="text-muted">{t('player.rating.observe')}</span>
              <span className={player.ovrHi > player.ovr ? 'text-warn' : ''}>
                {player.ovrHi > player.ovr
                  ? t('player.rating.range', { lo: player.ovr, hi: player.ovrHi, known: player.known })
                  : t('player.rating.exact')}
              </span>
            </div>
            {player.data?.packOvr != null && (
              <div className="flex items-baseline justify-between gap-2 py-1 text-[13px]" data-testid="player-rating-pack">
                <span className="text-muted">{t('player.rating.pack')}</span>
                <span className="tabular-nums">{player.data.packOvr}</span>
              </div>
            )}
            {player.roleFits.length > 0 && (
              <div className="py-1" data-testid="player-rating-roles">
                <p className="text-[13px] text-muted">{t('player.rating.roles')}</p>
                <div className="mt-1 flex flex-col gap-1">
                  {player.roleFits.slice(0, 3).map((r) => (
                    <div key={r.role} className="flex min-h-7 items-center justify-between gap-2">
                      <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">{t(`role.${r.role}`)}</span>
                      <OvrBadge value={r.fit} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <p className="pt-1 text-[11px] leading-snug text-muted">{t('player.rating.hint')}</p>
          </div>
          {player.own && (
            <div>
              <p className="mb-1.5 text-[13px] text-muted">{t('training.ownFocus')}</p>
              <Segment
                label={t('training.ownFocus')}
                value={player.focus}
                onChange={(focus) => void cmd('setPlayerFocus', { playerId: player.id, focus })}
                testId="player-focus"
                options={[0, 1, 2, 3].map((value) => ({ value, label: t(`training.focus.${value}`) }))}
              />
            </div>
          )}
          <section data-testid="player-habits">
            <SectionTitle>{t('player.habits')}</SectionTitle>
            {player.habits === null ? (
              <p className="text-[13px] text-muted">{t('player.habitsHidden')}</p>
            ) : player.habits.length === 0 ? (
              <p className="text-[13px] text-muted">{t('player.habitsNone')}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {player.habits.map((h) => (
                  <li key={h} className="rounded-lg border border-line bg-surface px-2 py-1 text-[13px]" data-testid="player-habit">
                    {t(`habit.${catalog.habits[h]!}`)}
                  </li>
                ))}
              </ul>
            )}
            {player.habitTrain && (
              <p className="mt-1 text-[12px] text-accent">
                {t('training.habitProgress', { habit: t(`habit.${catalog.habits[player.habitTrain.habit]!}`), value: player.habitTrain.progress })}
              </p>
            )}
            {player.profile && (
              <div className="mt-2 rounded-lg border border-line bg-surface px-2 py-1.5 text-[12px]" data-testid="player-archetype">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">{t('player.arch.title')}</span>
                  <span className="text-right font-medium" data-testid="player-archetype-name">
                    {player.profile.arch ? t(`archetype.${player.profile.arch}`) : t('player.arch.none')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-muted">{t('player.arch.source')}</span>
                  <span className="text-right" data-testid="player-archetype-label" data-label={player.profile.label}>
                    {t(`player.arch.label.${player.profile.label}`)}
                    {player.profile.conf !== null && ` · ${t(`player.arch.conf.${player.profile.conf}`)}`}
                  </span>
                </div>
                {player.profile.label === 'cited' && (
                  <p className="pt-0.5 text-[11px] text-muted" data-testid="player-archetype-cited">
                    {player.profile.total
                      ? t('player.arch.cited', { high: player.profile.high ?? 0, total: player.profile.total, cites: player.profile.cites ?? 0 })
                      : t('player.arch.citedLine', { cites: player.profile.cites ?? 0 })}
                  </p>
                )}
                {player.profile.ev.length > 0 && (
                  <p className="pt-0.5 text-[11px] text-muted">{player.profile.ev.map((e) => t(`player.arch.ev.${e}`)).join(', ')}</p>
                )}
                {player.profile.changed && <p className="pt-0.5 text-[11px] text-accent">{t('player.arch.changed')}</p>}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted">{t('player.habitsHint')}</p>
          </section>
          <section data-testid="player-personality">
            <SectionTitle>{t('player.personality')}</SectionTitle>
            {player.personality === null ? (
              <p className="text-[13px] text-muted">{t('player.personalityHidden')}</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                {player.personality.map((level, i) => {
                  const key = catalog.personality[i]!;
                  // Para önceliği ve yedek kalmaya tolerans iyi/kötü değil, eğilimdir: nötr renkle gösterilir.
                  const neutral = key === 'moneyFocus' || key === 'benchTolerance';
                  const tone = neutral ? 'text-ink' : level === 2 ? 'text-tier-3' : level === 0 ? 'text-warn' : 'text-ink';
                  return (
                    <div key={key} className="flex min-h-9 items-center gap-2 border-b border-line px-3 last:border-b-0" data-testid="player-trait">
                      <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">{t(`personality.${key}`)}</span>
                      <span className={`text-[13px] font-semibold ${tone}`}>{t(`personality.band.${level}`)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted">{t('player.personalityHint')}</p>
          </section>
          <section>
            <SectionTitle>{t('player.positions')}</SectionTitle>
            <div className="flex flex-col gap-1.5">
              {naturals.map((p) => (
                <div key={p.pos} className="flex min-h-8 items-center gap-2">
                  <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                  <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">{t(`posName.${catalog.positions[p.pos]!}`)}</span>
                  <span className="text-[12px] text-muted">{t(p.fam >= 18 ? 'player.natural' : p.fam >= 14 ? 'player.competent' : 'player.awkward')}</span>
                  <OvrBadge value={player.posOvr[p.pos]!} />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'stats' && (
        <div className="flex flex-col gap-4 p-3">
          <section>
            <SectionTitle>{t('player.thisSeason')}</SectionTitle>
            <div className="grid grid-cols-4 gap-2 text-center">
              {(
                [
                  ['apps', stats.apps + stats.subs],
                  ['goals', stats.goals],
                  ['assists', stats.assists],
                  ['avg', formatRating(stats.rated > 0 ? Math.round(stats.ratingSum / stats.rated) : 0)],
                  ['mins', stats.mins],
                  ['yellows', stats.yellows],
                  ['reds', stats.reds],
                  ['motm', stats.motm],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-line bg-surface px-1 py-2">
                  <p className="text-base font-semibold tabular-nums">{value}</p>
                  <p className="text-[11px] leading-tight text-muted">{t(`stat.${key}`)}</p>
                </div>
              ))}
            </div>
          </section>
          {player.lines.length > 0 && (
            <section data-testid="player-comp-lines">
              <SectionTitle>{t('player.byComp')}</SectionTitle>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="flex h-8 items-center gap-2 bg-surface-2 px-3 text-[11px] text-muted">
                  <span className="min-w-0 flex-1">{t('cols.club')}</span>
                  <span className="w-8 shrink-0 text-center">{t('cols.apps')}</span>
                  <span className="w-8 shrink-0 text-center">{t('cols.goals')}</span>
                  <span className="w-9 shrink-0 text-center">{t('stat.assists')}</span>
                  <span className="w-9 shrink-0 text-center">{t('cols.avg')}</span>
                </div>
                {player.lines.map((line, i) => (
                  <div key={i} className="flex min-h-11 items-center gap-2 border-t border-line px-3 text-[13px]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{line.scope === 0 ? line.name : cupName(t, { kind: line.scope - 1, nationName: line.nationName })}</span>
                      <span className="block truncate text-[11px] text-muted">{line.club || '–'}</span>
                    </span>
                    <span className="w-8 shrink-0 text-center tabular-nums">{line.stats.apps + line.stats.subs}</span>
                    <span className="w-8 shrink-0 text-center tabular-nums">{line.stats.goals}</span>
                    <span className="w-9 shrink-0 text-center tabular-nums">{line.stats.assists}</span>
                    <span className="w-9 shrink-0 text-center tabular-nums">
                      {formatRating(line.stats.rated > 0 ? Math.round(line.stats.ratingSum / line.stats.rated) : 0)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {player.form.length > 0 && (
            <section>
              <SectionTitle>{t('player.form')}</SectionTitle>
              <div className="flex gap-1.5">
                {player.form.map((rating, i) => (
                  <span key={i} className="flex h-8 min-w-10 items-center justify-center rounded-md bg-surface-2 px-1 text-[13px] font-semibold tabular-nums">
                    {formatRating(rating)}
                  </span>
                ))}
              </div>
            </section>
          )}
          <section>
            <SectionTitle>{t('player.history')}</SectionTitle>
            {player.history.length === 0 ? (
              <p className="text-sm text-muted">{t('player.noHistory')}</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="flex h-8 items-center gap-2 bg-surface-2 px-3 text-[11px] text-muted">
                  <span className="w-12 shrink-0">{t('cols.season')}</span>
                  <span className="min-w-0 flex-1">{t('cols.club')}</span>
                  <span className="w-8 shrink-0 text-center">{t('cols.apps')}</span>
                  <span className="w-10 shrink-0 text-center">{t('cols.mins')}</span>
                  <span className="w-8 shrink-0 text-center">{t('cols.goals')}</span>
                  <span className="w-9 shrink-0 text-center">{t('cols.avg')}</span>
                </div>
                {player.history.map((h, i) => (
                  <div key={i} className="flex min-h-9 items-center gap-2 border-t border-line px-3 text-[13px]">
                    <span className="w-12 shrink-0 tabular-nums">{t('common.seasonShort', { from: h.season % 100, to: (h.season + 1) % 100 })}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {h.club || '–'}
                      {h.scope >= 0 && <span className="text-muted"> · {h.scope === 0 ? t('player.scopeLeague') : cupShort(t, h.scope - 1)}</span>}
                    </span>
                    <span className="w-8 shrink-0 text-center tabular-nums">{h.apps}</span>
                    <span className="w-10 shrink-0 text-center tabular-nums">{h.mins >= 0 ? h.mins : '–'}</span>
                    <span className="w-8 shrink-0 text-center tabular-nums">{h.goals}</span>
                    <span className="w-9 shrink-0 text-center tabular-nums">{formatRating(h.avg)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'deal' && (
        <div className="flex flex-col gap-4 p-3">
          <div className="rounded-xl border border-line bg-surface px-3">
            <Fact
              label={t('player.value')}
              value={
                <span data-testid="player-value">
                  {player.valueHi > player.valueLo
                    ? t('player.valueRange', { lo: formatMoney(t, player.valueLo), hi: formatMoney(t, player.valueHi) })
                    : formatMoney(t, player.value)}
                </span>
              }
            />
            <ValueWhyBlock why={player.valueWhy} />
            <Fact
              label={player.contract && player.contract.steps.length > 0 ? t('contract.wageSeason', { season: seasonLabel(player.contract.wageSeason) }) : t('player.wage')}
              value={player.contract ? <span data-testid="contract-wage">{t('player.wagePerWeek', { wage: formatMoney(t, player.contract.wage) })}</span> : '–'}
            />
            {player.contract?.next && (
              <Fact
                label={t('contract.nextWage', { season: seasonLabel(player.contract.next.season) })}
                value={<span data-testid="contract-next-wage">{t('player.wagePerWeek', { wage: formatMoney(t, player.contract.next.wage) })}</span>}
              />
            )}
            <Fact label={t('player.contractEnd')} value={player.contract ? formatDate(t, player.contract.end) : '–'} />
            {player.contract && player.contract.option > 0 && (
              <Fact label={t('contract.option')} value={t('contract.optionYears', { count: player.contract.option })} />
            )}
            {player.contract && player.contract.relCut > 0 && (
              <Fact label={t('contract.relCut')} value={<span data-testid="contract-relcut-fact">{t('contract.relCutValue', { pct: player.contract.relCut })}</span>} />
            )}
            {player.contract && <Fact label={t('contract.role')} value={t(`squadRole.${player.contract.role}`)} />}
            {player.contract && player.contract.signing > 0 && <Fact label={t('contract.signingPaid')} value={formatMoney(t, player.contract.signing)} />}
            {player.contract && player.contract.appFee > 0 && <Fact label={t('contract.appFee')} value={formatMoney(t, player.contract.appFee)} />}
            {player.contract && player.contract.goalBonus > 0 && <Fact label={t('contract.goalBonus')} value={formatMoney(t, player.contract.goalBonus)} />}
            {player.contract && player.contract.agentBp > 0 && (
              <Fact
                label={t('contract.agentFee')}
                value={t('contract.agentValue', { pct: formatNumber(player.contract.agentBp / 100, 1), amount: formatMoney(t, player.contract.agentFee) })}
              />
            )}
            {player.contract && player.contract.clause > 0 && <Fact label={t('contract.clause')} value={formatMoney(t, player.contract.clause)} />}
            {player.loan && <Fact label={t('player.loanUntil')} value={formatDate(t, player.loan.until)} />}
            {player.loan && <Fact label={t('deal.share')} value={t('deal.percent', { share: player.loan.share })} />}
            {player.loan && player.loan.option > 0 && <Fact label={t('deal.option')} value={formatMoney(t, player.loan.option)} />}
            {market && player.club && <Fact label={t('player.asking')} value={formatMoney(t, market.asking)} />}
            {market && <Fact label={t('player.wageDemand')} value={t('player.wagePerWeek', { wage: formatMoney(t, market.wageDemand) })} />}
            {player.renewal && player.own && (
              <Fact label={t('player.renewDemand')} value={t('player.wagePerWeek', { wage: formatMoney(t, player.renewal.demand) })} />
            )}
            {player.renewal && <Fact label={t('player.releaseCost')} value={formatMoney(t, player.renewal.releaseCost)} />}
            {player.contract && player.contract.steps.length > 0 && (
              <div className="border-t border-line py-1.5 text-[13px]" data-testid="contract-steps">
                <div className="text-muted">{t('contract.steps')}</div>
                <div className="tabular-nums">
                  {player.contract.steps
                    .map((step) => t('contract.step', { season: seasonLabel(step.season), wage: formatMoney(t, step.wage) }))
                    .join(' · ')}
                </div>
              </div>
            )}
            {player.contract?.disclosed && (
              <p className="border-t border-line py-1.5 text-[12px] text-muted" data-testid="contract-disclosed" data-basis={player.contract.wageBasis?.kind ?? ''}>
                {t(player.contract.wageBasis !== null && !player.contract.wageBasis.exactGross ? 'contract.fromDisclosureDerived' : 'contract.fromDisclosure')}
                {!player.contract.bonusDisclosed && (player.contract.appFee > 0 || player.contract.goalBonus > 0) ? ` ${t('contract.bonusEstimate')}` : ''}
              </p>
            )}
          </div>

          <WageSummary playerId={player.id} />

          {market?.price && player.club && <AskBreakdown price={market.price} />}

          {player.deals.length > 0 && (
            <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-deals">
              <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.deals')}</div>
              {player.deals.map((d, i) => (
                <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-2 py-1 text-sm">
                  <span className="min-w-0 truncate">
                    {formatDate(t, d.day)} · {d.from?.name ?? t('player.dealNone')} → {d.to?.name ?? t('player.dealNone')}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {d.fee > 0 ? formatMoney(t, d.fee) : t(`player.dealKind.${d.kind}`)}
                    {d.fee > 0 && d.kind === 'transfer' && <span className="ml-1 text-[11px] text-muted">{t('player.dealEstimate', { value: formatMoney(t, d.value) })}</span>}
                  </span>
                  {(d.later > 0 || d.bonus > 0 || d.sellOn > 0) && (
                    <span className="basis-full text-[11px] text-muted" data-testid="player-deal-parts">
                      {[
                        d.later > 0 ? t('player.dealParts.upfront', { amount: formatMoney(t, d.upfront) }) : '',
                        d.later > 0 ? t('player.dealParts.later', { amount: formatMoney(t, d.later), count: d.months }) : '',
                        d.bonus > 0 ? t('player.dealParts.bonus', { amount: formatMoney(t, d.bonus) }) : '',
                        d.sellOn > 0 ? t('player.dealParts.sellOn', { share: d.sellOn }) : '',
                      ].filter((part) => part !== '').join(' · ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {player.comparables.length > 0 && (
            <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-comparables">
              <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.comparables')}</div>
              {player.comparables.map((c, i) => (
                <div key={i} className="flex items-baseline justify-between gap-2 py-1 text-sm">
                  <span className="min-w-0 truncate">{t('player.comparableRow', { name: c.name, age: c.age })}</span>
                  <span className="shrink-0 tabular-nums">{formatMoney(t, c.fee)}</span>
                </div>
              ))}
            </div>
          )}

          {player.data && (
            <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-data">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wide text-muted">{t('player.data.title')}</span>
                <span className="truncate font-mono text-[11px] text-muted" data-testid="player-data-key">{player.data.key}</span>
              </div>
              {player.data.sid && (
                <p className="truncate font-mono text-[11px] text-muted" data-testid="player-data-sid">{t('player.data.sid', { sid: player.data.sid })}</p>
              )}
              {player.data.verified.map((f) => (
                <div key={f.field} className="py-1 text-sm" data-testid={`player-data-${f.field}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">{t(`player.data.field.${f.field}`)} · {t('player.data.verified')}</span>
                    {f.kind && <span className="shrink-0 text-[12px] text-good">{t(`player.data.kind.${f.kind}`)}</span>}
                  </div>
                  <div className="text-[12px] text-muted">
                    <SourceNote source={f.source} date={f.date} url={f.url} rec={f.rec} fp={f.fp} kind={f.kind} link="block min-h-11 truncate leading-[44px] underline" />
                  </div>
                </div>
              ))}
              {player.data.press && (
                <div className="py-1 text-sm" data-testid="player-data-press">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">{player.data.press.fields.map((f) => t(`player.data.field.${f}`)).join(', ')}</span>
                    <span className="shrink-0 text-[12px] text-good">{t('player.data.press')}</span>
                  </div>
                  <div className="text-[12px] text-muted">
                    <SourceNote
                      source={player.data.press.source}
                      date={player.data.press.date}
                      url={player.data.press.url}
                      rec={player.data.press.rec}
                      fp={player.data.press.fp}
                      link="block min-h-11 truncate leading-[44px] underline"
                    />
                  </div>
                  <p className="text-[11px] text-muted">{t('player.data.pressHint')}</p>
                </div>
              )}
              {player.data.terms && (
                <div className="py-1 text-sm" data-testid="player-data-terms">
                  <div className="flex items-baseline justify-between gap-2">
                    <span>{t('player.data.terms.end')}</span>
                    <span className={player.data.terms.end === 'estimate' ? 'text-warn' : 'text-muted'}>
                      {t(`player.data.terms.${player.data.terms.end === 'estimate' ? 'endEstimate' : player.data.terms.end}`)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span>{t('player.data.terms.wage')}</span>
                    <span className={player.data.terms.wage === 'estimate' ? 'text-warn' : 'text-muted'}>{t(`player.data.terms.${player.data.terms.wage}`)}</span>
                  </div>
                </div>
              )}
              {player.data.estimated.length > 0 && (
                <p className="py-1 text-sm" data-testid="player-data-estimated">
                  <span className="text-warn">{t('player.data.estimate')}</span>{' '}
                  <span className="text-muted">{player.data.estimated.map((f) => t(`player.data.field.${f}`)).join(', ')}</span>
                </p>
              )}
              {player.data.birthdayEstimated && (
                <p className="py-1 text-sm" data-testid="player-data-birthday">
                  <span className="text-warn">{t('player.data.estimate')}</span>{' '}
                  <span className="text-muted">{t('player.data.birthday', { date: formatDate(t, player.birth) })}</span>
                </p>
              )}
              <p className="py-1 text-sm" data-testid="player-data-attrs">
                {player.data.measured.length > 0 ? (
                  <>
                    <span className="text-good">●</span>{' '}
                    <span className="text-muted">
                      {t('player.data.measured', { list: player.data.measured.map((i) => t(`attr.${catalog.attrs[i]!}`)).join(', ') })}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-warn">{t('player.data.estimate')}</span>{' '}
                    <span className="text-muted">{t('player.data.attrsEstimated')}</span>
                  </>
                )}
              </p>
              {player.data.cited.length > 0 && (
                <p className="py-1 text-sm" data-testid="player-data-cited">
                  <span className="text-warn">▲▼</span>{' '}
                  <span className="text-muted">
                    {t('player.data.cited', {
                      list: player.data.cited
                        .map((c) => t(c.dir > 0 ? 'player.data.citedStrong' : 'player.data.citedWeak', { attr: t(`attr.${catalog.attrs[c.attr]!}`) }))
                        .join(', '),
                    })}
                  </span>
                </p>
              )}
              {player.data.bio && <BioBlock bio={player.data.bio} />}
              {player.data.deal && <DisclosedDealBlock deal={player.data.deal} cost={player.data.dealWage} />}
              <p className="pt-1 text-[11px] text-muted">{t('player.data.hint')}</p>
            </div>
          )}

          <LabelsBlock labels={player.labels} keeper={isKeeper} />

          {rest.length > 0 && <Warnings list={rest} />}

          {player.renewal && player.own && (
            <div className="flex flex-col gap-2">
              {player.contract && player.contract.option > 0 && !player.loan && (
                <>
                  <Button block className="h-12" onClick={() => void cmd('extendOption', { playerId: player.id })} data-testid="use-option">
                    {t('contract.useOption', { count: player.contract.option })}
                  </Button>
                  <p className="text-[12px] text-muted">{t('contract.optionHint', { count: player.contract.option })}</p>
                </>
              )}
              <Button
                block
                className="h-12"
                onClick={() => void cmd('setListed', { playerId: player.id, listed: !player.listed }, { quiet: true })}
                data-testid="toggle-listed"
              >
                {t(player.listed ? 'player.unlist' : 'player.list')}
              </Button>
              <Button
                block
                className="h-12"
                onClick={() => void cmd('setForLoan', { playerId: player.id, on: !player.forLoan }, { quiet: true })}
                data-testid="toggle-for-loan"
              >
                {t(player.forLoan ? 'player.unlistLoan' : 'player.listLoan')}
              </Button>
              {!player.loan && (
                <Button
                  block
                  className="h-12"
                  onClick={() => void cmd('demoteToReserve', { playerId: player.id }).then((r) => { if (r !== undefined) navigate('/game/squad', { replace: true }); })}
                  data-testid="demote-reserve"
                >
                  {t('squad.reserveDemote')}
                </Button>
              )}
              <Button variant="danger" block className="h-12" onClick={() => setSheet('release')} data-testid="release">
                {t('player.release')}
              </Button>
            </div>
          )}

        </div>
      )}

      <Sheet open={picking} title={t('player.comparePick')} onClose={() => setPicking(false)}>
        <ul className="mb-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {(squad?.players ?? [])
            .filter((p) => p.id !== player.id)
            .sort((a, b) => Number(b.positions[0] === player.bestPos) - Number(a.positions[0] === player.bestPos) || b.ovr - a.ovr || a.id - b.id)
            .map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                  data-testid="compare-candidate"
                  onClick={() => {
                    setCompareId(p.id);
                    setPicking(false);
                  }}
                >
                  <PosTag pos={catalog.positions[p.positions[0]!]!} line={catalog.posLine[p.positions[0]!]!} />
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    {joinName(p.first, p.last)}
                  </span>
                  <OvrBadge value={p.ovr} />
                </button>
              </li>
            ))}
        </ul>
      </Sheet>

      <RenewSheet
        playerId={sheet === 'renew' ? player.id : null}
        onClose={() => setSheet(null)}
        onRenewed={() => {
          setSheet(null);
          setNotice(t('player.renewed'));
        }}
      />

      <Sheet open={sheet === 'offer'} title={t('player.makeOffer')} onClose={() => setSheet(null)}>
        {market && (
          <div className="flex flex-col gap-4">
            <Segment
              label={t('player.offerKind')}
              value={kind}
              onChange={setKind}
              options={[
                { value: 'transfer', label: t('offerKind.transfer') },
                { value: 'loan', label: t('offerKind.loan') },
              ]}
              testId="offer-kind"
            />
            <DealForm
              key={kind}
              kind={kind}
              initial={kind === 'transfer' ? { ...cash, fee: market.asking } : cash}
              value={player.value}
              hint={kind === 'transfer' ? undefined : t('player.loanHint')}
              submitLabel={t('player.sendOffer')}
              onSubmit={(terms) => void onOffer(kind, terms)}
              footer={kind === 'transfer' ? (terms, setBlocked) => <TransferDesk player={player.id} terms={terms} onBlocked={setBlocked} /> : undefined}
            />
          </div>
        )}
      </Sheet>

      <Sheet open={sheet === 'release'} title={t('player.release')} onClose={() => setSheet(null)}>
        {player.renewal && (
          <div className="flex flex-col gap-4 pb-2">
            <p className="text-[15px]">{t('player.releaseConfirm', { name: joinName(player.first, player.last), cost: formatMoney(t, player.renewal.releaseCost) })}</p>
            <Button
              variant="danger"
              block
              className="h-12"
              data-testid="release-confirm"
              onClick={() =>
                void cmd('releasePlayer', { playerId: player.id }).then((result) => {
                  if (result !== undefined) navigate('/game/squad', { replace: true });
                })
              }
            >
              {t('player.releaseYes')}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
