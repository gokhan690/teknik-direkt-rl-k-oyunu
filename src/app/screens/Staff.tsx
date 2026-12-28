import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { MarketRow, OwnStaffRow, StaffRow } from '../../engine';
import { formatMoney, formatPercent } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { AttrBadge, Chip } from '../ui/badges';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';

const ROLES = [0, 1, 2, 3, 4] as const;
const DIRECTOR = 4;
const YEARS = [1, 2, 3] as const;

/** Göreve özgü üç nitelik: ad + sayı. */
function Attrs({ row }: { row: StaffRow }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-2" data-testid="staff-attrs">
      {row.attrs.map((value, k) => (
        <div key={k} className="flex flex-col items-center gap-1 rounded-xl border border-line px-1 py-2">
          <AttrBadge value={value} />
          <span className="text-center text-[12px] leading-tight text-muted">{t(`staff.attr.${row.role}.${k}`)}</span>
        </div>
      ))}
    </div>
  );
}

/** Sözleşme süresi seçenekleri: her düğme süreyi ve istenen maaşı yazar (0 = bu süre seçilemez). */
function Terms({ wages, ends, disabled, onPick, testId }: { wages: readonly number[]; ends: readonly number[]; disabled: boolean; onPick: (years: number) => void; testId: string }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-2">
      {YEARS.map((years) => {
        const wage = wages[years - 1] ?? 0;
        return (
          <button
            key={years}
            type="button"
            disabled={disabled || wage === 0}
            onClick={() => onPick(years)}
            className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-line bg-surface-2 px-1 py-2 active:bg-line disabled:opacity-40"
            data-testid={`${testId}-${years}`}
          >
            <span className="text-[14px] font-semibold">{t('staff.years', { count: years })}</span>
            <span className="text-center text-[11px] leading-tight text-muted tabular-nums">{t('staff.until', { year: ends[years - 1] })}</span>
            <span className="text-center text-[11px] leading-tight text-muted tabular-nums">{wage === 0 ? '–' : t('staff.perWeek', { wage: formatMoney(t, wage) })}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Personel: görev başına kadro ve sözleşmeler, niteliklerin etkisi, işe alma, yenileme, gelen teklif ve işten çıkarma. */
export function Staff() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('personnel');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [openId, setOpenId] = useState<number | null>(null);
  const [hiring, setHiring] = useState<number | null>(null);
  const [pickId, setPickId] = useState<number | null>(null);

  if (!view) {
    return (
      <>
        <SubHeader title={t('staff.title')} backTo="/game/club?tab=facilities" />
        <Loading />
      </>
    );
  }
  const open = view.staff.find((s) => s.id === openId) ?? null;
  const pick = view.market.find((s) => s.id === pickId) ?? null;
  const effect = (key: 'growth' | 'injury' | 'scouting', goodHigh: boolean) => {
    const value = view.effects[key];
    const tone = value === 100 ? '' : value > 100 === goodHigh ? 'text-tier-3' : 'text-danger';
    return (
      <div className="flex flex-col items-center rounded-xl border border-line bg-surface px-1 py-2">
        <span className={`text-lg font-semibold tabular-nums ${tone}`} data-testid={`staff-effect-${key}`}>{formatPercent(value)}</span>
        <span className="text-center text-[11px] leading-tight text-muted">{t(`staff.effect.${key}`)}</span>
      </div>
    );
  };
  const chip = (s: OwnStaffRow) =>
    s.bid ? <Chip tone="accent">{t('staff.chip.bid')}</Chip> : s.leaving ? <Chip tone="danger">{t('staff.chip.leaving')}</Chip> : s.ending ? <Chip tone="warn">{t('staff.chip.ending')}</Chip> : null;
  const effectsOf = (role: number): string =>
    view.detail[role]!.flatMap((value, k) => (value === null ? [] : [`${t(`staff.effectOf.${role}.${k}`)} ${formatPercent(value)}`])).join(' · ');
  const candidate = (s: MarketRow) => (
    <li key={s.id}>
      <button type="button" onClick={() => setPickId(s.id)} className="flex min-h-14 w-full items-center gap-2 px-3 text-left active:bg-surface-2" data-testid="staff-candidate">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px]">{s.name}</span>
          <span className="block truncate text-[12px] text-muted">{s.club ? t('staff.clubLine', { age: s.age, club: s.club.name }) : t('staff.freeLine', { age: s.age })}</span>
        </span>
        <span className="shrink-0 text-right text-[12px] text-muted tabular-nums">{t('staff.perWeek', { wage: formatMoney(t, s.wages[0]!) })}</span>
        <AttrBadge value={s.skill} />
      </button>
    </li>
  );
  const group = (title: string, rows: MarketRow[]) =>
    rows.length > 0 && (
      <section className="mb-3">
        <SectionTitle>{title}</SectionTitle>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">{rows.map(candidate)}</ul>
      </section>
    );
  const candidates = hiring === null ? [] : view.market.filter((s) => s.role === hiring);
  const full = hiring !== null && view.slots[hiring]![0] >= view.slots[hiring]![1];
  const done = () => setOpenId(null);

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
          const effects = effectsOf(role);
          return (
            <section key={role} data-testid={`staff-role-${role}`}>
              <SectionTitle trailing={<span className="text-[12px] text-muted tabular-nums">{used} / {max}</span>}>{t(`staff.role.${role}`)}</SectionTitle>
              {effects !== '' && <p className="mb-2 text-[12px] leading-snug text-muted tabular-nums" data-testid={`staff-detail-${role}`}>{effects}</p>}
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {rows.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(s.id)}
                      className="flex min-h-14 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                      data-testid="staff-row"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{s.name}</span>
                        <span className="block text-[12px] leading-snug text-muted">{t('staff.until', { year: s.until })} · {t('staff.perWeek', { wage: formatMoney(t, s.wage) })}</span>
                      </span>
                      {chip(s)}
                      <AttrBadge value={s.skill} />
                    </button>
                  </li>
                ))}
                {rows.length === 0 && <li className="px-3 py-3 text-[13px] text-muted">{t(`staff.empty.${role}`)}</li>}
              </ul>
              <div className="mt-2 flex gap-2">
                {role === DIRECTOR && rows.length > 0 && (
                  <Button variant="primary" block className="h-11" onClick={() => navigate('/game/director')} data-testid="staff-director">
                    {t('staff.director')}
                  </Button>
                )}
                <Button block className="h-11" onClick={() => setHiring(role)} data-testid={`staff-find-${role}`}>
                  {t('staff.find')}
                </Button>
              </div>
            </section>
          );
        })}
      </div>

      <Sheet open={open !== null} title={open?.name ?? ''} onClose={done}>
        {open && (
          <div className="flex flex-col gap-3 pb-2" data-testid="staff-sheet">
            <p className="text-[14px]">
              {t(`staff.role.${open.role}`)} · {t('staff.line', { age: open.age, wage: formatMoney(t, open.wage) })} · {t('staff.until', { year: open.until })}
            </p>
            <Attrs row={open} />
            <p className="text-[13px] leading-snug text-muted">{t(`staff.roleHint.${open.role}`)}</p>
            {open.bid && (
              <div className="flex flex-col gap-2 rounded-xl border border-accent p-3" data-testid="staff-bid">
                <p className="text-[14px] leading-snug">
                  {t('staff.bidNote', { club: open.bid.club?.name ?? '', fee: formatMoney(t, open.bid.fee), wage: formatMoney(t, open.bid.wage), days: open.bid.days })}
                </p>
                <Button block className="h-12" disabled={busy} onClick={() => void cmd('answerStaffBid', { staffId: open.id, choice: 0 }).then(done)} data-testid="staff-bid-release">
                  {t('staff.bidRelease', { fee: formatMoney(t, open.bid.fee) })}
                </Button>
                <Button variant="primary" block className="h-12" disabled={busy} onClick={() => void cmd('answerStaffBid', { staffId: open.id, choice: 1 })} data-testid="staff-bid-match">
                  {t('staff.bidMatch', { wage: formatMoney(t, open.bid.wage) })}
                </Button>
                <Button block className="h-12" disabled={busy} onClick={() => void cmd('answerStaffBid', { staffId: open.id, choice: 2 })} data-testid="staff-bid-refuse">
                  {t('staff.bidRefuse')}
                </Button>
                <p className="text-[12px] leading-snug text-muted">{t('staff.bidRefuseHint')}</p>
              </div>
            )}
            {open.leaving && <p className="text-[13px] leading-snug text-warn" data-testid="staff-leaving">{t('staff.leavingNote', { year: open.until })}</p>}
            {!open.leaving && !open.bid && (
              <section>
                <SectionTitle>{t('staff.renew')}</SectionTitle>
                {open.renew.some((w) => w > 0)
                  ? <Terms wages={open.renew} ends={view.terms} disabled={busy} onPick={(years) => void cmd('renewStaff', { staffId: open.id, years })} testId="staff-renew" />
                  : <p className="text-[13px] text-muted" data-testid="staff-renew-none">{t('staff.renewNone')}</p>}
              </section>
            )}
            <p className="text-[13px] text-warn">{t('staff.severance', { amount: formatMoney(t, open.severance) })}</p>
            <Button block className="h-12" disabled={busy} onClick={() => void cmd('fireStaff', { staffId: open.id }).then(done)} data-testid="staff-fire">
              {t('staff.fire')}
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet open={hiring !== null && pick === null} title={hiring === null ? '' : t('staff.candidates', { role: t(`staff.role.${hiring}`) })} onClose={() => setHiring(null)}>
        {full && <p className="mb-2 text-[13px] text-warn">{t('staff.full')}</p>}
        {group(t('staff.pool'), candidates.filter((s) => s.club === null))}
        {group(t('staff.others'), candidates.filter((s) => s.club !== null))}
        {candidates.length === 0 && <p className="px-3 py-4 text-center text-muted">{t('staff.noCandidates')}</p>}
      </Sheet>

      <Sheet open={pick !== null} title={pick ? t('staff.hireTitle', { name: pick.name }) : ''} onClose={() => setPickId(null)}>
        {pick && (
          <div className="flex flex-col gap-3 pb-2" data-testid="staff-hire-sheet">
            <Attrs row={pick} />
            <p className="text-[13px] leading-snug">
              {pick.club ? t('staff.hireFee', { club: pick.club.name, fee: formatMoney(t, pick.fee) }) : t('staff.hireFree')}
            </p>
            {full && <p className="text-[13px] text-warn">{t('staff.full')}</p>}
            {pick.club !== null && pick.fee > view.cash && <p className="text-[13px] text-warn">{t('staff.hireBroke')}</p>}
            <SectionTitle>{t('staff.contract')}</SectionTitle>
            <Terms
              wages={pick.wages}
              ends={view.terms}
              disabled={busy || full || (pick.club !== null && pick.fee > view.cash)}
              onPick={(years) => void cmd(pick.club ? 'poachStaff' : 'hireStaff', { staffId: pick.id, years }).then(() => { setPickId(null); setHiring(null); })}
              testId="staff-hire"
            />
          </div>
        )}
      </Sheet>
    </div>
  );
}
