/**
 * Oyun planı ekran parçaları (taktik ekranı, maç öncesi, canlı maç ve rapor ortak kullanır). Hepsi yalnızca
 * görünüm modeli ve geri çağırma alır; motora komutu çağıran ekrandır.
 */

import { useTranslation } from 'react-i18next';
import type { CatalogView, HabitNote, PlanActors, PlanConflict, PlanPanelView, PlanPreview, PlanSlot } from '../../engine';
import { Chip } from './badges';
import { Button } from './Button';
import { pitchLeft, pitchTop } from './Pitch';
import { actorKeys, dialText, fixText, slotDiffText, spotOnPitch, zoneText } from './planText';
import { Segment } from './Tabs';

/** Sahadaki faz: dizilişin kendisi, top bizde, top rakipte, top kaybı anı. */
export type Phase = 'base' | 'own' | 'opp' | 'trans';
export const PHASES: readonly Phase[] = ['base', 'own', 'opp', 'trans'];

/** Mevkiyi ekranda anan kısa etiket (ör. "A. Yılmaz"). */
export type SlotLabel = (slot: number) => string;

/** Altı plan: tek dokunuşla seçilir. Seçili plan vurgulanır; elle değiştirildiyse "Özel" işareti taşır. */
export function PlanGrid({
  catalog, plan, custom, onPick, disabled = false, testId = 'plan-option',
}: { catalog: Pick<CatalogView, 'plans'>; plan: number; custom: boolean; onPick: (plan: number) => void; disabled?: boolean; testId?: string }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={t('tactic.plan.title')}>
      {catalog.plans.map((key, i) => {
        const active = i === plan;
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onPick(i)}
            data-testid={testId}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-xl border px-1 text-[13px] leading-tight disabled:opacity-50 ${active ? 'border-accent bg-accent/15 font-semibold text-accent' : 'border-line bg-surface-2 text-ink active:bg-line'}`}
          >
            <span className="max-w-full truncate">{t(`tactic.plan.name.${key}`)}</span>
            {active && custom && <span className="text-[10px] font-normal text-warn">{t('tactic.plan.custom')}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Faz seçici: Diziliş / Top bizde / Top rakipte / Geçiş. */
export function PhaseSwitch({ value, onChange }: { value: Phase; onChange: (phase: Phase) => void }) {
  const { t } = useTranslation();
  return (
    <Segment
      label={t('tactic.plan.phase.label')}
      value={value}
      testId="plan-phase"
      onChange={onChange}
      options={PHASES.map((phase) => ({ value: phase, label: t(`tactic.plan.phase.${phase}`) }))}
    />
  );
}

/** Faz görünümünde oyuncunun yeri (yerleşim görünümünde null: mevkinin kendi satırı kullanılır). */
export function phaseSpot(panel: PlanPanelView, phase: Phase, slot: number): { x: number; row: number } | null {
  if (phase === 'base') return null;
  const spot = panel.phases[phase][slot];
  return spot ? spotOnPitch(spot) : null;
}

const LOAD_TONE = ['text-good', 'text-warn', 'text-danger'] as const;

/** Top rakipteyken ayrı dizilişin bedeli: takımın ek koşusu ve en uzağa koşanlar. */
export function SecondCost({ second, label }: { second: NonNullable<PlanPanelView['second']>; label: SlotLabel }) {
  const { t } = useTranslation();
  const far = second.run.map((level, slot) => ({ level, slot })).filter((x) => x.level === 2);
  return (
    <div className="flex flex-col gap-1 text-[13px] leading-snug" data-testid="second-cost">
      <p className={LOAD_TONE[second.load]} data-testid="second-load">
        {t(`tactic.second.load.${second.load}`)}
      </p>
      {far.length > 0 && <p className="text-muted">{t('tactic.second.far', { names: far.map((x) => label(x.slot)).join(', ') })}</p>}
    </div>
  );
}

/** Seçili oyuncunun hücum hedefi ile top kaybında kapattığı bölge: sahada iki işaret ve aralarında çizgi. */
export function PhaseOverlay({ panel, slot }: { panel: PlanPanelView; slot: number | null }) {
  const { t } = useTranslation();
  const info = slot === null ? undefined : panel.slots[slot];
  if (!info || slot === 0) return null;
  const a = spotOnPitch(info.attack);
  const c = spotOnPitch(info.cover);
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="phase-overlay">
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line
          x1={pitchLeft(c.x)}
          y1={pitchTop(c.row)}
          x2={pitchLeft(a.x)}
          y2={pitchTop(a.row)}
          stroke="currentColor"
          className="text-good"
          strokeWidth={2}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-good bg-good/25"
        style={{ left: `${pitchLeft(a.x)}%`, top: `${pitchTop(a.row)}%` }}
        title={t('tactic.plan.attackTarget')}
      />
      <span
        className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-warn bg-warn/25"
        style={{ left: `${pitchLeft(c.x)}%`, top: `${pitchTop(c.row)}%` }}
        title={t('tactic.plan.coverZone')}
      />
    </div>
  );
}

/** Seçili oyuncunun plandaki işi: hücumda gittiği yer, top kaybında kapattığı bölge, açıkta kalma, kilit görevler. */
export function SlotPlanInfo({ panel, slot }: { panel: PlanPanelView; slot: number }) {
  const { t } = useTranslation();
  const info = panel.slots[slot];
  if (!info) return null;
  const roles = actorKeys(panel.actors, slot);
  return (
    <div className="flex flex-col gap-1 text-[13px] leading-snug" data-testid="slot-plan">
      {slot > 0 && (
        <>
          <p>
            <span className="mr-1 inline-block size-2.5 rounded-full border-2 border-good align-middle" aria-hidden="true" />
            <span className="text-muted">{t('tactic.plan.attackTarget')}: </span>
            <span data-testid="slot-attack">{zoneText(t, info.attack)}</span>
          </p>
          <p>
            <span className="mr-1 inline-block size-2.5 rounded-sm border-2 border-warn align-middle" aria-hidden="true" />
            <span className="text-muted">{t('tactic.plan.coverZone')}: </span>
            <span data-testid="slot-cover">{zoneText(t, info.cover)}</span>
          </p>
          <p className={info.exposed >= 50 ? 'text-warn' : 'text-muted'}>{t('tactic.plan.exposed', { value: info.exposed })}</p>
        </>
      )}
      {(roles.length > 0 || info.lock) && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {roles.map((key) => (
            <Chip key={key} tone="accent">
              {t(`tactic.plan.actor.${key}`)}
            </Chip>
          ))}
          {info.lock && <Chip tone="warn">{t('tactic.plan.lockShort')}</Chip>}
        </div>
      )}
    </div>
  );
}

/** Kilit oyuncular: ilk presçi, ilk hedef, koşan, genişlik veren(ler), geride kalanlar. */
export function ActorList({ actors, label }: { actors: PlanActors; label: SlotLabel }) {
  const { t } = useTranslation();
  const rows: [string, number[]][] = [
    ['presser', [actors.presser]],
    ['target', [actors.target]],
    ['runner', [actors.runner]],
    // Hücumda geride kalan bek genişlik vermez: aynı oyuncu iki satırda birden yazılmaz.
    ['width', actors.width.filter((slot) => !actors.rest.includes(slot))],
    ['rest', actors.rest],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px] leading-snug" data-testid="plan-actors">
      {rows
        .map(([key, slots]) => [key, slots.filter((s) => s >= 0)] as const)
        .filter(([, slots]) => slots.length > 0)
        .map(([key, slots]) => (
          <div key={key} className="contents">
            <dt className="text-muted">{t(`tactic.plan.actor.${key}`)}</dt>
            <dd className="min-w-0">{slots.map(label).join(', ')}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Çakışmalar ve önerilen çözümleri; `onFix` verilirse her çakışmanın yanında "Önerilen çözümü uygula". */
const NOTE_TONE: Record<HabitNote['kind'], string> = {
  clash: 'border-warn/50 bg-warn/10',
  misfit: 'border-warn/30 bg-warn/5',
  fit: 'border-good/40 bg-good/10',
  agree: 'border-white/10 bg-white/5',
};

/**
 * Oyuncu alışkanlığı ile verilen talimat / takım planı arasındaki ilişki: talimata ters alışkanlık (oyuncu disiplinine göre
 * talimata uyma payıyla), talimatı destekleyen alışkanlık, plana uyan ya da uymayan alışkanlık. En fazla `max` satır.
 */
export function HabitNoteList({
  catalog, notes, label, max = 6,
}: {
  catalog: Pick<CatalogView, 'habits'>;
  notes: readonly HabitNote[];
  label: SlotLabel;
  max?: number;
}) {
  const { t } = useTranslation();
  if (notes.length === 0) return null;
  const shown = notes.slice(0, max);
  return (
    <div className="flex flex-col gap-1" data-testid="plan-habit-notes">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{t('tactic.habitNote.title')}</p>
      <ul className="flex flex-col gap-1">
        {shown.map((n) => (
          <li
            key={`${n.kind}-${n.slot}-${n.habit}`}
            className={`rounded-lg border px-3 py-1.5 text-[13px] leading-snug ${NOTE_TONE[n.kind]}`}
            data-testid="plan-habit-note"
            data-kind={n.kind}
          >
            {t(`tactic.habitNote.${n.kind}`, { player: label(n.slot), habit: t(`habit.${catalog.habits[n.habit]!}`), obey: n.obey })}
          </li>
        ))}
      </ul>
      {notes.length > shown.length && (
        <p className="text-[12px] text-muted">{t('tactic.habitNote.more', { count: notes.length - shown.length })}</p>
      )}
    </div>
  );
}

export function ConflictList({
  catalog, conflicts, slots, label, onFix, disabled = false,
}: {
  catalog: Pick<CatalogView, 'roles'>;
  conflicts: readonly PlanConflict[];
  slots: readonly PlanSlot[];
  label: SlotLabel;
  onFix?: (index: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  if (conflicts.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2" data-testid="plan-conflicts">
      {conflicts.map((conflict, i) => {
        const lines = fixText(t, catalog, conflict, slots);
        return (
          <li key={`${conflict.kind}-${i}`} className="rounded-xl border border-warn/50 bg-warn/10 px-3 py-2 text-[13px] leading-snug" data-testid="plan-conflict">
            <p className="font-semibold text-warn">
              {t(`tactic.plan.conflict.${conflict.kind}`)}
              {conflict.slots.length > 0 && <span className="font-normal text-ink">: {conflict.slots.map(label).join(', ')}</span>}
            </p>
            {conflict.fix ? (
              <p className="mt-1" data-testid="plan-fix-text">
                {t('tactic.plan.fixSuggest', { name: label(conflict.fix.slot), change: lines.join('; ') || t('tactic.plan.fixUnlock') })}
              </p>
            ) : (
              <p className="mt-1 text-muted">{t('tactic.plan.fixNone')}</p>
            )}
            {onFix && conflict.fix && (
              <Button className="mt-2 w-full" disabled={disabled} onClick={() => onFix(i)} data-testid="plan-fix">
                {t('tactic.plan.fix')}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Plan önizlemesi: hangi görevler değişir, hangi takım ayarları, kilit oyuncular, en büyük risk, kalan çakışmalar. */
export function PlanPreviewBody({
  catalog, preview, slots, label,
}: { catalog: Pick<CatalogView, 'roles' | 'plans'>; preview: PlanPreview; slots: readonly PlanSlot[]; label: SlotLabel }) {
  const { t } = useTranslation();
  const changed = preview.changes.filter((c) => !c.locked);
  const locked = preview.changes.filter((c) => c.locked);
  return (
    <div className="flex flex-col gap-3 text-[13px] leading-snug" data-testid="plan-preview">
      <p className="text-muted">{t(`tactic.plan.desc.${catalog.plans[preview.plan] ?? 'balanced'}`)}</p>
      <section>
        <h3 className="mb-1 font-semibold" data-testid="plan-preview-count">
          {changed.length === 0 ? t('tactic.plan.preview.noChanges') : t('tactic.plan.preview.changes', { count: changed.length })}
        </h3>
        <ul className="flex flex-col gap-1.5">
          {changed.map((c) => (
            <li key={c.slot} data-testid="plan-preview-change">
              <span className="font-medium">{label(c.slot)}</span>
              <span className="block text-muted">
                {slotDiffText(t, catalog, { role: c.role[0], duty: c.duty[0] as PlanSlot['duty'], ins: c.ins[0], mv: c.mv[0] }, { role: c.role[1], duty: c.duty[1] as PlanSlot['duty'], ins: c.ins[1], mv: c.mv[1] }).join(' · ')}
              </span>
            </li>
          ))}
          {locked.map((c) => (
            <li key={c.slot} className="text-warn" data-testid="plan-preview-locked">
              {label(c.slot)}: {t('tactic.plan.preview.locked')}
            </li>
          ))}
        </ul>
      </section>
      {preview.dials.length > 0 && (
        <section>
          <h3 className="mb-1 font-semibold">{t('tactic.plan.preview.dials')}</h3>
          <ul className="flex flex-col gap-0.5" data-testid="plan-preview-dials">
            {preview.dials.map(([key, from, to]) => {
              const a = dialText(t, key, from);
              const b = dialText(t, key, to);
              return <li key={key}>{t('tactic.plan.diff', { label: a.label, from: a.value, to: b.value })}</li>;
            })}
          </ul>
        </section>
      )}
      <section>
        <h3 className="mb-1 font-semibold">{t('tactic.plan.actor.title')}</h3>
        <ActorList actors={preview.actors} label={label} />
      </section>
      <section className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2" data-testid="plan-preview-risk">
        <h3 className="font-semibold text-danger">{t('tactic.plan.topRisk')}</h3>
        <p>{t(`tactic.plan.risk.${preview.risk}`)}</p>
      </section>
      {preview.conflicts.length > 0 && (
        <section>
          <h3 className="mb-1 font-semibold">{t('tactic.plan.conflict.title')}</h3>
          <ConflictList catalog={catalog} conflicts={preview.conflicts} slots={slots} label={label} />
        </section>
      )}
      <p className="text-muted">{t('tactic.plan.preview.keeps')}</p>
    </div>
  );
}

/** Plan / diziliş değişiklikleri (dakikasıyla). */
export function ChangeList({ lines, testId = 'plan-changes' }: { lines: readonly string[]; testId?: string }) {
  if (lines.length === 0) return null;
  return (
    <ol className="flex flex-col gap-0.5 text-[13px] leading-snug tabular-nums" data-testid={testId}>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ol>
  );
}

/** Eksik kalınca boşalan bölgenin nasıl kapatılacağı (10 ve 9 kişi). */
export function CoverChooser({ cover, onPick, disabled = false }: { cover: { men: number; mode: number; pending: boolean }; onPick: (mode: number) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return (
    <section
      className={`rounded-xl border px-3 py-2 ${cover.pending ? 'border-warn/60 bg-warn/10' : 'border-line bg-surface'}`}
      data-testid="match-cover-card"
    >
      <p className="mb-1 text-[13px] font-semibold">{t('tactic.plan.cover.title')}</p>
      <p className="mb-2 text-[12px] leading-snug text-muted">
        {t('tactic.plan.cover.men', { count: cover.men })}
        {cover.pending ? ` · ${t('tactic.plan.cover.pending')}` : ''}
      </p>
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t('tactic.plan.cover.title')} data-testid="match-cover">
        {[1, 2, 3, 0].map((mode) => {
          const active = !cover.pending && cover.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onPick(mode)}
              className={`min-h-11 rounded-lg px-1 text-[13px] ${active ? 'bg-accent font-semibold text-on-accent' : 'bg-surface-2 text-ink active:bg-line'}`}
            >
              {t(`tactic.plan.cover.${mode}`)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
