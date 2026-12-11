import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { LegBrief, RotationView } from '../../engine';
import { formatDate } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { SectionTitle } from './SubHeader';

/** Rövanş hazırlığı: ilk maçın skoru, kanat kanat tehlike ve rakibin beklenen değişiklikleri. */
function LegCard({ leg }: { leg: LegBrief }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const whys = [...new Set(leg.expect.map((note) => note.why))];
  // Rakibin kendi solu bizim sağımızdır.
  const side = (why: string): string => {
    const note = leg.expect.find((n) => n.why === why);
    return note ? t(`brief.side.${note.to === 1 ? 2 : 1}`) : '';
  };
  return (
    <section data-testid="leg-brief">
      <SectionTitle>{t('brief.leg.title')}</SectionTitle>
      <div className="rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug">
        <p className="text-[14px] font-medium">
          {t('brief.leg.first', { club: leg.opponent.short, us: leg.first[0], them: leg.first[1] })}{' '}
          {t(leg.lead > 0 ? 'brief.leg.ahead' : leg.lead < 0 ? 'brief.leg.behind' : 'brief.leg.level', { goals: Math.abs(leg.lead) })}
        </p>
        {leg.created && leg.conceded && (
          <div className="mt-2 grid grid-cols-4 gap-y-1 text-center tabular-nums" data-testid="leg-lanes">
            <span />
            {[0, 1, 2].map((lane) => (
              <span key={lane} className="text-[12px] text-muted">{t(`brief.lane.${lane}`)}</span>
            ))}
            <span className="text-left text-[12px] text-muted">{t('brief.leg.created')}</span>
            {leg.created.map((value, lane) => (
              <span key={lane} className="font-semibold">{value}</span>
            ))}
            <span className="text-left text-[12px] text-muted">{t('brief.leg.conceded')}</span>
            {leg.conceded.map((value, lane) => (
              <span key={lane} className="font-semibold">{value}</span>
            ))}
          </div>
        )}
        {leg.rival && (
          <p className="mt-2 text-muted">
            {t('match.rival', { name: leg.rival.name })} · {t(`coach.adapt.${leg.rival.coach[2]}`)}
          </p>
        )}
        {whys.length > 0 ? (
          <ul className="mt-1 list-disc pl-5" data-testid="leg-expect">
            {whys.map((why) => (
              <li key={why}>{t(`brief.expect.${why}`, { side: side(why) })}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">{t('brief.expect.none')}</p>
        )}
        <Button block className="mt-3 h-11" onClick={() => navigate('/game/squad?tab=tactic')} data-testid="leg-tactic">
          {t('brief.leg.toTactic')}
        </Button>
      </div>
    </section>
  );
}

/** Rotasyon kararı: yakın iki maç için üç seçenek ve oyuncu oyuncu kondisyon tahmini. */
function RotationCard({ rotation }: { rotation: RotationView }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const [open, setOpen] = useState(false);
  return (
    <section data-testid="rotation-brief">
      <SectionTitle>{t('brief.rotation.title')}</SectionTitle>
      <div className="rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug">
        <p>
          {t('brief.rotation.intro', {
            days: rotation.gap,
            first: `${rotation.next.home.short}–${rotation.next.away.short}`,
            second: `${rotation.following.home.short}–${rotation.following.away.short}`,
            date: formatDate(t, rotation.following.date),
          })}
          {rotation.continental > 0 && ` ${t(`brief.rotation.continental.${rotation.continental}`)}`}
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {rotation.options.map((option) => {
            const active = option.level === rotation.current;
            return (
              <button
                key={option.level}
                type="button"
                onClick={() => void cmd('chooseRotation', { level: option.level }, { quiet: true })}
                className={`min-h-14 w-full rounded-lg border px-3 py-2 text-left active:bg-surface-2 ${active ? 'border-accent bg-accent/10' : 'border-line'}`}
                aria-pressed={active}
                data-testid={`rotation-option-${option.level}`}
              >
                <span className="block text-[14px] font-medium">
                  {t(`brief.rotation.option.${option.level}`, { rested: option.rest.length })}
                </span>
                <span className="block text-[12px] text-muted">
                  {t('brief.rotation.numbers', { now: option.strength, cond: option.nextCond, tired: option.tired })}
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="mt-2 min-h-11 text-accent" onClick={() => setOpen(!open)} data-testid="rotation-toggle">
          {t(open ? 'brief.rotation.hide' : 'brief.rotation.show')}
        </button>
        {open && (
          <div className="divide-y divide-line" data-testid="rotation-rows">
            {rotation.rows.map((row) => (
              <div key={row.id} className="py-1.5">
                <p className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[14px]">{row.name}</span>
                  <span className="shrink-0 text-[12px] text-muted tabular-nums">
                    {t('brief.rotation.row', { cond: row.cond, plays: row.ifPlays, rests: row.ifRests })}
                  </span>
                </p>
                {row.cover && <p className="truncate text-[12px] text-muted">{t('brief.rotation.cover', { name: row.cover, gap: row.gap })}</p>}
              </div>
            ))}
          </div>
        )}
        <p className="mt-1 text-[12px] text-muted">{t('brief.rotation.note')}</p>
      </div>
    </section>
  );
}

/** Ana sayfadaki maç öncesi karar kartları (koşulu yoksa hiçbir şey çizmez). */
export function MatchBrief() {
  const brief = useQuery('brief');
  if (!brief || (!brief.leg && !brief.rotation)) return null;
  return (
    <>
      {brief.leg && <LegCard leg={brief.leg} />}
      {brief.rotation && <RotationCard rotation={brief.rotation} />}
    </>
  );
}
