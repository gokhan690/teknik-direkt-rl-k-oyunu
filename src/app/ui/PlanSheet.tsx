/**
 * Plan önizleme alt sayfası: plana dokununca açılır, uygulanmadan önce hangi görevlerin ve ayarların değişeceğini,
 * kilit oyuncuları, en büyük riski ve kalan çakışmaları gösterir. "Yalnız bu maç" sıradaki maç için kurar, "Kalıcı"
 * taktiğe yazar. Taktik ekranı ve maç öncesi ekranı ortak kullanır.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, PlanSlot } from '../../engine';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { PlanPreviewBody, type SlotLabel } from './PlanParts';
import { planName } from './planText';
import { Sheet } from './Sheet';
import { Loading } from './SubHeader';
import { Segment } from './Tabs';

export function PlanSheet({
  plan, outlet: startOutlet, catalog, slots, label, onClose, national = false,
}: {
  plan: number | null; outlet: number; catalog: CatalogView; slots: readonly PlanSlot[]; label: SlotLabel; onClose: () => void;
  /** Milli takımın taktiği: tek maçlık plan yalnız kulüpte vardır. */
  national?: boolean;
}) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  // Kontrada ilk hedef (0 serbest, 1 arkaya, 2 ayağa): önizlemeyi ve uygulamayı birlikte değiştirir.
  const [picked, setPicked] = useState<{ plan: number | null; outlet: number }>({ plan, outlet: startOutlet });
  const outlet = picked.plan === plan ? picked.outlet : startOutlet;
  const setOutlet = (value: number) => setPicked({ plan, outlet: value });
  const preview = useQuery('planPreview', { plan: plan ?? 0, ...(outlet > 0 ? { outlet } : {}) }, plan !== null);

  const apply = async (once: boolean) => {
    if (plan === null) return;
    const result = await cmd('setPlan', { plan, ...(once ? { once: true } : {}), ...(outlet > 0 ? { outlet } : {}) }, { quiet: true });
    if (result !== undefined) onClose();
  };

  return (
    <Sheet open={plan !== null} title={plan === null ? '' : planName(t, catalog, plan)} onClose={onClose}>
      {plan !== null && (
        <div className="flex flex-col gap-3 pb-2" data-testid="plan-sheet">
          <p className="text-[13px] font-semibold">{t('tactic.plan.preview.title')}</p>
          {catalog.plans[plan] === 'counter' && (
            <div>
              <p className="mb-1 text-[13px] text-muted">{t('tactic.plan.outlet.label')}</p>
              <Segment
                label={t('tactic.plan.outlet.label')}
                value={outlet}
                testId="plan-outlet"
                onChange={setOutlet}
                options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.plan.outlet.${value}`) }))}
              />
            </div>
          )}
          {preview ? <PlanPreviewBody catalog={catalog} preview={preview} slots={slots} label={label} /> : <Loading />}
          <div className="flex gap-2">
            {!national && (
              <Button className="min-w-0 flex-1 px-2" disabled={busy || !preview} onClick={() => void apply(true)} data-testid="plan-apply-once">
                {t('tactic.plan.once')}
              </Button>
            )}
            <Button variant="primary" className="min-w-0 flex-1 px-2" disabled={busy || !preview} onClick={() => void apply(false)} data-testid="plan-apply">
              {t(national ? 'tactic.plan.live.apply' : 'tactic.plan.permanent')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
