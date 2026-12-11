import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../i18n/format';
import { useGame } from '../store';
import { Button } from '../ui/Button';

export function MainMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const slots = useGame((s) => s.slots);
  const busy = useGame((s) => s.busy);
  const refreshSlots = useGame((s) => s.refreshSlots);
  const loadGame = useGame((s) => s.loadGame);

  useEffect(() => {
    void refreshSlots();
  }, [refreshSlots]);

  const latest = slots[0];

  const onContinue = async () => {
    if (latest && (await loadGame(latest.id))) navigate('/game');
  };

  return (
    <div className="flex h-full flex-col px-5 pt-[env(safe-area-inset-top)] pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <img src="./icon.svg" alt="" width={96} height={96} className="mb-5 rounded-3xl" />
        <h1 className="text-3xl font-bold tracking-tight">{t('app.name')}</h1>
        <p className="mt-1 text-muted">{t('app.tagline')}</p>
      </div>

      <div className="flex flex-col gap-3">
        {latest && (
          <Button variant="primary" block disabled={busy} onClick={() => void onContinue()} className="h-14 flex-col gap-0" data-testid="menu-continue">
            <span>{t('menu.continue')}</span>
            <span className="text-xs font-normal opacity-80">
              {t('menu.continueHint', { name: latest.managerName, date: formatDate(t, latest.date) })}
            </span>
          </Button>
        )}
        <Button variant={latest ? 'secondary' : 'primary'} block className="h-12" onClick={() => navigate('/new')} data-testid="menu-new">
          {t('menu.newGame')}
        </Button>
        <Button block className="h-12" onClick={() => navigate('/saves')} data-testid="menu-saves">
          {t('menu.saves')}
        </Button>
        <Button block className="h-12" onClick={() => navigate('/editor')} data-testid="menu-editor">
          {t('menu.editor')}
        </Button>
        <Button block className="h-12" onClick={() => navigate('/settings')} data-testid="menu-settings">
          {t('menu.settings')}
        </Button>
        <p className="pt-1 text-center text-xs text-muted" data-testid="app-version">{t('app.versionBuild', { version: __APP_VERSION__, build: __APP_BUILD__ })}</p>
      </div>
    </div>
  );
}
