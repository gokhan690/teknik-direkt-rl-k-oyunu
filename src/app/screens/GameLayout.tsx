import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router-dom';
import { useGame } from '../store';
import { ContinueBar } from '../ui/ContinueBar';
import { ClubIcon, HomeIcon, SquadIcon, TransferIcon, TrophyIcon } from '../ui/icons';
import { TabBar, type TabItem } from '../ui/TabBar';

/**
 * Oyun içi kabuk: başlık · içerik · sabit "Devam et" şeridi · alt sekme çubuğu.
 * Alttaki iki şerit her sekmede aynı yerde kalır; yalnızca ortadaki içerik değişir.
 */
export function GameLayout() {
  const { t } = useTranslation();
  const shell = useGame((s) => s.shell);
  const autosave = useGame((s) => s.autosave);

  // Telefon uygulamayı arka planda sessizce kapatabilir: gizlenirken otomatik kayıt al.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void autosave();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [autosave]);

  if (!shell) return <Navigate to="/" replace />;

  const tabs: TabItem[] = [
    { to: '/game/home', label: t('tabs.home'), icon: <HomeIcon />, badge: shell.unread },
    { to: '/game/squad', label: t('tabs.squad'), icon: <SquadIcon /> },
    { to: '/game/competition', label: t('tabs.competition'), icon: <TrophyIcon /> },
    { to: '/game/transfers', label: t('tabs.transfers'), icon: <TransferIcon /> },
    { to: '/game/club', label: t('tabs.club'), icon: <ClubIcon /> },
  ];

  return (
    <div className="flex h-full flex-col">
      <header className="flex min-h-12 shrink-0 items-center border-b border-line bg-surface px-4 pt-[env(safe-area-inset-top)]">
        <p className="truncate font-semibold" data-testid="manager">
          {shell.managerName}
        </p>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <ContinueBar />
      <TabBar items={tabs} label={t('app.name')} />
    </div>
  );
}
