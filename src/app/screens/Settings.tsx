import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../i18n/format';
import { Button } from '../ui/Button';
import { ListCard, ListRow } from '../ui/ListRow';
import { Screen } from '../ui/Screen';

type Persistence = 'on' | 'off' | 'unknown';

export function Settings() {
  const { t, i18n } = useTranslation();
  const [persistence, setPersistence] = useState<Persistence>('unknown');
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const storage = navigator.storage;
      if (!storage?.persisted) return;
      const persisted = await storage.persisted();
      const estimate = storage.estimate ? await storage.estimate() : undefined;
      if (!alive) return;
      setPersistence(persisted ? 'on' : 'off');
      setUsed(estimate?.usage ?? null);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const request = async () => {
    const granted = await navigator.storage?.persist?.();
    setPersistence(granted ? 'on' : 'off');
  };

  const storageText =
    persistence === 'on' ? t('settings.storageOn') : persistence === 'off' ? t('settings.storageOff') : t('settings.storageUnknown');

  return (
    <Screen title={t('settings.title')} backTo="/">
      <div className="flex flex-col gap-5">
        <ListCard>
          <ListRow title={t('settings.language')} trailing={t('settings.languageValue')} />
        </ListCard>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.storage')}</h2>
          <div className="rounded-xl border border-line bg-surface p-3">
            <p className="text-sm">{storageText}</p>
            {used !== null && (
              <p className="mt-1 text-sm text-muted">{t('settings.storageUsed', { used: formatBytes(used, i18n.language) })}</p>
            )}
            {persistence === 'off' && (
              <Button block className="mt-3 h-12" onClick={() => void request()}>
                {t('settings.storageRequest')}
              </Button>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.about')}</h2>
          <div className="rounded-xl border border-line bg-surface p-3 text-sm">
            <p>{t('settings.aboutText')}</p>
            <p className="mt-1 text-muted">{t('app.version', { version: __APP_VERSION__ })}</p>
          </div>
        </section>
      </div>
    </Screen>
  );
}
