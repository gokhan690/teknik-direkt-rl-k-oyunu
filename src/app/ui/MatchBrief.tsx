import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { LegBrief, PayoffGroup, RotationRowView, RotationView } from '../../engine';
import { formatDate, formatRating } from '../i18n/format';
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

/** En çok bu kadar oyuncu yardımcı antrenör notunda adıyla anılır (dar ekranda kısa kalsın). */
const ADVICE_ROWS = 3;

/**
 * Yardımcı antrenörün notu: kimin yükü arttı (kısa aralıkla üst üste maç), dinlendirmenin faydası (kondisyon ve
 * yorgunluk sakatlığı riski), yerine girecek yedeğin rol farkı (asıl mevkisi, yatkınlığı, maç hazırlığı, mevkiyi
 * antrenmanda çalışıp çalışmadığı) ve sakatlıktan / hastalıktan yeni dönenler: sağlık (kondisyon), maç eksiği (maç
 * hazırlığı) ve yeniden sakatlanma riski ayrı ayrı yazılır (hastalık bu riski artırmaz). Seçili plan dengeli plandan
 * yorucuysa (ya da hafifse) bu da yazılır: oynayanların sonraki maça giriş kondisyonu o yükle hesaplanmıştır.
 */
function AssistantNote({ rows, load }: { rows: RotationRowView[]; load: number }) {
  const { t } = useTranslation();
  const catalog = useQuery('catalog');
  // Yükü artanlar: son ağır maçı yakın olanlar; en yorgun girecek olan başta.
  const loaded = rows.filter((r) => r.since >= 0).sort((a, b) => a.ifPlays - b.ifPlays).slice(0, ADVICE_ROWS);
  const returning = rows.filter((r) => (r.back >= 0 && r.relapse > 0) || r.ill >= 0).sort((a, b) => b.relapse - a.relapse || a.cond - b.cond).slice(0, ADVICE_ROWS);
  const role = (row: RotationRowView): string => {
    if (!row.cover || !catalog) return '';
    const base = t('brief.rotation.role', { name: row.cover, pos: t(`pos.${catalog.positions[row.coverPos] ?? ''}`), fam: row.coverFam, gap: row.gap });
    const plus = row.plus >= 0 ? t(`brief.rotation.style.${row.plus}`) : '';
    const minus = row.minus >= 0 ? t(`brief.rotation.style.${row.minus}`) : '';
    const style = plus && minus ? t('brief.rotation.roleBoth', { plus, minus }) : plus ? t('brief.rotation.rolePlus', { what: plus }) : minus ? t('brief.rotation.roleMinus', { what: minus }) : '';
    const prep = t(row.coverLearning ? 'brief.rotation.rolePrepLearning' : 'brief.rotation.rolePrep', { sharp: row.coverSharp });
    return style ? `${base} ${style} ${prep}` : `${base} ${prep}`;
  };
  return (
    <div className="mt-2 rounded-lg border border-line bg-surface-2 px-3 py-2" data-testid="rotation-advice">
      <p className="text-[13px] font-semibold">{t('brief.rotation.adviceTitle')}</p>
      {load !== 0 && (
        <p className="mt-1 text-[12px] leading-snug text-muted" data-testid="rotation-plan-load">
          {t(load > 0 ? 'brief.rotation.planLoadUp' : 'brief.rotation.planLoadDown', { load: Math.abs(load) })}
        </p>
      )}
      {loaded.length === 0 && returning.length === 0 && <p className="text-[12px] text-muted">{t('brief.rotation.noLoad')}</p>}
      {loaded.map((row) => (
        <div key={row.id} className="mt-1.5 text-[12px] leading-snug" data-testid="rotation-load">
          <p>{t('brief.rotation.load', { name: row.name, since: row.since, span: row.span, run: row.run })}</p>
          <p className="text-muted">
            {t('brief.rotation.benefit', { rests: row.ifRests, plays: row.ifPlays, riskPlays: row.riskPlays, riskRests: row.riskRests })}
          </p>
          {row.cover && <p className="text-muted">{role(row)}</p>}
        </div>
      ))}
      {returning.map((row) => (
        <p key={row.id} className="mt-1.5 text-[12px] leading-snug text-warn" data-testid={row.back >= 0 && row.relapse > 0 ? 'rotation-relapse' : 'rotation-illness'}>
          {row.back >= 0 && row.relapse > 0
            ? t('brief.rotation.relapse', { name: row.name, days: row.back, cond: row.cond, sharp: row.sharp, risk: row.relapse })
            : t('brief.rotation.illness', { name: row.name, days: row.ill, cond: row.cond, sharp: row.sharp })}
        </p>
      ))}
    </div>
  );
}

function payoffLine(t: TFunction, key: string, group: PayoffGroup, extra: Record<string, unknown> = {}): string {
  const base = t(`brief.payoff.${key}`, { count: group.count, cond: group.cond, ...extra });
  return group.rated > 0 ? `${base} ${t('brief.payoff.rating', { rating: formatRating(group.rating), count: group.rated })}` : base;
}

/**
 * Rotasyonun karşılığı: önceki maçta dinlendirilenler ve oynatılanlar bu maça hangi kondisyonla girdi, kaç dakika
 * oynadı, kaç puan aldı. `fixture` verilirse yalnızca o maçın karşılığı gösterilir (maç raporu).
 */
export function PayoffCard({ fixture }: { fixture?: number }) {
  const { t } = useTranslation();
  const brief = useQuery('brief');
  const [open, setOpen] = useState(false);
  const payoff = brief?.payoff;
  if (!payoff || (fixture !== undefined && payoff.following.id !== fixture)) return null;
  return (
    <section data-testid="rotation-payoff">
      <SectionTitle>{t('brief.payoff.title')}</SectionTitle>
      <div className="rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug">
        <p>
          {t('brief.payoff.intro', {
            first: `${payoff.match.home.short}–${payoff.match.away.short}`,
            second: `${payoff.following.home.short}–${payoff.following.away.short}`,
            us: payoff.score[0] ?? 0,
            them: payoff.score[1] ?? 0,
          })}
        </p>
        {payoff.rested.count > 0 ? (
          <p className="mt-1.5" data-testid="payoff-rested">{payoffLine(t, 'rested', payoff.rested, { ifPlayed: payoff.restedIfPlayed })}</p>
        ) : (
          <p className="mt-1.5 text-muted">{t('brief.payoff.none')}</p>
        )}
        {payoff.played.count > 0 && <p className="mt-1.5" data-testid="payoff-played">{payoffLine(t, 'played', payoff.played)}</p>}
        <button type="button" className="mt-1 min-h-11 text-accent" onClick={() => setOpen(!open)} data-testid="payoff-toggle">
          {t(open ? 'brief.rotation.hide' : 'brief.rotation.show')}
        </button>
        {open && (
          <div className="divide-y divide-line" data-testid="payoff-rows">
            {payoff.rows.map((row) => (
              <div key={row.id} className="py-1.5">
                <p className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[14px]">{row.name}</span>
                  <span className="shrink-0 text-[12px] font-semibold tabular-nums">{formatRating(row.rating)}</span>
                </p>
                <p className="text-[12px] text-muted tabular-nums">
                  {t(row.rested ? 'brief.payoff.rowRested' : 'brief.payoff.rowPlayed', { mins: row.mins })}
                  {' · '}
                  {row.cond >= 0
                    ? t('brief.payoff.rowCond', { cond: row.cond, forecast: row.rested ? row.ifRests : row.ifPlays, other: row.rested ? row.ifPlays : row.ifRests })
                    : t('brief.payoff.rowGone')}
                  {' · '}
                  {t('brief.payoff.rowMins', { mins: row.nextMins })}
                </p>
              </div>
            ))}
          </div>
        )}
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
        <AssistantNote rows={rotation.rows} load={rotation.load} />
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
                {(row.riskPlays > 0 || row.riskRests > 0) && (
                  <p className="text-[12px] text-muted">{t('brief.rotation.risk', { plays: row.riskPlays, rests: row.riskRests })}</p>
                )}
                {row.back >= 0 && row.relapse > 0 && (
                  <p className="text-[12px] text-warn">{t('brief.rotation.relapseShort', { days: row.back, risk: row.relapse })}</p>
                )}
                {row.ill >= 0 && (
                  <p className="text-[12px] text-warn">{t('brief.rotation.illnessShort', { days: row.ill, cond: row.cond, sharp: row.sharp })}</p>
                )}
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
  if (!brief || (!brief.leg && !brief.rotation && !brief.payoff)) return null;
  return (
    <>
      {brief.payoff && <PayoffCard />}
      {brief.leg && <LegCard leg={brief.leg} />}
      {brief.rotation && <RotationCard rotation={brief.rotation} />}
    </>
  );
}
