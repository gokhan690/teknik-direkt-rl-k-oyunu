import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { cupName, cupShort } from '../i18n/cup';
import { formatDate, formatDisclosed, formatMoney, formatNumber, formatPercent, formatRating } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { keep } from '../store/kept';
import { showNotice } from '../store/ui';
import { AttrBadge, Chip, ClubBadge, OvrBadge, pctClass, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import type { DealTerms, PlayerView } from '../../engine';
import { WageSummary } from '../ui/WageCost';
import { DealForm, type DealKind } from '../ui/DealForm';
import { TransferDesk } from '../ui/TransferDesk';
import { OwnTransferSheet, PlayerDealBar } from '../ui/PlayerDealBar';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { joinName } from '../ui/ShortName';
import { useReturnState } from '../ui/useReturn';
import { RenewSheet } from './Expiring';
import { NO_FILTERS } from './Squad';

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

/** V4.1: değer neden değişti — en çok birkaç etken, işaretli katkısıyla. */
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
    </div>
  );
}

/** Sezon etiketi: 2027 → "2027/28". */
function seasonLabel(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
}

/** Sözleşmenin kendi tutarları, imzalandığı para biriminde; oyuncu sonradan yeni sözleşme imzaladıysa "önceki" başlığıyla. */
function DealDetails({ deal, past }: { deal: NonNullable<NonNullable<PlayerView['data']>['deal']>; past: boolean }) {
  const { t } = useTranslation();
  const amount = (value: number) => {
    const sum = formatDisclosed(value, deal.cur);
    return deal.net === null ? sum : `${sum} · ${t(deal.net ? 'player.data.net' : 'player.data.gross')}`;
  };
  const yesNo = (value: boolean) => t(value ? 'player.data.yes' : 'player.data.no');
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-data-deal">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t(past ? 'player.data.dealPast' : 'player.data.dealTitle')}</div>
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
    </div>
  );
}

/** Biyografi: forma no, kulübe katılış, ikinci uyruk, milli takım ve A takım kariyeri. */
function BioBlock({ bio }: { bio: NonNullable<NonNullable<PlayerView['data']>['bio']> }) {
  const { t } = useTranslation();
  const since = bio.since === null ? null : bio.since.length === 10
    ? t('date.medium', { day: Number(bio.since.slice(8, 10)), month: t(`date.months.${Number(bio.since.slice(5, 7)) - 1}`), year: bio.since.slice(0, 4) })
    : bio.since;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-data-bio">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('player.data.bio.title')}</div>
      {bio.no !== null && <Fact label={t('player.data.bio.no')} value={bio.no} />}
      {since !== null && <Fact label={t('player.data.bio.since')} value={since} />}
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
    </div>
  );
}

/** Kulübün istediği bedelin dökümü: piyasa değeri, her çarpan adıyla, bugün istenecek bedel ya da satmama nedeni. */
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

/** Oyuncu artık oyunda yoksa (ya da rezerve indiyse) boş ekran yerine neden ve geri dönüş. */
function PlayerGone({ reserve }: { reserve: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      <SubHeader title={t('player.gone')} />
      <div className="flex flex-col gap-3 p-3" data-testid="player-gone">
        <p className="rounded-xl border border-line bg-surface px-3 py-4 text-[15px] leading-snug">{t(reserve ? 'player.goneReserve' : 'player.goneText')}</p>
        {reserve && (
          <Button variant="primary" block className="h-12" onClick={() => navigate('/game/squad')} data-testid="player-gone-squad">
            {t('player.goneSquad')}
          </Button>
        )}
        <Button block className="h-12" onClick={() => navigate(-1)} data-testid="player-gone-back">
          {t('common.back')}
        </Button>
      </div>
    </>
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
  const page = useQuery('playerPage', { id }, Number.isInteger(id));
  const player = page?.view;
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [tab, setTab] = useReturnState<Tab>('player/tab', 'attrs');
  const [sheet, setSheet] = useState<'renew' | 'offer' | 'release' | 'own' | 'recall' | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [kind, setKind] = useState<DealKind>('transfer');
  const [notice, setNotice] = useState<string | null>(null);
  // Karşılaştırma: kendi kadrodan seçilen ikinci oyuncunun özellikleri yan yana gösterilir.
  const [compareId, setCompareId] = useReturnState<number | null>('player/compare', null);
  const [picking, setPicking] = useState(false);
  // Karşılaştırılan oyuncu bu arada kadrodan gitmiş olabilir: o zaman karşılaştırma kendiliğinden kapanır.
  const other = useQuery('playerPage', { id: compareId ?? 0 }, compareId !== null)?.view;
  // Rezerve indirince oyuncunun ekranı kapanır; Kadro açılana kadar "burada yok" yazısı görünmesin.
  const [leaving, setLeaving] = useState(false);
  const squad = useQuery('squad', {}, picking);

  // Adres bozuk, oyuncu gitmiş ya da rezervde: yüklenmeyi beklemeden söylenir.
  if (!leaving && (!Number.isInteger(id) || page?.view === null)) return <PlayerGone reserve={page?.inReserve === true} />;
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

  // Dönem kapalıyken anlaşılan oyuncunun katılacağı gün.
  const join = player.deal.join;
  const closedHint = join ? t('player.bar.closedJoin', { date: formatDate(t, join.date) }) : undefined;

  // Anlaşmayı zorlaştıran ya da engelleyen durumların tam açıklaması; çubuk ilkini tek satırda yazar (`PlayerView.deal`).
  const warnings: Warning[] = [];
  const warn = (on: boolean, text: string, testId?: string) => on && warnings.push({ text, ...(testId ? { testId } : {}) });
  if (player.pre && player.renewal) warn(true, t('player.preLeaving', { club: player.pre.name }));
  if (player.renewal?.cooldown || (market?.cooldown && !borrowed)) warn(true, t('player.cooldown'));
  if (market && !borrowed) {
    warn(market.foreignFull, `${t('player.foreignFull')} ${t('player.foreignRoomHint')}`, 'foreign-full');
    // Satılık olmayan oyuncuda bonservis konuşulmaz: yalnız kiralamanın ne zaman açılacağı yazar.
    if (join) warn(true, t(market.price?.notForSale ? 'player.closedLoan' : 'player.windowClosed', { date: formatDate(t, join.date) }), 'window-closed');
    warn(player.club !== null && player.loan !== null, t('player.loanOut'));
    if (market.price?.notForSale) warn(true, t(`player.notForSale.${market.price.notForSale}`));
    if (market.price?.notForSale === 'settling' && player.deal.settled) warn(true, t('player.settlingTheirs', { date: formatDate(t, player.deal.settled) }), 'settling-theirs');
    warn(!market.interested, t(player.club ? 'player.notInterested' : 'player.refusesClub'));
    warn(market.euro > 0, t(`player.euroRegistration.${market.euro}`), 'euro-registration');
  }

  return (
    <div className="flex min-h-full flex-col">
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
          <div className="flex items-center gap-1.5" data-testid="player-pos">
            <PosTag pos={catalog.positions[player.bestPos]!} line={catalog.posLine[player.bestPos]!} />
            <span className="min-w-0 text-[14px] leading-tight font-semibold">{t(`posName.${catalog.positions[player.bestPos]!}`)}</span>
          </div>
          {player.also.length > 0 && (
            <p className="mt-1 text-[13px] leading-snug" data-testid="player-also">
              {t('posFilter.also', { list: player.also.map((pos) => t(`posName.${catalog.positions[pos]!}`)).join(', ') })}
            </p>
          )}
          <p className="mt-1 text-[13px] leading-snug text-muted">
            {t('player.bio', { age: player.age, nation: nationName(t, player.nationName), height: player.height, weight: player.weight, foot: t(`foot.${player.foot}`) })}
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

      {(player.injury || player.away > 0 || player.bans.some((n) => n > 0) || player.listed || player.keep || player.forLoan || player.loan || player.pre) && (
        <div className="flex flex-wrap gap-1.5 px-3 pt-3">
          {player.injury && (
            <Chip tone="danger">
              {t('player.injuryDetail', { kind: t(`injury.${catalog.injuries[player.injury.kind]!}`), count: player.injury.days })}
            </Chip>
          )}
          {player.away > 0 && <Chip tone="warn">{t('player.awayDetail', { count: player.away })}</Chip>}
          {player.bans.map((n, disc) => n > 0 && <Chip key={disc} tone="warn">{t(`player.bannedIn.${disc}`, { count: n })}</Chip>)}
          {player.listed && <Chip tone="warn">{t('player.listed')}</Chip>}
          {player.keep && <Chip>{t('player.keep')}</Chip>}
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
                    <span className="tabular-nums">{formatPercent(player.known)}</span>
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
              <OvrBadge value={other.ovr} hi={other.ovrHi} />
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
            {player.roleFits.length > 0 && (
              <div className="py-1" data-testid="player-rating-roles">
                <p className="text-[13px] text-muted">{t('player.rating.roles')}</p>
                <div className="mt-1 flex flex-col gap-1">
                  {player.roleFits.slice(0, 3).map((r) => (
                    <div key={r.role} className="flex min-h-7 items-center justify-between gap-2">
                      <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight">{t(`role.${r.role}`)}</span>
                      <OvrBadge value={r.fit} hi={r.hi} />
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
                  <span className="text-[12px] text-muted">{t(p.pos === player.bestPos ? 'player.natural' : player.also.includes(p.pos) ? 'player.competent' : 'player.awkward')}</span>
                  <OvrBadge value={player.posOvr[p.pos]!} hi={player.posOvrHi[p.pos]!} />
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
                      <span className="block leading-tight">{line.scope === 0 ? line.name : cupName(t, { kind: line.scope - 1, nationName: line.nationName })}</span>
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
            {player.sellOn.map((s) => (
              <Fact
                key={s.club.id}
                label={t(player.market ? 'player.sellOnIn' : 'player.sellOnOut', { share: s.share })}
                value={<span data-testid="player-sellon">{s.club.name}</span>}
              />
            ))}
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

          {player.data?.bio && <BioBlock bio={player.data.bio} />}
          {player.data?.deal && <DealDetails deal={player.data.deal} past={!player.contract || player.data.terms?.end === 'career' || player.data.dealWage?.inForce === false} />}

          {warnings.length > 0 && <Warnings list={warnings} />}

          {player.renewal && player.own && !player.deal.leaves && (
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
                  onClick={() => {
                    setLeaving(true);
                    void cmd('demoteToReserve', { playerId: player.id }).then((r) => {
                      if (r === undefined) {
                        setLeaving(false);
                        return;
                      }
                      showNotice(t('player.demotedNotice', { name: joinName(player.first, player.last) }));
                      navigate('/game/squad', { replace: true });
                    });
                  }}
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

      <PlayerDealBar
        player={player}
        onRenew={() => setSheet('renew')}
        onOffer={() => (player.deal.action === 'offer' ? setSheet('offer') : void onOffer('transfer'))}
        onPre={() => void onOffer('pre')}
        onView={() => navigate('/game/transfers?tab=offers')}
        onTransfer={() => setSheet('own')}
        onRecall={() => setSheet('recall')}
        onRoom={() => {
          keep('squad/filters', { ...NO_FILTERS, onlyForeign: true });
          navigate('/game/squad');
        }}
      />

      <OwnTransferSheet player={player} open={sheet === 'own'} onClose={closeSheet} />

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
          // Sonuç iletisi sayfanın başındadır; çubuk aşağıdayken de basılabildiği için oraya dönülür.
          document.getElementById('game-main')?.scrollTo(0, 0);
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
              hint={kind === 'loan' ? t('player.loanHint') : closedHint}
              wage={kind === 'loan' ? player.contract?.wage : undefined}
              stop={kind === 'loan' && join ? t('player.closedLoan', { date: formatDate(t, join.date) }) : undefined}
              submitLabel={t('player.sendOffer')}
              onSubmit={(terms) => void onOffer(kind, terms)}
              footer={kind === 'transfer' ? (terms, setBlocked) => <TransferDesk player={player.id} terms={terms} onBlocked={setBlocked} /> : undefined}
            />
          </div>
        )}
      </Sheet>

      <Sheet open={sheet === 'recall'} title={t('player.recall.button')} onClose={() => setSheet(null)}>
        <div className="flex flex-col gap-4 pb-2">
          <p className="text-[15px]">{t('player.recall.confirm', { name: joinName(player.first, player.last), club: player.club?.name ?? '' })}</p>
          {(player.recall?.refund ?? 0) > 0 && <p className="text-[15px] text-warn" data-testid="recall-refund">{t('player.recall.refund', { fee: formatMoney(t, player.recall!.refund) })}</p>}
          <Button
            variant="primary"
            block
            className="h-12"
            data-testid="recall-confirm"
            onClick={() =>
              void cmd('recallLoan', { playerId: player.id }).then((result) => {
                if (result === undefined) return;
                setSheet(null);
                showNotice(t('player.recall.done', { name: joinName(player.first, player.last) }));
              })
            }
          >
            {t('player.recall.yes')}
          </Button>
        </div>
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
                  if (result === undefined) return;
                  showNotice(t('player.releasedNotice', { name: joinName(player.first, player.last) }));
                  navigate('/game/squad', { replace: true });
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
