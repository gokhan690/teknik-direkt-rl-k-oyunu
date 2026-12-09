import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { InboxItemView } from '../../engine';
import { formatDate } from '../i18n/format';
import { useGame } from '../store';
import { ListCard, ListRow } from '../ui/ListRow';
import { Sheet } from '../ui/Sheet';

export function Home() {
  const { t } = useTranslation();
  const shell = useGame((s) => s.shell);
  const inbox = useGame((s) => s.inbox);
  const markInboxRead = useGame((s) => s.markInboxRead);
  const [open, setOpen] = useState<InboxItemView | null>(null);

  if (!shell) return null;

  const openItem = (item: InboxItemView) => {
    setOpen(item);
    if (!item.read) void markInboxRead(item.id);
  };

  return (
    <div className="p-4">
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{t('home.inbox')}</h2>
          {shell.unread > 0 && (
            <p className="truncate text-[13px] text-muted" data-testid="unread">
              {t('home.unread', { count: shell.unread })}
            </p>
          )}
        </div>
        {shell.unread > 0 && (
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-lg px-2 text-sm whitespace-nowrap text-accent active:bg-surface-2"
            onClick={() => void markInboxRead('all')}
            data-testid="mark-all-read"
          >
            {t('home.markAllRead')}
          </button>
        )}
      </div>

      {inbox.length === 0 ? (
        <p className="pt-8 text-center text-muted">{t('home.empty')}</p>
      ) : (
        <ListCard>
          {inbox.map((item) => (
            <ListRow
              key={item.id}
              testId="inbox-item"
              leading={
                <span className={`block size-2.5 rounded-full ${item.read ? 'bg-transparent' : 'bg-accent'}`} aria-hidden="true" />
              }
              title={<span className={item.read ? 'text-muted' : 'font-semibold'}>{t(`${item.key}.title`, item.params)}</span>}
              subtitle={formatDate(t, item.date)}
              chevron
              onClick={() => openItem(item)}
            />
          ))}
        </ListCard>
      )}

      <Sheet open={open !== null} title={open ? t(`${open.key}.title`, open.params) : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="pb-2">
            <p className="mb-2 text-sm text-muted">{formatDate(t, open.date, 'long')}</p>
            <p className="text-[15px] leading-relaxed" data-testid="inbox-body">
              {t(`${open.key}.body`, open.params)}
            </p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
