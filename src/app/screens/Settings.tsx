import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../i18n/format';
import { LANGUAGES, usePrefs, ZOOMS } from '../store/prefs';
import { AttrBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { NamePackBox } from '../ui/NamePackBox';
import { ListCard, ListRow } from '../ui/ListRow';
import { Screen } from '../ui/Screen';
import { Segment } from '../ui/Tabs';

type Persistence = 'on' | 'off' | 'unknown';

export function Settings() {
  const { t, i18n } = useTranslation();
  const prefs = usePrefs((p) => p);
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
        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.language')}</h2>
          <Segment
            label={t('settings.language')}
            value={prefs.language}
            onChange={(language) => prefs.set({ language })}
            options={LANGUAGES.map((value) => ({ value, label: t(`settings.languageName.${value}`) }))}
            testId="settings-language"
          />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.display')}</h2>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
            <div>
              <p className="mb-1 text-sm">{t('settings.textSize')}</p>
              <Segment
                label={t('settings.textSize')}
                value={prefs.zoom}
                onChange={(zoom) => prefs.set({ zoom })}
                options={ZOOMS.map((pct, value) => ({ value, label: t(`settings.textSizeName.${value}`, { pct }) }))}
                testId="settings-zoom"
              />
            </div>
            <div>
              <p className="mb-1 text-sm">{t('settings.palette')}</p>
              <Segment
                label={t('settings.palette')}
                value={prefs.palette}
                onChange={(palette) => prefs.set({ palette })}
                options={(['default', 'cb'] as const).map((value) => ({ value, label: t(`settings.paletteName.${value}`) }))}
                testId="settings-palette"
              />
              <div className="mt-2 flex items-center gap-2" aria-hidden="true">
                {[3, 7, 11, 15, 19].map((v) => (
                  <AttrBadge key={v} value={v} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <ListCard>
          <ListRow title={t('settings.guide')} subtitle={t('settings.guideHint')} onClick={() => prefs.set({ guideSeen: false })} trailing={prefs.guideSeen ? undefined : t('settings.guideOn')} testId="settings-guide" />
        </ListCard>

        <NamePackBox />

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
            <p className="mt-1 text-muted">{t('app.versionBuild', { version: __APP_VERSION__, build: __APP_BUILD__ })}</p>
          </div>
        </section>
      </div>
    </Screen>
  );
}
