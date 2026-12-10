import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { formatDate, formatMoney, formatNumber, formatRating } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { AttrBadge, Chip, ClubBadge, OvrBadge, pctClass, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import type { DealTerms } from '../../engine';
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
            {t('player.bio', { age: player.age, nation: player.nationName, height: player.height, foot: t(`foot.${player.foot}`) })}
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

      {(player.injury || player.susp > 0 || player.listed || player.forLoan || player.loan || player.pre) && (
        <div className="flex flex-wrap gap-1.5 px-3 pt-3">
          {player.injury && (
            <Chip tone="danger">
              {t('player.injuryDetail', { kind: t(`injury.${catalog.injuries[player.injury.kind]!}`), count: player.injury.days })}
            </Chip>
          )}
          {player.susp > 0 && <Chip tone="warn">{t('player.suspended', { count: player.susp })}</Chip>}
          {player.listed && <Chip tone="warn">{t('player.listed')}</Chip>}
          {player.forLoan && <Chip tone="warn">{t('player.forLoan')}</Chip>}
          {player.loan && <Chip tone="accent">{t('player.onLoanFrom', { club: player.loan.from?.name ?? '' })}</Chip>}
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
          {groups.map((g) => (
            <section key={g.group}>
              <SectionTitle>{t(`attrGroup.${g.group}`)}</SectionTitle>
              <div className={`grid gap-x-4 gap-y-1.5 ${compareId !== null && other ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {Array.from({ length: g.to - g.from + 1 }, (_, i) => g.from + i).map((index) => (
                  <div key={index} className="flex min-h-8 items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">{t(`attr.${catalog.attrs[index]!}`)}</span>
                    <AttrBadge value={player.attrs[index]!} hi={player.attrsHi[index]!} />
                    {compareId !== null && other && (
                      <span className="opacity-70">
                        <AttrBadge value={other.attrs[index]!} />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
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
                  <span className="w-8 shrink-0 text-center">{t('cols.goals')}</span>
                  <span className="w-9 shrink-0 text-center">{t('cols.avg')}</span>
                </div>
                {player.history.map((h, i) => (
                  <div key={i} className="flex min-h-9 items-center gap-2 border-t border-line px-3 text-[13px]">
                    <span className="w-12 shrink-0 tabular-nums">{t('common.seasonShort', { from: h.season % 100, to: (h.season + 1) % 100 })}</span>
                    <span className="min-w-0 flex-1 truncate">{h.club || '–'}</span>
                    <span className="w-8 shrink-0 text-center tabular-nums">{h.apps}</span>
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
            <Fact label={t('player.value')} value={<span data-testid="player-value">{formatMoney(t, player.value)}</span>} />
            <Fact label={t('player.wage')} value={player.contract ? t('player.wagePerWeek', { wage: formatMoney(t, player.contract.wage) }) : '–'} />
            <Fact label={t('player.contractEnd')} value={player.contract ? formatDate(t, player.contract.end) : '–'} />
            {player.contract && <Fact label={t('contract.role')} value={t(`squadRole.${player.contract.role}`)} />}
            {player.contract && player.contract.appFee > 0 && <Fact label={t('contract.appFee')} value={formatMoney(t, player.contract.appFee)} />}
            {player.contract && player.contract.goalBonus > 0 && <Fact label={t('contract.goalBonus')} value={formatMoney(t, player.contract.goalBonus)} />}
            {player.contract && player.contract.clause > 0 && <Fact label={t('contract.clause')} value={formatMoney(t, player.contract.clause)} />}
            {player.loan && <Fact label={t('player.loanUntil')} value={formatDate(t, player.loan.until)} />}
            {player.loan && <Fact label={t('deal.share')} value={t('deal.percent', { share: player.loan.share })} />}
            {player.loan && player.loan.option > 0 && <Fact label={t('deal.option')} value={formatMoney(t, player.loan.option)} />}
            {market && player.club && <Fact label={t('player.asking')} value={formatMoney(t, market.asking)} />}
            {market && <Fact label={t('player.wageDemand')} value={t('player.wagePerWeek', { wage: formatMoney(t, market.wageDemand) })} />}
            {player.renewal && <Fact label={t('player.releaseCost')} value={formatMoney(t, player.renewal.releaseCost)} />}
          </div>

          {player.renewal && (
            <div className="flex flex-col gap-2">
              {player.renewal.cooldown && <p className="text-sm text-warn">{t('player.cooldown')}</p>}
              {player.pre && <p className="text-sm text-warn">{t('player.preLeaving', { club: player.pre.name })}</p>}
              {player.own && (
                <>
                  <Button variant="primary" block className="h-12" disabled={player.renewal.cooldown || player.pre !== null} onClick={() => setSheet('renew')} data-testid="renew">
                    {t('player.renew')}
                  </Button>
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
