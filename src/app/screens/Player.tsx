import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { formatDate, formatDisclosed, formatMoney, formatNumber, formatRating } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { AttrBadge, Chip, ClubBadge, OvrBadge, pctClass, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import type { DealTerms, PlayerView } from '../../engine';
import { ContractForm } from '../ui/ContractForm';
import { DealForm, type DealKind } from '../ui/DealForm';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';

type Tab = 'attrs' | 'stats' | 'deal';

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-1">
        <span className="truncate text-[12px] text-muted">{label}</span>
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
      <span className="text-[13px] text-muted">{label}</span>
      <span className="truncate text-[14px]">{value}</span>
    </div>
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
        <span className="shrink-0 text-[12px] text-muted">
          {deal.url ? (
            <a className="inline-flex min-h-11 items-center underline" href={deal.url} target="_blank" rel="noreferrer">{t('player.data.source', { source: deal.source, date: deal.date })}</a>
          ) : (
            t('player.data.source', { source: deal.source, date: deal.date })
          )}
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
            label={t(cost.applied ? 'player.data.costApplied' : 'player.data.costEstimate')}
            value={t('player.data.perWeek', { amount: formatMoney(t, cost.weekly) })}
          />
          {cost.applied === false && (
            <Fact label={t('player.data.cost')} value={t(`player.data.costMethod.${deal.costMethod}`, { amount: formatMoney(t, cost.weekly) })} />
          )}
          {cost.applied === false && <p className="py-1 text-[12px] text-muted">{t('player.data.costHint')}</p>}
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
      <div className="truncate text-[12px] text-muted">
        {bio.url ? (
          <a className="block min-h-11 truncate leading-[44px] underline" href={bio.url} target="_blank" rel="noreferrer">{t('player.data.source', { source: bio.source, date: bio.date })}</a>
        ) : (
          t('player.data.source', { source: bio.source, date: bio.date })
        )}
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
      {price.parts.map((part) => (
        <div key={part.key} className="flex items-baseline justify-between gap-2 py-1 text-sm">
          <span className="min-w-0 truncate">{t(`player.askPart.${part.key}`)}</span>
          <span className="shrink-0 tabular-nums">{t('player.askFactor', { factor: formatNumber(part.factor, 2) })}</span>
        </div>
      ))}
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
  const groups = catalog.attrGroups.filter((g) => (isKeeper ? g.group !== 'technical' : g.group !== 'goalkeeping'));
  const naturals = player.positions.map((fam, pos) => ({ fam, pos })).filter((p) => p.fam >= 10).sort((a, b) => b.fam - a.fam || a.pos - b.pos);
  const measured = new Set(player.data?.measured ?? []);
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

  return (
    <div className="pb-4">
      <SubHeader
        title={`${player.first} ${player.last}`}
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

      <div className="mt-3">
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
        <div className="flex flex-col gap-4 p-3" data-testid="player-attrs">
          {!player.own && player.known < 90 && (
            <div className="rounded-xl border border-line bg-surface p-3" data-testid="player-fog">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span>{t('scout.known')}</span>
                <span className="tabular-nums">%{player.known}</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line" aria-hidden>
                <div className="h-full rounded-full bg-accent" style={{ width: `${player.known}%` }} />
              </div>
              <p className="mt-2 text-[12px] leading-snug text-muted">{t('scout.fogHint')}</p>
              {player.scouted ? (
                <p className="mt-2 text-[13px] text-warn" data-testid="scout-running">{t('scout.watching')}</p>
              ) : (
                <Button
                  block
                  className="mt-2"
                  onClick={() => void cmd('startScouting', { kind: 0, target: player.id })}
                  data-testid="scout-player"
                >
                  {t('scout.sendScout')}
                </Button>
              )}
            </div>
          )}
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
          {compareId !== null && other ? (
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pr-1 pl-3" data-testid="compare-bar">
              <span className="min-w-0 flex-1 truncate text-[13px]">
                {t('player.comparedWith', { name: `${other.first} ${other.last}` })}
              </span>
              <OvrBadge value={other.ovr} />
              <Button className="shrink-0 px-3" onClick={() => setCompareId(null)} data-testid="compare-clear">
                {t('player.compareClear')}
              </Button>
            </div>
          ) : (
            <Button block onClick={() => setPicking(true)} data-testid="compare-open">
              {t('player.compare')}
            </Button>
          )}
          <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="player-rating">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px]">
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
                      <span className="min-w-0 flex-1 truncate text-[13px]">{t(`role.${r.role}`)}</span>
                      <OvrBadge value={r.fit} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <p className="pt-1 text-[11px] leading-snug text-muted">{t('player.rating.hint')}</p>
          </div>
          {groups.map((g) => (
            <section key={g.group}>
              <SectionTitle>{t(`attrGroup.${g.group}`)}</SectionTitle>
              <div className={`grid gap-x-4 gap-y-1.5 ${compareId !== null && other ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {g.list.map((index) => (
                  <div key={index} className="flex min-h-8 items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">
                      {t(`attr.${catalog.attrs[index]!}`)}
                      {measured.has(index) && (
                        <span className="ml-1 text-accent" title={t('player.data.measuredMark')} data-testid="attr-measured">●</span>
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
                      <span className="min-w-0 flex-1 truncate text-[13px]">{t(`personality.${key}`)}</span>
                      <span className={`text-[13px] font-semibold ${tone}`}>{t(`personality.band.${level}`)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted">{t('player.personalityHint')}</p>
          </section>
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
          <section>
            <SectionTitle>{t('player.positions')}</SectionTitle>
            <div className="flex flex-col gap-1.5">
              {naturals.map((p) => (
                <div key={p.pos} className="flex min-h-8 items-center gap-2">
                  <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{t(`posName.${catalog.positions[p.pos]!}`)}</span>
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
                  <p className="truncate text-[11px] text-muted">{t(`stat.${key}`)}</p>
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
                      <span className="block truncate">{line.scope === 0 ? line.name : t(`cup.name.${line.scope - 1}`, { nation: line.nationName })}</span>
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
                      {h.scope >= 0 && <span className="text-muted"> · {h.scope === 0 ? t('player.scopeLeague') : t(`cup.short.${h.scope - 1}`)}</span>}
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
              <p className="border-t border-line py-1.5 text-[12px] text-muted" data-testid="contract-disclosed">
                {t('contract.fromDisclosure')}
                {!player.contract.bonusDisclosed && (player.contract.appFee > 0 || player.contract.goalBonus > 0) ? ` ${t('contract.bonusEstimate')}` : ''}
              </p>
            )}
          </div>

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
                    {f.kind && <span className="shrink-0 text-[12px] text-accent">{t(`player.data.kind.${f.kind}`)}</span>}
                  </div>
                  <div className="truncate text-[12px] text-muted">
                    {f.url ? (
                      <a className="block min-h-11 truncate leading-[44px] underline" href={f.url} target="_blank" rel="noreferrer">{t('player.data.source', { source: f.source, date: f.date })}</a>
                    ) : (
                      t('player.data.source', { source: f.source, date: f.date })
                    )}
                  </div>
                </div>
              ))}
              {player.data.press && (
                <div className="py-1 text-sm" data-testid="player-data-press">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">{player.data.press.fields.map((f) => t(`player.data.field.${f}`)).join(', ')}</span>
                    <span className="shrink-0 text-[12px] text-accent">{t('player.data.press')}</span>
                  </div>
                  <div className="truncate text-[12px] text-muted">
                    {player.data.press.url ? (
                      <a className="block min-h-11 truncate leading-[44px] underline" href={player.data.press.url} target="_blank" rel="noreferrer">
                        {t('player.data.source', { source: player.data.press.source, date: player.data.press.date })}
                      </a>
                    ) : (
                      t('player.data.source', { source: player.data.press.source, date: player.data.press.date })
                    )}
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
                    <span className="text-accent">●</span>{' '}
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
              {player.data.bio && <BioBlock bio={player.data.bio} />}
              {player.data.deal && <DisclosedDealBlock deal={player.data.deal} cost={player.data.dealWage} />}
              <p className="pt-1 text-[11px] text-muted">{t('player.data.hint')}</p>
            </div>
          )}

          {player.renewal && (
            <div className="flex flex-col gap-2">
              {player.renewal.cooldown && <p className="text-sm text-warn">{t('player.cooldown')}</p>}
              {player.pre && <p className="text-sm text-warn">{t('player.preLeaving', { club: player.pre.name })}</p>}
              {player.own && (
                <>
                  <Button variant="primary" block className="h-12" disabled={player.renewal.cooldown || player.pre !== null} onClick={() => setSheet('renew')} data-testid="renew">
                    {t('player.renew')}
                  </Button>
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
                  <Button variant="danger" block className="h-12" onClick={() => setSheet('release')} data-testid="release">
                    {t('player.release')}
                  </Button>
                </>
              )}
            </div>
          )}

          {market && borrowed && player.loan && player.loan.option > 0 && (
            <Button
              variant="primary"
              block
              className="h-12"
              onClick={() => (player.offerId > 0 ? navigate('/game/transfers?tab=offers') : void onOffer('transfer'))}
              data-testid="buy-option"
            >
              {t(player.offerId > 0 ? 'player.viewOffer' : 'player.buyOption', { value: formatMoney(t, player.loan.option) })}
            </Button>
          )}

          {market && !borrowed && (
            <div className="flex flex-col gap-2">
              {!market.interested && <p className="text-sm text-warn">{t('player.notInterested')}</p>}
              {market.cooldown && <p className="text-sm text-warn">{t('player.cooldown')}</p>}
              {market.foreignFull && <p className="text-sm text-warn" data-testid="foreign-full">{t('player.foreignFull')}</p>}
              {market.euro > 0 && <p className="text-sm text-warn" data-testid="euro-registration">{t(`player.euroRegistration.${market.euro}`)}</p>}
              {player.club && !market.windowOpen && <p className="text-sm text-warn">{t('player.windowClosed')}</p>}
              {player.offerId > 0 ? (
                <Button variant="primary" block className="h-12" onClick={() => navigate('/game/transfers?tab=offers')} data-testid="view-offer">
                  {t('player.viewOffer')}
                </Button>
              ) : (
                <>
                  <Button
                    variant="primary"
                    block
                    className="h-12"
                    disabled={market.cooldown || market.foreignFull || (player.club !== null && (!market.windowOpen || player.loan !== null))}
                    onClick={() => (player.club ? setSheet('offer') : void onOffer('transfer'))}
                    data-testid="make-offer"
                  >
                    {t(player.club ? 'player.makeOffer' : 'player.offerContract')}
                  </Button>
                  {player.club && market.canPre && (
                    <Button block className="h-12" disabled={market.cooldown || market.foreignFull} onClick={() => void onOffer('pre')} data-testid="make-pre">
                      {t('player.preContract')}
                    </Button>
                  )}
                </>
              )}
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
                    {p.first} {p.last}
                  </span>
                  <OvrBadge value={p.ovr} />
                </button>
              </li>
            ))}
        </ul>
      </Sheet>

      <Sheet open={sheet === 'renew'} title={t('player.renew')} onClose={() => setSheet(null)}>
        {player.renewal && (
          <ContractForm
            initial={player.renewal.ask}
            demand={player.renewal.demand}
            value={player.value}
            submitLabel={t('contract.propose')}
            onSubmit={(terms) => cmd('renewContract', { playerId: player.id, terms }, { quiet: true })}
            onAccepted={() => {
              setSheet(null);
              setNotice(t('player.renewed'));
            }}
            onWalkedAway={() => setSheet(null)}
          />
        )}
      </Sheet>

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
              hint={t(kind === 'transfer' ? 'player.offerHint' : 'player.loanHint', { value: formatMoney(t, player.value), asking: formatMoney(t, market.asking) })}
              submitLabel={t('player.sendOffer')}
              onSubmit={(terms) => void onOffer(kind, terms)}
            />
          </div>
        )}
      </Sheet>

      <Sheet open={sheet === 'release'} title={t('player.release')} onClose={() => setSheet(null)}>
        {player.renewal && (
          <div className="flex flex-col gap-4 pb-2">
            <p className="text-[15px]">{t('player.releaseConfirm', { name: `${player.first} ${player.last}`, cost: formatMoney(t, player.renewal.releaseCost) })}</p>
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
