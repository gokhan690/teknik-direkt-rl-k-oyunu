import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { LegBrief, PayoffGroup, RivalCoachView, RotationRowView, RotationView, TravelBrief } from '../../engine';
import { formatDate, formatRating } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { ChevronIcon } from './icons';
import { planName } from './planText';
import { RivalAnalysisButton } from './RivalAnalysis';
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

/** Yurt dışı deplasmanı: yolculuğun maç kadrosuna bindireceği kondisyon yükü, maçtan önce. */
function TravelCard({ travel }: { travel: TravelBrief }) {
  const { t } = useTranslation();
  return (
    <section data-testid="travel-brief">
      <SectionTitle>{t('brief.travel.title')}</SectionTitle>
      <div className="rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug">
        <p>{t(travel.kind >= 3 ? 'brief.travel.far' : 'brief.travel.near', { club: travel.opponent.short })}</p>
        <p className="mt-1 text-[12px] text-muted" data-testid="travel-load">
          {t('brief.travel.load', { count: travel.cond })}
        </p>
      </div>
    </section>
  );
}

/**
 * Rakip hoca analizi (C6): sahada gösterilen son maçlardan ve hocanın bilinen anlayışından beklenen oyun, ilk
 * değişikliğinin zamanı ve aynı rakiple geçen karşılaşmanın izleri. Kısa satır her zaman görünür, ayrıntı açılır.
 */
function RivalCoachCard({ rival }: { rival: RivalCoachView }) {
  const { t } = useTranslation();
  const catalog = useQuery('catalog');
  const [open, setOpen] = useState(false);
  const coach = rival.coach;
  const formation = rival.formation >= 0 ? catalog?.formations[rival.formation]?.key ?? '' : '';
  const families = coach && catalog ? coach.families.map((f) => catalog.formations[f]?.key ?? '').filter((k) => k !== '') : [];
  // Rakibin kendi solu bizim sağımızdır.
  const lane = (value: number): string => t(`brief.side.${value === 0 ? 2 : 1}`);
  return (
    <section data-testid="rival-coach">
      <SectionTitle>{t('brief.rival.title', { club: rival.opponent.short })}</SectionTitle>
      <div className="rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug">
        <p className="text-[14px] font-medium">{coach ? t('brief.rival.coach', { name: coach.name }) : t('brief.rival.noCoach')}</p>
        {coach?.fullName && <p className="text-muted" data-testid="rival-coach-full">{t('brief.rival.coachFull', { name: coach.fullName })}</p>}
        <p className="mt-1 text-muted" data-testid="rival-source">
          {rival.source === 1 ? t('brief.rival.sourceMatches', { count: rival.of }) : rival.source === 2 ? t('brief.rival.sourceProfile') : t('brief.rival.sourceNone')}
          {rival.thin && rival.source !== 0 && ` ${t('brief.rival.thin')}`}
        </p>
        <p className="mt-1" data-testid="rival-expect">
          {formation ? t('brief.rival.formation', { formation }) : t('brief.rival.formationUnknown')}
          {' · '}
          {rival.pressing > 0 ? t(`brief.rival.press.${rival.pressing}`) : t('brief.rival.pressUnknown')}
          {' · '}
          {rival.passing > 0 ? t(`brief.rival.pass.${rival.passing}`) : t('brief.rival.passUnknown')}
        </p>
        {rival.plan >= 0 && catalog && <p className="mt-1">{t('brief.rival.plan', { plan: planName(t, catalog, rival.plan) })}</p>}
        <button type="button" className="mt-1 min-h-11 text-accent" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="rival-toggle">
          {t(open ? 'brief.rotation.hide' : 'brief.rotation.show')}
        </button>
        {open && (
          <div className="flex flex-col gap-1" data-testid="rival-detail">
            {coach && (
              <>
                <p>{t('brief.rival.families', { list: families.join(', ') })}</p>
                <p className="text-muted">
                  {t(`coach.risk.${coach.traits[0]}`)} · {t(`coach.patience.${coach.traits[1]}`)} · {t(`coach.adapt.${coach.traits[2]}`)}
                </p>
                <p className="text-muted">
                  {t(`brief.rival.line.${coach.line}`)} · {t(`brief.rival.youth.${coach.youth}`)} · {t(`brief.rival.rotation.${coach.rotation}`)}
                </p>
                <p className="text-muted">{t(`brief.rival.subs.${coach.subs}`)}</p>
              </>
            )}
            {(rival.lastShape || rival.rest >= 0) && (
              <div className="text-muted" data-testid="rival-prep">
                {rival.lastShape && catalog && (
                  <p>
                    {t('brief.rival.lastShape', {
                      formation: catalog.formations[rival.lastShape[0]]?.key ?? '',
                      variant: t(`tactic.plan.variantName.${catalog.formations[rival.lastShape[0]]?.variants[rival.lastShape[1]]?.key ?? 'base'}`),
                    })}
                  </p>
                )}
                {rival.rest >= 0 && <p>{t('brief.rival.rest', { days: rival.rest })}</p>}
              </div>
            )}
            <p data-testid="rival-subs">
              {rival.firstSub >= 0 ? t('brief.rival.firstSub', { minute: rival.firstSub, count: rival.subSamples }) : t('brief.rival.firstSubUnknown')}
            </p>
            {rival.memory.length > 0 ? (
              <ul className="list-disc pl-5" data-testid="rival-memory">
                {rival.memory.map((m, i) => (
                  <li key={i}>
                    {m.kind === 6 && m.answer
                      ? t(`brief.rival.memo.answer.${m.answer.outcome === 1 ? 'undone' : m.answer.outcome === 2 ? 'cut' : 'kept'}`, {
                          trigger: t(`brief.rival.answer.trigger.${m.answer.react}`),
                          move: t(`brief.rival.answer.move.${m.answer.react}`),
                          minute: m.conf,
                        })
                      : m.kind === 5
                      ? t('brief.rival.memo.result', { diff: m.value > 0 ? `+${m.value}` : `${m.value}` })
                      : m.kind === 4
                      ? t('brief.rival.memo.react', { plan: catalog ? planName(t, catalog, m.value) : '', minute: m.conf })
                      : m.kind === 3
                        ? t(m.value > 0 ? 'brief.rival.memo.pressOk' : 'brief.rival.memo.pressBroken')
                        : t(`brief.rival.memo.${m.kind === 1 ? 'guard' : 'attack'}`, { side: lane(m.value) })}
                    <span className="text-muted"> · {t('brief.rival.memo.ago', { days: m.ago, weight: m.weight })}</span>
                    {m.turnover > 0 && <span className="block text-muted" data-testid="rival-memory-turnover">{t('brief.rival.memo.turnover', { share: m.turnover })}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{t('brief.rival.memo.none')}</p>
            )}
            <p className="text-[12px] text-muted">{t('brief.rival.note')}</p>
          </div>
        )}
        <RivalAnalysisButton club={rival.opponent.short} />
      </div>
    </section>
  );
}

/**
 * Ana sayfadaki maç hazırlığı: kapalıyken tek satır (içinde neler olduğu yazılı), dokununca karar kartları açılır.
 * Koşulu yoksa hiçbir şey çizmez.
 */
export function MatchBrief() {
  const { t } = useTranslation();
  const brief = useQuery('brief');
  const catalog = useQuery('catalog');
  const [open, setOpen] = useState(false);
  if (!brief || (!brief.leg && !brief.rotation && !brief.payoff && !brief.travel && !brief.rival)) return null;
  const formation = brief.rival && brief.rival.formation >= 0 ? (catalog?.formations[brief.rival.formation]?.key ?? '') : '';
  const parts = [
    brief.rotation && t('brief.summary.rotation'),
    brief.leg && t('brief.summary.leg'),
    brief.rival && (formation ? t('brief.summary.rival', { formation }) : t('brief.summary.rivalUnknown')),
    brief.travel && t('brief.summary.travel'),
    brief.payoff && t('brief.summary.payoff'),
  ].filter(Boolean);
  return (
    <section className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-1.5 text-left active:bg-surface-2"
        data-testid="brief-open"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">{t('brief.open')}</span>
          <span className="block text-[12px] leading-snug text-muted">{parts.join(' · ')}</span>
        </span>
        <ChevronIcon className={`size-4 shrink-0 text-muted transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open && (
        <>
          {brief.payoff && <PayoffCard />}
          {brief.leg && <LegCard leg={brief.leg} />}
          {brief.rival && <RivalCoachCard rival={brief.rival} />}
          {brief.travel && <TravelCard travel={brief.travel} />}
          {brief.rotation && <RotationCard rotation={brief.rotation} />}
        </>
      )}
    </section>
  );
}
