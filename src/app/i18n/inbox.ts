import type { TFunction } from 'i18next';
import type { CatalogView, InboxItemView } from '../../engine';
import { boardReviewText, signed } from './board';
import { cupName, cupStage } from './cup';
import { formatMoney } from './format';

/** Motorun gönderdiği ham parametreleri (tutar, sakatlık türü, dönem) okunur metne çevirir. */
export function inboxParams(t: TFunction, item: Pick<InboxItemView, 'params'>, catalog: CatalogView | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = { ...item.params };
  for (const key of ['fee', 'balance', 'amount'] as const) {
    const value = out[key];
    if (typeof value === 'number') out[key] = formatMoney(t, value);
  }
  if (typeof out.kind === 'number') out.kind = catalog ? t(`injury.${catalog.injuries[out.kind] ?? 'knock'}`) : '';
  if (typeof out.learned === 'number') out.learned = catalog ? t(`posName.${catalog.positions[out.learned] ?? 'MC'}`) : '';
  if (typeof out.habit === 'number') out.habit = catalog ? t(`habit.${catalog.habits[out.habit] ?? 'playsSimple'}`) : '';
  if (typeof out.promise === 'number') out.promise = t(`dynamics.promise.${out.promise}`);
  if (typeof out.mood === 'string') out.mood = t(`mood.${out.mood}`);
  if (typeof out.reaction === 'string') out.reaction = t(`press.reaction.${out.reaction}`);
  if (typeof out.role === 'number') out.role = t(`staff.role.${out.role}`);
  if (typeof out.window === 'number') out.window = t(`windowName.${out.window}`);
  if (typeof out.cup === 'number') out.cup = cupName(t, { kind: out.cup, nationName: String(out.nation ?? '') });
  if (typeof out.left === 'number') out.stage = cupStage(t, out.left);
  if (typeof out.home === 'number') out.venue = t(`cup.venue.${out.home}`);
  if (typeof out.why === 'number') out.why = t(`press.why.${out.why}`);
  // Yönetimin sezon değerlendirmesi: lig, kıta kupası, kupa ve bütçe ayrı satırlarda, her biri kendi payıyla.
  if (typeof out.league === 'number' && typeof out.total === 'number') {
    out.review = boardReviewText(t, out);
    out.total = signed(out.total);
  }
  return out;
}

/** Gelen kutusu kaydının götürdüğü ekran (yoksa null). */
export function inboxTarget(item: Pick<InboxItemView, 'ref'>): string | null {
  const ref = item.ref;
  if (!ref) return null;
  switch (ref.t) {
    case 'player':
      return `/game/player/${ref.id}`;
    case 'club':
      return `/game/club/${ref.id}`;
    case 'offer':
      return '/game/transfers?tab=offers';
    case 'season':
      return '/game/season';
    case 'finance':
      return '/game/club?tab=finance';
    case 'match':
      return '/game/report';
    case 'youth':
      return '/game/squad?tab=youth';
    case 'scout':
      return '/game/transfers?tab=scout';
    case 'staff':
      return '/game/staff';
    case 'intl':
      return '/game/competition?tab=intl';
    case 'board':
      return '/game/club?tab=career';
    case 'cup':
      return `/game/competition?cup=${ref.id}`;
    default:
      return null;
  }
}
