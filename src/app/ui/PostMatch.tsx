import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { CatalogView, PostMatchFinding } from '../../engine';
import { useQuery } from '../store';
import { planName, shapeName } from './planText';

/** Bulgunun "ne değişti" cümlesi (motorun anahtarlarından). */
function whatText(t: TFunction, catalog: CatalogView, f: PostMatchFinding): string {
  const pos = f.pos ? t(`posName.${f.pos}`) : '';
  switch (f.kind) {
    case 'slot':
      return t(f.dir < 0 ? 'postMatch.what.slotBack' : f.dir > 0 ? 'postMatch.what.slotUp' : 'postMatch.what.slot', { minute: f.minute, pos });
    case 'plan':
      return t('postMatch.what.plan', { minute: f.minute, plan: planName(t, catalog, f.value) });
    case 'shape':
      return t('postMatch.what.shape', { minute: f.minute, shape: shapeName(t, catalog, f.value, 0) });
    case 'dial':
      return t('postMatch.what.dial', { minute: f.minute, dial: f.dial ? t(`postMatch.dial.${f.dial}`) : '' });
    case 'sub':
      return f.pos ? t('postMatch.what.sub', { minute: f.minute, pos }) : t('postMatch.what.subNoPos', { minute: f.minute });
    default:
      return t('postMatch.what.tactic', { minute: f.minute });
  }
}

/**
 * Maç sonu analizi (D11): kullanıcının maç içi değişikliklerinden önce / sonra, motorun kaydettiği gerçek sayılar.
 * Küçük örneklem neden gibi anlatılmaz; büyük örneklem de yalnızca "değişiklikten sonra olan" diye verilir.
 */
export function PostMatch() {
  const { t } = useTranslation();
  const view = useQuery('postMatch');
  const catalog = useQuery('catalog');
  if (!view || !catalog) return null;
  return (
    <section className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="post-match">
      <p className="mb-1 text-[13px] font-semibold">{t('postMatch.title')}</p>
      {!view.available ? (
        <p className="text-[13px] text-muted" data-testid="post-match-none">{t('postMatch.none')}</p>
      ) : view.findings.length === 0 ? (
        <p className="text-[13px] text-muted" data-testid="post-match-no-change">{t('postMatch.noChange')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {view.findings.map((f) => {
            const main = f.metric === 'against' ? f.against : f.created;
            const where = t(f.lane >= 0 ? `postMatch.where.${f.lane}` : 'postMatch.where.all');
            return (
              <li key={`${f.minute}-${f.kind}`} className="py-2 text-[13px] leading-snug" data-testid="post-match-finding" data-small={f.small ? '1' : '0'}>
                <p className="font-medium">{whatText(t, catalog, f)}</p>
                {f.extra > 0 && <p className="text-[12px] text-muted">{t('postMatch.extra', { count: f.extra })}</p>}
                <p className="mt-0.5">
                  {t(`postMatch.${f.metric}`, { where, bm: f.beforeMin, am: f.afterMin, before: main.before, after: main.after })}
                </p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {t('postMatch.secondary', {
                    a1: f.against.before, a2: f.against.after, c1: f.created.before, c2: f.created.after,
                    s1: f.shotsAgainst.before, s2: f.shotsAgainst.after, f1: f.shotsFor.before, f2: f.shotsFor.after,
                  })}
                </p>
                <p className={`mt-0.5 text-[12px] ${f.small ? 'text-warn' : 'text-muted'}`} data-testid="post-match-caution">
                  {t(f.small ? 'postMatch.small' : 'postMatch.observed')}
                </p>
                {f.uneven && <p className="text-[12px] text-muted">{t('postMatch.uneven')}</p>}
                {f.overlap && <p className="text-[12px] text-muted">{t('postMatch.overlap')}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {view.omitted > 0 && <p className="mt-1 text-[12px] text-muted">{t('postMatch.omitted', { count: view.omitted })}</p>}
    </section>
  );
}
