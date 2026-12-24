import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useGame, useQuery } from '../store';
import { useKept } from '../store/kept';
import { AttrBadge, Chip, ClubBadge, OvrBadge, PosCell, PosTag, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { joinName, ShortName } from '../ui/ShortName';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

/** Altyapı: U19 kadrosu (dokununca özellikler, odak, A takıma çıkarma) ve U19 ligi puan durumu. */
export function Youth() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('youth');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [part, setPart] = useKept<'players' | 'table'>('youth/part', 'players');
  const [openId, setOpenId] = useState<number | null>(null);
  if (!view || !catalog) return <Loading />;
  const player = view.players.find((p) => p.id === openId);
  const keeper = player?.positions[0] === 0;
  const groups = catalog.attrGroups.filter((g) => (keeper ? g.group !== 'technical' : g.group !== 'goalkeeping'));

  const onPromote = async (id: number) => {
    const promoted = await cmd('promoteYouth', { playerId: id });
    if (promoted === undefined) return;
    setOpenId(null);
    navigate(`/game/player/${promoted}`);
  };
  const onRelease = async (id: number) => {
    if ((await cmd('releaseYouth', { playerId: id })) !== undefined) setOpenId(null);
  };

  return (
    <div className="flex flex-col gap-3 p-3" data-testid="youth">
      <p className="text-[12px] leading-snug text-muted" data-testid="youth-summary">
        {t('youth.summary', { count: view.players.length, max: view.max, level: view.facility })}
      </p>
      <Segment
        label={t('squad.youth')}
        value={part}
        onChange={setPart}
        testId="youth-part"
        options={[
          { value: 'players', label: t('youth.players') },
          { value: 'table', label: t('youth.table') },
        ]}
      />
      {part === 'players' ? (
        view.players.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted">{t('youth.empty')}</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {view.players.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(p.id)}
                  className="flex min-h-13 w-full items-center gap-2 px-3 py-1.5 text-left active:bg-surface-2"
                  data-testid="youth-row"
                >
                  <PosCell pos={p.positions[0]!} also={p.also} catalog={catalog} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">
                      <ShortName first={p.first} last={p.last} />
                    </span>
                    <span className="flex min-h-4 items-center gap-1 text-[11px] text-muted">
                      {t('youth.age', { age: p.age })}
                      {p.leaving && <Chip tone="warn">{t('youth.leaving')}</Chip>}
                    </span>
                  </span>
                  <Stars half={p.pot} />
                  <OvrBadge value={p.ovr} />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : (
        <section data-testid="youth-table">
          <SectionTitle>{t('youth.tableTitle', { round: view.round })}</SectionTitle>
          <ol className="divide-y divide-line rounded-xl border border-line bg-surface">
            {view.table.map((row, i) => (
              <li key={row.club.id} className={`flex min-h-11 items-center gap-2 px-3 text-[14px] ${row.own ? 'bg-accent/10 font-semibold' : ''}`}>
                <span className="w-5 shrink-0 text-right text-muted tabular-nums">{i + 1}</span>
                <ClubBadge club={row.club} size={22} />
                <span className="min-w-0 flex-1 truncate">{row.club.short}</span>
                <span className="w-7 shrink-0 text-center text-muted tabular-nums">{row.played}</span>
                <span className="w-8 shrink-0 text-center text-muted tabular-nums">{row.gd > 0 ? `+${row.gd}` : row.gd}</span>
                <span className="w-7 shrink-0 text-center font-semibold tabular-nums">{row.points}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Sheet open={player !== undefined} title={player ? joinName(player.first, player.last) : ''} onClose={() => setOpenId(null)}>
        {player && (
          <div className="flex flex-col gap-3 pb-2" data-testid="youth-sheet">
            <div className="flex items-center gap-2">
              <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                {[player.positions[0]!, ...player.also].map((pos) => (
                  <PosTag key={pos} pos={catalog.positions[pos]!} line={catalog.posLine[pos]!} />
                ))}
              </span>
              <Stars half={player.pot} />
              <OvrBadge value={player.ovr} />
            </div>
            <p className="text-[13px] text-muted">{t('youth.line', { age: player.age, apps: player.apps, goals: player.goals })}</p>
            {groups.map((g) => (
              <section key={g.group}>
                <SectionTitle>{t(`attrGroup.${g.group}`)}</SectionTitle>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {g.list.map((index) => (
                    <div key={index} className="flex min-h-8 items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px]">{t(`attr.${catalog.attrs[index]!}`)}</span>
                      <AttrBadge value={player.attrs[index]!} invert={catalog.invertedAttrs.includes(index)} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <div>
              <p className="mb-1.5 text-[13px] text-muted">{t('training.ownFocus')}</p>
              <Segment
                label={t('training.ownFocus')}
                value={player.focus}
                onChange={(focus) => void cmd('setPlayerFocus', { playerId: player.id, focus })}
                testId="youth-focus"
                options={[0, 1, 2, 3].map((value) => ({ value, label: t(`training.focus.${value}`) }))}
              />
            </div>
            <p className="text-[13px] leading-snug text-muted" data-testid="youth-no-deal">{t('youth.noDeal')}</p>
            <Button
              variant="primary"
              block
              className="h-12"
              disabled={!player.canPromote || view.squadFull || player.foreignFull}
              onClick={() => void onPromote(player.id)}
              data-testid="youth-promote"
            >
              {t(!player.canPromote ? 'youth.tooYoung' : view.squadFull ? 'youth.squadFull' : player.foreignFull ? 'youth.foreignFull' : 'youth.promote')}
            </Button>
            <Button block className="h-12 text-danger" onClick={() => void onRelease(player.id)} data-testid="youth-release">
              {t('youth.release')}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
