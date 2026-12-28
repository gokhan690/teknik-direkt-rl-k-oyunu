import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Duty, Tactic, TacticPlayerView } from '../../engine';
import { nationName } from '../i18n/nations';
import { useGame, useQuery, useStale } from '../store';
import { Chip, OvrBadge, ovrTier, pctClass, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { CandidateHead, CandidateRow } from '../ui/CandidateRow';
import { cloneTactic } from '../ui/cloneTactic';
import { CloseIcon } from '../ui/icons';
import { PieceDials } from '../ui/PieceDials';
import { Pitch } from '../ui/Pitch';
import { spreadSpots } from '../ui/pitchSpread';
import { ActorList, ConflictList, HabitNoteList, PhaseOverlay, PhaseSwitch, phaseSpot, PlanGrid, SecondCost, SlotPlanInfo, type Phase } from '../ui/PlanParts';
import { PlanSheet } from '../ui/PlanSheet';
import { layoutSlots, planStatusText, presetText, shapeName, variantDiff, variantName } from '../ui/planText';
import { ShapeSelect } from '../ui/ShapeSelect';
import { Sheet } from '../ui/Sheet';
import { joinName, shortName } from '../ui/ShortName';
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

/** Hareket talimatları [ileri koşu, genişlik, geri dönüş, pres] (TacticSlot.mv sırası). */
const MV = ['run', 'width', 'back', 'press'] as const;

/** Kayıtlı düzen yuvalarının adları. */
const PRESET_LETTERS = ['A', 'B', 'C'];

const SET_PIECES = ['captain', 'pens', 'freeKicks', 'corners'] as const;

const selectClass = 'h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink focus:border-accent focus:outline-none';

/** Sahadaki kısa işaret: oyuncu sıradaki maçta neden yok (sakat, cezalı, milli izin ya da kayıt/hak engeli). */
function missingKey(p: TacticPlayerView): 'injured' | 'suspended' | 'away' | 'other' {
  const first = p.blocks[0];
  return first === 'injured' || first === 'suspended' || first === 'away' ? first : 'other';
}

/**
 * Taktik ekranı: en üstte diziliş ve ilk 11 (sahada), altında oyun planı, varyant, faz görünümleri (top bizde / rakipte / geçiş),
 * roller ve kilitli görevler, yedekler, takım talimatları, kayıtlı düzenler ve duran top görevlileri.
 */
export function Tactics() {
  const { t } = useTranslation();
  const view = useQuery('tactic');
  const catalog = useQuery('catalog');
  const stale = useStale('tactic');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const live = useGame((s) => s.shell?.live === true);
  const [slotIndex, setSlotIndex] = useState<number | null>(null);
  const [slotTab, setSlotTab] = useState<'who' | 'settings'>('who');
  const [selected, setSelected] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('base');
  // Top rakipteyken yer değiştirme: ilk dokunulan oyuncu (ikincisine dokununca yerleri değişir).
  const [swapFrom, setSwapFrom] = useState<number | null>(null);
  const [benchOpen, setBenchOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState<boolean | null>(null);
  const [previewPlan, setPreviewPlan] = useState<number | null>(null);

  if (!view || !catalog) return <Loading />;

  const { tactic, players, plan: panel } = view;
  const second = panel.second;
  // Top rakipte görünümünde ikinci diziliş varsa saha o dizilişi gösterir: mevkiler ve güçler oradaki yere göredir.
  const swapping = phase === 'opp' && second !== null;
  const byId = new Map<number, TacticPlayerView>(players.map((p) => [p.id, p]));
  const formation = catalog.formations[tactic.formation]!;
  const layout = layoutSlots(catalog, tactic.formation, tactic.variant);
  const apply = (next: Tactic) => void cmd('setTactic', { tactic: next }, { quiet: true });
  const name = (p: TacticPlayerView | undefined) => (p ? shortName(p.first, p.last) : t('tactic.emptySlot'));
  const slotName = (i: number): string => {
    const s = tactic.slots[i];
    if (!s) return '';
    return `${name(s.player === null ? undefined : byId.get(s.player))} (${t(`pos.${catalog.positions[s.pos]!}`)})`;
  };
  // Dokununca alt sayfa "yerine kim" listesiyle açılır; sayfa kapanınca oyuncunun hücum hedefi ve kapattığı bölge sahada görünür kalır.
  const tapSlot = (i: number) => {
    if (swapping && i > 0) {
      setSelected(i);
      if (swapFrom === null) setSwapFrom(i);
      else {
        if (swapFrom !== i) void cmd('swapSecond', { a: swapFrom, b: i }, { quiet: true });
        setSwapFrom(null);
        setSelected(null);
      }
      return;
    }
    setSelected(i);
    setSlotTab('who');
    setSlotIndex(i);
  };
  const oneOff = panel.oneOff;
  const twin = formation.twin >= 0 ? catalog.formations[formation.twin] : undefined;

  const slot = slotIndex === null ? null : tactic.slots[slotIndex]!;
  const slotFit = slotIndex === null ? undefined : view.fits[slotIndex];
  const candidates = slot ? [...players].sort((a, b) => b.posOvr[slot.pos]! - a.posOvr[slot.pos]! || a.id - b.id) : [];
  // Faz görünümünde oyuncular iç içe girer: okunabilsin diye çizimde azıcık ayrılırlar.
  const phaseAt = phase === 'base' ? null : spreadSpots(tactic.slots.map((_, i) => phaseSpot(panel, phase, i)!));
  const inEleven = new Set(tactic.slots.map((s) => s.player));
  const onBench = new Set(tactic.bench);
  const reserves = players.filter((p) => !inEleven.has(p.id) && !onBench.has(p.id)).sort((a, b) => b.posOvr[b.bestPos]! - a.posOvr[a.bestPos]! || a.id - b.id);
  const eleven = tactic.slots.map((s) => (s.player === null ? undefined : byId.get(s.player))).filter((p): p is TacticPlayerView => p !== undefined);
  // Sıradaki maçta oynayamayanlar, nedenleriyle: maç kadrosundakiler öne gelir. Kıta listesi nedeni varsa liste açık başlar.
  const blocked = players.filter((p) => p.blocks.length > 0).sort((x, y) => Number(inEleven.has(y.id) || onBench.has(y.id)) - Number(inEleven.has(x.id) || onBench.has(x.id)) || y.posOvr[y.bestPos]! - x.posOvr[x.bestPos]! || x.id - y.id);
  // Kalıcı ilk 11'de kalan sakat/cezalı oyuncu hata değildir: maça çıkarken yerine başkası seçilir, dönünce yeri durur.
  const missing = eleven.filter((p) => !p.available);
  const errors = view.problems.filter((problem) => problem !== 'unavailable');
  const showBlocked = blockedOpen ?? blocked.some((p) => p.blocks.some((b) => b.startsWith('euro')));

  const assign = (index: number, playerId: number) => {
    const next = cloneTactic(tactic);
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

  return (
    <div className="flex flex-col gap-4 p-3" data-testid="tactics" aria-busy={stale}>
      {view.national && (
        <p className="rounded-xl border border-accent bg-accent/10 px-3 py-2 text-sm leading-snug" data-testid="tactic-national">
          {t('tactic.national', { nation: nationName(t, view.national.name) })}
        </p>
      )}
      {live && <p className="rounded-xl border border-warn/50 bg-warn/10 px-3 py-2 text-sm text-warn">{t('tactic.liveNote')}</p>}
      {errors.length > 0 && (
        <div className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert" data-testid="tactic-problems">
          {errors.map((problem) => (
            <p key={problem}>{t(`problem.${problem}`)}</p>
          ))}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex gap-2">
          <ShapeSelect
            catalog={catalog}
            label={t('tactic.second.own')}
            value={tactic.formation}
            disabled={live}
            onChange={(formation) => void cmd('setFormation', { formation }, { quiet: true })}
            testId="formation"
          />
          <ShapeSelect
            catalog={catalog}
            label={t('tactic.second.opp')}
            value={second ? second.formation : -1}
            same={t('tactic.second.same')}
            disabled={live}
            onChange={(formation) => {
              setSwapFrom(null);
              setPhase(formation < 0 ? 'base' : 'opp');
              void cmd('setSecond', { formation }, { quiet: true });
            }}
            testId="second-formation"
          />
        </div>
        <div className="flex items-center gap-2" data-testid="plan-card">
          <p className="min-w-0 flex-1 line-clamp-2 pl-1 text-[14px] leading-tight font-semibold" data-testid="plan-status">
            {shapeName(t, catalog, tactic.formation, tactic.variant)} · {planStatusText(t, catalog, panel.plan, panel.custom)}
          </p>
          <Button className="shrink-0" disabled={live} onClick={() => void cmd('autoPick', {}, { quiet: true })} data-testid="auto-pick">
            {t('tactic.autoPickShort')}
          </Button>
          <Button className="shrink-0" disabled={live || busy || !panel.canUndo} onClick={() => void cmd('undoTactic', {}, { quiet: true })} data-testid="plan-undo">
            {t('tactic.plan.undo')}
          </Button>
        </div>
        <Pitch
          overlay={<PhaseOverlay panel={panel} slot={selected} />}
          spots={tactic.slots.map((s, i) => {
            const p = s.player === null ? undefined : byId.get(s.player);
            const shownPos = swapping ? second.pos[i]! : s.pos;
            const ovr = p ? p.posOvr[shownPos]! : 0;
            const misfit = p ? (swapping ? p.fam[shownPos]! : (view.fits[i]?.fam ?? 2)) : 2;
            const at = phaseAt?.[i];
            const isSel = selected === i;
            const out = p && !p.available ? missingKey(p) : null;
            return {
              key: i,
              pos: s.pos,
              x: at ? at.x : (layout[i]?.x ?? 0.5),
              ...(at ? { row: at.row } : {}),
              node: (
                <button
                  type="button"
                  disabled={live}
                  onClick={() => tapSlot(i)}
                  className="flex w-[4.5rem] flex-col items-center gap-0.5"
                  data-testid="tactic-slot"
                  aria-pressed={isSel}
                  aria-label={`${t(`posName.${catalog.positions[shownPos]!}`)}: ${name(p)}${out ? ` (${t(`tactic.missing.${out}`)})` : ''}`}
                >
                  <span
                    className={`relative flex size-9 items-center justify-center rounded-full border-2 bg-bg/80 text-[13px] font-bold tabular-nums ${!p ? 'border-danger text-danger' : out ? 'border-dashed border-warn text-white/60' : TIER_RING[ovrTier(ovr)]} ${isSel ? 'ring-2 ring-accent ring-offset-1 ring-offset-[#12331f]' : ''}`}
                  >
                    {p ? ovr : '?'}
                    {s.lock === 1 && <span className="absolute -top-1 -right-1 size-3 rounded-full border border-bg bg-warn" aria-hidden="true" data-testid="slot-locked" />}
                    {/* Mevki (oynayamıyorsa nedeni) dairenin üst kenarında durur: adın altında olsa arkadaki oyuncunun dairesi örterdi. */}
                    {out ? (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded bg-warn px-1 text-[10px] leading-3.5 font-semibold whitespace-nowrap text-bg" data-testid="slot-missing">
                        {t(`tactic.missing.${out}`)}
                      </span>
                    ) : (
                      <span
                        className={`absolute -top-2 left-1/2 -translate-x-1/2 rounded bg-bg/90 px-1 text-[10px] leading-3.5 font-semibold whitespace-nowrap ${misfit === 0 ? 'text-danger' : misfit === 1 ? 'text-warn' : 'text-white/80'}`}
                        data-testid={misfit < 2 ? 'slot-misfit' : 'slot-pos'}
                      >
                        {t(`pos.${catalog.positions[shownPos]!}`)}
                        {misfit < 2 ? ' !' : ''}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate rounded bg-bg/70 px-1 text-[11px] leading-4">{p ? p.last : t('tactic.emptySlot')}</span>
                </button>
              ),
            };
          })}
        />
        {missing.length > 0 && (
          <p className="px-1 text-[12px] leading-snug text-warn" data-testid="tactic-missing">
            {t('tactic.missing.note', { names: missing.map((p) => p.last).join(', ') })}
          </p>
        )}
        <PhaseSwitch
          value={phase}
          onChange={(next) => {
            setSwapFrom(null);
            setPhase(next);
          }}
        />
        {!swapping && <p className="text-[12px] leading-snug text-muted">{t(`tactic.plan.phaseHint.${phase}`)}</p>}
        {swapping && (
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3 py-2" data-testid="second-card">
            <p className="text-[14px] font-semibold">{t('tactic.second.title', { shape: shapeName(t, catalog, second.formation, second.variant) })}</p>
            <SecondCost second={second} label={slotName} />
            <p className={`text-[13px] leading-snug ${swapFrom === null ? 'text-muted' : 'text-accent'}`} data-testid="second-swap">
              {swapFrom === null ? t('tactic.second.swapHint') : t('tactic.second.swapPick', { name: slotName(swapFrom) })}
            </p>
            {catalog.formations[second.formation]!.variants.length > 1 && (
              <select
                className={selectClass}
                aria-label={t('tactic.plan.variant')}
                value={second.variant}
                disabled={live}
                onChange={(e) => void cmd('setSecond', { formation: second.formation, variant: Number(e.target.value) }, { quiet: true })}
                data-testid="second-variant"
              >
                {catalog.formations[second.formation]!.variants.map((v, vi) => (
                  <option key={`${v.key}-${vi}`} value={vi}>
                    {variantName(t, catalog, second.formation, vi)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {twin && (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] leading-snug" data-testid="plan-twin">
            {t('tactic.plan.twin', { a: formation.key, b: twin.key })}
          </p>
        )}
      </section>

      {(blocked.length > 0 || view.euro) && (
        <section className="overflow-hidden rounded-xl border border-line bg-surface" data-testid="blocked-players">
          {view.euro && (
            <p className="px-3 pt-2 text-[12px] leading-snug text-muted" data-testid="blocked-euro">
              {t(view.euro.open ? 'tactic.blocked.euroOpen' : 'tactic.blocked.euroClosed', { count: view.euro.count, max: view.euro.max })}
            </p>
          )}
          {blocked.length > 0 && (
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-[13px] active:bg-surface-2"
              aria-expanded={showBlocked}
              onClick={() => setBlockedOpen(!showBlocked)}
              data-testid="blocked-toggle"
            >
              <span className="min-w-0 font-semibold">{t('tactic.blocked.title', { count: blocked.length })}</span>
              <span className="shrink-0 text-accent">{t(showBlocked ? 'tactic.blocked.hide' : 'tactic.blocked.show')}</span>
            </button>
          )}
          {showBlocked && blocked.length > 0 && (
            <ul className="divide-y divide-line border-t border-line">
              {blocked.map((p) => (
                <li key={p.id} className="px-3 py-2" data-testid="blocked-row">
                  <p className="truncate text-[14px]">
                    {joinName(p.first, p.last)}
                  </p>
                  {p.blocks.map((b) => (
                    <p key={b} className={`text-[12px] leading-snug ${b.startsWith('euro') || b.startsWith('league') ? 'text-warn' : 'text-muted'}`} data-testid="blocked-reason">
                      {t(`tactic.block.${b}`)}
                    </p>
                  ))}
                  {(inEleven.has(p.id) || onBench.has(p.id)) && <p className="text-[12px] leading-snug text-muted">{t('tactic.blocked.inSquad')}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <SectionTitle>{t('tactic.plan.pick')}</SectionTitle>
        <PlanGrid catalog={catalog} plan={panel.plan} custom={panel.custom} disabled={live} onPick={setPreviewPlan} />
        <div className="mt-2 flex flex-col gap-2 empty:hidden">
          {oneOff && (
            <div className="flex flex-col gap-2 rounded-lg bg-accent/10 px-3 py-2 text-[13px] leading-snug" data-testid="plan-once-note">
              <p>{t('tactic.plan.onceNote', { plan: presetText(t, catalog, oneOff) })}</p>
              <Button disabled={live} onClick={() => void cmd('clearOneOff', {}, { quiet: true })} data-testid="plan-clear-once">
                {t('tactic.plan.clearOnce')}
              </Button>
            </div>
          )}
          {panel.conflicts.length > 0 && (
            <ConflictList
              catalog={catalog}
              conflicts={panel.conflicts}
              slots={tactic.slots}
              label={slotName}
              disabled={live || busy}
              onFix={(index) => void cmd('fixPlan', { index }, { quiet: true })}
            />
          )}
          <HabitNoteList catalog={catalog} notes={panel.habitNotes} label={slotName} />
        </div>
        <div className="mt-3">
          <p className="mb-1 text-[13px] text-muted">{t('tactic.plan.mirror.label')}</p>
          <Segment
            label={t('tactic.plan.mirror.label')}
            value={panel.mirror}
            testId="plan-mirror"
            onChange={(mirror) => !live && void cmd('setMirror', { mirror }, { quiet: true })}
            options={[0, 1].map((value) => ({ value, label: t(`tactic.plan.mirror.${value}`) }))}
          />
          <p className="mt-1 text-[12px] leading-snug text-muted">{t('tactic.plan.mirrorHint')}</p>
        </div>
      </section>

      {formation.variants.length > 1 && (
        <section>
          <SectionTitle>{t('tactic.plan.variantFamily', { formation: formation.key })}</SectionTitle>
          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={t('tactic.plan.variant')} data-testid="variant">
            {formation.variants.map((v, vi) => {
              const active = vi === tactic.variant;
              const diff = variantDiff(catalog, tactic.formation, vi);
              const fits = diff.changed
                .map((c) => {
                  const id = tactic.slots[c.slot]?.player;
                  const p = id === null || id === undefined ? undefined : byId.get(id);
                  return p ? t('tactic.plan.variantFit', { name: p.last, a: p.posOvr[c.from], b: p.posOvr[c.to] }) : null;
                })
                .filter((x): x is string => x !== null);
              return (
                <button
                  key={`${v.key}-${vi}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={live}
                  onClick={() => !active && void cmd('setVariant', { variant: vi }, { quiet: true })}
                  className={`flex min-h-12 w-full flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left text-[13px] leading-snug ${active ? 'border-accent bg-accent/10' : 'border-line bg-surface active:bg-surface-2'}`}
                  data-testid="variant-option"
                >
                  <span className={`text-[15px] ${active ? 'font-semibold text-accent' : ''}`}>{variantName(t, catalog, tactic.formation, vi)}</span>
                  <span className="text-muted">{t(`tactic.plan.variantDesc.${v.key}`)}</span>
                  {diff.changed.length > 0 && (
                    <span>
                      {t('tactic.plan.variantPos', {
                        list: diff.changed.map((c) => `${t(`pos.${catalog.positions[c.from]!}`)} → ${t(`pos.${catalog.positions[c.to]!}`)}`).join(', '),
                      })}
                    </span>
                  )}
                  {fits.length > 0 && (
                    <span className="text-muted" data-testid="variant-fit">
                      {t('tactic.plan.variantFitTitle')}: {fits.join(' · ')}
                    </span>
                  )}
                  {vi > 0 && diff.changed.length === 0 && <span className="text-muted">{t('tactic.plan.variantShift', { count: diff.shifted })}</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
          <p className="text-[13px] font-semibold">{t('tactic.plan.actor.title')}</p>
          <ActorList actors={panel.actors} label={slotName} />
          <p className="text-[13px] leading-snug" data-testid="plan-top-risk">
            <span className="font-semibold text-danger">{t('tactic.plan.topRisk')}: </span>
            {t(`tactic.plan.risk.${panel.topRisk}`)}
          </p>
        </div>
      </section>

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
                  onClick={() => apply({ ...cloneTactic(tactic), bench: tactic.bench.filter((b) => b !== id) })}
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
                onChange={(value) => !live && apply({ ...cloneTactic(tactic), [key]: value })}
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
                onChange={(value) => !live && apply({ ...cloneTactic(tactic), [key]: value })}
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
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), timeWasting: value })}
              options={[1, 2, 3].map((value) => ({ value, label: t(`tactic.timeWasting.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.focus.label')}</p>
            <Segment
              label={t('tactic.focus.label')}
              value={tactic.focus}
              testId="instruction-focus"
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), focus: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.focus.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.flank.label')}</p>
            <Segment
              label={t('tactic.flank.label')}
              value={tactic.flank}
              testId="instruction-flank"
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), flank: value })}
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
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), guard: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.guard.${value}`) }))}
            />
            <p className="mt-1 text-[12px] leading-snug text-muted">{t('tactic.guard.hint')}</p>
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.plan.riskDial.label')}</p>
            <Segment
              label={t('tactic.plan.riskDial.label')}
              value={tactic.risk}
              testId="instruction-risk"
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), risk: value })}
              options={[1, 2, 3].map((value) => ({ value, label: t(`tactic.plan.riskDial.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.plan.outlet.label')}</p>
            <Segment
              label={t('tactic.plan.outlet.label')}
              value={tactic.outlet}
              testId="instruction-outlet"
              onChange={(value) => !live && apply({ ...cloneTactic(tactic), outlet: value })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.plan.outlet.${value}`) }))}
            />
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>{t('tactic.presets')}</SectionTitle>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {view.presets.map((preset, i) => {
            const planned = view.presetPlans[i] ?? null;
            return (
              <div key={i} className="flex flex-col gap-2 px-3 py-2" data-testid="preset-row">
                <span className="min-w-0">
                  <span className="block text-[15px]">{t('tactic.presetName', { n: PRESET_LETTERS[i] ?? i + 1 })}</span>
                  <span className="block truncate text-[12px] text-muted" data-testid="preset-state">
                    {preset === null ? t('tactic.presetEmpty') : planned ? presetText(t, catalog, planned) : preset}
                  </span>
                </span>
                <div className="flex gap-2">
                  <Button className="min-w-0 flex-1 px-2" disabled={live || preset === null} onClick={() => void cmd('loadPreset', { slot: i }, { quiet: true })} data-testid="preset-load">
                    {t('tactic.presetLoad')}
                  </Button>
                  {!view.national && (
                    <Button
                      className="min-w-0 flex-1 px-2"
                      disabled={live || preset === null}
                      onClick={() => void cmd('loadPreset', { slot: i, once: true }, { quiet: true })}
                      data-testid="preset-once"
                    >
                      {t('tactic.presetOnce')}
                    </Button>
                  )}
                  {!view.national && (
                    <Button className="min-w-0 flex-1 px-2" onClick={() => void cmd('savePreset', { slot: i }, { quiet: true })} data-testid="preset-save">
                      {t('tactic.presetSave')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {view.national ? (
          <p className="mt-2 text-[12px] leading-snug text-muted">{t('tactic.presetNational')}</p>
        ) : (
          <>
            <p className="mt-2 text-[12px] leading-snug text-muted">{t('tactic.presetHint')}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">{t('tactic.plan.presetNote')}</p>
          </>
        )}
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
                onChange={(e) => apply({ ...cloneTactic(tactic), [key]: e.target.value === '' ? null : Number(e.target.value) })}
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
        <p className="mb-2 mt-4 text-[13px] font-semibold">{t('tactic.pieces.title')}</p>
        <PieceDials value={tactic.pieces} disabled={live} onChange={(pieces) => apply({ ...cloneTactic(tactic), pieces })} />
      </section>

      <Sheet
        open={slot !== null}
        title={slot ? t(`posName.${catalog.positions[slot.pos]!}`) : ''}
        onClose={() => setSlotIndex(null)}
      >
        {slot && slotIndex !== null && (
          <div className="flex flex-col gap-3 pb-2">
            <div className="flex items-center gap-2" data-testid="slot-info">
              <PosTag pos={catalog.positions[slot.pos]!} line={catalog.posLine[slot.pos]!} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[15px] font-semibold">{name(slot.player === null ? undefined : byId.get(slot.player))}</span>
                <span className="block truncate text-[12px] text-muted">
                  {t(`role.${catalog.roles[slot.role]!.key}`)} · {t(`duty.${slot.duty}`)}
                </span>
              </span>
              {slotIndex > 0 && (
                <Button
                  className="shrink-0 px-2 text-[13px]"
                  disabled={live || busy}
                  onClick={() => void cmd('setLock', { slot: slotIndex, lock: slot.lock !== 1 }, { quiet: true })}
                  data-testid="slot-lock-toggle"
                >
                  {t(slot.lock === 1 ? 'tactic.plan.unlock' : 'tactic.plan.lock')}
                </Button>
              )}
            </div>
            <div role="tablist" aria-label={t('tactic.pickPlayer')} className="flex gap-1 rounded-xl bg-surface-2 p-1">
              {(['who', 'settings'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={slotTab === value}
                  onClick={() => setSlotTab(value)}
                  className={`min-h-11 min-w-0 flex-1 rounded-lg px-1 text-[14px] ${slotTab === value ? 'bg-accent font-semibold text-on-accent' : 'text-ink active:bg-line'}`}
                  data-testid={value === 'who' ? 'slot-who' : 'slot-edit'}
                >
                  {t(`tactic.${value}Tab`)}
                </button>
              ))}
            </div>
            {slotTab === 'who' ? (
              <div>
                <CandidateHead pos={slot.pos} catalog={catalog} />
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line" data-testid="slot-candidates">
                  {candidates.map((p) => (
                    <CandidateRow
                      key={p.id}
                      name={name(p)}
                      bestPos={p.bestPos}
                      fam={p.fam[slot.pos]!}
                      cond={p.cond}
                      ovr={p.posOvr[slot.pos]!}
                      catalog={catalog}
                      current={slot.player === p.id}
                      onPick={() => assign(slotIndex, p.id)}
                      testId="slot-candidate"
                      chips={
                        <>
                          {slot.player === p.id ? <Chip tone="accent">{t('tactic.current')}</Chip> : inEleven.has(p.id) && <Chip tone="accent">{t('squad.xi')}</Chip>}
                          {onBench.has(p.id) && <Chip>{t('squad.bench')}</Chip>}
                          {p.injury && <Chip tone="danger">{t('player.injuredDays', { count: p.injury.days })}</Chip>}
                          {p.away > 0 && <Chip tone="warn">{t('player.awayDays', { count: p.away })}</Chip>}
                          {p.susp > 0 && <Chip tone="warn">{t('player.suspended', { count: p.susp })}</Chip>}
                          {p.blocks.filter((b) => b === 'notEligible' || b.startsWith('euro')).map((b) => (
                            <Chip key={b} tone="danger">{t(`tactic.blockShort.${b}`)}</Chip>
                          ))}
                        </>
                      }
                    />
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <SlotPlanInfo panel={panel} slot={slotIndex} />
                <label>
                  <span className="mb-1 block text-[13px] text-muted">{t('tactic.role')}</span>
                  <select
                    className={selectClass}
                    value={slot.role}
                    data-testid="role"
                    onChange={(e) => {
                      const next = cloneTactic(tactic);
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
                      const next = cloneTactic(tactic);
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
                          const next = cloneTactic(tactic);
                          next.slots[slotIndex]!.ins[k] = value;
                          apply(next);
                        }}
                        options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.insLevel.${value}`) }))}
                      />
                    </div>
                  ))}
                {slotIndex > 0 && (
                  <section className="flex flex-col gap-3" data-testid="slot-moves">
                    <p className="text-[13px] font-semibold">{t('tactic.plan.mv.title')}</p>
                    {MV.map((key, k) => (
                      <div key={key}>
                        <p className="mb-1 text-[13px] text-muted">{t(`tactic.plan.mv.${key}`)}</p>
                        <Segment
                          label={t(`tactic.plan.mv.${key}`)}
                          value={slot.mv[k] ?? 1}
                          testId={`mv-${key}`}
                          onChange={(value) => {
                            const next = cloneTactic(tactic);
                            next.slots[slotIndex]!.mv[k] = value;
                            apply(next);
                          }}
                          options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.plan.mv.${key}Level.${value}`) }))}
                        />
                      </div>
                    ))}
                    <Button
                      disabled={busy}
                      onClick={() => void cmd('setLock', { slot: slotIndex, lock: slot.lock !== 1 }, { quiet: true })}
                      data-testid="slot-lock"
                    >
                      {t(slot.lock === 1 ? 'tactic.plan.unlock' : 'tactic.plan.lock')}
                    </Button>
                    {slot.lock === 1 && <p className="text-[12px] leading-snug text-warn">{t('tactic.plan.locked')}</p>}
                  </section>
                )}
              </>
            )}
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
                  apply({ ...cloneTactic(tactic), bench: [...tactic.bench, p.id] });
                  if (tactic.bench.length + 1 >= view.benchSize) setBenchOpen(false);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                data-testid="bench-candidate"
              >
                <PosTag pos={catalog.positions[p.bestPos]!} line={catalog.posLine[p.bestPos]!} />
                <span className="min-w-0 flex-1 truncate text-[15px]">{name(p)}</span>
                {!p.available && <Chip tone="danger">{p.blocks[0] ? t(`tactic.blockShort.${p.blocks[0]}`) : t('tactic.unavailable')}</Chip>}
                <OvrBadge value={p.posOvr[p.bestPos]!} />
              </button>
            </li>
          ))}
          {reserves.length === 0 && <li className="px-3 py-4 text-center text-muted">{t('tactic.noReserves')}</li>}
        </ul>
      </Sheet>

      <PlanSheet
        plan={previewPlan}
        outlet={previewPlan !== null && previewPlan === tactic.plan ? tactic.outlet : 0}
        catalog={catalog}
        slots={tactic.slots}
        label={slotName}
        onClose={() => setPreviewPlan(null)}
        national={view.national !== null}
      />
    </div>
  );
}
