import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContractAnswer, ContractTerms } from '../../engine';
import { formatMoney } from '../i18n/format';
import { Button } from './Button';
import { MoneyInput, niceStep } from './MoneyInput';
import { Segment } from './Tabs';

interface ContractFormProps {
  /** Oyuncunun görüşmeyi açtığı talep; form bu şartlarla başlar. */
  initial: ContractTerms;
  /** Oyuncunun beklediği haftalık karşılık (bilgi satırı). */
  demand: number;
  /** Oyuncunun piyasa değeri: serbest kalma bedelinin adımı için. */
  value: number;
  submitLabel: string;
  onSubmit: (terms: ContractTerms) => Promise<ContractAnswer | undefined>;
  onAccepted: () => void;
  /** Oyuncu masadan kalktığında (form kapatılır). */
  onWalkedAway?: () => void;
}

const ROLES = [0, 1, 2, 3, 4] as const;

/** Şartların tek satırlık özeti: maaş · süre · rol (+ varsa ek maddeler). */
export function TermsLine({ terms }: { terms: ContractTerms }) {
  const { t } = useTranslation();
  const parts = [
    t('contract.line', { wage: formatMoney(t, terms.wage), count: terms.years, role: t(`squadRole.${terms.role}`) }),
    terms.signing > 0 ? t('contract.lineSigning', { value: formatMoney(t, terms.signing) }) : '',
    terms.appFee > 0 ? t('contract.lineAppFee', { value: formatMoney(t, terms.appFee) }) : '',
    terms.goalBonus > 0 ? t('contract.lineGoalBonus', { value: formatMoney(t, terms.goalBonus) }) : '',
    terms.clause > 0 ? t('contract.lineClause', { value: formatMoney(t, terms.clause) }) : '',
  ].filter((part) => part !== '');
  return <>{parts.join(' · ')}</>;
}

/**
 * Sözleşme görüşmesi: maaş, süre, kadro rolü ve ek maddeler. Oyuncu kabul etmezse karşı talebi ve kalan
 * sabrı gösterilir; sabır biterse masadan kalkar.
 */
export function ContractForm({ initial, demand, value, submitLabel, onSubmit, onAccepted, onWalkedAway }: ContractFormProps) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState<ContractTerms>(initial);
  const [extras, setExtras] = useState(initial.signing > 0 || initial.goalBonus > 0 || initial.clause > 0);
  const [answer, setAnswer] = useState<ContractAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const wageStep = niceStep(demand);
  const set = (patch: Partial<ContractTerms>) => setTerms((current) => ({ ...current, ...patch }));

  const submit = async () => {
    setBusy(true);
    const result = await onSubmit(terms);
    setBusy(false);
    if (!result) return;
    if (result.accepted) onAccepted();
    else setAnswer(result);
  };

  const walked = answer?.reason === 'walkedAway' || answer?.reason === 'rivalSigned';
  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="text-sm text-muted">{t('contract.demand', { wage: formatMoney(t, demand) })}</p>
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
      {answer && !answer.accepted && (
        <div className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm" role="alert" data-testid="contract-refused">
          <p className="text-danger">
            {t(`contract.refused.${answer.reason}`, {
              wage: formatMoney(t, answer.demand),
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
              <Button block className="mt-2" onClick={() => setTerms(answer.ask!)} data-testid="contract-apply-ask">
                {t('contract.applyAsk')}
              </Button>
            </>
          )}
        </div>
      )}
      {walked ? (
        <Button block className="h-12" onClick={() => onWalkedAway?.()}>
          {t('common.close')}
        </Button>
      ) : (
        <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void submit()} data-testid="contract-submit">
          {submitLabel}
        </Button>
      )}
    </div>
  );
}
