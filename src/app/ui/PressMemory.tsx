import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../i18n/format';
import { useQuery } from '../store';
import { SectionTitle } from './SubHeader';

/** Basın hafızası: gazetecilerin güveni, basın önünde verilmiş sözler ve olaya bağlı son yanıtlar. */
export function PressMemory() {
  const { t } = useTranslation();
  const media = useQuery('media');
  if (!media || media.journalists.length === 0) return null;
  const tone = (mood: number) => (mood === 2 ? 'text-danger' : mood === 0 ? 'text-tier-3' : 'text-muted');

  return (
    <section data-testid="press-memory">
      <SectionTitle>{t('press.memory.title')}</SectionTitle>
      {media.captain && media.captain.missed > 0 && (
        <p className="mb-2 text-[13px] text-warn" data-testid="press-captain">
          {t('press.memory.captain', { player: media.captain.name, n: media.captain.missed })}
        </p>
      )}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {media.journalists.map((j) => (
          <li key={j.id} className="flex min-h-11 items-center gap-2 px-3" data-testid="press-journalist-row">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{j.name}</span>
              <span className="block text-[12px] text-muted">{t(`press.outlet.${j.outlet}`)}</span>
            </span>
            <span className={`text-[12px] ${tone(j.mood)}`}>{t(`press.mood.${j.mood}`)}</span>
            <span className="w-8 text-right tabular-nums">{j.trust}</span>
          </li>
        ))}
      </ul>
      <p className="mb-1 mt-3 text-[13px] text-muted">{t('press.memory.pledges')}</p>
      {media.pledges.length === 0 ? (
        <p className="text-[13px] text-muted">{t('press.memory.noPledges')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {media.pledges.map((p) => (
            <li key={`${p.player.id}-${p.due.dayNumber}`} className="text-[13px] text-warn" data-testid="press-pledge-row">
              {p.excuse >= 0
                ? t('press.memory.postponed', { player: p.player.name, date: formatShortDate(t, p.due), journalist: p.journalist, why: t(`press.why.${p.excuse}`) })
                : t('press.memory.pledgeLine', { player: p.player.name, date: formatShortDate(t, p.due), journalist: p.journalist })}
            </li>
          ))}
        </ul>
      )}
      <p className="mb-1 mt-3 text-[13px] text-muted">{t('press.memory.log')}</p>
      {media.memory.length === 0 ? (
        <p className="text-[13px] text-muted">{t('press.memory.empty')}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {media.memory.map((m, i) => (
            <li key={i} className="px-3 py-2" data-testid="press-memory-row">
              <p className="text-[14px] leading-snug">
                {t('press.memory.line', { journalist: m.journalist, topic: t(`press.memory.topic.${m.topic}`, { player: m.player?.name ?? '', club: m.club ?? '' }) })}
              </p>
              <p className="text-[12px] text-muted">
                {formatShortDate(t, m.date)} · {m.reply ? t(`press.reply.${m.topic}.${m.tone}`) : t('press.memory.claim')}
                {m.pledge >= 0 && (
                  <span className={m.pledge === 2 ? ' text-danger' : m.pledge === 1 ? ' text-tier-3' : ''}> · {t(`press.memory.state.${m.pledge}`)}</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
