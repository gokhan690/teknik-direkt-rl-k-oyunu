import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { DynamicsRow, TalkOutcome } from '../../engine';
import { useGame, useQuery } from '../store';
import { Chip, pctClass, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { PressMemory } from '../ui/PressMemory';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { TeamTalk } from '../ui/TeamTalk';

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/** Kadro dinamikleri: atmosfer, uyum, hiyerarşi, moral etkenleri, sözler ve birebir görüşme. */
export function Dynamics() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('dynamics');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [openId, setOpenId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<TalkOutcome | null>(null);
  if (!view || !catalog) return <Loading />;

  const player = view.players.find((p) => p.id === openId) ?? null;
  const close = () => {
    setOpenId(null);
    setOutcome(null);
  };
  const talk = async (topic: number) => {
    if (!player) return;
    const result = await cmd('talkToPlayer', { playerId: player.id, topic });
    if (result !== undefined) setOutcome(result);
  };
  const trend = (row: DynamicsRow) => (row.target > row.morale + 3 ? '↑' : row.target < row.morale - 3 ? '↓' : '→');
  const stat = (label: string, value: string | number, tone: string, testId: string) => (
    <div className="flex flex-col items-center rounded-xl border border-line bg-surface px-1 py-2">
      <span className={`text-xl font-semibold tabular-nums ${tone}`} data-testid={testId}>{value}</span>
      <span className="text-center text-[11px] leading-tight text-muted">{label}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 p-3" data-testid="dynamics">
      <div className="grid grid-cols-4 gap-2">
        {stat(t('dynamics.atmosphere'), view.atmosphere, pctClass(view.atmosphere + 15), 'dyn-atmosphere')}
        {stat(t('dynamics.cohesion'), view.cohesion, pctClass(view.cohesion + 20), 'dyn-cohesion')}
        {stat(t('dynamics.unhappy'), view.unhappy, view.unhappy > 0 ? 'text-danger' : '', 'dyn-unhappy')}
        {stat(t('dynamics.promises'), view.promises, view.promises > 0 ? 'text-warn' : '', 'dyn-promises')}
      </div>
      <TeamTalk />

      <section>
        <SectionTitle>{t('dynamics.groups')}</SectionTitle>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {view.groups.map((g) => (
            <li key={g.key} className="flex min-h-11 items-center gap-2 px-3" data-testid="dyn-group">
              <span className="min-w-0 flex-1 truncate text-[15px]">{t(`dynamics.group.${g.key}`)}</span>
              <span className="text-[12px] text-muted">{t('dynamics.groupCount', { count: g.count })}</span>
              <span className={`w-8 text-right text-[14px] font-semibold tabular-nums ${pctClass(g.morale + 15)}`}>{g.morale}</span>
            </li>
          ))}
        </ul>
      </section>

      {[0, 1, 2].map((tier) => {
        const rows = view.players.filter((p) => p.tier === tier);
        if (rows.length === 0) return null;
        return (
          <section key={tier}>
            <SectionTitle trailing={tier === 0 ? <span className="text-[12px] text-muted">{t('dynamics.moraleCol')}</span> : undefined}>
              {t(`dynamics.tier.${tier}`)}
            </SectionTitle>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(row.id)}
                    className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                    data-testid="dyn-row"
                  >
                    <PosTag pos={catalog.positions[row.pos]!} line={catalog.posLine[row.pos]!} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{row.name}</span>
                      {(row.wantAway || row.promise || row.concern) && (
                        <span className="block truncate text-[12px] text-muted">
                          {row.wantAway
                            ? t('dynamics.wantAway')
                            : row.promise
                              ? t('dynamics.promiseLine', { kind: t(`dynamics.promise.${row.promise.kind}`), days: row.promise.days })
                              : t(`mood.${row.concern}`)}
                        </span>
                      )}
                    </span>
                    {row.wantAway && <Chip tone="danger">{t('dynamics.awayChip')}</Chip>}
                    <span className="w-4 text-center text-[13px] text-muted" aria-hidden="true">{trend(row)}</span>
                    <span className={`w-8 text-right text-[14px] font-semibold tabular-nums ${pctClass(row.morale + 15)}`}>{row.morale}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <PressMemory />

      <Sheet open={player !== null} title={player?.name ?? ''} onClose={close}>
        {player && outcome === null && (
          <div className="flex flex-col gap-3 pb-2" data-testid="dyn-sheet">
            <div className="rounded-xl border border-line px-3">
              <div className="flex min-h-11 items-center justify-between border-b border-line">
                <span className="text-[13px] text-muted">{t('dynamics.moraleNow')}</span>
                <span className={`font-semibold tabular-nums ${pctClass(player.morale + 15)}`}>
                  {player.morale} {trend(player)} {player.target}
                </span>
              </div>
              {player.factors.map((f) => (
                <div key={f.key} className="flex min-h-10 items-center justify-between border-b border-line last:border-b-0" data-testid="dyn-factor">
                  <span className="text-[14px]">{t(`mood.${f.key}`)}</span>
                  <span className={`tabular-nums ${f.value > 0 ? 'text-tier-3' : 'text-danger'}`}>{signed(f.value)}</span>
                </div>
              ))}
              {player.factors.length === 0 && <p className="py-3 text-[13px] text-muted">{t('dynamics.noFactors')}</p>}
            </div>
            {player.promise && (
              <p className="text-[13px] text-warn">
                {t('dynamics.promiseLine', { kind: t(`dynamics.promise.${player.promise.kind}`), days: player.promise.days })}
              </p>
            )}
            {player.topics.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {player.topics.map((topic) => (
                  <Button key={topic} className="h-12 px-2 text-[14px]" disabled={busy} onClick={() => void talk(topic)} data-testid={`talk-topic-${topic}`}>
                    {t(`talk.topic.${topic}`)}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted">{player.wait > 0 ? t('talk.wait', { count: player.wait }) : t('talk.none')}</p>
            )}
            <Button block className="h-12" onClick={() => navigate(`/game/player/${player.id}`)} data-testid="dyn-profile">
              {t('dynamics.profile')}
            </Button>
          </div>
        )}
        {player && outcome !== null && (
          <div className="flex flex-col gap-3 pb-2" data-testid="talk-outcome">
            <p className="text-[15px] leading-relaxed">{t(`talk.reaction.${outcome.reaction}`, { name: player.name })}</p>
            <div className="flex min-h-11 items-center justify-between rounded-xl border border-line px-3">
              <span className="text-[13px] text-muted">{t('cols.moraleLong')}</span>
              <span className={`tabular-nums ${outcome.delta > 0 ? 'text-tier-3' : outcome.delta < 0 ? 'text-danger' : ''}`} data-testid="talk-delta">
                {signed(outcome.delta)}
              </span>
            </div>
            {outcome.promise >= 0 && <p className="text-[13px] text-warn">{t(`talk.promised.${outcome.promise}`)}</p>}
            <Button variant="primary" block className="h-12" onClick={close} data-testid="talk-close">
              {t('common.close')}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
