import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CatalogView, ClubView } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { transferWhyText } from '../i18n/inbox';
import { nationName } from '../i18n/nations';
import { ClubBadge, Stars } from './badges';
import { FixtureRow } from './FixtureRow';
import { PlayerList } from './PlayerList';
import { SectionTitle } from './SubHeader';

/** Kulüp özeti: künye, kadro bilgisi, öne çıkan oyuncular, maçlar, son gelenlerin kaynağı ve geçmiş sezonlar. */
export function ClubOverview({ view, catalog, userClub }: { view: ClubView; catalog: CatalogView; userClub: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const facts: [string, React.ReactNode][] = [
    ['city', view.city],
    ['league', t('clubInfo.leaguePos', { comp: view.comp.name, pos: view.pos })],
    ...(view.ground ? ([['ground', view.ground]] as [string, React.ReactNode][]) : []),
    ['stadium', t('clubInfo.capacity', { count: view.stadium, formatted: formatNumber(view.stadium) })],
    ...(view.president ? ([['president', view.president]] as [string, React.ReactNode][]) : []),
    ...(view.own ? [] : ([['manager', view.manager ? view.manager.name : t('clubInfo.noManager')]] as [string, React.ReactNode][])),
    ...(!view.own && view.manager?.fullName ? ([['managerFull', view.manager.fullName]] as [string, React.ReactNode][]) : []),
    ['formation', view.formation],
    ['squad', t('clubInfo.squadLine', { count: view.squadSize, age: formatNumber(view.avgAge) })],
    ['squadValue', formatMoney(t, view.squadValue)],
    ...(view.longDebt > 0 ? ([['longDebt', formatMoney(t, view.longDebt)]] as [string, React.ReactNode][]) : []),
    // Kulübün kalıcı kimliği (hoca değişse de kalır).
    ['transferIdent', t(`clubInfo.ident.transfer.${view.ident.transfer}`)],
    ['youthIdent', t('clubInfo.ident.youthLine', { trust: t(`clubInfo.ident.trust.${view.ident.youth}`), profile: t(`clubInfo.ident.profile.${view.ident.profile}`) })],
  ];
  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="flex items-center gap-3">
        <ClubBadge club={view.club} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold" data-testid="club-title">
            {view.club.name}
          </p>
          <p className="truncate text-[13px] text-muted">{nationName(t, view.nation)}</p>
        </div>
        <Stars half={view.rep} />
      </div>
      <div className="rounded-xl border border-line bg-surface px-3">
        {facts.map(([key, value]) => (
          <div key={key} className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0" data-testid={`club-fact-${key}`}>
            <span className="shrink-0 text-[13px] text-muted">{t(`clubInfo.${key}`)}</span>
            <span className="min-w-0 text-right text-[14px] leading-tight">{value}</span>
          </div>
        ))}
      </div>
      <section>
        <SectionTitle>{t('clubInfo.topPlayers')}</SectionTitle>
        <div className="overflow-hidden rounded-xl border border-line">
          <PlayerList rows={view.top} catalog={catalog} columns="general" empty="" onSelect={(row) => navigate(`/game/player/${row.id}`)} />
        </div>
      </section>
      {view.next.length > 0 && (
        <section>
          <SectionTitle>{t('clubInfo.next')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.next.map((f) => (
              <FixtureRow key={f.id} fixture={f} userClub={userClub} />
            ))}
          </div>
        </section>
      )}
      {view.last.length > 0 && (
        <section>
          <SectionTitle>{t('clubInfo.last')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.last.map((f) => (
              <FixtureRow key={f.id} fixture={f} userClub={userClub} />
            ))}
          </div>
        </section>
      )}
      {view.arrivals.length > 0 && (
        <section data-testid="club-arrivals">
          <SectionTitle>{t('clubInfo.arrivals.title')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.arrivals.map((a) => (
              <button
                key={a.player}
                type="button"
                className="flex min-h-11 w-full items-center gap-2 px-3 py-1 text-left text-[14px]"
                onClick={() => navigate(`/game/player/${a.player}`)}
                data-testid="club-arrival-row"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{a.name}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {a.from ? t('clubInfo.arrivals.fromClub', { origin: t(`clubInfo.arrivals.origin.${a.origin}`), club: a.from.name }) : t(`clubInfo.arrivals.origin.${a.origin}`)}
                  </span>
                  {a.why > 0 && (
                    <span className="block text-[12px] leading-snug text-muted" data-testid="club-arrival-why">
                      {t('clubInfo.arrivals.why', { why: transferWhyText(t, a.why, a.whyParam) })}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block">{a.fee > 0 ? formatMoney(t, a.fee) : t('clubInfo.arrivals.noFee')}</span>
                  <span className="block text-[12px] text-muted">{t('player.wagePerWeek', { wage: formatMoney(t, a.wage) })}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {view.history.length > 0 && (
        <section>
          <SectionTitle>{t('clubInfo.history')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.history.map((h) => (
              <div key={h.season} className="flex min-h-10 items-center gap-2 px-3 text-[14px]">
                <span className="w-14 shrink-0 tabular-nums">{t('common.seasonShort', { from: h.season % 100, to: (h.season + 1) % 100 })}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{h.compName}</span>
                <span className="shrink-0 tabular-nums">{t('clubInfo.historyLine', { pos: h.pos, pts: h.pts })}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
