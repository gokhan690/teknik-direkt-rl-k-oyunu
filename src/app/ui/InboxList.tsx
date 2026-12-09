import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { InboxItemView } from '../../engine';
import { formatDate, formatShortDate } from '../i18n/format';
import { inboxParams, inboxTarget } from '../i18n/inbox';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { ListCard, ListRow } from './ListRow';
import { Sheet } from './Sheet';

/** Gelen kutusu satırları: dokununca alt sayfada tam metin açılır ve kayıt okundu sayılır. */
export function InboxList({ items }: { items: readonly InboxItemView[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const [open, setOpen] = useState<InboxItemView | null>(null);

  const openItem = (item: InboxItemView) => {
    setOpen(item);
    if (!item.read) void cmd('markInboxRead', { id: item.id }, { quiet: true });
  };
  const rawTarget = open ? inboxTarget(open) : null;
  // Kendi kulübüne giden bağlantı Kulüp sekmesine çıkar.
  const target = rawTarget === `/game/club/${userClub}` ? '/game/club' : rawTarget;

  return (
    <>
      <ListCard>
        {items.map((item) => (
          <ListRow
            key={item.id}
            testId="inbox-item"
            leading={<span className={`block size-2.5 rounded-full ${item.read ? 'bg-transparent' : 'bg-accent'}`} aria-hidden="true" />}
            title={<span className={item.read ? 'text-muted' : 'font-semibold'}>{t(`${item.key}.title`, inboxParams(t, item, catalog))}</span>}
            trailing={formatShortDate(t, item.date)}
            chevron
            onClick={() => openItem(item)}
          />
        ))}
      </ListCard>
      <Sheet open={open !== null} title={open ? t(`${open.key}.title`, inboxParams(t, open, catalog)) : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-sm text-muted">{formatDate(t, open.date, 'long')}</p>
            <p className="text-[15px] leading-relaxed" data-testid="inbox-body">
              {t(`${open.key}.body`, inboxParams(t, open, catalog))}
            </p>
            {target !== null && (
              <Button variant="primary" block className="h-12" onClick={() => navigate(target)} data-testid="inbox-go">
                {t(`inbox.go.${open.ref?.t ?? 'club'}`)}
              </Button>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
