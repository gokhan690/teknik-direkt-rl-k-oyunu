import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useGame, useQuery } from '../store';
import { useKept } from '../store/kept';
import { ClubOverview } from '../ui/ClubOverview';
import { COLUMN_SETS, PlayerList, type ColumnSet } from '../ui/PlayerList';
import { Loading, SubHeader } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { useReturnState } from '../ui/useReturn';

/** Başka bir kulübün sayfası: özet ve kadro. */
export function ClubInfo() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const id = Number(useParams().id);
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const view = useQuery('club', { id }, Number.isInteger(id));
  const catalog = useQuery('catalog');
  const [tab, setTab] = useReturnState<'overview' | 'squad'>('club/tab', 'overview');
  const [columns, setColumns] = useKept<ColumnSet>('club/columns', 'general');
  const squad = useQuery('squad', { clubId: id }, tab === 'squad' && Number.isInteger(id));

  return (
    <div>
      <SubHeader title={view?.club.name ?? ''} subtitle={view?.comp.name} />
      <Tabs
        label={t('clubInfo.sections')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: t('clubInfo.tab.overview') },
          { value: 'squad', label: t('clubInfo.tab.squad') },
        ]}
      />
      {!view || !catalog ? (
        <Loading />
      ) : tab === 'overview' ? (
        <ClubOverview view={view} catalog={catalog} userClub={userClub} />
      ) : !squad ? (
        <Loading />
      ) : (
        <>
          <div className="px-3 pt-3 pb-2">
            <Segment
              label={t('squad.columns')}
              value={columns}
              onChange={setColumns}
              options={COLUMN_SETS.map((value) => ({ value, label: t(`squad.columnSet.${value}`) }))}
            />
          </div>
          <PlayerList rows={squad.players} catalog={catalog} columns={columns} empty={t('squad.empty')} onSelect={(row) => navigate(`/game/player/${row.id}`)} />
        </>
      )}
    </div>
  );
}
