import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { formatMoney } from '../i18n/format';
import { useQuery } from '../store';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';

/** Kariyer geçmişi, oyun dünyasının rekorları ve ayın oyuncusu ödülleri. */
export function Records() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('records');
  const back = '/game/club?tab=career';
  if (!view) {
    return (
      <>
        <SubHeader title={t('records.title')} backTo={back} />
        <Loading />
      </>
    );
  }
  const months = t('date.months', { returnObjects: true }) as string[];
  return (
    <div data-testid="records">
      <SubHeader title={t('records.title')} subtitle={t('records.summary', { seasons: view.seasons, titles: view.titles })} backTo={back} />
      <div className="flex flex-col gap-4 p-3">
        <section>
          <SectionTitle>{t('records.history')}</SectionTitle>
          {view.history.length === 0 ? (
            <p className="text-[13px] text-muted" data-testid="records-no-history">{t('records.noHistory')}</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {view.history.map((h, i) => (
                <li key={i} className="flex min-h-12 items-center gap-2 px-3 py-1.5" data-testid="records-line">
                  <span className="w-11 shrink-0 text-[13px] tabular-nums text-muted">{h.season}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{h.clubName}</span>
                    <span className="block text-[12px] leading-snug text-muted">
                      {t('records.line', { comp: h.compName, pts: h.pts, target: h.target })}
                      {h.titles > 0 && ` · ${t('records.titles', { count: h.titles })}`}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[15px] font-bold tabular-nums ${h.target > 0 && h.pos <= h.target ? 'text-tier-3' : ''}`}>{h.pos}.</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionTitle>{t('records.records')}</SectionTitle>
          {view.records.length === 0 ? (
            <p className="text-[13px] text-muted">{t('records.noRecords')}</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {view.records.map((r) => (
                <li key={r.key} className="flex min-h-12 items-center gap-2 px-3 py-1.5" data-testid="records-record">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-muted">{t(`records.key.${r.key}`)}</span>
                    <span className="block text-[14px] leading-snug">
                      {r.name}
                      {r.club !== '' && <span className="text-muted"> · {r.club}</span>} <span className="text-muted">· {r.season}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[15px] font-bold tabular-nums">{r.key === 'fee' ? formatMoney(t, r.value) : r.value}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionTitle>{t('records.monthAwards')}</SectionTitle>
          {view.monthAwards.length === 0 ? (
            <p className="text-[13px] text-muted">{t('records.noAwards')}</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {view.monthAwards.map((a, i) => (
                <li key={i}>
                  <button type="button" onClick={() => navigate(`/game/player/${a.player}`)} className="flex min-h-12 w-full items-center gap-2 px-3 text-left" data-testid="records-award">
                    <span className="w-20 shrink-0 text-[12px] text-muted">{months[a.month - 1]} {a.month >= 7 ? a.season : a.season + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{a.name}</span>
                      <span className="block truncate text-[12px] text-muted">{a.club?.name ?? ''}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
