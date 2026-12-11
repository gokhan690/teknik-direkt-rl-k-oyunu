import { useTranslation } from 'react-i18next';
import type { CatalogView, DiagnosisView, EntryView, FlankView } from '../../engine';
import { SectionTitle } from './SubHeader';

function minuteOf(e: { m: number; a: number }): string {
  return e.a > 0 ? `${e.m}+${e.a}'` : `${e.m}'`;
}

function FlankTable({ title, flanks, testId }: { title: string; flanks: readonly FlankView[]; testId: string }) {
  const { t } = useTranslation();
  return (
    <section data-testid={testId}>
      <SectionTitle>{title}</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex h-8 items-center gap-2 border-b border-line px-3 text-[11px] text-muted">
          <span className="min-w-0 flex-1" />
          <span className="w-12 shrink-0 text-center">{t('diag.half.0')}</span>
          <span className="w-12 shrink-0 text-center">{t('diag.half.1')}</span>
          <span className="w-12 shrink-0 text-center">{t('diag.total')}</span>
        </div>
        {flanks.map((flank, lane) => (
          <div key={lane} className="flex min-h-10 items-center gap-2 border-b border-line px-3 text-[14px] last:border-b-0" data-testid={`${testId}-${lane}`}>
            <span className="min-w-0 flex-1 truncate">{t(`diag.flank.${lane}`)}</span>
            <span className="w-12 shrink-0 text-center tabular-nums">{flank.halves[0]}</span>
            <span className="w-12 shrink-0 text-center tabular-nums">{flank.halves[1]}</span>
            <span className="w-12 shrink-0 text-center font-semibold tabular-nums">{flank.halves[0] + flank.halves[1]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Taktik teşhis: rakibin ve bizim tehlikeli girişlerimiz kanat kanat, en çok açık veren yerin dökümü (dakika,
 * koşan, pası veren, bölge), maç içi değişikliğin öncesi ve sonrası, rakip hocanın hamleleri. Veriler motorun
 * olay kayıtlarından gelir (anlatım ve 2B saha da aynı kayıtları kullanır).
 */
export function Diagnosis({
  diag, names, catalog, title,
}: { diag: DiagnosisView; names: ReadonlyMap<number, string>; catalog: CatalogView; title?: string }) {
  const { t } = useTranslation();
  const name = (id: number) => names.get(id) ?? '';
  const total = diag.against.reduce((sum, f) => sum + f.halves[0] + f.halves[1], 0);
  // Döküm: en çok açık veren yerin girişleri; yoksa yenen son girişler.
  const shown: EntryView[] = diag.alert
    ? diag.against[diag.alert.lane]!.entries
    : diag.against.flatMap((f) => f.entries).sort((a, b) => a.half - b.half || a.m - b.m || a.a - b.a);
  const list = shown.slice(-6);
  return (
    <div className="flex flex-col gap-4 p-3" data-testid="diagnosis">
      {title !== undefined && <h2 className="text-[15px] font-semibold">{title}</h2>}
      <div className={`rounded-xl border px-3 py-2 text-[14px] leading-snug ${diag.alert ? 'border-warn/60 bg-warn/10' : 'border-line bg-surface'}`} data-testid="diagnosis-alert">
        {diag.alert ? (
          <>
            <p className="font-semibold">{t(`diag.alert.${diag.alert.lane}`, { count: diag.alert.count })}</p>
            {name(diag.alert.defender) !== '' && <p className="text-muted">{t('diag.alertDefender', { name: name(diag.alert.defender) })}</p>}
          </>
        ) : (
          <p className="text-muted">{t(total === 0 ? 'diag.none' : 'diag.ok')}</p>
        )}
      </div>
      {list.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface" data-testid="diagnosis-entries">
          {list.map((e, i) => (
            <li key={i} className="flex gap-2 px-3 py-2 text-[13px] leading-snug">
              <span className="w-11 shrink-0 text-muted tabular-nums">{minuteOf(e)}</span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{t(`diag.kind.${catalog.entries[e.kind] ?? 'pass'}`)}</span>
                {' · '}
                {t(catalog.entries[e.kind] === 'cross' ? 'diag.crosser' : 'diag.runner', { name: name(e.runner) })}
                {name(e.passer) !== '' && ` · ${t('diag.passer', { name: name(e.passer) })}`}
                <span className="block text-muted">{t('diag.zone', { flank: t(`diag.flank.${e.lane}`) })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[13px] leading-snug text-muted" data-testid="diagnosis-change">
        {diag.change
          ? t('diag.change', {
              m: diag.change.m, flank: t(`diag.flank.${diag.change.lane}`), before: diag.change.before, after: diag.change.after,
              beforeMin: diag.change.beforeMin, afterMin: diag.change.afterMin,
            })
          : t('diag.noChange')}
      </p>
      <FlankTable title={t('diag.against')} flanks={diag.against} testId="diagnosis-against" />
      {diag.coach.length > 0 && (
        <section data-testid="diagnosis-coach">
          <SectionTitle>{t('diag.coach')}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {diag.coach.map((move, i) => (
              <li key={i} className="flex gap-2 px-3 py-2 text-[13px] leading-snug">
                <span className="w-11 shrink-0 text-muted tabular-nums">{minuteOf(move)}</span>
                <span className="min-w-0 flex-1">{t(`diag.coachMove.${catalog.coach[move.x] ?? 'cover'}`, { p: name(move.p) })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <FlankTable title={t('diag.created')} flanks={diag.created} testId="diagnosis-created" />
    </div>
  );
}
