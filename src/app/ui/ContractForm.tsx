import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContractAnswer } from '../../engine';
import { formatMoney } from '../i18n/format';
import { Button } from './Button';
import { MoneyInput, niceStep } from './MoneyInput';
import { Segment } from './Tabs';

interface ContractFormProps {
  /** Oyuncunun bilinen maaş beklentisi (başlangıç değeri). */
  demand: number;
  submitLabel: string;
  onSubmit: (wage: number, years: number) => Promise<ContractAnswer | undefined>;
  onAccepted: () => void;
}

/** Sözleşme önerisi: haftalık maaş + süre. Oyuncu reddederse nedeni ve beklentisi gösterilir. */
export function ContractForm({ demand, submitLabel, onSubmit, onAccepted }: ContractFormProps) {
  const { t } = useTranslation();
  const [wage, setWage] = useState(demand);
  const [years, setYears] = useState(3);
  const [answer, setAnswer] = useState<ContractAnswer | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await onSubmit(wage, years);
    setBusy(false);
    if (!result) return;
    if (result.accepted) onAccepted();
    else setAnswer(result);
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="text-sm text-muted">{t('contract.demand', { wage: formatMoney(t, demand) })}</p>
      <MoneyInput label={t('contract.wage')} value={wage} onChange={setWage} step={niceStep(demand)} min={niceStep(demand)} testId="contract-wage" />
      <div>
        <p className="mb-1 text-[13px] text-muted">{t('contract.years')}</p>
        <Segment
          label={t('contract.years')}
          value={years}
          onChange={setYears}
          options={[1, 2, 3, 4, 5].map((value) => ({ value, label: t('contract.yearCount', { count: value }) }))}
        />
      </div>
      {answer && !answer.accepted && (
        <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert" data-testid="contract-refused">
          {t(`contract.refused.${answer.reason}`, { wage: formatMoney(t, answer.demand) })}
        </p>
      )}
      <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void submit()} data-testid="contract-submit">
        {submitLabel}
      </Button>
    </div>
  );
}
