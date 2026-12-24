import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { OvrBadge, PosCell } from '../ui/badges';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { ShortName } from '../ui/ShortName';
import { Loading, SectionTitle } from '../ui/SubHeader';

/** Gözlem: gözlemci görevleri (lig, gençler, serbestler; tek oyuncu görevi oyuncu ekranından) ve raporlar. */
export function Scouting() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('scouting');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [picking, setPicking] = useState(false);
  if (!view || !catalog) return <Loading />;
  const free = view.scouts - view.busy;
  const label = (kind: number, name: string, nation: string) => (kind <= 1 && name ? t(`scout.kindNamed.${kind}`, { name: nation ? t('scout.leagueOf', { name, nation }) : name }) : t(`scout.kind.${kind}`));
  const start = async (kind: number, target: number) => {
    if ((await cmd('startScouting', { kind, target })) !== undefined) setPicking(false);
  };
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="scouting">
      <section>
        <SectionTitle trailing={<span className="text-[12px] text-muted" data-testid="scout-count">{t('scout.busy', { busy: view.busy, total: view.scouts })}</span>}>
          {t('scout.missions')}
        </SectionTitle>
        {view.missions.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-4 text-center text-[14px] text-muted">{t('scout.noMissions')}</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {view.missions.map((m) => (
              <li key={m.id} className="flex min-h-13 items-center gap-2 py-1.5 pr-1 pl-3" data-testid="scout-mission">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{label(m.kind, m.name, m.nation)}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {t('scout.missionLine', { date: formatDate(t, m.until), count: m.daysLeft })}
                    {m.kind !== 0 ? ` · ${t('scout.found', { count: m.found })}` : ''}
                  </span>
                </span>
                <Button className="shrink-0 px-3" onClick={() => void cmd('cancelScouting', { id: m.id })} data-testid="scout-cancel">
                  {t('scout.cancel')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Button disabled={free <= 0} onClick={() => setPicking(true)} data-testid="scout-league">
            {t('scout.kind.1')}
          </Button>
          <Button disabled={free <= 0} onClick={() => void start(2, -1)} data-testid="scout-young">
            {t('scout.kind.2')}
          </Button>
          <Button disabled={free <= 0} onClick={() => void start(3, -1)} data-testid="scout-free">
            {t('scout.kind.3')}
          </Button>
        </div>
        <p className="mt-2 text-[12px] leading-snug text-muted">{t('scout.hint', { league: view.days[1], young: view.days[2], free: view.days[3], player: view.days[0] })}</p>
      </section>
      <section>
        <SectionTitle>{t('scout.reports')}</SectionTitle>
        {view.reports.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-4 text-center text-[14px] text-muted">{t('scout.noReports')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {view.reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-line bg-surface" data-testid="scout-report">
                <p className="flex items-baseline justify-between gap-2 px-3 pt-2 text-[13px]">
                  <span className="min-w-0 truncate font-semibold">{label(r.kind, r.name, r.nation)}</span>
                  <span className="shrink-0 text-[12px] text-muted">{formatDate(t, r.date)}</span>
                </p>
                {r.players.length === 0 ? (
                  <p className="px-3 py-2 text-[13px] text-muted">{t('scout.emptyReport')}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {r.players.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => navigate(`/game/player/${p.id}`)}
                          className="flex min-h-12 w-full items-center gap-2 px-3 py-1.5 text-left active:bg-surface-2"
                          data-testid="scout-report-player"
                        >
                          <PosCell pos={p.positions[0]!} also={p.also} catalog={catalog} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px]">
                              <ShortName first={p.first} last={p.last} />
                            </span>
                            <span className="block truncate text-[11px] text-muted">
                              {t('youth.age', { age: p.age })} · {p.club ? p.club.short : t('player.freeAgent')}
                            </span>
                          </span>
                          <OvrBadge value={p.ovr} hi={p.ovrHi} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <Sheet open={picking} title={t('scout.pickLeague')} onClose={() => setPicking(false)}>
        <div className="flex flex-col gap-2 pb-2">
          {view.comps.map((c) => (
            <Button key={c.id} block className="h-12" onClick={() => void start(1, c.id)} data-testid="scout-comp">
              <span className="min-w-0 leading-tight">
                <span className="block truncate">{c.name}</span>
                <span className="block truncate text-[12px] font-normal text-muted" data-testid="scout-comp-nation">{c.nation}</span>
              </span>
            </Button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
