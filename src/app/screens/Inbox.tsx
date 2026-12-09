import { useTranslation } from 'react-i18next';
import { useGame, useQuery } from '../store';
import { InboxList } from '../ui/InboxList';
import { Loading, SubHeader } from '../ui/SubHeader';

/** Gelen kutusunun tamamı. */
export function Inbox() {
  const { t } = useTranslation();
  const inbox = useQuery('inbox');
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
      <div className="p-3">
        {!inbox ? <Loading /> : inbox.length === 0 ? <p className="pt-8 text-center text-muted">{t('home.empty')}</p> : <InboxList items={inbox} />}
      </div>
    </div>
  );
}
