import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../i18n/format';
import { useQuery } from '../store';
import { SectionTitle } from './SubHeader';

/**
 * Basın hafızası: gazetecilerin uzmanlığı, güveni ve iddia isabeti; transfer haberlerinin aşamaları; basın önünde
 * verilmiş sözler (kaptan sözü ve açık sözler: son gün, durum, zincir) ve olaya bağlı son yanıtlar.
 */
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
          <li key={j.id} className="flex min-h-11 items-center gap-2 px-3 py-1.5" data-testid="press-journalist-row">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{j.name}</span>
              <span className="block text-[12px] text-muted" data-testid="press-journalist-beat">
                {t('press.memory.beatLine', { beat: t(`press.beat.${j.beat}`), outlet: t(`press.outlet.${j.outlet}`) })}
              </span>
              <span className="block text-[12px] leading-snug text-muted">{t(`press.beatHint.${j.beat}`)}</span>
              <span className="block text-[12px] text-muted" data-testid="press-journalist-record">
                {j.near ? `${t('press.memory.near', { club: j.near.name })} · ` : ''}
                {j.claims > 0 ? t('press.memory.accuracy', { hits: j.hits, claims: j.claims }) : t('press.memory.noClaims')}
              </span>
            </span>
            <span className={`text-[12px] ${tone(j.mood)}`}>{t(`press.mood.${j.mood}`)}</span>
            <span className="w-8 text-right tabular-nums">{j.trust}</span>
          </li>
        ))}
      </ul>
      <p className="mb-1 mt-3 text-[13px] text-muted">{t('press.memory.stories')}</p>
      {media.stories.length === 0 ? (
        <p className="text-[13px] text-muted">{t('press.memory.noStories')}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {media.stories.map((s) => (
            <li key={s.id} className="px-3 py-2" data-testid="press-story-row">
              <p className="text-[14px] leading-snug">
                {s.club ? t(`press.memory.storyTitle.${s.dir}`, { player: s.player?.name ?? '', club: s.club }) : t('press.memory.storyFree', { player: s.player?.name ?? '' })}
                {s.loan && ` · ${t('press.memory.storyLoan')}`}
              </p>
              <p className="text-[13px]">
                <span className={s.stage === 7 ? 'text-danger' : s.stage === 6 ? 'text-tier-3' : 'text-warn'} data-testid="press-story-stage-name">
                  {t(`press.stage.${s.stage}`)}
                </span>
                {s.why >= 0 && <span className="text-muted"> · {t(`press.storyEnd.${s.why}`)}</span>}
              </p>
              <p className="text-[12px] leading-snug text-muted">
                {t('press.memory.storyPath', { path: s.path.map((stage) => t(`press.stage.${stage}`)).join(' → ') })}
              </p>
              <p className="text-[12px] leading-snug text-muted">
                {formatShortDate(t, s.updated)} · {t(`press.memory.storySource.${s.stage === 7 ? 2 : s.sure ? 1 : 0}`, { journalist: s.journalist })}
                {s.guess >= 0 && ` · ${t(`press.memory.storyGuess.${s.guess}`)}`}
                {s.said >= 0 && ` · ${t(`press.memory.storySaid.${s.said}`)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="mb-1 mt-3 text-[13px] text-muted">{t('press.memory.vows')}</p>
      {media.vows.length === 0 ? (
        <p className="text-[13px] text-muted">{t('press.memory.noVows')}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {media.vows.map((v) => (
            <li key={v.id} className="px-3 py-2" data-testid="press-vow-row">
              <p className="text-[14px] leading-snug">{t(`press.memory.vowLine.${v.kind}`, { player: v.player?.name ?? '', n: v.target })}</p>
              <p className="text-[13px]">
                <span className={v.state === 2 || v.state === 4 ? 'text-danger' : v.state === 1 ? 'text-tier-3' : v.state === 0 ? 'text-warn' : 'text-muted'} data-testid="press-vow-state">
                  {t(`press.memory.vowState.${v.state}`)}
                </span>
                {v.state === 0 && <span className="text-muted"> · {v.due ? t('press.memory.vowDue', { date: formatShortDate(t, v.due) }) : t('press.memory.vowLeft', { n: v.left })}</span>}
                {v.state === 0 && v.excuse >= 0 && <span className="text-muted"> · {t('press.memory.vowExcuse', { why: t(`press.why.${v.excuse}`) })}</span>}
                {v.pending && <span className="text-warn"> · {t('press.memory.vowPending', { journalist: v.journalist })}</span>}
                {v.dodged > 0 && <span className="text-danger"> · {t('press.memory.vowDodged', { times: v.dodged })}</span>}
                {v.reply > 0 && <span className="text-muted"> · {t(`press.memory.vowReply.${v.reply}`)}</span>}
              </p>
              <p className="text-[12px] text-muted">{t('press.memory.vowTo', { journalist: v.journalist, date: formatShortDate(t, v.made) })}</p>
            </li>
          ))}
        </ul>
      )}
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
