import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../i18n/format';
import type { SpeedInfo } from '../../worker/protocol';
import { useGame } from '../store';
import { LANGUAGES, usePrefs, ZOOMS } from '../store/prefs';
import { AttrBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { NamePackBox } from '../ui/NamePackBox';
import { ListCard, ListRow } from '../ui/ListRow';
import { Screen } from '../ui/Screen';
import { Segment } from '../ui/Tabs';

/** Ansiklopedi içeriğinin lisansı atıf ister: uygulamada kaynak ve lisans yalnız bu sayfada yazar. Bağlantılar arayüz dilindedir. */
const licenceUrl = (lang: string) => `https://creativecommons.org/licenses/by-sa/4.0/deed.${lang}`;
const wikiUrl = (lang: string) => `https://${lang}.wikipedia.org/`;

type Persistence = 'on' | 'off' | 'unknown';

export function Settings() {
  const { t, i18n } = useTranslation();
  const prefs = usePrefs((p) => p);
  const webLang = i18n.language.startsWith('en') ? 'en' : 'tr';
  const [persistence, setPersistence] = useState<Persistence>('unknown');
  const [used, setUsed] = useState<number | null>(null);
  const speedInfo = useGame((s) => s.speedInfo);
  const [speed, setSpeed] = useState<SpeedInfo | null>(null);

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

  useEffect(() => {
    let alive = true;
    void speedInfo().then((info) => {
      if (alive) setSpeed(info);
    });
    return () => {
      alive = false;
    };
  }, [speedInfo]);

  const seconds = (ms: number) => t('settings.speedSeconds', { value: (ms / 1000).toLocaleString(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });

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

        <section data-testid="settings-speed">
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.speed')}</h2>
          <div className="rounded-xl border border-line bg-surface p-3 text-sm">
            <p>{speed === null || speed.weekMs === null ? t('settings.speedNone') : t('settings.speedWeek', { time: seconds(speed.weekMs) })}</p>
            {speed !== null && speed.worstMs !== null && <p className="mt-1 text-muted">{t('settings.speedWorst', { time: seconds(speed.worstMs) })}</p>}
            {speed !== null && speed.saveMs !== null && <p className="mt-1 text-muted">{t('settings.speedSave', { time: seconds(speed.saveMs) })}</p>}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.about')}</h2>
          <div className="rounded-xl border border-line bg-surface p-3 text-sm">
            <p>{t('settings.aboutText')}</p>
            <p className="mt-1 text-muted">{t('app.versionBuild', { version: __APP_VERSION__, build: __APP_BUILD__ })}</p>
          </div>
        </section>

        <section data-testid="settings-data">
          <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.data.title')}</h2>
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-sm">
            <p>{t('settings.data.text')}</p>
            <p className="text-muted">{t('settings.data.licence')}</p>
            <a className="flex min-h-11 items-center underline" href={licenceUrl(webLang)} target="_blank" rel="noreferrer" data-testid="settings-licence-link">
              {t('settings.data.link')}
            </a>
            <a className="flex min-h-11 items-center underline" href={wikiUrl(webLang)} target="_blank" rel="noreferrer" data-testid="settings-wiki-link">
              {t('settings.data.wiki')}
            </a>
          </div>
        </section>
      </div>
    </Screen>
  );
}
