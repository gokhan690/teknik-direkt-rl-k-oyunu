import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import type { CompareMove, ComparePlayerView, CompareReason, CompareView } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { useQuery } from '../store';
import { OvrBadge, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { joinName } from '../ui/ShortName';

/** Dakika: uygulamanın sayı biçimiyle (2.345); bilinmiyorsa "bilinmiyor". */
function minsText(t: TFunction, mins: number | null | undefined): string {
  return mins === null || mins === undefined ? t('compare.unknown') : formatNumber(mins);
}

/** İki değerden iyi olanı vurgular (eşitse ikisi de sade). */
function tone(mine: number, theirs: number): string {
  return mine > theirs ? 'font-semibold text-tier-3' : '';
}

function Row({ label, a, b, testId }: { label: string; a: ReactNode; b: ReactNode; testId: string }) {
  return (
    <div className="grid min-h-11 grid-cols-[4.75rem_1fr_4.75rem] items-center gap-1 border-b border-line px-2 last:border-b-0" data-testid={testId}>
      <span className="text-left text-[13px] tabular-nums">{a}</span>
      <span className="min-w-0 text-center text-[12px] leading-tight text-muted">{label}</span>
      <span className="text-right text-[13px] tabular-nums">{b}</span>
    </div>
  );
}

/** Sezon etiketi: 2025 → "2025/26". */
function seasonLabel(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
}

/** Paketten gelen geçen sezon lig satırı: "maç / gol" (gol bilinmiyorsa "?"); yoksa "?". */
function prevCell(t: TFunction, p: ComparePlayerView): string {
  if (!p.prev) return t('compare.unknown');
  return `${p.prev.apps} / ${p.prev.goals ?? t('compare.unknown')}`;
}

function pm(t: TFunction, value: number): string {
  const v = value / 10;
  return t('compare.pm', { value: `${v > 0 ? '+' : ''}${formatNumber(v)}` });
}

function MoveList({ moves, testId }: { moves: CompareMove[]; testId: string }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-1" data-testid={testId}>
      {moves.map((m) => (
        <li key={`${m.kind}-${m.key}`} className="rounded-lg border border-line bg-surface px-2 py-1 text-[12px] leading-snug">
          {m.kind === 'attr' ? (
            <span>
              {t(`attr.${m.key}`)} <span className="font-semibold tabular-nums">{m.hi > m.value ? `${m.value}–${m.hi}` : m.value}</span>
            </span>
          ) : (
            <span>
              {t(`habit.${m.key}`)} <span className="text-muted">· {t(`compare.move.${m.why}`)}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function reasonText(t: TFunction, r: CompareReason, w: string, l: string): string {
  const p = r.params;
  if (r.key === 'position') return t('compare.why.position', { w, l, lossW: p.lossW, lossL: p.lossL });
  if (r.key === 'habits') return t('compare.why.habits', { ...p, w, l });
  if (r.key === 'style') return t('compare.why.style', { w, style: t(`compare.why.styleName.${String(p.style)}`) });
  return t('compare.why.role', { role: t(`role.${String(p.role)}`), w, l, wFit: p.w, lFit: p.l });
}

function Result({ view }: { view: CompareView & { b: ComparePlayerView } }) {
  const { t } = useTranslation();
  const { a, b } = view;
  const range = (lo: number, hi: number) => (hi > lo ? `${lo}–${hi}` : String(lo));
  const name = (p: ComparePlayerView) => p.last;
  const costCell = (p: ComparePlayerView) => (p.cost ? formatMoney(t, p.cost.total) : t('compare.unknown'));
  const [w, l] = view.fitter === 1 ? [b, a] : [a, b];
  return (
    <div className="flex flex-col gap-3" data-testid="compare-result">
      <div className="grid grid-cols-[1fr_1fr] gap-2" data-testid="compare-head">
        {[a, b].map((p, i) => (
          <div key={p.id} className={`min-w-0 rounded-xl border bg-surface px-2 py-1.5 ${view.fitter === i ? 'border-accent' : 'border-line'}`}>
            <p className="truncate text-[14px] font-semibold">{joinName(p.first, p.last)}</p>
            <p className="truncate text-[11px] text-muted">
              {t(`pos.${p.bestPos}`)} · {p.own ? t('compare.own') : (p.club ?? '–')}
              {p.arch ? ` · ${t(`archetype.${p.arch}`)}` : ''}
            </p>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-surface" data-testid="compare-rows">
        <Row testId="compare-row-ovr" label={t('compare.rows.ovr')} a={<OvrBadge value={a.ovr} hi={a.ovrHi} />} b={<span className="inline-flex justify-end"><OvrBadge value={b.ovr} hi={b.ovrHi} /></span>} />
        <Row testId="compare-row-slot" label={t('compare.rows.slotOvr')} a={<span className={tone(a.slotOvr, b.slotOvr)}>{range(a.slotOvr, a.slotOvrHi)}</span>} b={<span className={tone(b.slotOvr, a.slotOvr)}>{range(b.slotOvr, b.slotOvrHi)}</span>} />
        <Row testId="compare-row-role" label={`${t('compare.rows.roleFit')} · ${t(`role.${view.role}`)}`} a={<span className={tone(a.roleFit, b.roleFit)}>{range(a.roleFit, a.roleFitHi)}</span>} b={<span className={tone(b.roleFit, a.roleFit)}>{range(b.roleFit, b.roleFitHi)}</span>} />
        <Row testId="compare-row-habits" label={t('compare.rows.habits')} a={a.habitsKnown ? <span className={tone(a.habitPm, b.habitPm)}>{pm(t, a.habitPm)}</span> : t('compare.unknown')} b={b.habitsKnown ? <span className={tone(b.habitPm, a.habitPm)}>{pm(t, b.habitPm)}</span> : t('compare.unknown')} />
        <Row testId="compare-row-style" label={t('compare.rows.style')} a={<span className={tone(a.style, b.style)}>{a.style > 0 ? `+${a.style}` : a.style}</span>} b={<span className={tone(b.style, a.style)}>{b.style > 0 ? `+${b.style}` : b.style}</span>} />
        <Row testId="compare-row-fit" label={t('compare.rows.fit')} a={<span className={`text-[15px] ${tone(a.fit, b.fit)}`}>{range(a.fit, a.fitHi)}</span>} b={<span className={`text-[15px] ${tone(b.fit, a.fit)}`}>{range(b.fit, b.fitHi)}</span>} />
        <Row testId="compare-row-mins-last" label={t('compare.rows.minsLast')} a={minsText(t, a.minsLast ?? a.prev?.mins)} b={minsText(t, b.minsLast ?? b.prev?.mins)} />
        {a.prev || b.prev ? (
          <Row testId="compare-row-prev" label={t('compare.rows.prevLeague')} a={prevCell(t, a)} b={prevCell(t, b)} />
        ) : null}
        <Row testId="compare-row-now" label={t('compare.rows.now')} a={`${formatNumber(a.minsNow)} / ${formatNumber(a.appsNow)}`} b={`${formatNumber(b.minsNow)} / ${formatNumber(b.appsNow)}`} />
        <Row
          testId="compare-row-conf"
          label={t('compare.rows.conf')}
          a={<span className={a.conf === 0 ? 'text-warn' : ''}>{t(`compare.conf.${a.conf}`)}{a.confBy ? <span className="block text-[11px] text-muted">{t(`compare.confBy.${a.confBy}`)}</span> : null}</span>}
          b={<span className={b.conf === 0 ? 'text-warn' : ''}>{t(`compare.conf.${b.conf}`)}{b.confBy ? <span className="block text-[11px] text-muted">{t(`compare.confBy.${b.confBy}`)}</span> : null}</span>}
        />
        <Row testId="compare-row-cost" label={t('compare.rows.cost')} a={<span className="text-[12px]">{costCell(a)}</span>} b={<span className="text-[12px]">{costCell(b)}</span>} />
      </div>
      <p className="text-[11px] leading-snug text-muted">{t('compare.fitHint')}</p>
      {a.prev || b.prev ? (
        <div className="flex flex-col gap-1 text-[11px] leading-snug text-muted" data-testid="compare-prev-source">
          {[a, b].map((p) =>
            p.prev ? (
              <p key={p.id}>
                {t(p.prev.mins === null ? 'compare.prevSource' : 'compare.prevSourceMins', { name: p.last, season: seasonLabel(p.prev.season), source: p.prev.source, date: p.prev.date })}
              </p>
            ) : null,
          )}
        </div>
      ) : null}
      <div className="flex flex-col gap-1 text-[11px] leading-snug text-muted" data-testid="compare-cost-parts">
        {[a, b].map((p) =>
          p.cost ? (
            <p key={p.id}>
              {p.last}: {t(`compare.cost.${p.cost.basis}`, { wages: formatMoney(t, p.cost.wages), fee: formatMoney(t, p.cost.fee), other: formatMoney(t, p.cost.other), years: p.cost.years })}
            </p>
          ) : null,
        )}
      </div>
      <section data-testid="compare-why">
        {view.why.length > 0 ? (
          <>
            <SectionTitle>{t('compare.why.title')}</SectionTitle>
            <ul className="flex flex-col gap-1.5">
              {view.why.map((r) => (
                <li key={r.key} className="flex items-start gap-2 rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px] leading-snug" data-testid="compare-reason">
                  <span className="min-w-0 flex-1">{reasonText(t, r, name(w), name(l))}</span>
                  <span className="shrink-0 font-semibold text-accent tabular-nums">{t('compare.why.pts', { pts: r.pts })}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-[13px] text-muted">{t(view.fitter < 0 ? 'compare.verdict.equal' : view.stronger === view.fitter ? 'compare.verdict.same' : 'compare.why.none')}</p>
        )}
        {view.uncertain && <p className="mt-1 text-[12px] text-warn" data-testid="compare-uncertain">{t('compare.uncertain')}</p>}
      </section>
      <div className="grid grid-cols-2 gap-2" data-testid="compare-moves">
        {[a, b].map((p) => (
          <div key={p.id} className="min-w-0">
            <p className="mb-1 text-[12px] font-semibold">{t('compare.strong')}</p>
            <MoveList moves={p.strong} testId="compare-strong" />
            <p className="mt-2 mb-1 text-[12px] font-semibold">{t('compare.weak')}</p>
            <MoveList moves={p.weak} testId="compare-weak" />
            {!p.habitsKnown && <p className="mt-1 text-[11px] leading-snug text-muted">{t('compare.habitsHidden')}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Futbolcu karşılaştırması (D11): taktikteki bir yerde iki aday; uyum parçaları, hareketler, dakika, güven, maliyet. */
export function Compare() {
  const { t } = useTranslation();
  const a = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const b = params.has('b') ? Number(params.get('b')) : undefined;
  const slot = params.has('slot') ? Number(params.get('slot')) : undefined;
  const view = useQuery('compare', { a, ...(b !== undefined ? { b } : {}), ...(slot !== undefined ? { slot } : {}) }, Number.isInteger(a));
  const catalog = useQuery('catalog');
  const set = (next: { b?: number | null; slot?: number }) => {
    const p = new URLSearchParams(params);
    if (next.b === null) p.delete('b');
    else if (next.b !== undefined) p.set('b', String(next.b));
    if (next.slot !== undefined) p.set('slot', String(next.slot));
    setParams(p, { replace: true });
  };

  if (!view || !catalog) {
    return (
      <>
        <SubHeader title={t('compare.title')} backTo={`/game/player/${a}`} />
        <Loading />
      </>
    );
  }
  const lineOf = (pos: string) => catalog.posLine[catalog.positions.indexOf(pos)] ?? 0;
  return (
    <div data-testid="compare">
      <SubHeader title={t('compare.title')} subtitle={joinName(view.a.first, view.a.last)} backTo={`/game/player/${a}`} />
      <div className="flex flex-col gap-3 p-3">
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          {t('compare.slot')}
          <select
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-[15px] text-ink"
            value={view.slot}
            onChange={(e) => set({ slot: Number(e.target.value) })}
            data-testid="compare-slot"
          >
            {view.slots.map((s) => (
              <option key={s.slot} value={s.slot}>
                {t('compare.slotOption', { pos: t(`pos.${s.pos}`), role: t(`role.${s.role}`) })}
              </option>
            ))}
          </select>
        </label>
        {view.b ? (
          <>
            <Result view={view as CompareView & { b: ComparePlayerView }} />
            <Button block onClick={() => set({ b: null })} data-testid="compare-change">
              {t('compare.change')}
            </Button>
          </>
        ) : (
          <section data-testid="compare-picker">
            <SectionTitle>{t('compare.pick')}</SectionTitle>
            <p className="mb-2 text-[12px] leading-snug text-muted">{t('compare.pickHint')}</p>
            {view.candidates.length === 0 ? (
              <p className="text-[13px] text-muted">{t('compare.noCandidates')}</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {view.candidates.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                      onClick={() => set({ b: c.id })}
                      data-testid="compare-pick"
                    >
                      <PosTag pos={c.pos} line={lineOf(c.pos)} />
                      <span className="min-w-0 flex-1 truncate text-[15px]">
                        {joinName(c.first, c.last)}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted">{c.own ? t('compare.own') : (c.club ?? '')}</span>
                      <OvrBadge value={c.ovr} hi={c.ovrHi} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
