import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView, DiagnosisView, EntryView, FlankView, SpanView } from '../../engine';
import { currentLocale } from '../i18n/format';
import { Chip } from './badges';
import { MoveReplay, type MoveScene } from './MoveReplay';
import { SectionTitle } from './SubHeader';
import { Segment } from './Tabs';

function minuteOf(e: { m: number; a: number }): string {
  return e.a > 0 ? `${e.m}+${e.a}'` : `${e.m}'`;
}

function xgText(value: number): string {
  return value.toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Menajer kararını doğuran gözlemin türü (karar kaydındaki `n` / `of` neyi sayıyor). */
const OBSERVED: Readonly<Record<string, string>> = {
  dropLine: 'match', pushLine: 'match', easePress: 'match', guardFlank: 'flank', holdPress: 'hold', holdWait: 'hold',
  // Maç önü planı: izlenen maçlarda ne gördüğü.
  planPress: 'planPress', planLine: 'planLine', planLong: 'planLong', planGuess: 'planGuess',
  // V4.1 maç içi tepkiler: tetikleyen gözlem ve penceresi (dakika).
  centre: 'centre', pressPlaymaker: 'pressPlaymaker', protectBehind: 'protectBehind', breakPress: 'breakPress', twoStrikers: 'twoStrikers',
  protectScore: 'protectScore', switchFlank: 'switchFlank',
};
/** Penceresi dakika olan gözlemler: uzatma süresi yüzünden pencere hamlenin dakikasını aşmasın. */
const TIMED: ReadonlySet<string> = new Set(['centre', 'pressPlaymaker', 'protectBehind', 'breakPress', 'twoStrikers', 'protectScore', 'switchFlank']);

function FlankTable({ title, flanks, testId }: { title: string; flanks: readonly FlankView[]; testId: string }) {
  const { t } = useTranslation();
  // Uzatma oynandıysa (91–120) girişler ayrı sütunda; ikinci yarıya katılmaz.
  const extra = flanks.some((f) => f.extra > 0);
  return (
    <section data-testid={testId}>
      <SectionTitle>{title}</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex h-8 items-center gap-1.5 border-b border-line px-3 text-[11px] text-muted">
          <span className="min-w-0 flex-1" />
          <span className="w-10 shrink-0 text-center">{t('diag.half.0')}</span>
          <span className="w-10 shrink-0 text-center">{t('diag.half.1')}</span>
          {extra && <span className="w-9 shrink-0 text-center">{t('diag.half.2')}</span>}
          <span className="w-10 shrink-0 text-center">{t('diag.total')}</span>
          <span className="w-8 shrink-0 text-center">{t('diag.shotsCol')}</span>
          <span className="w-10 shrink-0 text-center">{t('diag.xgCol')}</span>
        </div>
        {flanks.map((flank, lane) => (
          <div key={lane} className="flex min-h-10 items-center gap-1.5 border-b border-line px-3 text-[14px] last:border-b-0" data-testid={`${testId}-${lane}`}>
            <span className="min-w-0 flex-1 truncate">{t(`diag.flank.${lane}`)}</span>
            <span className="w-10 shrink-0 text-center tabular-nums">{flank.halves[0]}</span>
            <span className="w-10 shrink-0 text-center tabular-nums">{flank.halves[1]}</span>
            {extra && <span className="w-9 shrink-0 text-center tabular-nums">{flank.extra}</span>}
            <span className="w-10 shrink-0 text-center font-semibold tabular-nums">{flank.halves[0] + flank.halves[1] + flank.extra}</span>
            <span className="w-8 shrink-0 text-center tabular-nums">{flank.shots}</span>
            <span className="w-10 shrink-0 text-center tabular-nums">{xgText(flank.xg)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Açılır bölüm: başlıkta kayıt sayısı; kapalıyken yer tutmaz (360 px ekranda uzun liste olmasın). */
function Fold({ title, count, testId, children }: { title: string; count: number; testId: string; children: ReactNode }) {
  return (
    <details className="overflow-hidden rounded-xl border border-line bg-surface" data-testid={testId}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-[14px] font-semibold">
        <span className="min-w-0 truncate">{title}</span>
        <span className="shrink-0 text-muted tabular-nums">{count}</span>
      </summary>
      <div className="border-t border-line text-[13px] leading-snug">{children}</div>
    </details>
  );
}

function Row({ minute, own, children, replay, label }: { minute: string; own?: boolean; children: ReactNode; replay?: MoveScene | null; label?: string }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const side = own !== undefined && <span className="shrink-0"><Chip tone={own ? 'accent' : 'muted'}>{t(own ? 'diag.side.own' : 'diag.side.rival')}</Chip></span>;
  if (!replay) {
    return (
      <li className="flex gap-2 border-b border-line px-3 py-2 last:border-b-0">
        <span className="w-11 shrink-0 text-muted tabular-nums">{minute}</span>
        <span className="min-w-0 flex-1">{children}</span>
        {side}
      </li>
    );
  }
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="flex min-h-11 w-full gap-2 px-3 py-2 text-left active:bg-surface-2" data-testid="diagnosis-row-replay">
        <span className="w-11 shrink-0 text-muted tabular-nums">{minute}</span>
        <span className="min-w-0 flex-1">{children}</span>
        {side}
        <span className="shrink-0 text-[12px] font-semibold text-accent">{t(shown ? 'diag.replayHide' : 'diag.replay')}</span>
      </button>
      {shown && (
        <div className="flex flex-col gap-1 px-3 pb-3">
          <MoveReplay scene={replay} label={label ?? minute} />
          <p className="text-[11px] text-muted">{t('diag.replayLegendMove')}</p>
        </div>
      )}
    </li>
  );
}

/** Girişin tekrar girdisi: yalnızca kayıttaki alanlar. */
function entryScene(e: EntryView, name: (id: number) => string): MoveScene {
  const scene: MoveScene = {
    zone: e.zone, shot: e.xg !== undefined, passer: name(e.passer), runner: name(e.runner),
    defender: e.defender !== undefined ? name(e.defender) : '',
  };
  if (e.from !== undefined) scene.from = e.from;
  if (e.to !== undefined) scene.to = e.to;
  if (e.runFrom) scene.runFrom = e.runFrom;
  if (e.defFrom) scene.defFrom = e.defFrom;
  if (e.line !== undefined) scene.line = e.line;
  return scene;
}

function SpanRows({ label, span }: { label: string; span: SpanView }) {
  const { t } = useTranslation();
  const cell = 'w-16 shrink-0 text-center tabular-nums';
  return (
    <div className="border-b border-line last:border-b-0" data-testid={`diagnosis-span-${span.lane}`}>
      <p className="px-3 pt-2 text-[12px] font-semibold text-muted">{label}</p>
      {([
        ['entries', String(span.before), String(span.after)],
        ['shots', String(span.shotsBefore), String(span.shotsAfter)],
        ['xg', xgText(span.xgBefore), xgText(span.xgAfter)],
      ] as const).map(([key, before, after]) => (
        <div key={key} className="flex min-h-8 items-center gap-2 px-3 text-[13px]">
          <span className="min-w-0 flex-1 truncate">{t(`diag.row.${key}`)}</span>
          <span className={cell}>{before}</span>
          <span className={`${cell} font-semibold`}>{after}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Taktik teşhis: rakibin ve bizim tehlikeli girişlerimiz kanat kanat, seçilen bölgenin girişleri (dakika, koşan,
 * pası veren, sonuç) ve her girişin tekrarı, maç içi değişikliğin öncesi ve sonrası (giriş, şut kalitesi, karşı
 * kanat), savunma arkası koşular, kademe, bek bindirmeleri, kaleci çıkışları, duran top eşleşmeleri ve rakip
 * hocanın gözleme dayanan karar kaydı. Veriler motorun olay kayıtlarından gelir (anlatım ve 2B saha da aynı
 * kayıtları kullanır); motorun kaydetmediği konum ya da eşleşme için teşhis yazılmaz.
 */
export function Diagnosis({
  diag, names, catalog, title,
}: { diag: DiagnosisView; names: ReadonlyMap<number, string>; catalog: CatalogView; title?: string }) {
  const { t } = useTranslation();
  const name = (id: number) => names.get(id) ?? '';
  const counts = diag.against.map((f) => f.halves[0] + f.halves[1] + f.extra);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const busiest = counts.indexOf(Math.max(...counts));
  const [picked, setPicked] = useState(-1);
  const [open, setOpen] = useState(-1);
  /** Değişiklik varsa: 0 bütün girişler, 1 değişiklikten önce, 2 sonra. */
  const [phase, setPhase] = useState(0);
  const lane = picked >= 0 ? picked : diag.alert ? diag.alert.lane : busiest;
  const shownPhase = diag.change ? phase : 0;
  const list = (diag.against[lane]?.entries ?? []).filter((e) => shownPhase === 0 || (shownPhase === 2) === (e.afterChange === true));
  const outcomeText = (code: number | undefined) => t(`diag.outcome.${code === undefined ? 'open' : catalog.outcomes[code] ?? 'open'}`);
  const outcomeOf = (e: EntryView): string => {
    let text = outcomeText(e.outcome);
    if (e.outcome === undefined) return text;
    if (e.who !== undefined && name(e.who) !== '') text = t(catalog.outcomes[e.outcome] === 'lost' ? 'diag.outcomeWon' : 'diag.outcomeBy', { outcome: text, name: name(e.who) });
    if (e.outcomeAt !== undefined && (e.outcomeAt !== e.m || (e.outcomeAdded ?? 0) !== e.a)) {
      text = t('diag.outcomeAt', { outcome: text, m: (e.outcomeAdded ?? 0) > 0 ? `${e.outcomeAt}+${e.outcomeAdded}` : e.outcomeAt });
    }
    return text;
  };
  const kindOf = (e: EntryView) => catalog.entries[e.kind] ?? 'pass';
  const all = [...diag.against.flatMap((f) => f.entries.map((e) => ({ e, own: false }))), ...diag.created.flatMap((f) => f.entries.map((e) => ({ e, own: true })))];
  const byTime = (a: { e: EntryView }, b: { e: EntryView }) => a.e.half - b.e.half || a.e.m - b.e.m || a.e.a - b.e.a;
  const overlaps = all.filter((x) => x.e.overlap === true).sort(byTime);
  const behind = (flanks: readonly FlankView[]) => {
    const runs = flanks.flatMap((f) => f.entries).filter((e) => kindOf(e) === 'through');
    const shots = runs.filter((e) => e.xg !== undefined);
    return { count: runs.length, shots: shots.length, xg: xgText(shots.reduce((sum, e) => sum + (e.xg ?? 0), 0)) };
  };
  const change = diag.change;
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="diagnosis">
      {title !== undefined && <h2 className="text-[15px] font-semibold">{title}</h2>}
      <div className={`rounded-xl border px-3 py-2 text-[14px] leading-snug ${diag.alert ? 'border-warn/60 bg-warn/10' : 'border-line bg-surface'}`} data-testid="diagnosis-alert">
        {diag.alert ? (
          <>
            <p className="font-semibold">{t(`diag.alert.${diag.alert.lane}`, { count: diag.alert.count })}</p>
            <p className="tabular-nums" data-testid="diagnosis-minutes">
              {t('diag.minutes', { list: diag.against[diag.alert.lane]!.entries.map(minuteOf).join(', ') })}
            </p>
            {diag.alert.behind > 0 && <p className="text-muted">{t('diag.behind', { count: diag.alert.behind })}</p>}
            {name(diag.alert.defender) !== '' && <p className="text-muted">{t('diag.alertDefender', { name: name(diag.alert.defender) })}</p>}
            <p className="text-muted" data-testid="diagnosis-matchup">
              {diag.alert.known > 0 && name(diag.alert.defender) !== ''
                ? t(diag.alert.matched > 0 ? 'diag.alertMatched' : 'diag.alertMatchedNone', { known: diag.alert.known, matched: diag.alert.matched, name: name(diag.alert.defender) })
                : t('diag.alertUnknown')}
            </p>
          </>
        ) : (
          <p className="text-muted">{t(total === 0 ? 'diag.none' : 'diag.ok')}</p>
        )}
      </div>
      {total > 0 && (
        <section>
          <Segment
            value={lane}
            label={t('diag.pick')}
            testId="diagnosis-pick"
            onChange={(value) => {
              setPicked(value);
              setOpen(-1);
            }}
            options={[0, 1, 2].map((l) => ({ value: l, label: t('diag.entriesOf', { flank: t(`diag.flank.${l}`), count: counts[l] }) }))}
          />
          {diag.change && (
            <div className="mt-2">
              <Segment
                value={shownPhase}
                label={t('diag.phasePick')}
                testId="diagnosis-phase"
                onChange={(value) => {
                  setPhase(value);
                  setOpen(-1);
                }}
                options={[0, 1, 2].map((p) => ({ value: p, label: t(`diag.phase.${p}`, { m: diag.change!.m }) }))}
              />
            </div>
          )}
          {list.length > 0 ? (
            <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface" data-testid="diagnosis-entries">
              {list.map((e, i) => {
                const shown = open === i;
                const traced = e.from !== undefined || e.to !== undefined;
                const summary = `${minuteOf(e)} ${t(`diag.kind.${kindOf(e)}`)}`;
                return (
                  <li key={i} className="text-[13px] leading-snug">
                    <button
                      type="button"
                      aria-expanded={shown}
                      onClick={() => setOpen(shown ? -1 : i)}
                      className="flex min-h-11 w-full items-start gap-2 px-3 py-2 text-left active:bg-surface-2"
                      data-testid={`diagnosis-entry-${i}`}
                    >
                      <span className="w-11 shrink-0 text-muted tabular-nums">{minuteOf(e)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{t(`diag.kind.${kindOf(e)}`)}</span>
                        {' · '}
                        {t(kindOf(e) === 'cross' ? 'diag.crosser' : 'diag.runner', { name: name(e.runner) })}
                        {name(e.passer) !== '' && ` · ${t('diag.passer', { name: name(e.passer) })}`}
                        <span className="block text-muted">{t('diag.outcomeLine', { outcome: outcomeOf(e) })}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[12px] font-semibold text-accent">{t(shown ? 'diag.replayHide' : 'diag.replay')}</span>
                        {diag.change && <Chip tone={e.afterChange ? 'accent' : 'muted'}>{t(e.afterChange ? 'diag.afterTag' : 'diag.beforeTag')}</Chip>}
                      </span>
                    </button>
                    {shown && (
                      <div className="flex flex-col gap-1 px-3 pb-3" data-testid="diagnosis-replay">
                        {traced ? (
                          <>
                            <MoveReplay scene={entryScene(e, name)} label={summary} />
                            <p className="text-[11px] text-muted">{t(e.runFrom || e.defFrom ? 'diag.replayLegendMove' : 'diag.replayLegend')}</p>
                            {e.fromBand !== undefined && e.fromLane !== undefined && (
                              <p>{t('diag.replayFrom', { band: t(`diag.band.${e.fromBand}`), flank: t(`diag.flank.${e.fromLane}`) })}</p>
                            )}
                            {e.toLane !== undefined && <p>{t('diag.replayTo', { flank: t(`diag.flank.${e.toLane}`) })}</p>}
                          </>
                        ) : (
                          <p className="text-muted">{t('diag.replayNoTrace')}</p>
                        )}
                        <p className={e.defender !== undefined && name(e.defender) !== '' ? '' : 'text-muted'}>
                          {e.defender !== undefined && name(e.defender) !== '' ? t('diag.replayDefender', { name: name(e.defender) }) : t('diag.replayNoDefender')}
                        </p>
                        {e.defender !== undefined && name(e.defender) !== '' && !e.defFrom && (
                          <p className="text-muted" data-testid="diagnosis-no-spot">{t('diag.replayNoSpot', { name: name(e.defender) })}</p>
                        )}
                        {e.line !== undefined && <p className="text-muted">{t('diag.replayLine')}</p>}
                        {e.overlap === true && <p>{t('diag.replayOverlap')}</p>}
                        {e.target !== undefined && e.marker !== undefined && (
                          <p>{t('diag.replayDuel', { target: name(e.target), marker: name(e.marker) })}</p>
                        )}
                        <p>{t('diag.outcomeLine', { outcome: outcomeOf(e) })}</p>
                        {e.xg !== undefined && <p className="tabular-nums">{t('diag.xg', { xg: xgText(e.xg) })}</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-muted">{t('diag.sectionEmpty')}</p>
          )}
        </section>
      )}
      {change ? (
        <section data-testid="diagnosis-change">
          <SectionTitle>{t('diag.changeTitle', { m: change.m })}</SectionTitle>
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex h-8 items-center gap-2 border-b border-line px-3 text-[11px] text-muted">
              <span className="min-w-0 flex-1" />
              <span className="w-16 shrink-0 text-center">{t('diag.before', { min: change.beforeMin })}</span>
              <span className="w-16 shrink-0 text-center">{t('diag.after', { min: change.afterMin })}</span>
            </div>
            <SpanRows label={t('diag.watched', { flank: t(`diag.flank.${change.lane}`) })} span={change} />
            {change.other && <SpanRows label={t('diag.opposite', { flank: t(`diag.flank.${change.other.lane}`) })} span={change.other} />}
          </div>
          {change.other && (
            <p className="mt-2 text-[13px] leading-snug" data-testid="diagnosis-shift">
              {change.shifted ? t('diag.shifted', { flank: t(`diag.flank.${change.other.lane}`) }) : t('diag.notShifted')}
            </p>
          )}
          <p className="text-[12px] leading-snug text-muted">{t('diag.changeCaveat')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[change.lane, ...(change.other ? [change.other.lane] : [])].map((l) => (
              <button
                key={l}
                type="button"
                className="min-h-11 rounded-lg border border-line bg-surface px-3 text-[13px] active:bg-surface-2"
                onClick={() => {
                  setPicked(l);
                  setPhase(2);
                  setOpen(-1);
                }}
                data-testid={`diagnosis-after-${l}`}
              >
                {t('diag.showAfter', { flank: t(`diag.flank.${l}`) })}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p className="text-[13px] leading-snug text-muted" data-testid="diagnosis-change">{t('diag.noChange')}</p>
      )}
      <FlankTable title={t('diag.against')} flanks={diag.against} testId="diagnosis-against" />
      <div className="flex flex-col gap-2">
        <Fold title={t('diag.behindTitle')} count={behind(diag.against).count + behind(diag.created).count} testId="diagnosis-behind">
          <p className="px-3 py-2">{t('diag.behindLine', behind(diag.against))}</p>
          <p className="border-t border-line px-3 py-2">{t('diag.behindCreated', behind(diag.created))}</p>
        </Fold>
        <Fold title={t('diag.coverTitle')} count={diag.covers.length} testId="diagnosis-covers">
          {diag.covers.length === 0 ? <p className="px-3 py-2 text-muted">{t('diag.sectionEmpty')}</p> : (
            <ul>
              {diag.covers.map((c, i) => (
                <Row
                  key={i}
                  minute={minuteOf(c)}
                  own={c.own}
                  label={t('diag.coverLine', { defender: name(c.defender), runner: name(c.runner) })}
                  replay={c.defFrom || c.runFrom ? {
                    zone: c.to ?? 0, to: c.to, shot: false, passer: '', runner: name(c.runner), runFrom: c.runFrom,
                    defender: name(c.defender), defFrom: c.defFrom, intercepted: true, line: c.line,
                  } : null}
                >
                  {t('diag.coverLine', { defender: name(c.defender), runner: name(c.runner) })}
                </Row>
              ))}
            </ul>
          )}
        </Fold>
        <Fold title={t('diag.overlapTitle')} count={overlaps.length} testId="diagnosis-overlaps">
          {overlaps.length === 0 ? <p className="px-3 py-2 text-muted">{t('diag.sectionEmpty')}</p> : (
            <ul>
              {overlaps.map(({ e, own }, i) => (
                <Row key={i} minute={minuteOf(e)} own={own}>
                  {t('diag.overlapLine', { name: name(e.runner), flank: t(`diag.flank.${e.lane}`) })}
                  <span className="block text-muted">{t('diag.outcomeLine', { outcome: outcomeOf(e) })}</span>
                </Row>
              ))}
            </ul>
          )}
        </Fold>
        <Fold title={t('diag.claimTitle')} count={diag.claims.length} testId="diagnosis-claims">
          {diag.claims.length === 0 ? <p className="px-3 py-2 text-muted">{t('diag.sectionEmpty')}</p> : (
            <ul>
              {diag.claims.map((c, i) => (
                <Row
                  key={i}
                  minute={minuteOf(c)}
                  own={c.own}
                  label={t('diag.claimLine', { keeper: name(c.keeper), from: name(c.from) })}
                  replay={c.keeperFrom && c.to !== undefined ? {
                    zone: c.to, to: c.to, shot: false, passer: '', runner: '', defender: '', keeper: name(c.keeper), keeperFrom: c.keeperFrom,
                  } : null}
                >
                  {t('diag.claimLine', { keeper: name(c.keeper), from: name(c.from) })}
                </Row>
              ))}
            </ul>
          )}
        </Fold>
        <Fold title={t('diag.offsideTitle')} count={diag.offsides.length} testId="diagnosis-offsides">
          {diag.offsides.length === 0 ? <p className="px-3 py-2 text-muted">{t('diag.sectionEmpty')}</p> : (
            <ul>
              {diag.offsides.map((o, i) => (
                <Row
                  key={i}
                  minute={minuteOf(o)}
                  own={o.own}
                  label={t('diag.offsideLine', { name: name(o.runner) })}
                  replay={o.runFrom && o.line !== undefined ? {
                    zone: o.zone, to: o.zone, shot: false, passer: '', runner: name(o.runner), runFrom: o.runFrom, defender: '', line: o.line,
                  } : null}
                >
                  {t('diag.offsideLine', { name: name(o.runner) })}
                </Row>
              ))}
            </ul>
          )}
        </Fold>
        <Fold title={t('diag.setPieceTitle')} count={diag.setPieces.length} testId="diagnosis-setpieces">
          {diag.setPieces.length === 0 ? <p className="px-3 py-2 text-muted">{t('diag.sectionEmpty')}</p> : (
            <ul>
              {diag.setPieces.map((s, i) => (
                <Row key={i} minute={minuteOf(s)} own={s.own}>
                  <span className="font-semibold">{t(`diag.setPieceKind.${catalog.events[s.kind] === 'corner' ? 'corner' : 'freeKick'}`)}</span>
                  {name(s.taker) !== '' && ` · ${t('diag.setPieceTaker', { name: name(s.taker) })}`}
                  <span className="block">
                    {s.target !== undefined && s.marker !== undefined
                      ? t('diag.setPieceDuel', { target: name(s.target), marker: name(s.marker) })
                      : <span className="text-muted">{t('diag.setPieceNoDuel')}</span>}
                  </span>
                  <span className="block text-muted">
                    {t('diag.outcomeLine', { outcome: outcomeText(s.outcome) })}
                    {s.xg !== undefined && ` · ${t('diag.xg', { xg: xgText(s.xg) })}`}
                  </span>
                </Row>
              ))}
            </ul>
          )}
        </Fold>
      </div>
      {diag.coach.length > 0 && (
        <section data-testid="diagnosis-coach">
          <SectionTitle>{t('diag.coach')}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {diag.coach.map((move, i) => {
              const kind = catalog.coach[move.x] ?? 'cover';
              const observed = OBSERVED[kind];
              return (
                <li key={i} className="flex gap-2 px-3 py-2 text-[13px] leading-snug">
                  <span className="w-11 shrink-0 text-muted tabular-nums">{minuteOf(move)}</span>
                  <span className="min-w-0 flex-1">
                    {t(`diag.coachMove.${kind}`, { p: name(move.p), shape: catalog.formations[move.n ?? -1]?.key ?? '' })}
                    {observed !== undefined && (move.n !== undefined && move.of !== undefined ? (
                      <span className="block text-muted" data-testid="diagnosis-observed">{t(`diag.observed.${observed}`, { n: move.n, of: TIMED.has(observed) ? Math.min(move.of, Math.max(1, move.m)) : move.of })}</span>
                    ) : observed.startsWith('plan') ? (
                      <span className="block text-muted" data-testid="diagnosis-observed">{t('diag.observed.profile')}</span>
                    ) : null)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <FlankTable title={t('diag.created')} flanks={diag.created} testId="diagnosis-created" />
    </div>
  );
}
