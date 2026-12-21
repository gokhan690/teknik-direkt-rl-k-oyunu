import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGame, useQuery } from '../store';
import { Button } from '../ui/Button';
import { CensusBox } from '../ui/CensusBox';
import { ClubOverview } from '../ui/ClubOverview';
import { ListCard, ListRow } from '../ui/ListRow';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Tabs } from '../ui/Tabs';
import { Career } from './Career';
import { Facilities } from './Facilities';
import { Finance } from './Finance';

type Tab = 'overview' | 'career' | 'finance' | 'facilities' | 'game';
const TABS: readonly Tab[] = ['overview', 'career', 'finance', 'facilities', 'game'];

/** Payın yüzdesi (bir ondalık). */
const pct = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

function Game() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shell = useGame((s) => s.shell);
  const busy = useGame((s) => s.busy);
  const saveGame = useGame((s) => s.saveGame);
  const closeGame = useGame((s) => s.closeGame);
  const debug = useQuery('debug');
  const data = useQuery('dataInfo');
  const summary = useQuery('seasonSummary', {});
  const [notice, setNotice] = useState<string | null>(null);
  if (!shell) return null;

  const onSave = async () => {
    const slot = await saveGame();
    if (slot) setNotice(t('club.saved', { name: slot.name }));
  };
  const onMenu = async () => {
    await closeGame();
    navigate('/', { replace: true });
  };

  return (
    <div className="flex flex-col gap-5 p-3">
      <section>
        <SectionTitle>{t('club.saveSection')}</SectionTitle>
        <div className="flex flex-col gap-3">
          {notice !== null && (
            <p role="status" className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm" data-testid="notice">
              {notice}
            </p>
          )}
          <Button variant="secondary" block className="h-12" disabled={busy} onClick={() => void onSave()} data-testid="save-new">
            {t('club.saveNew')}
          </Button>
          <Button block className="h-12" onClick={() => navigate('/saves')} data-testid="manage-saves">
            {t('club.manageSaves')}
          </Button>
          {summary && (
            <Button block className="h-12" onClick={() => navigate('/game/season')} data-testid="past-seasons">
              {t('club.pastSeasons')}
            </Button>
          )}
          <Button block className="h-12" disabled={busy} onClick={() => void onMenu()} data-testid="to-menu">
            {t('club.toMenu')}
          </Button>
          <p className="text-center text-xs text-muted">{t('club.toMenuHint')}</p>
        </div>
      </section>
      <section data-testid="data-info">
        <SectionTitle>{t('club.data.title')}</SectionTitle>
        <ListCard>
          <ListRow
            title={t('club.data.version')}
            trailing={<span data-testid="data-version">{data ? (data.date ? t('club.data.versionDate', { version: data.version, date: data.date }) : data.version) : '…'}</span>}
          />
          <ListRow
            title={t('club.data.gen')}
            trailing={<span data-testid="data-gen">{data ? (data.gen > 0 ? t('club.data.genValue', { gen: data.gen }) : t('club.data.genLegacy')) : '…'}</span>}
          />
          <ListRow title={t('club.data.packPlayers')} trailing={data?.packPlayers ?? '…'} />
          <ListRow title={t('club.data.generated')} trailing={data?.generated ?? '…'} />
          <ListRow title={t('club.data.verified')} trailing={<span data-testid="data-verified">{data ? t('club.data.percent', { value: data.verifiedPct }) : '…'}</span>} />
          <ListRow title={t('club.data.deals')} trailing={data ? t('club.data.dealsValue', { verified: data.deals, estimate: data.dealsUnverified }) : '…'} />
        </ListCard>
        {data?.measure && (
          <div className="mt-3" data-testid="data-measure">
            <ListCard>
              <ListRow title={t('club.data.shareOfficial')} trailing={<span data-testid="data-share-official">{t('club.data.percent', { value: pct(data.measure.official, data.measure.cells) })}</span>} />
              <ListRow title={t('club.data.sharePress')} trailing={<span data-testid="data-share-press">{t('club.data.percent', { value: pct(data.measure.press, data.measure.cells) })}</span>} />
              <ListRow title={t('club.data.shareEstimate')} trailing={<span data-testid="data-share-estimate">{t('club.data.percent', { value: pct(data.measure.estimate, data.measure.cells) })}</span>} />
              <ListRow title={t('club.data.disclosedEnds')} trailing={<span data-testid="data-disclosed-ends">{data.measure.contractEnds}</span>} />
              <ListRow title={t('club.data.disclosedWages')} trailing={<span data-testid="data-disclosed-wages">{data.measure.wages}</span>} />
              <ListRow
                title={t('club.data.derivedWages')}
                trailing={<span data-testid="data-derived-wages">{data.measure.labels.find((r) => r.field === 'wage')?.counts[data.labels.indexOf('derived')] ?? 0}</span>}
              />
              <ListRow
                title={t('club.data.measuredAttrs')}
                trailing={<span data-testid="data-measured-attrs">{t('club.data.measuredAttrsValue', { direct: data.measure.directAttrs, computed: data.measure.computedAttrs })}</span>}
              />
            </ListCard>
            <p className="mt-2 text-xs text-muted">{t('club.data.shareHint')}</p>
            <SectionTitle>{t('club.data.labelCounts')}</SectionTitle>
            <ListCard>
              {data.measure.labels.map((row) => (
                <ListRow
                  key={row.field}
                  title={row.field.startsWith('attrs.') ? t('player.data.labels.group', { group: t(`attrGroup.${row.field.slice(6)}`) }) : t(`player.data.labels.field.${row.field}`)}
                  subtitle={<span className="block text-xs">{t('club.data.labelCountsRow', Object.fromEntries(data.labels.map((label, i) => [label, row.counts[i] ?? 0])))}</span>}
                />
              ))}
            </ListCard>
          </div>
        )}
        {data && !data.measure && <p className="mt-2 text-xs text-muted" data-testid="data-measure-none">{t('club.data.measureNone')}</p>}
        <p className="mt-2 text-xs text-muted">{t(data && data.verifiedPct === 0 ? 'club.data.hintNone' : 'club.data.hint')}</p>
        {data && (
          <div className="mt-4" data-testid="data-census">
            <SectionTitle>{t('club.data.census.title')}</SectionTitle>
            <CensusBox census={data.census} />
          </div>
        )}
        {data && data.coverage.clubs.length > 0 && (
          <div className="mt-3" data-testid="data-coverage">
            <SectionTitle>{t('club.data.coverage')}</SectionTitle>
            <ListCard>
              {data.coverage.clubs.map((c) => (
                <ListRow
                  key={c.club}
                  title={c.name}
                  subtitle={
                    <span className="block text-xs">
                      <span className="block">{t('club.data.coverageRow', { matched: c.matched, listed: c.listed, missing: c.missing, generated: c.generated })}</span>
                      <span className="block">{t(c.missingByLine.X > 0 ? 'club.data.coverageMissingOther' : 'club.data.coverageMissing', c.missingByLine)}</span>
                      <span className="block">{t('club.data.coverageDeals', { wages: c.wages, ends: c.ends, estimates: c.estimates })}</span>
                    </span>
                  }
                />
              ))}
            </ListCard>
            {data.coverage.clubs[0]?.date && (
              <p className="mt-2 text-xs text-muted">
                {t(data.coverage.clubs[0].atStart ? 'club.data.coverageDateStart' : 'club.data.coverageDate', { date: data.coverage.clubs[0].date })}
              </p>
            )}
          </div>
        )}
        {data && (
          <p className="mt-2 text-xs text-muted" data-testid="data-coverage-none">
            {data.coverage.none
              .map((n) => t('club.data.coverageNone', { name: n.name }))
              .concat(data.coverage.press.map((n) => t('club.data.coveragePress', { name: n.name })))
              .concat(t('club.data.coverageEurope'))
              .join(' ')}
          </p>
        )}
      </section>
      <section>
        <SectionTitle>{t('club.diagnostics')}</SectionTitle>
        <ListCard>
          <ListRow title={t('club.seed')} trailing={<span className="font-mono" data-testid="seed-value">{shell.seed}</span>} />
          <ListRow
            title={t('club.stateHash')}
            subtitle={
              <span className="font-mono text-xs" data-testid="state-hash">
                {debug?.stateHash ?? '…'}
              </span>
            }
          />
          <ListRow title={t('club.schema')} trailing={debug ? `v${debug.schemaVersion}` : '…'} />
          <ListRow title={t('club.engine')} trailing={debug?.engineVersion ?? '…'} />
          <ListRow title={t('club.players')} trailing={debug?.players ?? '…'} />
        </ListCard>
        <p className="mt-2 text-xs text-muted">{t('club.hashHint')}</p>
      </section>
    </div>
  );
}

/** Kulüp sekmesi: kulüp özeti, finans, tesisler ve oyun (kayıt, menü, tanılama). */
export function Club() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'overview';
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const view = useQuery('club', {}, tab === 'overview');
  const catalog = useQuery('catalog');
  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.club')}
        value={tab}
        onChange={(value) => setParams(value === 'overview' ? {} : { tab: value }, { replace: true })}
        options={TABS.map((value) => ({ value, label: t(`club.tab.${value}`) }))}
      />
      {tab === 'overview' && (view && catalog ? <ClubOverview view={view} catalog={catalog} userClub={userClub} /> : <Loading />)}
      {tab === 'career' && <Career />}
      {tab === 'finance' && <Finance />}
      {tab === 'facilities' && (
        <>
          <div className="px-3 pt-3">
            <ListCard>
              <ListRow title={t('staff.title')} subtitle={t('staff.cardHint')} onClick={() => navigate('/game/staff')} chevron testId="staff-open" />
            </ListCard>
          </div>
          <Facilities />
        </>
      )}
      {tab === 'game' && <Game />}
    </div>
  );
}
