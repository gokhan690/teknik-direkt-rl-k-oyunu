/**
 * Oyun planı ekranlarının saf yardımcıları: plan / varyant adları, saha bölgesi metni, görev ve ayar farkları,
 * değişiklik satırları. Motorun verdiği kodları (plan, varyant, mevki, rol) i18n anahtarlarına çevirir; metin
 * üretmez, yalnızca `t` ile anahtar okur. Bileşenlerden ayrı durur ki DOM'suz test edilebilsin.
 */

import type { TFunction } from 'i18next';
import type { CatalogView, PitchSpot, PlanActors, PlanChangeView, PlanConflict, PlanSlot, PresetPlanView } from '../../engine';

type Translate = TFunction;

/** Planın adı (-1 ya da tanımsız: "Özel (plansız)"). */
export function planName(t: Translate, catalog: Pick<CatalogView, 'plans'>, plan: number): string {
  const key = plan >= 0 ? catalog.plans[plan] : undefined;
  return key ? t(`tactic.plan.name.${key}`) : t('tactic.plan.legacy');
}

/** Durum etiketi: "Atak" ya da elle değiştirilmişse "Atak · Özel"; plansız taktikte "Özel (plansız)". */
export function planStatusText(t: Translate, catalog: Pick<CatalogView, 'plans'>, plan: number, custom: boolean): string {
  if (plan < 0 || !catalog.plans[plan]) return t('tactic.plan.legacy');
  const name = planName(t, catalog, plan);
  return custom ? t('tactic.plan.statusCustom', { plan: name }) : t('tactic.plan.status', { plan: name });
}

/** Varyantın kısa adı: kodu varsa kod ("6-8-8"), yoksa türü ("Dar"). */
export function variantName(t: Translate, catalog: Pick<CatalogView, 'formations'>, formation: number, variant: number): string {
  const v = catalog.formations[formation]?.variants[variant];
  if (!v) return '';
  return v.code ?? t(`tactic.plan.variantName.${v.key}`);
}

/** Diziliş + varyant: "4-3-3 · 8-8-10"; temel yerleşimde kod yoksa yalnızca "4-4-2". */
export function shapeName(t: Translate, catalog: Pick<CatalogView, 'formations'>, formation: number, variant: number): string {
  const f = catalog.formations[formation];
  if (!f) return '';
  const v = f.variants[variant];
  if (!v || (variant === 0 && !v.code)) return f.key;
  return `${f.key} · ${variantName(t, catalog, formation, variant)}`;
}

/** Taktiğin yerleşimi (varyant dahil): mevki ve yatay konum. */
export function layoutSlots(catalog: Pick<CatalogView, 'formations'>, formation: number, variant: number): { pos: number; x: number }[] {
  const f = catalog.formations[formation];
  if (!f) return [];
  return (f.variants[variant] ?? f.variants[0])?.slots ?? f.slots;
}

/** Varyantın temel yerleşime göre farkı: mevkisi değişen yerler ve yalnızca yana kayan yerlerin sayısı. */
export function variantDiff(catalog: Pick<CatalogView, 'formations'>, formation: number, variant: number): { changed: { slot: number; from: number; to: number }[]; shifted: number } {
  const f = catalog.formations[formation];
  const changed: { slot: number; from: number; to: number }[] = [];
  let shifted = 0;
  if (!f || variant === 0) return { changed, shifted };
  const base = f.variants[0]!.slots;
  const v = f.variants[variant]?.slots ?? base;
  v.forEach((slot, i) => {
    const b = base[i]!;
    if (slot.pos !== b.pos) changed.push({ slot: i, from: b.pos, to: slot.pos });
    else if (Math.abs(slot.x - b.x) > 1e-6) shifted++;
  });
  return { changed, shifted };
}

/** Saha koridoru (0 sol, 1 orta, 2 sağ) ve dilim (0 kendi ceza sahası … 5 rakip ceza sahası). */
export function zoneOf(spot: PitchSpot): { lane: number; band: number } {
  const lane = spot[0] < 0.6 ? 0 : spot[0] > 1.4 ? 2 : 1;
  const band = Math.max(0, Math.min(5, Math.floor(spot[1])));
  return { lane, band };
}

/** "rakip ceza sahası, sol koridor". */
export function zoneText(t: Translate, spot: PitchSpot): string {
  const { lane, band } = zoneOf(spot);
  return t('tactic.plan.zone', { band: t(`tactic.plan.band.${band}`), lane: t(`tactic.plan.lane.${lane}`) });
}

/** Faz görünümündeki yerin saha çiziminde karşılığı: yatay 0..1, satır 0..5 (Pitch ile aynı ölçek). */
export function spotOnPitch(spot: PitchSpot): { x: number; row: number } {
  // Kenardaki ve en öndeki oyuncu sahadan taşmasın diye çizimde biraz içeride tutulur.
  return { x: Math.max(0.04, Math.min(0.96, spot[0] / 2)), row: Math.max(0, Math.min(4.95, spot[1])) };
}

/** Takım ayarının etiketi ve değeri (plan önizlemesindeki [alan, önce, sonra] satırları için). */
export function dialText(t: Translate, key: string, value: number): { label: string; value: string } {
  switch (key) {
    case 'counter':
    case 'counterPress':
    case 'offsideTrap':
      return { label: t(`tactic.${key}.label`), value: t(`tactic.toggle.${value}`) };
    case 'risk':
      return { label: t('tactic.plan.riskDial.label'), value: t(`tactic.plan.riskDial.${value}`) };
    case 'outlet':
      return { label: t('tactic.plan.outlet.label'), value: t(`tactic.plan.outlet.${value}`) };
    default:
      return { label: t(`tactic.${key}.label`), value: t(`tactic.${key}.${value}`) };
  }
}

const MV_KEYS = ['run', 'width', 'back', 'press'] as const;
const INS_KEYS = ['shoot', 'dribble', 'risk'] as const;

/** Bir mevkinin görev ayarlarındaki fark: "Görev: Destek → Hücum", "Koşu: Dengeli → Öne koşar" … */
export function slotDiffText(t: Translate, catalog: Pick<CatalogView, 'roles'>, before: PlanSlot, after: PlanSlot): string[] {
  const out: string[] = [];
  const line = (label: string, a: string, b: string) => out.push(t('tactic.plan.diff', { label, from: a, to: b }));
  if (before.role !== after.role) {
    const name = (r: number) => t(`role.${catalog.roles[r]?.key ?? ''}`);
    line(t('tactic.role'), name(before.role), name(after.role));
  }
  if (before.duty !== after.duty) line(t('tactic.duty'), t(`duty.${before.duty}`), t(`duty.${after.duty}`));
  MV_KEYS.forEach((k, i) => {
    const a = before.mv[i] ?? 1;
    const b = after.mv[i] ?? 1;
    if (a !== b) line(t(`tactic.plan.mv.${k}`), t(`tactic.plan.mv.${k}Level.${a}`), t(`tactic.plan.mv.${k}Level.${b}`));
  });
  INS_KEYS.forEach((k, i) => {
    const a = before.ins[i] ?? 1;
    const b = after.ins[i] ?? 1;
    if (a !== b) line(t(`tactic.ins.${k}`), t(`tactic.insLevel.${a}`), t(`tactic.insLevel.${b}`));
  });
  return out;
}

/** Mevkinin plandaki kilit görevleri (ilk presçi, ilk hedef, koşan, genişlik veren, geride kalan). */
export function actorKeys(actors: PlanActors, slot: number): string[] {
  const out: string[] = [];
  if (actors.presser === slot) out.push('presser');
  if (actors.target === slot) out.push('target');
  if (actors.runner === slot) out.push('runner');
  if (actors.width.includes(slot)) out.push('width');
  if (actors.rest.includes(slot)) out.push('rest');
  return out;
}

/** Kayıtlı düzenin özeti: "4-3-3 Atak", "5-4-1 · Dar Defans · Özel". */
export function presetText(t: Translate, catalog: Pick<CatalogView, 'formations' | 'plans'>, preset: PresetPlanView): string {
  const text = t('tactic.plan.preset', { formation: shapeName(t, catalog, preset.formation, preset.variant), plan: planName(t, catalog, preset.plan) });
  return preset.custom && preset.plan >= 0 ? `${text} · ${t('tactic.plan.custom')}` : text;
}

/**
 * Maç içi plan / diziliş değişikliklerinin satırları. İlk kayıt maça çıkılan plandır; sonrakilerde diziliş ya da
 * varyant değiştiyse diziliş de yazılır.
 */
export function changeLines(t: Translate, catalog: Pick<CatalogView, 'formations' | 'plans'>, changes: readonly PlanChangeView[]): string[] {
  return changes.map((c, i) => {
    const plan = c.plan >= 0 ? planName(t, catalog, c.plan) : t('tactic.plan.custom');
    const shape = shapeName(t, catalog, c.formation, c.variant);
    if (i === 0) return t('tactic.plan.change.start', { plan: `${shape} · ${plan}` });
    const prev = changes[i - 1]!;
    if (prev.formation !== c.formation || prev.variant !== c.variant) return t('tactic.plan.change.shape', { m: c.minute, formation: shape, plan });
    return t('tactic.plan.change.at', { m: c.minute, plan });
  });
}

/** Çakışmanın önerdiği çözümün metni (öneri yoksa boş dizi). */
export function fixText(t: Translate, catalog: Pick<CatalogView, 'roles'>, conflict: PlanConflict, slots: readonly PlanSlot[]): string[] {
  const fix = conflict.fix;
  if (!fix) return [];
  const before = slots[fix.slot];
  return before ? slotDiffText(t, catalog, before, fix) : [];
}
