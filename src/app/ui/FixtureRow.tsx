import { useTranslation } from 'react-i18next';
import type { FixtureView } from '../../engine';
import { formatShortDate } from '../i18n/format';
import { cupShort } from '../i18n/cup';
import { ClubBadge } from './badges';

/** Maç satırı: ev sahibi – skor/tarih – deplasman. Kullanıcının kulübü kalın yazılır. */
export function FixtureRow({ fixture, userClub, onClick }: { fixture: FixtureView; userClub: number; onClick?: () => void }) {
  const { t } = useTranslation();
  const side = (club: FixtureView['home'], right: boolean) => (
    <span className={`flex min-w-0 flex-1 items-center gap-1.5 ${right ? '' : 'flex-row-reverse'}`}>
      <ClubBadge club={club} size={20} />
      <span className={`truncate text-[14px] ${club.id === userClub ? 'font-semibold text-accent' : ''}`}>{club.short}</span>
    </span>
  );
  const body = (
    <>
      {side(fixture.home, false)}
      <span className="flex w-16 shrink-0 flex-col items-center text-center">
        {fixture.played ? (
          <span className="text-[15px] font-bold tabular-nums">
            {fixture.hg} – {fixture.ag}
          </span>
        ) : (
          <span className="text-[12px] text-muted">{formatShortDate(t, fixture.date)}</span>
        )}
        {fixture.orig && !fixture.played && (
          <span className="max-w-full truncate text-[10px] text-warn" data-testid="fixture-postponed">
            <span aria-hidden="true">{t('fixtures.postponedShort')}</span>
            <span className="sr-only">{t('fixtures.postponedFrom', { date: formatShortDate(t, fixture.orig) })}</span>
          </span>
        )}
        {fixture.cup && (
          <span className="max-w-full truncate text-[10px] text-muted" data-testid="fixture-cup">
            {fixture.cup.pens.length === 2
              ? t('cup.pens', { home: fixture.cup.pens[0], away: fixture.cup.pens[1] })
              : fixture.cup.tie && fixture.cup.tie.extra.length === 2
                ? t('tie.short.extra')
                : fixture.cup.tie && fixture.cup.leg === 2
                  ? t('tie.short.agg', { home: fixture.cup.tie.agg[0], away: fixture.cup.tie.agg[1] })
                  : cupShort(t, fixture.cup.kind)}
          </span>
        )}
      </span>
      {side(fixture.away, true)}
    </>
  );
  const className = 'flex min-h-12 w-full items-center gap-2 px-3';
  if (!onClick) {
    return (
      <div className={className} data-testid="fixture-row">
        {body}
      </div>
    );
  }
  return (
    <button type="button" className={`${className} active:bg-surface-2`} onClick={onClick} data-testid="fixture-row">
      {body}
    </button>
  );
}

/** Son maçların sonucu: G/B/M noktaları. */
export function FormDots({ form }: { form: readonly number[] }) {
  const { t } = useTranslation();
  const tone: Record<number, string> = { 0: 'bg-danger', 1: 'bg-muted', 3: 'bg-accent' };
  return (
    <span className="inline-flex gap-1">
      {form.map((r, i) => (
        <span key={i} className={`size-2.5 rounded-full ${tone[r] ?? 'bg-line'}`} role="img" aria-label={t(`form.${r}`)} />
      ))}
    </span>
  );
}
