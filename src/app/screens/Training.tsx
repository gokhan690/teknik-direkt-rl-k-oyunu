import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatPercent } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { OvrBadge, PosTag } from '../ui/badges';
import { Sheet } from '../ui/Sheet';
import { joinName, ShortName } from '../ui/ShortName';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

const FOCUS = [0, 1, 2, 3] as const;
const TEAM_FOCUS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** Bir güne verilebilen işler (engine/player/weekPlan.ts DAY_JOB sırası; maç günü takvimden gelir). */
const JOBS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const LOAD_TONE = ['text-muted', 'text-warn', 'text-danger', 'text-danger'] as const;
const selectClass = 'h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink focus:border-accent focus:outline-none';

/**
 * Antrenman: haftalık düzen (yoğunluk ve odak), gün gün program ya da yardımcı hocanın programı; altında oyuncuların bireysel
 * odağı. Seçimin etkileri yüzdeyle gösterilir.
 */
export function Training() {
  const { t } = useTranslation();
  const view = useQuery('training');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const [editing, setEditing] = useState<number | null>(null);
  if (!view || !catalog) return <Loading />;
  const player = view.players.find((p) => p.id === editing);
  const mode = view.program.mode;
  const effect = (key: 'growth' | 'injury' | 'recovery' | 'sharp', goodHigh: boolean) => {
    const value = view.effects[key];
    const tone = value === 100 ? 'text-ink' : value > 100 === goodHigh ? 'text-tier-3' : 'text-danger';
    return (
      <div className="flex items-center justify-between gap-2 py-1 text-[14px]">
        <span className="text-muted">{t(`training.effect.${key}`)}</span>
        <span className={`tabular-nums ${tone}`}>{formatPercent(value)}</span>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="training">
      <section className="flex flex-col gap-2">
        <SectionTitle trailing={<span className="text-[12px] text-muted">{t('training.facility', { level: view.facility })}</span>}>
          {t('training.program.title')}
        </SectionTitle>
        <Segment
          label={t('training.program.title')}
          value={mode}
          onChange={(next) => void cmd('setProgram', { mode: next })}
          testId="training-program"
          options={[0, 1, 2].map((value) => ({ value, label: t(`training.program.mode.${value}`) }))}
        />
        <p className="text-[12px] leading-snug text-muted">{t(`training.program.hint.${mode}`)}</p>
        {mode === 1 && (
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={t('training.program.presets')}>
            {[0, 1, 2].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void cmd('setProgramPreset', { preset })}
                className="min-h-11 rounded-xl border border-line bg-surface px-1 text-[13px] leading-tight active:bg-surface-2"
                data-testid={`training-preset-${preset}`}
              >
                {t(`training.program.preset.${preset}`)}
              </button>
            ))}
          </div>
        )}
        {mode > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface" data-testid="training-week">
            {view.program.days.map((day) => (
              <li key={day.date.dayNumber} className="flex min-h-12 items-center gap-2 px-3 py-1" data-testid="training-day">
                <span className="w-24 shrink-0 text-[14px] leading-tight">
                  {t(`date.weekdays.${day.date.weekday}`)}
                  <span className="block text-[12px] text-muted">{formatDate(t, day.date)}</span>
                </span>
                {day.match ? (
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-accent" data-testid="training-match">
                    {t(day.match.home ? 'training.program.matchHome' : 'training.program.matchAway', { club: day.match.opponent.short })}
                  </span>
                ) : mode === 1 ? (
                  <select
                    className={`${selectClass} min-w-0 flex-1`}
                    aria-label={t(`date.weekdays.${day.date.weekday}`)}
                    value={day.job}
                    onChange={(e) => void cmd('setProgramDay', { weekday: day.date.weekday, job: Number(e.target.value) })}
                    data-testid={`training-job-${day.date.weekday}`}
                  >
                    {JOBS.map((job) => (
                      <option key={job} value={job}>
                        {t(`training.program.job.${job}`)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-[14px]" data-testid="training-job">
                    {t(`training.program.job.${day.job}`)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {mode === 0 && (
          <Segment
            label={t('training.intensity')}
            value={view.intensity}
            onChange={(intensity) => void cmd('setTraining', { intensity, focus: view.focus })}
            testId="training-intensity"
            options={[0, 1, 2].map((value) => ({ value, label: t(`training.level.${value}`) }))}
          />
        )}
        <div className="rounded-xl border border-line bg-surface px-3 py-1.5" data-testid="training-effects">
          {effect('growth', true)}
          {effect('sharp', true)}
          {effect('recovery', true)}
          {effect('injury', false)}
        </div>
        {mode > 0 && <p className="text-[12px] leading-snug text-muted">{t('training.program.effectsHint')}</p>}
      </section>
      {mode === 0 && (
        <section>
          <SectionTitle>{t('training.teamFocus')}</SectionTitle>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={t('training.teamFocus')}>
            {TEAM_FOCUS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={view.focus === value}
                onClick={() => void cmd('setTraining', { intensity: view.intensity, focus: value })}
                className={`min-h-11 rounded-xl border px-1 text-[13px] leading-tight ${view.focus === value ? 'border-accent bg-accent/15 font-semibold text-accent' : 'border-line bg-surface text-ink active:bg-surface-2'}`}
                data-testid={`training-focus-${value}`}
              >
                {t(`training.focus.${value}`)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] leading-snug text-muted">{t('training.focusHint')}</p>
        </section>
      )}
      <section>
        <SectionTitle>{t('training.summary')}</SectionTitle>
        {view.summary.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-muted" data-testid="training-summary-empty">
            {t('training.summaryEmpty')}
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface" data-testid="training-summary">
            {view.summary.map((row) => (
              <li key={row.id} className="flex min-h-11 items-center justify-between gap-2 px-3 text-[14px]">
                <span className="min-w-0 truncate">
                  <ShortName first={row.first} last={row.last} />
                </span>
                <span className={`shrink-0 tabular-nums ${row.delta > 0 ? 'text-tier-3' : 'text-danger'}`}>
                  {t(row.delta > 0 ? 'training.summaryUp' : 'training.summaryDown', { count: Math.abs(row.delta) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <SectionTitle>{t('training.ownFocus')}</SectionTitle>
        <p className="mb-2 text-[12px] leading-snug text-muted">{t('training.loadHint')}</p>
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
                  <ShortName first={p.first} last={p.last} />
                </span>
                <span className="flex shrink-0 flex-col items-end text-[12px] leading-tight">
                  <span className={p.focus === 0 && p.retrain < 0 ? 'text-muted' : 'text-accent'}>
                    {p.retrain >= 0 ? `→ ${t(`pos.${catalog.positions[p.retrain]!}`)} ${p.retrainFam}/20` : t(`training.focus.${p.focus}`)}
                  </span>
                  {p.habitTrain && (
                    <span className="text-accent" data-testid="training-habit-row">
                      {t('training.habitRow', { habit: t(`habit.${catalog.habits[p.habitTrain.habit]!}`), value: p.habitTrain.progress })}
                    </span>
                  )}
                  <span className={LOAD_TONE[p.load]} data-testid="training-load">
                    {p.load === 3 ? t('training.load.3') : `${t('training.load.label')}: ${t(`training.load.${p.load}`)}`}
                  </span>
                </span>
                <OvrBadge value={p.ovr} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Sheet open={player !== undefined} title={player ? joinName(player.first, player.last) : ''} onClose={() => setEditing(null)}>
        {player && (
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-[13px] text-muted">{t('training.ownFocusHint')}</p>
            <Segment
              label={t('training.ownFocus')}
              value={player.focus}
              onChange={(focus) => void cmd('setPlayerFocus', { playerId: player.id, focus })}
              testId="training-player-focus"
              options={FOCUS.map((value) => ({ value, label: t(`training.focus.${value}`) }))}
            />
            {player.canLearn.length > 0 && (
              <label>
                <span className="mb-1 block text-[13px] text-muted">{t('training.retrain')}</span>
                <select
                  className={selectClass}
                  value={player.retrain}
                  data-testid="training-retrain"
                  onChange={(e) => void cmd('setPlayerRetrain', { playerId: player.id, pos: Number(e.target.value) })}
                >
                  <option value={-1}>{t('training.retrainNone')}</option>
                  {player.canLearn.map((pos) => (
                    <option key={pos} value={pos}>
                      {t(`posName.${catalog.positions[pos]!}`)}
                    </option>
                  ))}
                </select>
                {player.retrain >= 0 && (
                  <span className="mt-1 block text-[12px] text-accent">
                    {t('training.retrainProgress', { pos: t(`posName.${catalog.positions[player.retrain]!}`), value: player.retrainFam })}
                  </span>
                )}
                <span className="mt-1 block text-[12px] leading-snug text-muted">{t('training.retrainHint')}</span>
              </label>
            )}
            {(player.habits.length > 0 || player.canLearnHabits.length > 0) && (
              <label>
                <span className="mb-1 block text-[13px] text-muted">{t('training.habit')}</span>
                <select
                  className={selectClass}
                  value={player.habitTrain ? `${player.habitTrain.learn ? 'L' : 'D'}${player.habitTrain.habit}` : '-1'}
                  data-testid="training-habit"
                  onChange={(e) => {
                    const v = e.target.value;
                    const habit = v === '-1' ? -1 : Number(v.slice(1));
                    void cmd('setPlayerHabit', { playerId: player.id, habit, learn: v.startsWith('L') });
                  }}
                >
                  <option value="-1">{t('training.habitNone')}</option>
                  {player.canLearnHabits.map((h) => (
                    <option key={`L${h}`} value={`L${h}`}>
                      {t('training.habitLearn', { habit: t(`habit.${catalog.habits[h]!}`) })}
                    </option>
                  ))}
                  {player.habits.map((h) => (
                    <option key={`D${h}`} value={`D${h}`}>
                      {t('training.habitDrop', { habit: t(`habit.${catalog.habits[h]!}`) })}
                    </option>
                  ))}
                </select>
                {player.habitTrain && (
                  <span className="mt-1 block text-[12px] text-accent">
                    {t('training.habitProgress', { habit: t(`habit.${catalog.habits[player.habitTrain.habit]!}`), value: player.habitTrain.progress })}
                  </span>
                )}
                <span className="mt-1 block text-[12px] leading-snug text-muted">{t('training.habitHint')}</span>
              </label>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
