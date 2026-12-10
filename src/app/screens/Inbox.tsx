import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useGame, useQuery } from '../store';
import { InboxList } from '../ui/InboxList';
import { NewsList } from '../ui/NewsList';
import { Loading, SubHeader } from '../ui/SubHeader';
import { Tabs } from '../ui/Tabs';

type Tab = 'inbox' | 'news';

/** Gelen kutusunun tamamı ve dünyadan haberler. */
export function Inbox() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'news' ? 'news' : 'inbox';
  const inbox = useQuery('inbox');
  const news = useQuery('news', {}, tab === 'news');
  const unread = useGame((s) => s.shell?.unread ?? 0);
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
          { value: 'inbox', label: t('home.inbox'), badge: unread },
          { value: 'news', label: t('news.title') },
        ]}
      />
      <div className="p-3">
        {tab === 'inbox' &&
          (!inbox ? <Loading /> : inbox.length === 0 ? <p className="pt-8 text-center text-muted">{t('home.empty')}</p> : <InboxList items={inbox} />)}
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
