import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CatalogView, ClubView } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { ClubBadge, Stars } from './badges';
import { FixtureRow } from './FixtureRow';
import { PlayerList } from './PlayerList';
import { SectionTitle } from './SubHeader';

/** Kulüp özeti: künye, kadro bilgisi, öne çıkan oyuncular, maçlar ve geçmiş sezonlar. */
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
    ['formation', view.formation],
    ['squad', t('clubInfo.squadLine', { count: view.squadSize, age: formatNumber(view.avgAge) })],
    ['squadValue', formatMoney(t, view.squadValue)],
  ];
  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="flex items-center gap-3">
        <ClubBadge club={view.club} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold" data-testid="club-title">
            {view.club.name}
          </p>
          <p className="truncate text-[13px] text-muted">{view.nation}</p>
        </div>
        <Stars half={view.rep} />
      </div>
      <div className="rounded-xl border border-line bg-surface px-3">
        {facts.map(([key, value]) => (
          <div key={key} className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
            <span className="shrink-0 text-[13px] text-muted">{t(`clubInfo.${key}`)}</span>
            <span className="truncate text-[14px]">{value}</span>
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
