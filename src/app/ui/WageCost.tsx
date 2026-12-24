import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContractCostView, ContractTerms, CostLinesView, WageInfoView } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { useQuery } from '../store';

function Line({ label, value, testId, strong = false }: { label: string; value: string; testId: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1 text-sm" data-testid={testId}>
      <span className="min-w-0 text-muted">{label}</span>
      <span className={`shrink-0 tabular-nums ${strong ? 'font-semibold' : ''}`}>{value}</span>
    </div>
  );
}

/** Dört maliyet satırı (bu sezon, yıllık garanti, sözleşme boyunca garanti, şartlar gerçekleşirse ek). */
export function CostLines({ cost }: { cost: CostLinesView }) {
  const { t } = useTranslation();
  return (
    <>
      <Line label={t('contract.cost.thisSeason')} value={formatMoney(t, cost.thisSeason)} testId="cost-this-season" strong />
      <Line label={t('contract.cost.annual')} value={formatMoney(t, cost.annual)} testId="cost-annual" />
      <Line label={t('contract.cost.total')} value={formatMoney(t, cost.total)} testId="cost-total" />
      <Line label={t('contract.cost.contingent')} value={formatMoney(t, cost.contingent)} testId="cost-contingent" />
    </>
  );
}

/**
 * Teklif ekranının canlı maliyet kutusu: şartlar her değiştiğinde Worker'a sorulur (`contractCost`). Yeni yanıt gelene
 * kadar önceki satırlar görünür.
 */
export function ContractCostBox({ player, offer, terms }: { player: number; offer?: number; terms: ContractTerms }) {
  const { t } = useTranslation();
  const data = useQuery('contractCost', offer !== undefined ? { player, offer, terms } : { player, terms });
  const [last, setLast] = useState<ContractCostView | null>(null);
  useEffect(() => {
    if (data !== undefined) setLast(data);
  }, [data]);
  const cost = data === undefined ? last : data;
  if (!cost) return null;
  const feeShown = cost.parts.feeNow > 0 || cost.parts.feeLater > 0;
  const wage = terms.wage;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="contract-cost">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('contract.cost.title')}</div>
      <CostLines cost={cost} />
      {cost.pre && <p className="pt-1 text-[12px] text-muted">{t('contract.cost.pre')}</p>}
      {feeShown && (
        <p className="pt-1 text-[12px] text-muted">{t('contract.cost.fee', { now: formatMoney(t, cost.parts.feeNow), later: formatMoney(t, cost.parts.feeLater) })}</p>
      )}
      {cost.contingent > 0 && <p className="pt-1 text-[12px] text-muted">{t('contract.cost.contingentNote')}</p>}
      <p className="pt-1 text-[12px] text-muted" data-testid="cost-wage-rank">
        {t('contract.cost.wageRank', { rank: cost.wageRank + 1, size: cost.squadSize + 1 })}
      </p>
      {cost.reactRisk && cost.captainRatio !== null && (
        <p className="pt-1 text-[12px] text-warn" data-testid="cost-react-risk">
          {t('contract.cost.reactRisk', { ratio: formatNumber(cost.captainRatio / 100, 1) })}
        </p>
      )}
      {!cost.pre && !cost.fits && (
        <p className="pt-1 text-[12px] text-danger" data-testid="cost-over-budget">
          {t('contract.cost.overBudget', { wage: formatMoney(t, wage), room: formatMoney(t, Math.max(0, cost.wageRoom)) })}
        </p>
      )}
    </div>
  );
}

/** Etiket solda, değer sağda; uzun değer satır içinde kırılır, yatay taşmaz. */
function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1 text-sm" data-testid={testId}>
      <span className="max-w-[45%] shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right tabular-nums [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}

/** Oyuncu ekranı: bugünkü ücret, emsal, talep ve kulübe maliyet. Bilinmeyen kalemin satırı hiç çizilmez, sıfır yazılmaz. */
export function WageSummary({ playerId }: { playerId: number }) {
  const { t } = useTranslation();
  const info: WageInfoView | null | undefined = useQuery('wageInfo', { id: playerId });
  if (!info) return null;
  const perWeek = (value: number) => t('player.wagePerWeek', { wage: formatMoney(t, value) });
  // Sözleşme formundaki beklentiyle aynı aralık: ilk talebinin alt ucu (tek başına "en az" demek değildir) ve üst ucu.
  const demandText = ({ weekly, high }: { weekly: number; high: number }) =>
    weekly < high ? t('player.wagePerWeek', { wage: `${formatMoney(t, weekly)} – ${formatMoney(t, high)}` }) : perWeek(high);
  const c = info.current;
  const costText = (cost: CostLinesView) =>
    t('wage.lines', { total: formatMoney(t, cost.total), contingent: formatMoney(t, cost.contingent), season: formatMoney(t, cost.thisSeason) });
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="wage-summary">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('wage.title')}</div>
      <Fact label={t('wage.inGame')} value={c ? perWeek(c.weekly) : t('wage.none')} testId="wage-current" />
      {c && <Fact label={t('wage.bonuses')} value={`${formatMoney(t, c.appFee)} / ${formatMoney(t, c.goalBonus)}`} />}
      {c && c.signing !== null && <Fact label={t('wage.signing')} value={formatMoney(t, c.signing)} testId="wage-current-signing" />}
      {info.estimate !== null && <Fact label={t('wage.estimated')} value={perWeek(info.estimate)} testId="wage-estimate" />}
      {info.demand && (
        <>
          <Fact label={t(info.demand.renewal ? 'wage.renewDemand' : 'wage.demand')} value={demandText(info.demand)} testId="wage-demand" />
          {info.demand.loose && <p className="text-[12px] text-muted" data-testid="wage-loose">{t('wage.loose')}</p>}
          {info.demand.previous !== null && <p className="text-[12px] text-muted">{t('wage.previous', { wage: formatMoney(t, info.demand.previous) })}</p>}
          {info.demand.free && info.demand.freeFactor < 100 && <p className="text-[12px] text-muted">{t('wage.free', { pct: info.demand.freeFactor })}</p>}
          {info.demand.rivalBest !== null && (
            <p className="text-[12px] text-muted">{t('wage.rivals', { count: info.demand.rivals, wage: formatMoney(t, info.demand.rivalBest) })}</p>
          )}
        </>
      )}
      {info.currentCost && <Fact label={t('wage.currentCost')} value={costText(info.currentCost)} testId="wage-current-cost" />}
      {info.demandCost && <Fact label={t('wage.demandCost')} value={costText(info.demandCost)} testId="wage-demand-cost" />}
    </div>
  );
}
