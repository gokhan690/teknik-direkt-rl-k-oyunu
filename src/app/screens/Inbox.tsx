import { useTranslation } from 'react-i18next';
import type { InboxItemView } from '../../engine';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGame, useQuery } from '../store';
import { ChevronIcon } from '../ui/icons';
import { InboxList } from '../ui/InboxList';
import { NewsList } from '../ui/NewsList';
import { Loading, SectionTitle, SubHeader } from '../ui/SubHeader';
import { Tabs } from '../ui/Tabs';

type Tab = 'inbox' | 'news';

/**
 * "Karar bekleyen" (yanıtımızı bekleyen teklifler) üstte, geri kalan iletiler "Bilgi" altında. İletisi olmayan açık işler (ör. serbest
 * oyuncuyla sözleşme görüşmesi) tek satırla Teklifler sekmesine götürür: sayı her zaman rozetle aynıdır.
 */
function InboxSections({ items, decisions }: { items: readonly InboxItemView[]; decisions: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const waiting = items.filter((item) => item.decision);
  const elsewhere = Math.max(0, decisions - waiting.length);
  const total = waiting.length + elsewhere;
  const info = items.filter((item) => !item.decision);
  return (
    <div className="flex flex-col gap-5">
      <section data-testid="inbox-decisions">
        <SectionTitle>{total > 0 ? `${t('decision.waiting')} (${total})` : t('decision.waiting')}</SectionTitle>
        {total === 0 && <p className="text-sm text-muted">{t('decision.none')}</p>}
        {elsewhere > 0 && (
          <button
            type="button"
            className="mb-2 flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left text-[14px] text-warn active:bg-surface-2"
            onClick={() => navigate('/game/transfers?tab=offers')}
            data-testid="inbox-offers"
          >
            <span>{t(waiting.length > 0 ? 'decision.moreOffers' : 'home.decisions', { count: elsewhere })}</span>
            <ChevronIcon className="size-4 shrink-0 text-muted" />
          </button>
        )}
        {/* Liste boşalınca da takılı kalır: açık karar sayfası onun içindedir, son kararın sonucu görünmeden kapanmasın. */}
        <InboxList items={waiting} />
      </section>
      {info.length > 0 && (
        <section data-testid="inbox-info">
          <SectionTitle>{t('decision.info')}</SectionTitle>
          <InboxList items={info} />
        </section>
      )}
    </div>
  );
}

/** Gelen kutusunun tamamı ve dünyadan haberler. */
export function Inbox() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'news' ? 'news' : 'inbox';
  const inbox = useQuery('inbox');
  const news = useQuery('news', {}, tab === 'news');
  const unread = useGame((s) => s.shell?.unread ?? 0);
  const decisions = useGame((s) => s.shell?.decisions ?? 0);
  const cmd = useGame((s) => s.cmd);
  return (
    <div>
      <SubHeader
        title={t('home.inbox')}
        subtitle={unread > 0 ? <span data-testid="unread">{t('home.unread', { count: unread })}</span> : undefined}
        backTo="/game/home"
        trailing={
          unread > 0 && (
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-lg px-2 text-sm whitespace-nowrap text-accent active:bg-surface-2"
              onClick={() => void cmd('markInboxRead', { id: 'all' }, { quiet: true })}
              data-testid="mark-all-read"
            >
              {t('home.markAllRead')}
            </button>
          )
        }
      />
      <Tabs
        label={t('home.inbox')}
        value={tab}
        onChange={(value) => setParams(value === 'inbox' ? {} : { tab: value }, { replace: true })}
        options={[
          { value: 'inbox', label: t('home.inbox'), badge: decisions },
          { value: 'news', label: t('news.title') },
        ]}
      />
      <div className="p-3">
        {tab === 'inbox' &&
          (!inbox ? <Loading /> : inbox.length === 0 && decisions === 0 ? <p className="pt-8 text-center text-muted">{t('home.empty')}</p> : <InboxSections items={inbox} decisions={decisions} />)}
        {tab === 'news' &&
          (!news ? (
            <Loading />
          ) : news.length === 0 ? (
            <p className="pt-8 text-center text-muted" data-testid="news-empty">{t('news.empty')}</p>
          ) : (
            <NewsList items={news} />
          ))}
      </div>
    </div>
  );
}
