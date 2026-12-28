import { useTranslation } from 'react-i18next';
import type { FixtureView } from '../../engine';
import { formatShortDate } from '../i18n/format';
import { cupTag } from '../i18n/cup';
import { ClubBadge } from './badges';

/** Kullanıcının oynanmış maçtaki sonucu: 3 galibiyet, 1 beraberlik, 0 mağlubiyet (kupada penaltılar belirler). */
export function resultOf(fixture: FixtureView, userClub: number): 0 | 1 | 3 {
  const pens = fixture.cup?.pens;
  const [home, away] = pens && pens.length === 2 ? [pens[0]!, pens[1]!] : [fixture.hg, fixture.ag];
  if (home === away) return 1;
  return home > away === (fixture.home.id === userClub) ? 3 : 0;
}

const RESULT_TONE: Record<number, string> = { 0: 'border-danger text-danger', 1: 'border-muted text-muted', 3: 'border-good text-good' };

/** Sonuç harfi (G / B / M): renk tek başına anlam taşımaz. */
export function ResultMark({ result }: { result: 0 | 1 | 3 }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold ${RESULT_TONE[result]}`}
      role="img"
      aria-label={t(`form.${result}`)}
      data-testid="result-mark"
    >
      {t(`form.short.${result}`)}
    </span>
  );
}

/** Maç satırı: ev sahibi – skor/tarih – deplasman. Kullanıcının kulübü kalın yazılır. */
export function FixtureRow({ fixture, userClub, onClick }: { fixture: FixtureView; userClub: number; onClick?: () => void }) {
  const { t } = useTranslation();
  const side = (club: FixtureView['home'], right: boolean) => (
    <span className={`flex min-w-0 flex-1 items-center gap-1.5 ${right ? '' : 'flex-row-reverse'}`}>
      <ClubBadge club={club} size={20} />
      <span className={`line-clamp-2 min-w-0 text-[13px] leading-tight tracking-tight break-words ${right ? '' : 'text-right'} ${club.id === userClub ? 'font-semibold text-accent' : ''}`}>{club.short}</span>
    </span>
  );
  const body = (
    <>
      {side(fixture.home, false)}
      <span className="flex w-14 shrink-0 flex-col items-center text-center">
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
        {fixture.friendly && (
          <span className="max-w-full truncate text-[10px] text-muted" data-testid="fixture-friendly">
            <span aria-hidden="true">{t('fixtures.friendlyShort')}</span>
            <span className="sr-only">{t('fixtures.friendly')}</span>
          </span>
        )}
        {fixture.cup && (
          <span className="max-w-full truncate text-[10px] tracking-tight text-muted" data-testid="fixture-cup">
            {fixture.cup.pens.length === 2
              ? t('cup.pens', { home: fixture.cup.pens[0], away: fixture.cup.pens[1] })
              : fixture.cup.tie && fixture.cup.tie.extra.length === 2
                ? t('tie.short.extra')
                : fixture.cup.tie && fixture.cup.leg === 2
                  ? t('tie.short.agg', { home: fixture.cup.tie.agg[0], away: fixture.cup.tie.agg[1] })
                  : cupTag(t, fixture.cup.kind)}
          </span>
        )}
      </span>
      {side(fixture.away, true)}
    </>
  );
  const className = 'flex min-h-12 w-full items-center gap-2 px-2';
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

/** Son maçların sonucu: G/B/M noktaları (`small`: puan durumu satırına sığan boy). */
export function FormDots({ form, small = false }: { form: readonly number[]; small?: boolean }) {
  const { t } = useTranslation();
  const tone: Record<number, string> = { 0: 'bg-danger', 1: 'bg-muted', 3: 'bg-good' };
  return (
    <span className={`inline-flex ${small ? 'gap-0.5' : 'gap-1'}`}>
      {form.map((r, i) => (
        <span key={i} className={`${small ? 'size-2' : 'size-2.5'} rounded-full ${tone[r] ?? 'bg-line'}`} role="img" aria-label={t(`form.${r}`)} />
      ))}
    </span>
  );
}
