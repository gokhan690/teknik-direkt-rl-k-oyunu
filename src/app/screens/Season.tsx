import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { cupName } from '../i18n/cup';
import { formatRating } from '../i18n/format';
import { leagueLabel } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { usePrimaryAction } from '../store/ui';
import { ClubBadge } from '../ui/badges';
import { TrophyIcon } from '../ui/icons';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { useReturnState } from '../ui/useReturn';

/** Sezon özeti: şampiyonlar, yükselen ve düşenler, ödüller. Sezon sonunda yeni sezona buradan geçilir. */
export function Season() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const pending = useGame((s) => s.shell?.pending === 'seasonEnd');
  const cmd = useGame((s) => s.cmd);
  const [season, setSeason] = useReturnState<number | null>('season/year', null);
  const view = useQuery('seasonSummary', season === null ? {} : { season });

  usePrimaryAction(
    pending
      ? {
          label: t('season.next'),
          testId: 'season-next',
          onClick: () => void cmd('ackSeasonEnd', {}).then((result) => result !== undefined && navigate('/game/home', { replace: true })),
        }
      : null,
  );

  if (view === null) return <Navigate to="/game/home" replace />;
  if (!view) {
    return (
      <>
        <SubHeader title={t('season.title')} backTo="/game/home" />
        <Loading />
      </>
    );
  }
  const titles = [
    ...(view.userTitles.league ? [{ key: 'league', title: t('season.champion'), name: view.userComp.name }] : []),
    ...view.userTitles.cups.map((c, i) => ({ key: `cup${i}`, title: t('season.cupWon'), name: cupName(t, c) })),
  ];
  const label = (year: number) => t('common.seasonLong', { from: year, to: (year + 1) % 100 });

  return (
    <div data-testid="season-summary">
      <SubHeader title={t('season.title')} subtitle={label(view.season)} backTo="/game/home" />
      <div className="flex flex-col gap-4 p-3">
        {view.seasons.length > 1 && (
          <label>
            <span className="sr-only">{t('season.pick')}</span>
            <select
              className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink"
              value={view.season}
              onChange={(e) => setSeason(Number(e.target.value))}
            >
              {[...view.seasons].reverse().map((year) => (
                <option key={year} value={year}>
                  {label(year)}
                </option>
              ))}
            </select>
          </label>
        )}
        {view.userClub && titles.length > 0 && (
          <section className="overflow-hidden rounded-xl border border-white/20 bg-band text-on-band" data-testid="season-titles">
            {titles.map((x) => (
              <div key={x.key} className="flex items-center gap-3 border-t border-white/15 px-4 py-3 first:border-t-0">
                <span className="flex w-11 shrink-0 justify-center">
                  <TrophyIcon className={x.key === 'league' ? 'size-11' : 'size-8'} />
                </span>
                <p className="min-w-0 flex-1 leading-tight">
                  <span className={`block font-extrabold ${x.key === 'league' ? 'text-[24px]' : 'text-[17px]'}`}>{x.title}</span>
                  <span className="block text-[14px] text-on-band/80">{x.name}</span>
                </p>
              </div>
            ))}
          </section>
        )}
        {view.userClub && (
          <div className="flex items-center gap-3 rounded-xl border border-accent/60 bg-accent/10 p-3" data-testid="season-user">
            <ClubBadge club={view.userClub} size={40} />
            <p className="min-w-0 flex-1 text-[15px]">{t('season.userLine', { club: view.userClub.name, comp: view.userComp.name, pos: view.userPos })}</p>
          </div>
        )}
        {view.comps.map((c) => (
          <section key={c.comp.id}>
            <SectionTitle>{leagueLabel(t, c.label)}</SectionTitle>
            {c.short && <p className="-mt-1 mb-1.5 text-[12px] text-muted" data-testid="season-short">{t('season.shortLeague')}</p>}
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {c.playoff && (
                <div className="flex min-h-11 items-center gap-2 px-3" data-testid="season-champion">
                  <ClubBadge club={c.champion} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-muted">{t('season.playoffChampion')}</span>
                    <span className="block text-[14px] font-semibold text-good">{c.champion.name}</span>
                  </span>
                </div>
              )}
              {c.top.map((row, i) => (
                <div key={row.club.id} className="flex min-h-10 items-center gap-2 px-3">
                  <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{i + 1}</span>
                  <ClubBadge club={row.club} size={20} />
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${i === 0 && !c.playoff ? 'font-semibold text-good' : ''}`}>{row.club.name}</span>
                  <span className="shrink-0 text-[14px] font-bold tabular-nums">{row.pts}</span>
                </div>
              ))}
              {c.promoted.length > 0 && (
                <p className="px-3 py-2 text-[13px]">
                  <span className="text-good">{t('season.promoted')}</span> {c.promoted.map((club) => club.short).join(', ')}
                </p>
              )}
              {c.relegated.length > 0 && (
                <p className="px-3 py-2 text-[13px]">
                  <span className="text-danger">{t('season.relegated')}</span> {c.relegated.map((club) => club.short).join(', ')}
                </p>
              )}
            </div>
          </section>
        ))}
        <section>
          <SectionTitle>{t('season.awards')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {view.awards.map((award, i) => (
              <div key={i} className="flex min-h-12 items-center gap-2 px-3 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px]">{award.name}</span>
                  <span className="block text-[12px] leading-snug text-muted">
                    {t(`season.award.${award.kind}`)} · {leagueLabel(t, award.compName)} · {award.clubName}
                    {award.kind === 'bestManager' && award.value >= 0 && ` · ${t(award.value > 0 ? 'season.gain' : 'season.gainNone', { count: award.value })}`}
                  </span>
                </span>
                {award.kind !== 'bestManager' && (
                  <span className="shrink-0 text-[15px] font-bold tabular-nums">{award.kind === 'bestPlayer' ? formatRating(award.value) : award.value}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
