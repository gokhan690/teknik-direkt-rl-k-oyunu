import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { PlanStoryView } from '../../engine';
import { formatShortDate } from '../i18n/format';

const minute = (m: number, a: number) => (a > 0 ? `${m}+${a}` : String(m));

/** Plan sorusunun metnine giden değerler: geçilen plan, değişiklik ve gol dakikası, o anki skor. */
export function planParams(t: TFunction, plan: PlanStoryView | null): Record<string, string> {
  if (!plan) return {};
  return {
    plan: t(`tactic.plan.name.${plan.plan}`),
    minute: minute(plan.minute, plan.added),
    goal: minute(plan.goal.m, plan.goal.a),
    score: `${plan.score[0]}-${plan.score[1]}`,
  };
}

/**
 * Plan sorusunun altında maç kaydı: değişiklik, o anki skor, ardından gelen gol ve iki eşit dilimde izlenen
 * tarafın giriş / şut sayısı. Kayıt sırayı gösterir; golün nedeni olarak sunulmaz. Aynı gazeteci daha önce
 * plan sorusu sorduysa verilen yanıt da hatırlatılır.
 */
export function PressPlanNote({ plan, journalist }: { plan: PlanStoryView; journalist: string }) {
  const { t } = useTranslation();
  const p = planParams(t, plan);
  const row = (label: string, counts: [number, number], testId: string) => (
    <div className="flex min-h-9 items-center justify-between gap-2" data-testid={testId}>
      <span className="text-muted">{label}</span>
      <span className="tabular-nums">{t('press.planNote.counts', { entries: counts[0], shots: counts[1] })}</span>
    </div>
  );
  return (
    <div className="mb-3 rounded-lg border border-line px-3 py-2 text-[13px] leading-snug" data-testid="press-plan-note">
      <p className="mb-1 text-[12px] text-muted">{t('press.planNote.title')}</p>
      <p data-testid="press-plan-change">
        {plan.formation
          ? t('press.planNote.change', { minute: p.minute, plan: p.plan, formation: plan.formation, score: p.score })
          : t('press.planNote.changeNoForm', { minute: p.minute, plan: p.plan, score: p.score })}
      </p>
      <p data-testid="press-plan-goal">{t(`press.planNote.goal.${plan.kind}`, { minute: p.goal, final: `${plan.final[0]}-${plan.final[1]}` })}</p>
      <p className="mt-2 text-[12px] text-muted">{t(`press.planNote.watched.${plan.kind}`)}</p>
      {row(t('press.planNote.before', { n: plan.window }), plan.before, 'press-plan-before')}
      {row(t('press.planNote.after'), plan.after, 'press-plan-after')}
      <p className="mt-1 text-[12px] text-muted" data-testid="press-plan-caveat">{t('press.planNote.caveat')}</p>
      {plan.earlier && (
        <p className="mt-1 text-[12px] text-warn" data-testid="press-plan-earlier">
          {t('press.planNote.earlier', {
            journalist, date: formatShortDate(t, plan.earlier.date), club: plan.earlier.club ?? '',
            reply: t(`press.reply.${plan.earlier.topic}.${plan.earlier.tone}`),
          })}
        </p>
      )}
    </div>
  );
}
