import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGame, useQuery } from '../store';
import { OvrBadge, PosTag } from '../ui/badges';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

const FOCUS = [0, 1, 2, 3] as const;

/** Antrenman: takımın yoğunluğu ve odağı, oyuncuların bireysel odağı; seçimin etkileri yüzdeyle gösterilir. */
export function Training() {
  const { t } = useTranslation();
  const view = useQuery('training');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [editing, setEditing] = useState<number | null>(null);
  if (!view || !catalog) return <Loading />;
  const player = view.players.find((p) => p.id === editing);
  const effect = (key: 'growth' | 'injury' | 'recovery' | 'sharp', goodHigh: boolean) => {
    const value = view.effects[key];
    const tone = value === 100 ? 'text-ink' : value > 100 === goodHigh ? 'text-tier-3' : 'text-danger';
    return (
      <div className="flex items-center justify-between gap-2 py-1 text-[14px]">
        <span className="text-muted">{t(`training.effect.${key}`)}</span>
        <span className={`tabular-nums ${tone}`}>%{value}</span>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="training">
      <section>
        <SectionTitle trailing={<span className="text-[12px] text-muted">{t('training.facility', { level: view.facility })}</span>}>
          {t('training.intensity')}
        </SectionTitle>
        <Segment
          label={t('training.intensity')}
          value={view.intensity}
          onChange={(intensity) => void cmd('setTraining', { intensity, focus: view.focus })}
          testId="training-intensity"
          options={[0, 1, 2].map((value) => ({ value, label: t(`training.level.${value}`) }))}
        />
        <div className="mt-2 rounded-xl border border-line bg-surface px-3 py-1.5" data-testid="training-effects">
          {effect('growth', true)}
          {effect('sharp', true)}
          {effect('recovery', true)}
          {effect('injury', false)}
        </div>
      </section>
      <section>
        <SectionTitle>{t('training.teamFocus')}</SectionTitle>
        <Segment
          label={t('training.teamFocus')}
          value={view.focus}
          onChange={(focus) => void cmd('setTraining', { intensity: view.intensity, focus })}
          testId="training-focus"
          options={FOCUS.map((value) => ({ value, label: t(`training.focus.${value}`) }))}
        />
        <p className="mt-2 text-[12px] leading-snug text-muted">{t('training.focusHint')}</p>
      </section>
      <section>
        <SectionTitle>{t('training.ownFocus')}</SectionTitle>
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {view.players.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setEditing(p.id)}
                className="flex min-h-12 w-full items-center gap-2 px-3 py-1.5 text-left active:bg-surface-2"
                data-testid="training-player"
              >
                <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                <span className="min-w-0 flex-1 truncate text-[15px]">
                  <span className="text-muted">{p.first.charAt(0)}.</span> {p.last}
                </span>
                <span className={`shrink-0 text-[13px] ${p.focus === 0 ? 'text-muted' : 'text-accent'}`}>{t(`training.focus.${p.focus}`)}</span>
                <OvrBadge value={p.ovr} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Sheet open={player !== undefined} title={player ? `${player.first} ${player.last}` : ''} onClose={() => setEditing(null)}>
        {player && (
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-[13px] text-muted">{t('training.ownFocusHint')}</p>
            <Segment
              label={t('training.ownFocus')}
              value={player.focus}
              onChange={(focus) => {
                void cmd('setPlayerFocus', { playerId: player.id, focus });
                setEditing(null);
              }}
              testId="training-player-focus"
              options={FOCUS.map((value) => ({ value, label: t(`training.focus.${value}`) }))}
            />
          </div>
        )}
      </Sheet>
    </div>
  );
}
