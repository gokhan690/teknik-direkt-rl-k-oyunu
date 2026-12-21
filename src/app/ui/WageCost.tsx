import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContractCostView, ContractTerms, CostLinesView, WageInfoView } from '../../engine';
import { formatDisclosed, formatMoney, formatNumber } from '../i18n/format';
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

/** Etiket solda, değer sağda; uzun değer (açıklanmış tutar, kur, kaynak) satır içinde kırılır, yatay taşmaz. */
function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1 text-sm" data-testid={testId}>
      <span className="max-w-[45%] shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right tabular-nums [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}

/** Oyuncu ekranı: dört ücret niceliği. Bilinmeyen kalem "bilinmiyor" yazılır, sıfır yazılmaz. */
export function WageSummary({ playerId }: { playerId: number }) {
  const { t } = useTranslation();
  const info: WageInfoView | null | undefined = useQuery('wageInfo', { id: playerId });
  if (!info) return null;
  const unknown = t('wage.unknown');
  const perWeek = (value: number) => t('player.wagePerWeek', { wage: formatMoney(t, value) });
  const d = info.disclosed;
  const basis = d ? t(d.net === null ? 'wage.unstated' : d.net ? 'wage.net' : 'wage.gross') : '';
  const seasonOf = (y: number) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
  // Kaynağın kendi tutarı: aynen, açıklandığı para biriminde ve net/brüt ifadesiyle (dönüştürme ve varsayım burada yok).
  const disclosedValue = d && d.amount !== null
    ? [
        `${formatDisclosed(d.amount, d.cur)} · ${t(d.per === 'week' ? 'wage.perWeek' : 'wage.perYear')} · ${basis}`,
        d.amountSeason !== null ? t('wage.sourceSeason', { season: seasonOf(d.amountSeason) }) : '',
        d.verified ? '' : t('wage.unverified'),
      ].filter((part) => part !== '').join(' · ')
    : unknown;
  // Uygulanan varsayımlar: kur ve kur tarihi, net → brüt payı, belirtilmemiş; yalnız kesin brüt avroda varsayım yoktur.
  const assumptions: string[] = [];
  if (d && d.amount !== null) {
    const b = d.basis;
    if (b.exactGross) assumptions.push(t('wage.assume.exact'));
    if (b.converted) {
      assumptions.push(
        d.rate !== null ? t(d.rateDate ? 'wage.assume.converted' : 'wage.assume.convertedUndated', { rate: formatNumber(d.rate, 4), cur: d.cur, date: d.rateDate ?? '' }) : t('wage.assume.noRate'),
      );
    }
    if (b.netAssumed) assumptions.push(t('wage.assume.net', { pct: d.netTaxPct }));
    if (b.unspecified) assumptions.push(t('wage.assume.unspecified'));
  }
  const c = info.current;
  const costText = (cost: CostLinesView) =>
    t('wage.lines', { total: formatMoney(t, cost.total), contingent: formatMoney(t, cost.contingent), season: formatMoney(t, cost.thisSeason) });
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="wage-summary">
      <div className="text-[11px] uppercase tracking-wide text-muted">{t('wage.title')}</div>
      <Fact label={t('wage.disclosed')} value={disclosedValue} testId="wage-disclosed" />
      {d && d.amount !== null && (
        <Fact label={t('wage.signing')} value={d.signing !== null ? formatDisclosed(d.signing, d.cur) : unknown} testId="wage-disclosed-signing" />
      )}
      {assumptions.length > 0 && (
        <div className="py-1 text-[12px] text-muted" data-testid="wage-assumptions" data-basis={d?.basis.kind}>
          <div>{t('wage.assume.title')}</div>
          {assumptions.map((line) => <p key={line}>{line}</p>)}
        </div>
      )}
      <Fact
        label={t(c?.basis === 'disclosed' ? 'wage.inGameExact' : c?.basis === 'derived' ? 'wage.inGameDerived' : 'wage.inGame')}
        value={c ? `${perWeek(c.weekly)} · ${t(c.basis === 'disclosed' ? 'wage.basisDisclosed' : c.basis === 'derived' ? 'wage.basisDerived' : 'wage.basisEstimate')}` : t('wage.none')}
        testId="wage-current"
      />
      {c && (
        <Fact
          label={t('wage.bonuses')}
          value={`${formatMoney(t, c.appFee)} / ${formatMoney(t, c.goalBonus)} · ${t(c.bonusBasis === 'disclosed' ? 'wage.basisDisclosed' : c.bonusBasis === 'derived' ? 'wage.basisDerived' : 'wage.basisEstimate')}`}
        />
      )}
      {c && <Fact label={t('wage.signing')} value={c.signing !== null ? formatMoney(t, c.signing) : unknown} testId="wage-current-signing" />}
      <Fact label={t('wage.estimated')} value={info.estimate !== null ? perWeek(info.estimate) : unknown} testId="wage-estimate" />
      {info.demand && (
        <>
          <Fact label={t(info.demand.renewal ? 'wage.renewDemand' : 'wage.demand')} value={perWeek(info.demand.weekly)} testId="wage-demand" />
          {info.demand.previous !== null && <p className="text-[12px] text-muted">{t('wage.previous', { wage: formatMoney(t, info.demand.previous) })}</p>}
          {info.demand.free && info.demand.freeFactor < 100 && <p className="text-[12px] text-muted">{t('wage.free', { pct: info.demand.freeFactor })}</p>}
          {info.demand.rivalBest !== null && (
            <p className="text-[12px] text-muted">{t('wage.rivals', { count: info.demand.rivals, wage: formatMoney(t, info.demand.rivalBest) })}</p>
          )}
        </>
      )}
      <Fact label={t('wage.currentCost')} value={info.currentCost ? costText(info.currentCost) : unknown} testId="wage-current-cost" />
      {info.demandCost && <Fact label={t('wage.demandCost')} value={costText(info.demandCost)} testId="wage-demand-cost" />}
    </div>
  );
}
