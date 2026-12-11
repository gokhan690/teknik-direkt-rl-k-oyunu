import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Duty, Tactic, TacticPlayerView } from '../../engine';
import { useGame, useQuery } from '../store';
import { Chip, OvrBadge, ovrTier, pctClass, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { CloseIcon } from '../ui/icons';
import { Pitch } from '../ui/Pitch';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment } from '../ui/Tabs';

const TIER_RING = ['border-tier-0', 'border-tier-1', 'border-tier-2', 'border-tier-3', 'border-tier-4'];

const INSTRUCTIONS = [
  { key: 'mentality', levels: 5 },
  { key: 'tempo', levels: 3 },
  { key: 'width', levels: 3 },
  { key: 'pressing', levels: 3 },
  { key: 'defLine', levels: 3 },
  { key: 'passing', levels: 3 },
] as const;

/** Aç/kapa talimatlar. */
const TOGGLES = ['counter', 'counterPress', 'offsideTrap'] as const;

const INS = ['shoot', 'dribble', 'risk'] as const;

const SET_PIECES = ['captain', 'pens', 'freeKicks', 'corners'] as const;

const selectClass = 'h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink focus:border-accent focus:outline-none';

function clone(tactic: Tactic): Tactic {
  return { ...tactic, slots: tactic.slots.map((s) => ({ ...s, ins: [...s.ins] })), bench: [...tactic.bench] };
}

/** Taktik ekranı: diziliş, ilk 11 (sahada), roller, yedekler, takım talimatları ve duran top görevlileri. */
export function Tactics() {
  const { t } = useTranslation();
  const view = useQuery('tactic');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const live = useGame((s) => s.shell?.live === true);
  const [slotIndex, setSlotIndex] = useState<number | null>(null);
  const [benchOpen, setBenchOpen] = useState(false);

  if (!view || !catalog) return <Loading />;

  const { tactic, players } = view;
  const byId = new Map<number, TacticPlayerView>(players.map((p) => [p.id, p]));
  const formation = catalog.formations[tactic.formation]!;
  const apply = (next: Tactic) => void cmd('setTactic', { tactic: next }, { quiet: true });
  const name = (p: TacticPlayerView | undefined) => (p ? `${p.first.charAt(0)}. ${p.last}` : t('tactic.emptySlot'));

  const assign = (index: number, playerId: number) => {
    const next = clone(tactic);
    const target = next.slots[index]!;
    const previous = target.player;
    const otherSlot = next.slots.findIndex((s) => s.player === playerId);
    const benchAt = next.bench.indexOf(playerId);
    if (otherSlot >= 0) next.slots[otherSlot]!.player = previous;
    else if (benchAt >= 0) {
      if (previous !== null) next.bench[benchAt] = previous;
      else next.bench.splice(benchAt, 1);
    }
    target.player = playerId;
    apply(next);
    setSlotIndex(null);
  };

  const slot = slotIndex === null ? null : tactic.slots[slotIndex]!;
  const slotFit = slotIndex === null ? undefined : view.fits[slotIndex];
  const candidates = slot ? [...players].sort((a, b) => b.posOvr[slot.pos]! - a.posOvr[slot.pos]! || a.id - b.id) : [];
  const inEleven = new Set(tactic.slots.map((s) => s.player));
  const onBench = new Set(tactic.bench);
  const reserves = players.filter((p) => !inEleven.has(p.id) && !onBench.has(p.id)).sort((a, b) => b.posOvr[b.bestPos]! - a.posOvr[a.bestPos]! || a.id - b.id);
  const eleven = tactic.slots.map((s) => (s.player === null ? undefined : byId.get(s.player))).filter((p): p is TacticPlayerView => p !== undefined);

  return (
    <div className="flex flex-col gap-4 p-3" data-testid="tactics">
      {live && <p className="rounded-xl border border-warn/50 bg-warn/10 px-3 py-2 text-sm text-warn">{t('tactic.liveNote')}</p>}
      {view.problems.length > 0 && (
        <div className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert" data-testid="tactic-problems">
          {view.problems.map((problem) => (
            <p key={problem}>{t(`problem.${problem}`)}</p>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{t('tactic.formation')}</span>
          <select
            className={selectClass}
            value={tactic.formation}
            disabled={live}
            onChange={(e) => void cmd('setFormation', { formation: Number(e.target.value) }, { quiet: true })}
            data-testid="formation"
          >
            {['4', '3', '5'].map((back) => (
              <optgroup key={back} label={t(`tactic.back.${back}`)}>
                {catalog.formations.map((f, i) =>
                  f.key.startsWith(back) ? (
                    <option key={f.key} value={i}>
                      {f.key}
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </select>
        </label>
        <Button className="shrink-0" disabled={live} onClick={() => void cmd('autoPick', {}, { quiet: true })} data-testid="auto-pick">
          {t('tactic.autoPick')}
        </Button>
      </div>

      <Pitch
        spots={tactic.slots.map((s, i) => {
          const p = s.player === null ? undefined : byId.get(s.player);
          const ovr = p ? p.posOvr[s.pos]! : 0;
          const misfit = p ? (view.fits[i]?.fam ?? 2) : 2;
          return {
            key: i,
            pos: s.pos,
            x: formation.slots[i]!.x,
            node: (
              <button
                type="button"
                disabled={live}
                onClick={() => setSlotIndex(i)}
                className="flex w-[4.5rem] flex-col items-center gap-0.5"
                data-testid="tactic-slot"
                aria-label={`${t(`posName.${catalog.positions[s.pos]!}`)}: ${name(p)}`}
              >
                <span
                  className={`flex size-9 items-center justify-center rounded-full border-2 bg-bg/80 text-[13px] font-bold tabular-nums ${p ? TIER_RING[ovrTier(ovr)] : 'border-danger text-danger'} ${p && !p.available ? 'opacity-50' : ''}`}
                >
                  {p ? ovr : '?'}
                </span>
                <span className="max-w-full truncate rounded bg-bg/70 px-1 text-[11px] leading-4">{p ? p.last : t('tactic.emptySlot')}</span>
                <span
                  className={`text-[9px] leading-3 ${misfit === 0 ? 'font-bold text-danger' : misfit === 1 ? 'text-warn' : 'text-white/60'}`}
                  data-testid={misfit < 2 ? 'slot-misfit' : undefined}
                >
                  {t(`pos.${catalog.positions[s.pos]!}`)}
                  {misfit < 2 ? ' !' : ''}
                </span>
              </button>
            ),
          };
        })}
      />

      <section>
        <SectionTitle trailing={<span className="text-[12px] text-muted">{t('tactic.benchCount', { count: tactic.bench.length, max: view.benchSize })}</span>}>
          {t('tactic.bench')}
        </SectionTitle>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {tactic.bench.map((id) => {
            const p = byId.get(id);
            if (!p) return null;
            return (
              <div key={id} className="flex min-h-12 items-center gap-2 pl-3" data-testid="bench-row">
                <PosTag pos={catalog.positions[p.bestPos]!} line={catalog.posLine[p.bestPos]!} />
                <span className="min-w-0 flex-1 truncate text-[15px]">{name(p)}</span>
                <span className={`text-[13px] tabular-nums ${pctClass(p.cond)}`}>{p.cond}</span>
                <OvrBadge value={p.posOvr[p.bestPos]!} />
                <button
                  type="button"
                  disabled={live}
                  aria-label={t('tactic.removeFromBench', { name: name(p) })}
                  onClick={() => apply({ ...clone(tactic), bench: tactic.bench.filter((b) => b !== id) })}
                  className="flex size-11 shrink-0 items-center justify-center text-muted active:bg-surface-2"
                >
                  <CloseIcon className="size-5" />
                </button>
              </div>
            );
          })}
          {tactic.bench.length < view.benchSize && (
            <button
              type="button"
              disabled={live}
              onClick={() => setBenchOpen(true)}
              className="flex min-h-12 w-full items-center justify-center text-[15px] text-accent active:bg-surface-2 disabled:opacity-50"
              data-testid="add-bench"
            >
              {t('tactic.addBench')}
            </button>
          )}
        </div>
      </section>

      <section>
        <SectionTitle>{t('tactic.instructions')}</SectionTitle>
        <div className="flex flex-col gap-3">
          {INSTRUCTIONS.map(({ key, levels }) => (
            <div key={key}>
              <p className="mb-1 text-[13px] text-muted">{t(`tactic.${key}.label`)}</p>
              <Segment
                label={t(`tactic.${key}.label`)}
                value={tactic[key]}
                testId={`instruction-${key}`}
                onChange={(value) => !live && apply({ ...clone(tactic), [key]: value })}
                options={Array.from({ length: levels }, (_, i) => ({ value: i + 1, label: t(`tactic.${key}.${i + 1}`) }))}
              />
            </div>
          ))}
          {TOGGLES.map((key) => (
            <div key={key}>
              <p className="mb-1 text-[13px] text-muted">{t(`tactic.${key}.label`)}</p>
              <Segment
                label={t(`tactic.${key}.label`)}
                value={tactic[key]}
                testId={`instruction-${key}`}
                onChange={(value) => !live && apply({ ...clone(tactic), [key]: value })}
                options={[0, 1].map((value) => ({ value, label: t(`tactic.toggle.${value}`) }))}
              />
              <p className="mt-1 text-[12px] leading-snug text-muted">{t(`tactic.${key}.hint`)}</p>
            </div>
          ))}
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.timeWasting.label')}</p>
            <Segment
              label={t('tactic.timeWasting.label')}
              value={tactic.timeWasting}
              testId="instruction-timeWasting"
              onChange={(value) => !live && apply({ ...clone(tactic), timeWasting: value })}
              options={[1, 2, 3].map((value) => ({ value, label: t(`tactic.timeWasting.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.focus.label')}</p>
            <Segment
              label={t('tactic.focus.label')}
              value={tactic.focus}
              testId="instruction-focus"
              onChange={(value) => !live && apply({ ...clone(tactic), focus: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.focus.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.flank.label')}</p>
            <Segment
              label={t('tactic.flank.label')}
              value={tactic.flank}
              testId="instruction-flank"
              onChange={(value) => !live && apply({ ...clone(tactic), flank: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.flank.${value}`) }))}
            />
            <p className="mt-1 text-[12px] leading-snug text-muted">{t('tactic.flank.hint')}</p>
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.guard.label')}</p>
            <Segment
              label={t('tactic.guard.label')}
              value={tactic.guard}
              testId="instruction-guard"
              onChange={(value) => !live && apply({ ...clone(tactic), guard: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.guard.${value}`) }))}
            />
            <p className="mt-1 text-[12px] leading-snug text-muted">{t('tactic.guard.hint')}</p>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>{t('tactic.presets')}</SectionTitle>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {view.presets.map((preset, i) => (
            <div key={i} className="flex min-h-14 items-center gap-2 px-3" data-testid="preset-row">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px]">{t('tactic.presetName', { n: i + 1 })}</span>
                <span className="block truncate text-[12px] text-muted" data-testid="preset-state">
                  {preset ?? t('tactic.presetEmpty')}
                </span>
              </span>
              <Button className="shrink-0" disabled={live || preset === null} onClick={() => void cmd('loadPreset', { slot: i }, { quiet: true })} data-testid="preset-load">
                {t('tactic.presetLoad')}
              </Button>
              <Button className="shrink-0" onClick={() => void cmd('savePreset', { slot: i }, { quiet: true })} data-testid="preset-save">
                {t('tactic.presetSave')}
              </Button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-muted">{t('tactic.presetHint')}</p>
      </section>

      <section>
        <SectionTitle>{t('tactic.setPieces')}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {SET_PIECES.map((key) => (
            <label key={key} className="min-w-0">
              <span className="mb-1 block text-[13px] text-muted">{t(`tactic.${key}`)}</span>
              <select
                className={selectClass}
                value={tactic[key] ?? ''}
                disabled={live}
                onChange={(e) => apply({ ...clone(tactic), [key]: e.target.value === '' ? null : Number(e.target.value) })}
              >
                <option value="">{t('tactic.auto')}</option>
                {eleven.map((p) => (
                  <option key={p.id} value={p.id}>
                    {name(p)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      <Sheet
        open={slot !== null}
        title={slot ? t(`posName.${catalog.positions[slot.pos]!}`) : ''}
        onClose={() => setSlotIndex(null)}
      >
        {slot && slotIndex !== null && (
          <div className="flex flex-col gap-3 pb-2">
            <label>
              <span className="mb-1 block text-[13px] text-muted">{t('tactic.role')}</span>
              <select
                className={selectClass}
                value={slot.role}
                data-testid="role"
                onChange={(e) => {
                  const next = clone(tactic);
                  next.slots[slotIndex]!.role = Number(e.target.value);
                  apply(next);
                }}
              >
                {catalog.rolesByPos[slot.pos]!.map((role) => (
                  <option key={role} value={role}>
                    {t(`role.${catalog.roles[role]!.key}`)}
                  </option>
                ))}
              </select>
            </label>
            {slot.player !== null && slotFit && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-[14px]" data-testid="role-fit">
                <span className="text-muted">{t('tactic.roleFit')}</span>
                <span className="flex items-center gap-2">
                  {slotFit.fam < 2 && <span className={slotFit.fam === 0 ? 'text-danger' : 'text-warn'}>{t(`tactic.famLevel.${slotFit.fam}`)}</span>}
                  <OvrBadge value={slotFit.role} />
                </span>
              </div>
            )}
            <div>
              <p className="mb-1 text-[13px] text-muted">{t('tactic.duty')}</p>
              <Segment
                label={t('tactic.duty')}
                value={slot.duty}
                onChange={(value) => {
                  const next = clone(tactic);
                  next.slots[slotIndex]!.duty = value as Duty;
                  apply(next);
                }}
                options={[0, 1, 2].map((value) => ({ value, label: t(`duty.${value}`) }))}
              />
            </div>
            {slotIndex > 0 &&
              INS.map((key, k) => (
                <div key={key}>
                  <p className="mb-1 text-[13px] text-muted">{t(`tactic.ins.${key}`)}</p>
                  <Segment
                    label={t(`tactic.ins.${key}`)}
                    value={slot.ins[k] ?? 1}
                    testId={`ins-${key}`}
                    onChange={(value) => {
                      const next = clone(tactic);
                      next.slots[slotIndex]!.ins[k] = value;
                      apply(next);
                    }}
                    options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.insLevel.${value}`) }))}
                  />
                </div>
              ))}
            <p className="text-[13px] text-muted">{t('tactic.pickPlayer')}</p>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {candidates.map((p) => {
                const current = slot.player === p.id;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={current}
                      onClick={() => assign(slotIndex, p.id)}
                      className={`flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2 ${current ? 'bg-accent/10' : ''}`}
                      data-testid="slot-candidate"
                    >
                      <PosTag pos={catalog.positions[p.bestPos]!} line={catalog.posLine[p.bestPos]!} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{name(p)}</span>
                        <span className="flex gap-1">
                          {inEleven.has(p.id) && <Chip tone="accent">{t('squad.xi')}</Chip>}
                          {onBench.has(p.id) && <Chip>{t('squad.bench')}</Chip>}
                          {p.injury && <Chip tone="danger">{t('player.injuredDays', { count: p.injury.days })}</Chip>}
                          {p.away > 0 && <Chip tone="warn">{t('player.awayDays', { count: p.away })}</Chip>}
                          {p.susp > 0 && <Chip tone="warn">{t('player.suspended', { count: p.susp })}</Chip>}
                        </span>
                      </span>
                      <span className={`text-[13px] tabular-nums ${pctClass(p.cond)}`}>{p.cond}</span>
                      <OvrBadge value={p.posOvr[slot.pos]!} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Sheet>

      <Sheet open={benchOpen} title={t('tactic.addBench')} onClose={() => setBenchOpen(false)}>
        <ul className="mb-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {reserves.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  apply({ ...clone(tactic), bench: [...tactic.bench, p.id] });
                  if (tactic.bench.length + 1 >= view.benchSize) setBenchOpen(false);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                data-testid="bench-candidate"
              >
                <PosTag pos={catalog.positions[p.bestPos]!} line={catalog.posLine[p.bestPos]!} />
                <span className="min-w-0 flex-1 truncate text-[15px]">{name(p)}</span>
                {!p.available && <Chip tone="danger">{t('tactic.unavailable')}</Chip>}
                <OvrBadge value={p.posOvr[p.bestPos]!} />
              </button>
            </li>
          ))}
          {reserves.length === 0 && <li className="px-3 py-4 text-center text-muted">{t('tactic.noReserves')}</li>}
        </ul>
      </Sheet>
    </div>
  );
}
