/**
 * Canlı maçta ve devre arasında oyun planı: tek dokunuşla plan, diziliş / varyant değişikliği (sahadakiler uyuma
 * göre yeniden dağılır; motor yapar, burada sonucu görünür), 10 ve 9 kişide boşalan bölge seçimi, faz görünümü ve
 * maçtaki plan değişiklikleri (dakikasıyla). Değişiklik, maç duraklatılmışken yapılsa da o dakikadan sonrasını etkiler.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, MatchView, PlanSlot, TacticView } from '../../engine';
import { useGame } from '../store';
import { Button } from './Button';
import { CheckRow } from './CheckRow';
import { cloneTactic } from './cloneTactic';
import { PieceDials } from './PieceDials';
import { Pitch } from './Pitch';
import { ChangeList, CoverChooser, HabitNoteList, PhaseOverlay, PhaseSwitch, phaseSpot, PlanGrid, SecondCost, SlotPlanInfo, type Phase } from './PlanParts';
import { changeLines, layoutSlots, planStatusText, presetText, shapeName, slotDiffText, variantDiff, variantName } from './planText';
import { PlanSheet } from './PlanSheet';
import { ShapeSelect } from './ShapeSelect';
import { Sheet } from './Sheet';
import { SectionTitle } from './SubHeader';
import { WatchPanel } from './WatchPanel';

/** Son plan değişikliğinden önceki görevler: değişiklikten sonra kimin görevinin değiştiği bununla gösterilir. */
interface Before {
  minute: number;
  slots: PlanSlot[];
}

/** Devre arasında ya da maç sırasında tek satırlık plan seçimi (kısa hâl: yalnızca durum ve altı plan). */
export function LivePlan({ match, catalog, compact = false, onSheet }: { match: MatchView; catalog: CatalogView; compact?: boolean; onSheet?: (open: boolean) => void }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [permanent, setPermanent] = useState(false);
  const [phase, setPhase] = useState<Phase>('own');
  const [selected, setSelected] = useState<number | null>(null);
  const [before, setBefore] = useState<Before | null>(null);
  const [shapeOpen, setShapeSheet] = useState(false);
  // Pencere açıkken maç saati de durur (çağıran ekran bilsin).
  const setShapeOpen = (open: boolean) => {
    setShapeSheet(open);
    onSheet?.(open);
  };
  const [piecesOpen, setPiecesSheet] = useState(false);
  const setPiecesOpen = (open: boolean) => {
    setPiecesSheet(open);
    onSheet?.(open);
  };
  const [formation, setFormation] = useState(match.tactic.formation);
  const [variant, setVariant] = useState(match.tactic.variant);

  const panel = match.plan;
  const tactic = match.tactic;
  const finished = match.period === 4;
  const status = `${shapeName(t, catalog, tactic.formation, tactic.variant)} · ${planStatusText(t, catalog, panel.plan, panel.custom)}`;
  const mine = match.players.filter((p) => p.side === match.userSide && p.slot >= 0);
  const bySlot = new Map(mine.map((p) => [p.slot, p]));
  const short = (full: string) => full.split(' ').slice(-1)[0] ?? full;
  const slotName = (i: number): string => {
    const p = bySlot.get(i);
    const pos = tactic.slots[i]?.pos;
    return `${p ? short(p.name) : t('tactic.emptySlot')}${pos === undefined ? '' : ` (${t(`pos.${catalog.positions[pos]!}`)})`}`;
  };

  const pickPlan = (plan: number) => {
    setBefore({ minute: match.minute, slots: tactic.slots.map((s) => ({ role: s.role, duty: s.duty, ins: [...s.ins], mv: [...s.mv] })) });
    void cmd('matchPlan', { plan, ...(permanent ? { permanent: true } : {}) }, { quiet: true });
  };

  const grid = (
    <PlanGrid catalog={catalog} plan={panel.plan} custom={panel.custom} disabled={finished || busy} onPick={pickPlan} testId="live-plan-option" />
  );

  if (compact) {
    return (
      <section data-testid="live-plan-quick">
        <SectionTitle trailing={<span className="truncate text-[12px] text-muted">{status}</span>}>{t('tactic.plan.live.title')}</SectionTitle>
        {grid}
      </section>
    );
  }

  // Son değişiklikte görevi değişenler (aynı dizilişte; diziliş değiştiyse mevkiler zaten yeniden dağıldı).
  const changed =
    before === null
      ? []
      : tactic.slots
          .map((s, i) => ({ slot: i, lines: before.slots[i] ? slotDiffText(t, catalog, before.slots[i]!, s) : [] }))
          .filter((c) => c.lines.length > 0);
  const changedSlots = new Set(changed.map((c) => c.slot));
  const layout = layoutSlots(catalog, tactic.formation, tactic.variant);
  const shapeFormation = catalog.formations[formation];

  return (
    <section className="flex flex-col gap-3" data-testid="live-plan">
      <SectionTitle>{t('tactic.plan.live.title')}</SectionTitle>
      <p className="-mt-1 truncate text-[15px] font-semibold" data-testid="live-plan-status">
        {status}
      </p>
      {grid}
      <CheckRow checked={permanent} onChange={setPermanent} testId="live-plan-permanent">
        {t('tactic.plan.live.permanent')}
      </CheckRow>
      <p className="text-[12px] leading-snug text-muted">{t('tactic.plan.live.after')}</p>
      <p className="text-[13px] leading-snug" data-testid="live-plan-risk">
        <span className="font-semibold text-danger">{t('tactic.plan.topRisk')}: </span>
        {t(`tactic.plan.risk.${panel.topRisk}`)}
      </p>
      <HabitNoteList catalog={catalog} notes={panel.habitNotes} label={slotName} max={4} />

      {changed.length > 0 && (
        <div className="rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-[13px] leading-snug" data-testid="live-plan-diff">
          <p className="mb-1 font-semibold">
            {before ? `${before.minute}' · ` : ''}
            {t('tactic.plan.preview.changes', { count: changed.length })}
          </p>
          <ul className="flex flex-col gap-1">
            {changed.map((c) => (
              <li key={c.slot}>
                <span className="font-medium">{slotName(c.slot)}</span>
                <span className="block text-muted">{c.lines.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <PhaseSwitch value={phase} onChange={setPhase} />
      <Pitch
        height={320}
        overlay={<PhaseOverlay panel={panel} slot={selected} />}
        spots={tactic.slots.map((s, i) => {
          const p = bySlot.get(i);
          const at = phaseSpot(panel, phase, i);
          const isSel = selected === i;
          return {
            key: i,
            pos: s.pos,
            x: at ? at.x : (layout[i]?.x ?? 0.5),
            ...(at ? { row: at.row } : {}),
            node: (
              <button
                type="button"
                onClick={() => setSelected(isSel ? null : i)}
                aria-pressed={isSel}
                className="flex w-[4.5rem] flex-col items-center gap-0.5"
                data-testid="live-plan-slot"
              >
                <span
                  className={`flex size-8 items-center justify-center rounded-full border-2 bg-bg/80 text-[11px] font-bold ${p ? 'border-white/70' : 'border-danger text-danger'} ${changedSlots.has(i) ? 'border-accent bg-accent/30' : ''} ${isSel ? 'ring-2 ring-accent' : ''}`}
                >
                  {t(`pos.${catalog.positions[s.pos]!}`)}
                </span>
                <span className="max-w-full truncate rounded bg-bg/70 px-1 text-[11px] leading-4">{p ? short(p.name) : t('tactic.emptySlot')}</span>
              </button>
            ),
          };
        })}
      />
      {selected !== null && (
        <div className="rounded-xl border border-line bg-surface p-3" data-testid="live-slot-info">
          <p className="mb-1 text-[14px] font-semibold">{slotName(selected)}</p>
          <SlotPlanInfo panel={panel} slot={selected} />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <ShapeSelect
          catalog={catalog}
          label={t('tactic.second.liveLabel')}
          value={panel.second ? panel.second.formation : -1}
          same={t('tactic.second.same')}
          disabled={finished || busy}
          onChange={(to) => {
            setPhase('opp');
            void cmd('matchSecond', { formation: to, ...(permanent ? { permanent: true } : {}) }, { quiet: true });
          }}
          testId="live-second"
        />
        {panel.second && <SecondCost second={panel.second} label={slotName} />}
      </div>

      <Button
        block
        disabled={finished || busy}
        onClick={() => {
          setFormation(tactic.formation);
          setVariant(tactic.variant);
          setShapeOpen(true);
        }}
        data-testid="live-shape-open"
      >
        {t('tactic.plan.live.shape')}
      </Button>

      <WatchPanel catalog={catalog} disabled={finished} {...(onSheet ? { onSheet } : {})} />

      <Button block disabled={finished || busy} onClick={() => setPiecesOpen(true)} data-testid="live-pieces-open">
        {t('tactic.pieces.title')}
      </Button>
      <Sheet open={piecesOpen} title={t('tactic.pieces.title')} onClose={() => setPiecesOpen(false)}>
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-[13px] leading-snug text-muted">{t('tactic.pieces.live')}</p>
          <PieceDials
            value={tactic.pieces}
            disabled={finished || busy}
            onChange={(pieces) => void cmd('matchTactic', { tactic: { ...cloneTactic(tactic), pieces } }, { quiet: true })}
          />
        </div>
      </Sheet>

      {(match.cover.men < 11 || match.cover.pending) && (
        <CoverChooser cover={match.cover} disabled={finished || busy} onPick={(mode) => void cmd('matchCover', { mode }, { quiet: true })} />
      )}

      {match.changes.length > 0 && (
        <div>
          <p className="mb-1 text-[13px] font-semibold">{t('tactic.plan.change.title')}</p>
          <ChangeList lines={changeLines(t, catalog, match.changes)} />
        </div>
      )}

      <Sheet open={shapeOpen} title={t('tactic.plan.live.shape')} onClose={() => setShapeOpen(false)}>
        <div className="flex flex-col gap-3 pb-2" data-testid="live-shape">
          <ShapeSelect
            catalog={catalog}
            label={t('tactic.formation')}
            value={formation}
            onChange={(to) => {
              setFormation(to);
              setVariant(0);
            }}
            testId="live-formation"
          />
          {shapeFormation && shapeFormation.variants.length > 1 && (
            <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={t('tactic.plan.variant')} data-testid="live-variant">
              {shapeFormation.variants.map((v, vi) => {
                const active = vi === variant;
                const diff = variantDiff(catalog, formation, vi);
                return (
                  <button
                    key={`${v.key}-${vi}`}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setVariant(vi)}
                    className={`flex min-h-12 w-full flex-col items-start rounded-xl border px-3 py-2 text-left text-[13px] leading-snug ${active ? 'border-accent bg-accent/10' : 'border-line bg-surface-2 active:bg-line'}`}
                    data-testid="live-variant-option"
                  >
                    <span className={`text-[15px] ${active ? 'font-semibold text-accent' : ''}`}>{variantName(t, catalog, formation, vi)}</span>
                    <span className="text-muted">
                      {diff.changed.length > 0
                        ? t('tactic.plan.variantPos', {
                            list: diff.changed.map((c) => `${t(`pos.${catalog.positions[c.from]!}`)} → ${t(`pos.${catalog.positions[c.to]!}`)}`).join(', '),
                          })
                        : t(`tactic.plan.variantDesc.${v.key}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-[12px] leading-snug text-muted">{t('tactic.plan.live.shapeNote')}</p>
          <p className="text-[12px] leading-snug text-muted">{t('tactic.plan.live.after')}</p>
          <Button
            variant="primary"
            block
            disabled={finished || busy || (formation === tactic.formation && variant === tactic.variant)}
            onClick={() =>
              void cmd('matchShape', { formation, variant, ...(permanent ? { permanent: true } : {}) }, { quiet: true }).then((result) => {
                if (result !== undefined) {
                  setBefore(null);
                  setShapeOpen(false);
                }
              })
            }
            data-testid="live-shape-apply"
          >
            {t('tactic.plan.live.apply')}
          </Button>
        </div>
      </Sheet>
    </section>
  );
}

/**
 * Maç öncesi: kalıcı planın ve (varsa) yalnızca bu maç için kurulan planın durumu; plana dokununca önizleme açılır
 * ve "Yalnız bu maç" ya da "Kalıcı" seçilir.
 */
export function PrePlan({ view, catalog }: { view: TacticView; catalog: CatalogView }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const [open, setOpen] = useState<number | null>(null);
  const { tactic, plan: panel } = view;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const label = (i: number): string => {
    const s = tactic.slots[i];
    const p = s && s.player !== null ? byId.get(s.player) : undefined;
    return `${p ? p.last : t('tactic.emptySlot')}${s ? ` (${t(`pos.${catalog.positions[s.pos]!}`)})` : ''}`;
  };
  const once = panel.oneOff;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3" data-testid="pre-plan">
      <p className="text-[12px] text-muted">{t('tactic.plan.title')}</p>
      <p className="truncate text-[15px] font-semibold" data-testid="pre-plan-status">
        {shapeName(t, catalog, tactic.formation, tactic.variant)} · {planStatusText(t, catalog, panel.plan, panel.custom)}
      </p>
      {once && (
        <div className="flex flex-col gap-2 rounded-lg bg-accent/10 px-3 py-2 text-[13px] leading-snug" data-testid="pre-plan-once">
          <p>{t('tactic.plan.onceNote', { plan: presetText(t, catalog, once) })}</p>
          <Button onClick={() => void cmd('clearOneOff', {}, { quiet: true })} data-testid="pre-plan-clear">
            {t('tactic.plan.clearOnce')}
          </Button>
        </div>
      )}
      <PlanGrid catalog={catalog} plan={once ? once.plan : panel.plan} custom={once ? once.custom : panel.custom} onPick={setOpen} testId="pre-plan-option" />
      <PlanSheet
        plan={open}
        outlet={open !== null && open === tactic.plan ? tactic.outlet : 0}
        catalog={catalog}
        slots={tactic.slots}
        label={label}
        onClose={() => setOpen(null)}
        national={view.national !== null}
      />
    </section>
  );
}
