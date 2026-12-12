/**
 * Oyun planı ekranlarının metin yardımcıları ve ekran parçaları: gerçek motor görünümleriyle (22 diziliş × varyant
 * × 6 plan) her etiketin iki dilde de bir metne çözüldüğü, varyant farkının ve plan önizlemesinin doğru okunduğu,
 * parçaların sunucu tarafında çizildiğinde beklenen öğeleri taşıdığı denetlenir. (DOM ortamı yok; React bileşenleri
 * `renderToStaticMarkup` ile çizilir.)
 */

import i18n from 'i18next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PlanChangeView, PlanSlot } from '../../engine';
import { FORMATIONS, variantCount } from '../../engine/tactics/formations';
import { PLAN, PLAN_COUNT } from '../../engine/tactics/plans';
import { setUserFormation, setUserLock, setUserPlan, setUserTactic } from '../../engine/sim/userMatch';
import { newGame } from '../../engine/testkit';
import { catalogView, planPreviewView, tacticView } from '../../engine/views/tacticView';
import { initI18n } from '../i18n';
import { ConflictList, CoverChooser, PlanGrid, PlanPreviewBody, SlotPlanInfo } from './PlanParts';
import {
  actorKeys, changeLines, dialText, planStatusText, presetText, shapeName, slotDiffText, spotOnPitch, variantDiff, zoneOf, zoneText,
} from './planText';

const catalog = catalogView();
const F433 = FORMATIONS.findIndex((f) => f.key === '4-3-3');
const F442 = FORMATIONS.findIndex((f) => f.key === '4-4-2');
const F4123 = FORMATIONS.findIndex((f) => f.key === '4-1-2-3');

/** Çevrilmemiş anahtar (i18next eksik anahtarda anahtarın kendisini döndürür). */
const RAW = /\b(tactic|role|duty|pos|problem)\.[a-zA-Z]/;

function t(key: string, options: Record<string, unknown> = {}): string {
  return i18n.t(key, options) as string;
}

beforeAll(async () => {
  await initI18n('tr');
});

describe('plan metinleri', () => {
  it('durum: plan adı, elle değişince "Özel", plansız taktik', () => {
    expect(planStatusText(i18n.t, catalog, PLAN.attack, false)).toBe('Atak');
    expect(planStatusText(i18n.t, catalog, PLAN.hold, true)).toBe('Rölanti · Özel');
    expect(planStatusText(i18n.t, catalog, -1, true)).toBe('Özel (plansız)');
  });

  it('diziliş + varyant adı; varyantın temel yerleşimden farkı', () => {
    expect(shapeName(i18n.t, catalog, F433, 0)).toBe('4-3-3 · 6-8-8');
    expect(shapeName(i18n.t, catalog, F433, 1)).toBe('4-3-3 · 8-8-10');
    expect(shapeName(i18n.t, catalog, F433, 2)).toBe('4-3-3 · 6-6-8');
    expect(shapeName(i18n.t, catalog, F442, 0)).toBe('4-4-2');
    expect(shapeName(i18n.t, catalog, F442, 1)).toBe('4-4-2 · Dar');
    // 8-8-10: 6 numara 10 numaraya döner, iki 8 yana kayar.
    const ten = variantDiff(catalog, F433, 1);
    expect(ten.changed.map((c) => [catalog.positions[c.from], catalog.positions[c.to]])).toEqual([['DM', 'AMC']]);
    expect(ten.shifted).toBe(2);
    // 6-6-8: bir 8 ön liberoya iner (iki ön libero, tek 8); öteki iki yer yana kayar.
    const double = variantDiff(catalog, F433, 2);
    expect(double.changed.map((c) => [catalog.positions[c.from], catalog.positions[c.to]])).toEqual([['MC', 'DM']]);
    expect(double.shifted).toBe(2);
    // Dar 4-4-2: mevkiler aynı, yalnızca kenar orta sahalar içeri kayar.
    expect(variantDiff(catalog, F442, 1)).toEqual({ changed: [], shifted: 2 });
    expect(variantDiff(catalog, F433, 0)).toEqual({ changed: [], shifted: 0 });
  });

  it('4-1-2-3 ile 4-3-3 ikizdir ve ekran bunu açıkça söyler', () => {
    expect(catalog.formations[F4123]!.twin).toBe(F433);
    expect(t('tactic.plan.twin', { a: '4-1-2-3', b: '4-3-3' })).toContain('neredeyse aynı');
  });

  it('saha bölgesi: koridor ve dilim; çizimde sahanın içinde kalır', () => {
    expect(zoneOf([0.1, 5.1])).toEqual({ lane: 0, band: 5 });
    expect(zoneOf([1, 0.2])).toEqual({ lane: 1, band: 0 });
    expect(zoneOf([2.1, 3.4])).toEqual({ lane: 2, band: 3 });
    expect(zoneText(i18n.t, [2, 5])).toBe('rakip ceza sahası, sağ koridor');
    const edge = spotOnPitch([-0.1, 5.2]);
    expect(edge.x).toBeGreaterThan(0);
    expect(edge.row).toBeLessThan(5);
  });

  it('görev farkı ve takım ayarı satırları', () => {
    const a: PlanSlot = { role: 0, duty: 1, ins: [1, 1, 1], mv: [1, 1, 1, 1] };
    const b: PlanSlot = { role: 0, duty: 2, ins: [1, 1, 2], mv: [2, 1, 0, 1] };
    expect(slotDiffText(i18n.t, catalog, a, b)).toEqual([
      'Görev: Destek → Hücum',
      'Koşu: Dengeli → Öne koşar',
      'Geri dönüş: Dengeli → Yukarıda kalır',
      `${t('tactic.ins.risk')}: ${t('tactic.insLevel.1')} → ${t('tactic.insLevel.2')}`,
    ]);
    expect(slotDiffText(i18n.t, catalog, a, a)).toEqual([]);
    expect(dialText(i18n.t, 'mentality', 4)).toEqual({ label: 'Oyun anlayışı', value: 'Ofansif' });
    expect(dialText(i18n.t, 'counterPress', 1)).toEqual({ label: t('tactic.counterPress.label'), value: 'Açık' });
    expect(dialText(i18n.t, 'risk', 3)).toEqual({ label: 'Pas riski', value: 'Riskli' });
    expect(dialText(i18n.t, 'outlet', 1)).toEqual({ label: 'Kontrada ilk hedef', value: 'Arkaya koşan' });
  });

  it('maç içi değişiklik satırları: başlangıç, plan değişikliği, diziliş değişikliği (dakikasıyla)', () => {
    const changes: PlanChangeView[] = [
      { minute: 0, side: 0, plan: PLAN.attack, formation: F433, variant: 0 },
      { minute: 65, side: 0, plan: PLAN.hold, formation: F433, variant: 0 },
      { minute: 78, side: 0, plan: PLAN.defend, formation: FORMATIONS.findIndex((f) => f.key === '5-4-1'), variant: 0 },
      { minute: 93, side: 0, plan: -1, formation: FORMATIONS.findIndex((f) => f.key === '5-4-1'), variant: 0 },
    ];
    expect(changeLines(i18n.t, catalog, changes)).toEqual([
      'Başlangıç: 4-3-3 · 6-8-8 · Atak',
      "65' Rölanti",
      "78' 5-4-1 · Defans",
      "93' Özel",
    ]);
  });

  it('kayıtlı düzen özeti: A 4-3-3 Atak, elle değişmişse "Özel"', () => {
    expect(presetText(i18n.t, catalog, { formation: F433, variant: 0, plan: PLAN.attack, custom: false })).toBe('4-3-3 · 6-8-8 Atak');
    expect(presetText(i18n.t, catalog, { formation: F442, variant: 0, plan: PLAN.defend, custom: true })).toBe('4-4-2 Defans · Özel');
  });

  it('22 diziliş × her varyant × 6 plan: panelin ve önizlemenin her metni çevrilir (tr ve en)', async () => {
    const g = newGame('ekran-plan-metin');
    let checked = 0;
    for (const lang of ['tr', 'en']) {
      await i18n.changeLanguage(lang);
      for (let f = 0; f < FORMATIONS.length; f++) {
        for (let v = 0; v < variantCount(f); v++) {
          setUserFormation(g, f, v);
          for (let p = 0; p < PLAN_COUNT; p++) {
            setUserPlan(g, p);
            const view = tacticView(g);
            const panel = view.plan;
            const texts: string[] = [
              shapeName(i18n.t, catalog, f, v),
              planStatusText(i18n.t, catalog, panel.plan, panel.custom),
              t(`tactic.plan.risk.${panel.topRisk}`),
              t(`tactic.plan.desc.${catalog.plans[p]}`),
            ];
            for (const slot of panel.slots) texts.push(zoneText(i18n.t, slot.attack), zoneText(i18n.t, slot.cover));
            for (let s = 0; s < 11; s++) for (const key of actorKeys(panel.actors, s)) texts.push(t(`tactic.plan.actor.${key}`));
            const preview = planPreviewView(g, { plan: (p + 1) % PLAN_COUNT })!;
            for (const c of preview.changes) {
              texts.push(...slotDiffText(i18n.t, catalog, { role: c.role[0], duty: c.duty[0] as PlanSlot['duty'], ins: c.ins[0], mv: c.mv[0] }, { role: c.role[1], duty: c.duty[1] as PlanSlot['duty'], ins: c.ins[1], mv: c.mv[1] }));
            }
            for (const [key, a, b] of preview.dials) texts.push(dialText(i18n.t, key, a).label, dialText(i18n.t, key, a).value, dialText(i18n.t, key, b).value);
            for (const c of preview.conflicts) texts.push(t(`tactic.plan.conflict.${c.kind}`));
            const leak = texts.find((x) => x === '' || RAW.test(x));
            expect(leak, `${lang} ${f}/${v}/${p}`).toBeUndefined();
            checked++;
          }
        }
      }
    }
    await i18n.changeLanguage('tr');
    expect(checked).toBeGreaterThanOrEqual(2 * 22 * 6);
  }, 60_000);
});

describe('plan ekran parçaları (sunucu tarafı çizim)', () => {
  it('plan ızgarası: altı plan; seçili plan elle değiştiyse "Özel"', () => {
    const html = renderToStaticMarkup(createElement(PlanGrid, { catalog, plan: PLAN.counter, custom: true, onPick: () => undefined }));
    expect(html.match(/data-testid="plan-option"/g)).toHaveLength(6);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain('Kontra');
    expect(html).toContain('Özel');
  });

  it('önizleme: değişen görevler, kilitli mevki, ayarlar, en büyük risk; kimse yer değiştirmez notu', () => {
    const g = newGame('ekran-onizleme');
    setUserFormation(g, F433, 0);
    setUserPlan(g, PLAN.balanced);
    const view = tacticView(g);
    // Sol beki kilitle: Atak planında o mevki değişmez.
    const back = view.tactic.slots.findIndex((s) => catalog.positions[s.pos] === 'DL');
    const next = { ...view.tactic, slots: view.tactic.slots.map((s, i) => (i === back ? { ...s, duty: 0 as const, mv: [0, 1, 2, 1] } : s)) };
    setUserTactic(g, next);
    setUserLock(g, back, true);
    const preview = planPreviewView(g, { plan: PLAN.attack })!;
    const label = (s: number) => `S${s}`;
    const html = renderToStaticMarkup(createElement(PlanPreviewBody, { catalog, preview, slots: tacticView(g).tactic.slots, label }));
    const free = preview.changes.filter((c) => !c.locked).length;
    expect(free).toBeGreaterThan(0);
    expect(html.match(/data-testid="plan-preview-change"/g)).toHaveLength(free);
    expect(html).toContain(`${free} oyuncunun görevi değişir`);
    expect(html).toContain(`S${back}: Kilitli (değişmez)`);
    expect(html).toContain('data-testid="plan-preview-dials"');
    expect(html).toContain(t(`tactic.plan.risk.${preview.risk}`));
    expect(html).toContain('kimse yer değiştirmez');
    expect(RAW.test(html.replace(/data-testid="[^"]*"/g, ''))).toBe(false);
  });

  it('çakışma: kilitli görev plana uymuyor; öneri ve "Önerilen çözümü uygula" düğmesi', () => {
    const g = newGame('ekran-cakisma');
    setUserFormation(g, F433, 0);
    setUserPlan(g, PLAN.balanced);
    const view = tacticView(g);
    const back = view.tactic.slots.findIndex((s) => catalog.positions[s.pos] === 'DR');
    setUserTactic(g, { ...view.tactic, slots: view.tactic.slots.map((s, i) => (i === back ? { ...s, duty: 0 as const } : s)) });
    setUserLock(g, back, true);
    setUserPlan(g, PLAN.attack);
    const after = tacticView(g);
    expect(after.plan.conflicts.some((c) => c.kind === 'lock')).toBe(true);
    const html = renderToStaticMarkup(createElement(ConflictList, { catalog, conflicts: after.plan.conflicts, slots: after.tactic.slots, label: (s: number) => `S${s}`, onFix: () => undefined }));
    expect(html).toContain('Kilitli görev bu plana uymuyor');
    expect(html).toContain(`Öneri: S${back}`);
    expect(html.match(/data-testid="plan-fix"/g)?.length).toBe(after.plan.conflicts.filter((c) => c.fix).length);
    // Oyuncu bilgisi: hücum hedefi, kapattığı bölge, kilit işareti.
    const info = renderToStaticMarkup(createElement(SlotPlanInfo, { panel: after.plan, slot: back }));
    expect(info).toContain('Hücum hedefi');
    expect(info).toContain('Top kaybında kapatacağı bölge');
    expect(info).toContain('Kilitli');
  });

  it('boşalan bölge seçimi: dört seçenek; bekleyen boşlukta uyarı', () => {
    const html = renderToStaticMarkup(createElement(CoverChooser, { cover: { men: 10, mode: 0, pending: true }, onPick: () => undefined }));
    expect(html.match(/role="radio"/g)).toHaveLength(4);
    expect(html).toContain('Sahada 10 oyuncu');
    expect(html).toContain('boşalan mevki var');
    expect(html).not.toContain('aria-checked="true"');
    const chosen = renderToStaticMarkup(createElement(CoverChooser, { cover: { men: 9, mode: 2, pending: false }, onPick: () => undefined }));
    expect(chosen.match(/aria-checked="true"/g)).toHaveLength(1);
  });
});
