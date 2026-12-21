import { useTranslation } from 'react-i18next';
import type { CensusView } from '../../engine';
import { ListRow } from './ListRow';

/**
 * Dünya sayımı kutusu (V4 A1): Kulüp → Oyun ekranı ve yeni oyun ekranı aynı kutuyu, motorun aynı sayımından
 * (`worldCensus`) gösterir. Her futbolcu bir kez sayılır; kiralıklar yalnız oynadıkları kulüpte. Sayılar ham tam sayı
 * olarak yazılır (uçtan uca testler iki ekranı birebir karşılaştırır).
 */
export function CensusBox({ census }: { census: CensusView }) {
  const { t } = useTranslation();
  const c = census;
  const sum = (a: { named: number; generated: number }, b: { named: number; generated: number }) => ({ named: a.named + b.named, generated: a.generated + b.generated });
  const club = sum(c.league.club, c.light.club);
  const u19 = sum(c.league.u19, c.light.u19);
  const split = (s: { named: number; generated: number }) => t('club.data.census.split', { named: s.named, generated: s.generated });
  const loans = c.league.loans + c.league.loansExternal + c.light.loans + c.light.loansExternal;
  const out = c.missing.reduce((a, b) => a + b, 0);
  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
      <ListRow title={t('club.data.census.pack')} trailing={<span data-testid="census-pack">{c.pack}</span>} />
      <ListRow title={t('club.data.census.inWorld')} trailing={<span data-testid="census-in-world">{c.inWorld}</span>} />
      <ListRow title={t('club.data.census.club')} subtitle={split(club)} trailing={<span data-testid="census-club">{club.named + club.generated}</span>} />
      <ListRow title={t('club.data.census.u19')} subtitle={split(u19)} trailing={<span data-testid="census-u19">{u19.named + u19.generated}</span>} />
      <ListRow title={t('club.data.census.free')} subtitle={split(c.free)} trailing={<span data-testid="census-free">{c.free.named + c.free.generated}</span>} />
      <ListRow title={t('club.data.census.loans')} subtitle={t('club.data.census.loansHint')} trailing={<span data-testid="census-loans">{loans}</span>} />
      <ListRow
        title={t('club.data.census.surplus')}
        subtitle={t('club.data.census.surplusHint', { plan: c.surplus.plan, clubs: c.surplus.clubs, max: c.surplus.max })}
        trailing={<span data-testid="census-surplus">{c.surplus.players}</span>}
      />
      <ListRow title={t('club.data.census.total')} trailing={<span data-testid="census-total">{c.total}</span>} />
      <ListRow title={t('club.data.census.outTitle')} subtitle={t('club.data.census.outHint')} trailing={<span data-testid="census-out">{out}</span>} />
      {c.missing.map((n, i) => (
        <ListRow key={i} title={t(`club.data.census.missing.${i}`)} trailing={<span data-testid={`census-missing-${i}`}>{n}</span>} />
      ))}
    </div>
  );
}
