import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { InboxItemView } from '../../engine';
import { formatDate, formatShortDate } from '../i18n/format';
import { inboxGoKey, inboxParams, inboxTarget } from '../i18n/inbox';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { ListCard, ListRow } from './ListRow';
import { DecisionSheet } from './OfferDecision';
import { Sheet } from './Sheet';

/**
 * Gelen kutusu satırları: dokununca alt sayfada tam metin açılır ve kayıt okundu sayılır. Oyuncumuza gelen ve hâlâ yanıt
 * bekleyen teklifte metin yerine karar sayfası açılır.
 */
export function InboxList({ items }: { items: readonly InboxItemView[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const userClub = useGame((s) => s.shell?.club.id ?? -1);
  const [open, setOpen] = useState<InboxItemView | null>(null);
  const [deciding, setDeciding] = useState<readonly number[] | null>(null);
  const closeDecision = useCallback(() => setDeciding(null), []);
  const offers = useQuery('offers', {}, items.some((item) => item.decision));

  const openItem = (item: InboxItemView) => {
    const offer = item.decision ? offers?.incoming.find((o) => o.id === item.ref?.id && o.status === 'pending') : undefined;
    if (offer) {
      setDeciding([offer.id]);
      return;
    }
    setOpen(item);
    if (!item.read) void cmd('markInboxRead', { id: item.id }, { quiet: true });
  };
  const rawTarget = open ? inboxTarget(open) : null;
  // Kendi kulübüne giden bağlantı Kulüp sekmesine çıkar.
  const target = rawTarget === `/game/club/${userClub}` ? '/game/club' : rawTarget;

  return (
    <>
      {items.length > 0 && (
        <ListCard>
          {items.map((item) => (
            <ListRow
              key={item.id}
              testId="inbox-item"
              leading={<span className={`block size-2 rounded-full ${item.read ? 'bg-transparent' : 'bg-accent'}`} aria-hidden="true" />}
              title={<span className={item.decision ? 'font-semibold text-warn' : item.read ? 'text-muted' : 'font-semibold'}>{t(`${item.key}.title`, inboxParams(t, item, catalog))}</span>}
              trailing={formatShortDate(t, item.date)}
              onClick={() => openItem(item)}
            />
          ))}
        </ListCard>
      )}
      <Sheet open={open !== null} title={open ? t(`${open.key}.title`, inboxParams(t, open, catalog)) : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-sm text-muted">{formatDate(t, open.date, 'long')}</p>
            <p className="text-[15px] leading-relaxed" data-testid="inbox-body">
              {t(`${open.key}.body`, inboxParams(t, open, catalog))}
            </p>
            {target !== null && (
              <Button variant="primary" block className="h-12" onClick={() => navigate(target)} data-testid="inbox-go">
                {t(inboxGoKey(open))}
              </Button>
            )}
          </div>
        )}
      </Sheet>
      {deciding !== null && <DecisionSheet first={deciding} onClose={closeDecision} />}
    </>
  );
}
