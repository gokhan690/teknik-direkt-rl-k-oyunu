import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContractAnswer, ContractTerms } from '../../engine';
import { formatMoney } from '../i18n/format';
import { Button } from './Button';
import { STICKY_FOOT } from './DealForm';
import { MoneyInput, niceStep } from './MoneyInput';
import { Segment } from './Tabs';
import { ContractCostBox } from './WageCost';

interface ContractFormProps {
  /** Oyuncunun görüşmeyi açtığı talep; form bu şartlarla başlar. */
  initial: ContractTerms;
  /** Oyuncunun beklediği haftalık karşılık (bilgi satırı; tahminde üst uç). */
  demand: number;
  /**
   * Görüşme öncesi beklenti (W1b): ilk talebinin alt ucu ve rol başına talebi (`SquadRole` sırası). Alt uç talepten
   * küçükse bilgi satırı aralık olarak gösterilir; satır seçilen role göre güncellenir (masa ve süzgeçle aynı hesap).
   */
  low?: number;
  byRole?: readonly number[];
  /** Oyuncunun piyasa değeri: serbest kalma bedelinin adımı için. */
  value: number;
  submitLabel: string;
  onSubmit: (terms: ContractTerms) => Promise<ContractAnswer | undefined>;
  onAccepted: () => void;
  /** Oyuncu masadan kalktığında (form kapatılır). */
  onWalkedAway?: () => void;
  /** Masadaki rakip kulüp sayısı ve başlangıç şartlarının onları geçip geçmediği (`PlayerView.market.rival`). */
  rival?: { clubs: number; beats: boolean } | null;
  /** Canlı maliyet satırları için oyuncu ve (varsa) kullanıcının teklifi; verilmezse satırlar gösterilmez. */
  cost?: { player: number; offer?: number };
}

const ROLES = [0, 1, 2, 3, 4] as const;
/** Küme düşme maddesi seçenekleri (düşmede ücret indirimi yüzdesi; 0 = madde yok). Motor 5'in katlarını ve en çok 40'ı kabul eder. */
const REL_CUTS = [0, 10, 20, 30, 40] as const;

/** Şartların tek satırlık özeti: maaş · süre · rol (+ varsa ek maddeler). */
export function TermsLine({ terms }: { terms: ContractTerms }) {
  const { t } = useTranslation();
  const parts = [
    t('contract.line', { wage: formatMoney(t, terms.wage), count: terms.years, role: t(`squadRole.${terms.role}`) }),
    terms.signing > 0 ? t('contract.lineSigning', { value: formatMoney(t, terms.signing) }) : '',
    terms.appFee > 0 ? t('contract.lineAppFee', { value: formatMoney(t, terms.appFee) }) : '',
    terms.goalBonus > 0 ? t('contract.lineGoalBonus', { value: formatMoney(t, terms.goalBonus) }) : '',
    terms.clause > 0 ? t('contract.lineClause', { value: formatMoney(t, terms.clause) }) : '',
    (terms.relCut ?? 0) > 0 ? t('contract.lineRelCut', { pct: terms.relCut }) : '',
  ].filter((part) => part !== '');
  return <>{parts.join(' · ')}</>;
}

/**
 * Sözleşme görüşmesi: maaş, süre, kadro rolü ve ek maddeler. Oyuncu kabul etmezse karşı talebi ve kalan
 * sabrı gösterilir; sabır biterse masadan kalkar.
 */
export function ContractForm({ initial, demand, low, byRole, value, submitLabel, onSubmit, onAccepted, onWalkedAway, rival, cost }: ContractFormProps) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState<ContractTerms>(initial);
  const [extras, setExtras] = useState(initial.signing > 0 || initial.goalBonus > 0 || initial.clause > 0);
  const [answer, setAnswer] = useState<ContractAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const refusedRef = useRef<HTMLDivElement>(null);
  // Düğme yapışık olduğundan ret kutusu görünümün altında kalabilir: yanıt gelince görünür yere kaydırılır.
  useEffect(() => {
    if (answer && !answer.accepted) refusedRef.current?.scrollIntoView({ block: 'center' });
  }, [answer]);
  const wageStep = niceStep(demand);
  // Seçilen rolde söyleyeceği talep; aralığın alt ucu aynı oranla kayar.
  const asked = byRole?.[terms.role] ?? demand;
  const set = (patch: Partial<ContractTerms>) => setTerms((current) => ({ ...current, ...patch }));

  const submit = async () => {
    setBusy(true);
    const result = await onSubmit(terms);
    setBusy(false);
    if (!result) return;
    if (result.accepted) onAccepted();
    else setAnswer(result);
  };

  // Sağlık raporu (D10.2): şartlar uzlaştı, karar teklif kartında verilir; form kapanır.
  const walked = answer?.reason === 'walkedAway' || answer?.reason === 'rivalSigned' || answer?.reason === 'medical';
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted" data-testid="contract-demand">
        {low !== undefined && low < demand
          ? t('contract.demandRange', { low: formatMoney(t, Math.round((asked * low) / demand)), high: formatMoney(t, asked) })
          : t('contract.demand', { wage: formatMoney(t, asked) })}
      </p>
      {rival && (
        <p className="text-sm" data-testid="contract-rival">
          {t(rival.beats ? 'contract.rivalBeaten' : 'contract.rivalAhead', { count: rival.clubs })}
        </p>
      )}
      <MoneyInput label={t('contract.wage')} value={terms.wage} onChange={(wage) => set({ wage })} step={wageStep} min={wageStep} testId="contract-wage" />
      <div>
        <p className="mb-1 text-[13px] text-muted">{t('contract.years')}</p>
        <Segment
          label={t('contract.years')}
          value={terms.years}
          onChange={(years) => set({ years })}
          options={[1, 2, 3, 4, 5].map((count) => ({ value: count, label: t('contract.yearCount', { count }) }))}
        />
      </div>
      <div>
        <p className="mb-1 text-[13px] text-muted">{t('contract.role')}</p>
        <Segment
          label={t('contract.role')}
          value={terms.role}
          onChange={(role) => set({ role })}
          options={ROLES.map((role) => ({ value: role, label: t(`squadRoleShort.${role}`) }))}
          testId="contract-role"
        />
      </div>
      <div>
        <p className="mb-1 text-[13px] text-muted">{t('contract.relCut')}</p>
        <Segment
          label={t('contract.relCut')}
          value={terms.relCut ?? 0}
          onChange={(relCut) => set({ relCut })}
          options={REL_CUTS.map((cut) => ({ value: cut, label: cut === 0 ? t('contract.relCutNone') : t('contract.relCutOption', { pct: cut }) }))}
          testId="contract-relcut"
        />
        <p className="mt-1 text-[12px] text-muted" data-testid="contract-relcut-hint">{t('contract.relCutHint')}</p>
      </div>
      <MoneyInput label={t('contract.appFee')} value={terms.appFee} onChange={(appFee) => set({ appFee })} step={niceStep(demand / 4)} />
      {extras ? (
        <>
          <MoneyInput label={t('contract.signing')} value={terms.signing} onChange={(signing) => set({ signing })} step={niceStep(demand * 10)} />
          <MoneyInput label={t('contract.goalBonus')} value={terms.goalBonus} onChange={(goalBonus) => set({ goalBonus })} step={niceStep(demand / 4)} />
          <MoneyInput label={t('contract.clause')} value={terms.clause} onChange={(clause) => set({ clause })} step={niceStep(value * 2)} />
        </>
      ) : (
        <Button block onClick={() => setExtras(true)} data-testid="contract-extras">
          {t('contract.extras')}
        </Button>
      )}
      {cost && <ContractCostBox player={cost.player} offer={cost.offer} terms={terms} />}
      {answer && !answer.accepted && (
        <div ref={refusedRef} className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm" role="alert" data-testid="contract-refused">
          <p className="text-danger">
            {t(`contract.refused.${answer.reason}`, {
              wage: formatMoney(t, answer.demand),
              pct: answer.ask?.relCut ?? 0,
              club: answer.rival?.name ?? '',
              why: answer.rival ? t(`contract.why.${answer.rival.why}`) : '',
            })}
          </p>
          {answer.ask && (
            <>
              <p className="mt-1">
                {t('contract.asks')} <TermsLine terms={answer.ask} />
              </p>
              <p className="mt-1 text-muted">{t('contract.patience', { count: answer.patience })}</p>
              <Button
                block
                className="mt-2"
                onClick={() => {
                  setTerms(answer.ask!);
                  setAnswer(null);
                }}
                data-testid="contract-apply-ask"
              >
                {t('contract.applyAsk')}
              </Button>
            </>
          )}
        </div>
      )}
      <div className={STICKY_FOOT}>
      {walked ? (
        <Button block className="h-12" onClick={() => onWalkedAway?.()} data-testid="contract-close">
          {t('common.close')}
        </Button>
      ) : (
        <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void submit()} data-testid="contract-submit">
          {submitLabel}
        </Button>
      )}
      </div>
    </div>
  );
}
