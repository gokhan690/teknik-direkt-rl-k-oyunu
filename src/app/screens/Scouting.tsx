import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CatalogView, ScoutFilterView, ScoutingView } from '../../engine';
import { formatDate, formatMoney } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { OvrBadge, PosCell } from '../ui/badges';
import { Button } from '../ui/Button';
import { ANY_POSITION, PositionFilter, positionText, type PositionPick } from '../ui/PositionFilter';
import { Sheet } from '../ui/Sheet';
import { ShortName } from '../ui/ShortName';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

const AGES = [0, 19, 21, 24, 28] as const;
const VALUES = [0, 2_000_000, 10_000_000, 30_000_000] as const;

/** Süzgeçli aramanın ölçütleri tek satırda. */
function filterText(t: TFunction, catalog: CatalogView, f: ScoutFilterView): string {
  return [
    f.nation && nationName(t, f.nation), positionText(t, catalog, { positions: f.positions, playable: false }), f.maxAge > 0 && t('scout.filterAge', { age: f.maxAge }),
    f.maxValue > 0 && t('scout.filterValue', { value: formatMoney(t, f.maxValue) }),
  ].filter((x) => x).join(' · ');
}

/** Süzgeçli arama sayfası: ülke, mevki, yaş ve değer; süre seçilen ülkeye göre yazar. */
function FilterSheet({ view, catalog, open, onClose }: { view: ScoutingView; catalog: CatalogView; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [nation, setNation] = useState(-1);
  const [pos, setPos] = useState<PositionPick>(ANY_POSITION);
  const [maxAge, setMaxAge] = useState(0);
  const [maxValue, setMaxValue] = useState(0);
  const none = nation < 0 && pos.positions.length === 0 && maxAge === 0 && maxValue === 0;
  const days = view.nations.find((n) => n.id === nation)?.days ?? view.anyDays;
  const values = view.budget > 0 && !VALUES.some((v) => v === view.budget) ? [...VALUES, view.budget] : [...VALUES];
  return (
    <Sheet open={open} title={t('scout.filterTitle')} onClose={onClose}>
      <div className="flex flex-col gap-4 pb-2" data-testid="scout-filter">
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          {t('scout.country')}
          <select
            value={nation}
            onChange={(e) => setNation(Number(e.target.value))}
            className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none"
            data-testid="scout-filter-nation"
          >
            <option value={-1}>{t('scout.anyCountry')}</option>
            {view.nations.map((n) => <option key={n.id} value={n.id}>{nationName(t, n.name)}</option>)}
          </select>
        </label>
        <PositionFilter catalog={catalog} value={pos} onChange={setPos} mainOnly />
        <div>
          <p className="mb-1.5 text-sm text-muted">{t('scout.maxAge')}</p>
          <Segment label={t('scout.maxAge')} value={maxAge} onChange={setMaxAge} options={AGES.map((value) => ({ value, label: value === 0 ? t('transfers.any') : `≤${value}` }))} testId="scout-filter-age" />
        </div>
        <div>
          <p className="mb-1.5 text-sm text-muted">{t('scout.maxValue')}</p>
          <Segment
            label={t('scout.maxValue')}
            value={maxValue}
            onChange={setMaxValue}
            options={values.map((value) => ({ value, label: value === 0 ? t('transfers.any') : value === view.budget ? t('scout.myBudget') : formatMoney(t, value) }))}
            testId="scout-filter-value"
          />
        </div>
        <p className="text-[13px] leading-snug text-muted" data-testid="scout-filter-days">{t('scout.filterDays', { count: days })}</p>
        <Button
          variant="primary"
          block
          className="h-12"
          disabled={busy || none}
          onClick={() => void cmd('startScouting', { kind: 4, target: -1, filter: { nation, positions: [...pos.positions], maxAge, maxValue } }).then((id) => { if (id !== undefined) onClose(); })}
          data-testid="scout-filter-start"
        >
          {t('scout.filterStart')}
        </Button>
      </div>
    </Sheet>
  );
}

/** Gözlem: gözlemci görevleri (lig, gençler, serbestler; tek oyuncu görevi oyuncu ekranından) ve raporlar. */
export function Scouting() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('scouting');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [picking, setPicking] = useState(false);
  const [filtering, setFiltering] = useState(false);
  if (!view || !catalog) return <Loading />;
  const free = view.scouts - view.busy;
  const label = (kind: number, name: string, nation: string) => (kind <= 1 && name ? t(`scout.kindNamed.${kind}`, { name: nation ? t('scout.leagueOf', { name, nation: nationName(t, nation) }) : name }) : t(`scout.kind.${kind}`));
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
                  {m.filter && <span className="block text-[12px] leading-tight" data-testid="scout-mission-filter">{filterText(t, catalog, m.filter)}</span>}
                  <span className="block text-[12px] leading-tight text-muted">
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
        <Button variant="primary" block className="mt-2 h-12 text-[15px] leading-tight" disabled={free <= 0} onClick={() => setFiltering(true)} data-testid="scout-filter-open">
          {t('scout.filterOpen')}
        </Button>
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
                {r.filter && <p className="px-3 pt-0.5 text-[12px] leading-tight text-muted" data-testid="scout-report-filter">{filterText(t, catalog, r.filter)}</p>}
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
      <FilterSheet view={view} catalog={catalog} open={filtering} onClose={() => setFiltering(false)} />
      <Sheet open={picking} title={t('scout.pickLeague')} onClose={() => setPicking(false)}>
        <div className="flex flex-col gap-2 pb-2">
          {view.comps.map((c) => (
            <Button key={c.id} block className="h-12" onClick={() => void start(1, c.id)} data-testid="scout-comp">
              <span className="min-w-0 leading-tight">
                <span className="block truncate">{c.name}</span>
                <span className="block truncate text-[12px] font-normal text-muted" data-testid="scout-comp-nation">{nationName(t, c.nation)}</span>
              </span>
            </Button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
