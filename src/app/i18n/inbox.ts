import type { TFunction } from 'i18next';
import type { CatalogView, InboxItemView } from '../../engine';
import { boardReviewText, signed } from './board';
import { cupName, cupStage } from './cup';
import { currentLocale, formatMoney } from './format';
import { nationName } from './nations';

/**
 * YZ transfer kararının gerekçe metni (V4.1 / C8.2; kodlar motordaki `transfer/squadPlan.ts WHY`). `param` alımda mevki
 * grubu, kiralıkta 0 ilk 11 / 1 rotasyon, geri çağırmada 1 sakatlık krizi / 0 süre bulamadı. Kod 0 ise boş.
 */
export function transferWhyText(t: TFunction, code: number, param: number): string {
  if (code <= 0) return '';
  const locale = currentLocale();
  const text = code === 30 || code === 31 ? t(`transferWhy.${code}_${param === 1 ? 1 : 0}`) : t(`transferWhy.${code}`, { group: t(`transfers.groups.${param}`).toLocaleLowerCase(locale) });
  // Türkçe gerekçe kendi başına cümledir: mevkiyle başlasa da büyük harfle yazılır. İngilizcesi cümlenin devamıdır.
  return locale.startsWith('tr') ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
}

/** Motorun gönderdiği ham parametreleri (tutar, sakatlık türü, dönem) okunur metne çevirir. */
export function inboxParams(t: TFunction, item: Pick<InboxItemView, 'params'>, catalog: CatalogView | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = { ...item.params };
  for (const key of ['fee', 'balance', 'amount', 'askWas', 'askNow'] as const) {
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
  if (typeof out.nation === 'string') out.nation = nationName(t, out.nation);
  // Ön elemede elenenin geçtiği alt kupa.
  if (typeof out.lower === 'number') out.lower = cupName(t, { kind: out.lower, nationName: '' });
  if (typeof out.left === 'number') out.stage = cupStage(t, out.left);
  if (typeof out.home === 'number') out.venue = t(`cup.venue.${out.home}`);
  if (typeof out.why === 'number') out.why = t(`press.why.${out.why}`);
  // Transfer haberi (basın masası): aşama metni, doğrulanmamışsa "iddia" başlığı, önceki aşama ve gazetecinin tahmini.
  if (typeof out.st === 'number' && typeof out.dir === 'number') {
    const end = typeof out.end === 'number' && out.end >= 0 ? t(`press.storyEnd.${out.end}`) : '';
    const tag = out.loan === 1 ? t('news.loanTag') : '';
    out.text = t(`news.storyText.${out.dir}.${out.st}`, { player: out.player, club: out.club, tag, end });
    out.lead = out.sure === 1 ? '' : t('news.claimLead', { journalist: out.journalist });
    const was = typeof out.was === 'number' && out.was >= 0 ? t('news.storyWas', { was: t(`press.stage.${out.was}`) }) : '';
    const guess = typeof out.guess === 'number' && out.guess >= 0 ? t(`news.storyGuess.${out.guess}`, { journalist: out.journalist }) : '';
    out.update = `${was}${guess}`;
  }
  // Basın önünde verilen açık söz: türü, sözün kendisi olarak yazılır.
  if (typeof out.vow === 'number') out.vow = t(`press.vow.kind.${out.vow}`, { player: out.player, n: out.n });
  // Kiralama yanıtının nedeni (motordaki gerekçe anahtarı).
  if (typeof out.grounds === 'string') out.grounds = t(`player.askPart.${out.grounds}`).toLocaleLowerCase(currentLocale());
  if (typeof out.cause === 'number') out.cause = t(`transfers.moveFail.${out.cause}`);
  // YZ transferinin gerekçesi (V4.1 / C8.2): alan kulübün nedeni ve satan kulübün nedeni.
  if (typeof out.rb === 'number' && typeof out.rs === 'number') {
    const buy = transferWhyText(t, out.rb, typeof out.rg === 'number' ? out.rg : 0);
    const sell = transferWhyText(t, out.rs, 0);
    out.reason = [buy && t('transferWhy.buyLine', { why: buy }), sell && t('transferWhy.sellLine', { why: sell })].filter((x) => x).join(' ');
  }
  // Sağlık raporu (D10.2): bulgunun derecesi.
  if (typeof out.finding === 'number') out.finding = t(`medicalReport.finding.${out.finding}`);
  // Ertelenen lig maçı (V4.1 / D9.4): eski ve yeni gün.
  for (const side of ['old', 'new'] as const) {
    const day = out[`${side}Day`];
    const month = out[`${side}Month`];
    if (typeof day === 'number' && typeof month === 'number') {
      out[`${side}Date`] = t('date.medium', { day, month: t(`date.months.${month - 1}`), year: out[`${side}Year`] ?? '' });
    }
  }
  if (typeof out.joinDay === 'number' && typeof out.joinMonth === 'number') {
    out.date = t('date.medium', { day: out.joinDay, month: t(`date.months.${out.joinMonth - 1}`), year: out.joinYear ?? '' });
  }
  // Yönetimin sezon değerlendirmesi: lig, kıta kupası, kupa ve bütçe ayrı satırlarda, her biri kendi payıyla.
  if (typeof out.league === 'number' && typeof out.total === 'number') {
    out.review = boardReviewText(t, out);
    out.total = signed(out.total);
  }
  return out;
}

/** Biten sözleşme uyarısı kulübe değil, doğrudan yenileme listesine götürür. */
function isExpiringNote(item: { key?: string }): boolean {
  return item.key === 'inbox.contractsExpiring';
}

/** Bağlantısı olmayan ama götüreceği ekran belli olan iletiler: anahtar → [düğme metni, ekran]. */
const PLAIN_TARGET: Record<string, readonly [string, string]> = { 'inbox.windowClosing': ['window', '/game/transfers'] };

/** Gelen kutusu kaydındaki "git" düğmesinin metni. */
export function inboxGoKey(item: Pick<InboxItemView, 'ref' | 'key'>): string {
  return `inbox.go.${isExpiringNote(item) ? 'expiring' : (PLAIN_TARGET[item.key]?.[0] ?? item.ref?.t ?? 'club')}`;
}

/** Gelen kutusu kaydının götürdüğü ekran (yoksa null). */
export function inboxTarget(item: Pick<InboxItemView, 'ref'> & { key?: string }): string | null {
  if (isExpiringNote(item)) return '/game/expiring';
  const ref = item.ref;
  if (!ref) return (item.key && PLAIN_TARGET[item.key]?.[1]) || null;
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
      return ref.id === 1 ? '/game/director' : '/game/staff';
    case 'intl':
      return ref.id === 1 ? '/game/national' : '/game/competition?tab=intl';
    case 'board':
      return '/game/club?tab=career';
    case 'cup':
      return `/game/competition?cup=${ref.id}`;
    default:
      return null;
  }
}
