import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StaffRow } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { AttrBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';

const ROLES = [0, 1, 2, 3] as const;

/** Personel: görev başına kadro, niteliklerin etkisi, işe alma ve işten çıkarma. */
export function Staff() {
  const { t } = useTranslation();
  const view = useQuery('personnel');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [openId, setOpenId] = useState<number | null>(null);
  const [hiring, setHiring] = useState<number | null>(null);

  if (!view) {
    return (
      <>
        <SubHeader title={t('staff.title')} backTo="/game/club?tab=facilities" />
        <Loading />
      </>
    );
  }
  const open = view.staff.find((s) => s.id === openId) ?? null;
  const effect = (key: 'growth' | 'injury' | 'scouting', goodHigh: boolean) => {
    const value = view.effects[key];
    const tone = value === 100 ? '' : value > 100 === goodHigh ? 'text-tier-3' : 'text-danger';
    return (
      <div className="flex flex-col items-center rounded-xl border border-line bg-surface px-1 py-2">
        <span className={`text-lg font-semibold tabular-nums ${tone}`} data-testid={`staff-effect-${key}`}>%{value}</span>
        <span className="text-center text-[11px] leading-tight text-muted">{t(`staff.effect.${key}`)}</span>
      </div>
    );
  };
  const line = (s: StaffRow) => (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{s.name}</span>
        <span className="block truncate text-[12px] text-muted">
          {t('staff.line', { age: s.age, wage: formatMoney(t, s.wage) })}
        </span>
      </span>
      <AttrBadge value={s.skill} />
    </>
  );
  const candidates = hiring === null ? [] : view.market.filter((s) => s.role === hiring);
  const full = hiring !== null && view.slots[hiring]![0] >= view.slots[hiring]![1];

  return (
    <div data-testid="staff">
      <SubHeader title={t('staff.title')} subtitle={t('staff.wages', { wage: formatMoney(t, view.wages) })} backTo="/game/club?tab=facilities" />
      <div className="flex flex-col gap-4 p-3">
        <div className="grid grid-cols-3 gap-2">
          {effect('growth', true)}
          {effect('injury', false)}
          {effect('scouting', true)}
        </div>
        {ROLES.map((role) => {
          const rows = view.staff.filter((s) => s.role === role);
          const [used, max] = view.slots[role]!;
          return (
            <section key={role} data-testid={`staff-role-${role}`}>
              <SectionTitle trailing={<span className="text-[12px] text-muted tabular-nums">{used} / {max}</span>}>{t(`staff.role.${role}`)}</SectionTitle>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {rows.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(s.id)}
                      className="flex min-h-14 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                      data-testid="staff-row"
                    >
                      {line(s)}
                    </button>
                  </li>
                ))}
                {rows.length === 0 && <li className="px-3 py-3 text-[13px] text-muted">{t(`staff.empty.${role}`)}</li>}
              </ul>
              <Button block className="mt-2 h-11" onClick={() => setHiring(role)} data-testid={`staff-find-${role}`}>
                {t('staff.find')}
              </Button>
            </section>
          );
        })}
      </div>

      <Sheet open={open !== null} title={open?.name ?? ''} onClose={() => setOpenId(null)}>
        {open && (
          <div className="flex flex-col gap-3 pb-2" data-testid="staff-sheet">
            <p className="text-[14px]">
              {t(`staff.role.${open.role}`)} · {t('staff.line', { age: open.age, wage: formatMoney(t, open.wage) })}
            </p>
            <p className="text-[13px] text-muted">{t(`staff.roleHint.${open.role}`)}</p>
            <p className="text-[13px] text-warn">{t('staff.severance', { amount: formatMoney(t, open.wage * view.severanceWeeks) })}</p>
            <Button
              block
              className="h-12"
              disabled={busy}
              onClick={() => void cmd('fireStaff', { staffId: open.id }).then(() => setOpenId(null))}
              data-testid="staff-fire"
            >
              {t('staff.fire')}
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet open={hiring !== null} title={hiring === null ? '' : t('staff.candidates', { role: t(`staff.role.${hiring}`) })} onClose={() => setHiring(null)}>
        {full && <p className="mb-2 text-[13px] text-warn">{t('staff.full')}</p>}
        <ul className="mb-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {candidates.map((s) => (
            <li key={s.id} className="flex min-h-14 items-center gap-2 px-3" data-testid="staff-candidate">
              {line(s)}
              <Button
                className="h-11 shrink-0 px-3"
                disabled={busy || full}
                onClick={() => void cmd('hireStaff', { staffId: s.id })}
                data-testid="staff-hire"
              >
                {t('staff.hire')}
              </Button>
            </li>
          ))}
          {candidates.length === 0 && <li className="px-3 py-4 text-center text-muted">{t('staff.noCandidates')}</li>}
        </ul>
      </Sheet>
    </div>
  );
}
