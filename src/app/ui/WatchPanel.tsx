/**
 * Rakibe özel talimat (şema v23): rakibin bir oyuncusuna yakın markaj ya da "üstüne bas" emri. Maç öncesinde sıradaki maç için, canlı
 * maçta o dakikadan sonrası için geçerlidir; maç bitince emirler silinir.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, WatchTargetView } from '../../engine';
import { teamName } from '../i18n/nations';
import { useGame, useQuery } from '../store';
import { OvrBadge, PosTag } from './badges';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Segment } from './Tabs';

export function WatchPanel({ catalog, disabled = false, onSheet }: { catalog: CatalogView; disabled?: boolean; onSheet?: (open: boolean) => void }) {
  const { t } = useTranslation();
  const view = useQuery('watch');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [open, setOpen] = useState(false);
  if (!view || view.targets.length === 0) return null;
  const toggle = (next: boolean) => {
    setOpen(next);
    onSheet?.(next);
  };
  const orders = view.targets.filter((x) => x.mode !== 0);
  const full = view.used >= view.max;
  const line = (x: WatchTargetView) =>
    `${x.name}: ${t(`watch.mode.${x.mode}`)}${view.live ? ` · ${x.by ? t('watch.by', { name: x.by }) : t('watch.idle')}` : ''}`;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3" data-testid="watch-panel">
      <p className="text-[15px] font-semibold">{t('watch.title')}</p>
      {orders.length > 0 ? (
        <ul className="flex flex-col gap-1 text-[13px] leading-snug">
          {orders.map((x) => (
            <li key={x.id} data-testid="watch-order">
              {line(x)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] leading-snug text-muted">{t('watch.none')}</p>
      )}
      <Button block disabled={disabled || busy} onClick={() => toggle(true)} data-testid="watch-open">
        {t('watch.open')}
      </Button>
      <Sheet open={open} title={t('watch.sheet', { club: teamName(t, view.opponent).short })} onClose={() => toggle(false)}>
        <div className="flex flex-col gap-3 pb-2" data-testid="watch-sheet">
          <p className="text-[13px] leading-snug text-muted">{t('watch.hint', { max: view.max })}</p>
          {!view.live && <p className="text-[13px] leading-snug text-muted">{t('watch.lineupNote')}</p>}
          <ul className="flex flex-col divide-y divide-line">
            {view.targets.map((x) => (
              <li key={x.id} className="flex flex-col gap-2 py-3" data-testid="watch-target">
                <div className="flex items-center gap-2">
                  <PosTag pos={catalog.positions[x.pos]!} line={catalog.posLine[x.pos]!} />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{x.name}</span>
                  <OvrBadge value={x.ovr} />
                </div>
                <Segment
                  label={x.name}
                  value={x.mode}
                  testId="watch-mode"
                  onChange={(mode) => {
                    if (disabled || busy || mode === x.mode || (full && x.mode === 0)) return;
                    void cmd('setWatch', { playerId: x.id, mode }, { quiet: true });
                  }}
                  options={[0, 1, 2].map((value) => ({ value, label: t(`watch.mode.${value}`) }))}
                />
              </li>
            ))}
          </ul>
          {full && <p className="text-[13px] leading-snug text-warn">{t('watch.full', { max: view.max })}</p>}
        </div>
      </Sheet>
    </section>
  );
}
