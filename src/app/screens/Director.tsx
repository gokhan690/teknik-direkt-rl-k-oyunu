import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CatalogView, PlayerRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Chip, OvrBadge, PosCell } from '../ui/badges';
import { Button } from '../ui/Button';
import { joinName } from '../ui/ShortName';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';

/** Öneri satırı: oyuncuya dokununca sayfası açılır, sağda (varsa) tek dokunuşluk iş. */
function Row({ player, catalog, line, note, action, testId }: {
  player: PlayerRow;
  catalog: CatalogView;
  line: string;
  note?: string;
  action?: ReactNode;
  testId: string;
}) {
  const navigate = useNavigate();
  return (
    <li className="flex min-h-14 items-center gap-2 px-3 py-1" data-testid={testId}>
      <button type="button" onClick={() => navigate(`/game/player/${player.id}`)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left active:opacity-70">
        <PosCell pos={player.positions[0]!} also={player.also} catalog={catalog} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px]">{joinName(player.first, player.last)}</span>
          {note !== undefined && <span className="block text-[12px] leading-tight text-muted">{note}</span>}
          <span className="block text-[12px] leading-tight whitespace-pre-line text-muted tabular-nums">{line}</span>
        </span>
        <OvrBadge value={player.ovr} hi={player.ovrHi} />
      </button>
      {action}
    </li>
  );
}

const LIST = 'divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface';

/** Sportif direktörün önerileri: transfer adayları, satılabilecekler ve sözleşmeler. Hiçbir işi kendisi yapmaz. */
export function Director() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('director');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);

  if (!view || !catalog) {
    return (
      <>
        <SubHeader title={t('director.title')} backTo="/game/staff" />
        <Loading />
      </>
    );
  }
  if (!view.director) {
    return (
      <div data-testid="director">
        <SubHeader title={t('director.title')} backTo="/game/staff" />
        <div className="flex flex-col gap-3 p-3">
          <p className="text-[14px] leading-snug text-muted">{t('director.none')}</p>
          <Button variant="primary" block className="h-12" onClick={() => navigate('/game/staff')}>{t('director.toStaff')}</Button>
        </div>
      </div>
    );
  }
  const empty = (key: string) => <p className="rounded-xl border border-line bg-surface px-3 py-3 text-[13px] text-muted">{t(key)}</p>;
  return (
    <div data-testid="director">
      <SubHeader title={t('director.title')} subtitle={t('director.subtitle', { name: view.director.name, lands: view.director.lands })} backTo="/game/staff" />
      <div className="flex flex-col gap-4 p-3">
        <p className="text-[13px] leading-snug text-muted">{t('director.decide')}</p>

        <section data-testid="director-targets">
          <SectionTitle trailing={<span className="shrink-0 text-[12px] text-muted tabular-nums">{t('director.budget', { budget: formatMoney(t, view.budget) })}</span>}>{t('director.targets')}</SectionTitle>
          {view.needs.length === 0 && empty('director.noNeed')}
          <div className="flex flex-col gap-3">
            {view.needs.map((need) => (
              <div key={need.group} data-testid="director-need">
                <p className="mb-1 text-[13px] leading-snug">
                  <span className="font-semibold">{t('director.needLine', { group: t(`transfers.groups.${need.group}`) })}</span>
                  {' · '}<span className="text-muted">{t(`director.need.${need.why}`)}</span>
                </p>
                {need.targets.length === 0 ? empty('director.noTarget') : (
                  <ul className={LIST}>
                    {need.targets.map((x) => (
                      <Row
                        key={x.player.id}
                        player={x.player}
                        catalog={catalog}
                        testId="director-target"
                        note={x.player.club?.name}
                        line={x.player.club === null ? t('director.askFree', { wage: formatMoney(t, x.wage) }) : t('director.ask', { ask: formatMoney(t, x.ask), wage: formatMoney(t, x.wage) })}
                        action={x.shortlisted
                          ? <Chip tone="good">{t('director.watched')}</Chip>
                          : <Button className="h-11 shrink-0 px-3 text-[13px]" disabled={busy} onClick={() => void cmd('toggleShortlist', { playerId: x.player.id })} data-testid="director-watch">{t('director.watch')}</Button>}
                      />
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        <section data-testid="director-sales">
          <SectionTitle>{t('director.sales')}</SectionTitle>
          {view.sales.length === 0 ? empty('director.noSale') : (
            <ul className={LIST}>
              {view.sales.map((x) => (
                <Row
                  key={x.player.id}
                  player={x.player}
                  catalog={catalog}
                  testId="director-sale"
                  note={t(`director.why.${x.why}`)}
                  line={t('director.price', { low: formatMoney(t, x.low), high: formatMoney(t, x.high) })}
                  action={x.player.listed
                    ? <Chip tone="good">{t('director.listed')}</Chip>
                    : <Button className="h-11 shrink-0 px-3 text-[13px]" disabled={busy} onClick={() => void cmd('setListed', { playerId: x.player.id, listed: true })} data-testid="director-list">{t('director.list')}</Button>}
                />
              ))}
            </ul>
          )}
        </section>

        <section data-testid="director-renewals">
          <SectionTitle>{t('director.renewals')}</SectionTitle>
          {view.renewals.length === 0 ? empty('director.noRenewal') : (
            <ul className={LIST}>
              {view.renewals.map((x) => (
                <Row
                  key={x.player.id}
                  player={x.player}
                  catalog={catalog}
                  testId="director-renewal"
                  line={t('director.renewLine', { year: x.end.year, wage: formatMoney(t, x.wage), demand: formatMoney(t, x.demand) })}
                  action={<Chip tone={x.keep ? 'good' : 'warn'}>{t(x.keep ? 'director.renewKeep' : 'director.renewDrop')}</Chip>}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
