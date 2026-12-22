import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { formatMoney } from '../i18n/format';
import { useGame } from '../store';
import { usePrefs } from '../store/prefs';
import { ClubBadge } from '../ui/badges';
import { clubTheme } from '../ui/clubTheme';
import { ContinueBar } from '../ui/ContinueBar';
import { ClubIcon, HomeIcon, SquadIcon, TransferIcon, TrophyIcon } from '../ui/icons';
import { TabBar, type TabItem } from '../ui/TabBar';

/**
 * Kulübün renkleri oyun açıkken `#root`a yazılır (alt sayfalar da oradadır); oyundan çıkınca ya da kulüp değişince geri alınır.
 * Renk körü paletinde vurgu ve düğme paletin kendi rengidir, yalnız üst şerit kulübün rengini taşır.
 */
function useClubTheme(colors: readonly [string, string] | undefined): void {
  const palette = usePrefs((s) => s.palette);
  const [first, second] = colors ?? [];
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root || !first || !second) return;
    const theme = clubTheme([first, second]);
    const vars: Record<string, string> = { '--color-band': theme.band, '--color-on-band': theme.onBand };
    if (palette !== 'cb') {
      Object.assign(vars, {
        '--color-accent': theme.accent, '--color-accent-strong': theme.accentStrong, '--color-on-accent': theme.onAccent,
        '--color-cta': theme.cta, '--color-cta-strong': theme.ctaStrong, '--color-on-cta': theme.onCta,
      });
    }
    for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
    return () => {
      for (const key of Object.keys(vars)) root.style.removeProperty(key);
    };
  }, [first, second, palette]);
}

/**
 * Oyun içi kabuk: başlık · içerik · sabit "Devam et" şeridi · alt sekme çubuğu.
 * Alttaki iki şerit her sekmede aynı yerde kalır; yalnızca ortadaki içerik değişir.
 */
export function GameLayout() {
  const { t } = useTranslation();
  const shell = useGame((s) => s.shell);
  const autosave = useGame((s) => s.autosave);
  useClubTheme(shell?.club.colors);

  // Telefon uygulamayı arka planda sessizce kapatabilir: gizlenirken otomatik kayıt al.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void autosave();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [autosave]);

  // Ekran değişince içerik en baştan başlar; aynı ekranın sekmeleri arasında konum korunur.
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  if (!shell) return <Navigate to="/" replace />;
  // Canlı maçta üst başlık gizlenir: yer sahaya ve anlatıma kalır (alt şeritler yerinde durur).
  const inMatch = shell.live && pathname === '/game/match';

  const tabs: TabItem[] = [
    { to: '/game/home', label: t('tabs.home'), icon: <HomeIcon />, badge: shell.decisions },
    { to: '/game/squad', label: t('tabs.squad'), icon: <SquadIcon /> },
    { to: '/game/competition', label: t('tabs.competition'), icon: <TrophyIcon /> },
    { to: '/game/transfers', label: t('tabs.transfers'), icon: <TransferIcon /> },
    { to: '/game/club', label: t('tabs.club'), icon: <ClubIcon /> },
  ];

  return (
    <div className="flex h-full flex-col">
      {inMatch ? (
        <div className="shrink-0 bg-band pt-[env(safe-area-inset-top)]" />
      ) : (
        <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-line bg-band px-3 text-on-band pt-[env(safe-area-inset-top)]">
          <ClubBadge club={shell.club} size={30} ring />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] leading-tight font-semibold" data-testid="club-name">
              {shell.club.name}
            </p>
            <p className="truncate text-[12px] leading-tight text-on-band/80" data-testid="manager">
              {shell.managerName}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className={`text-[13px] leading-tight font-semibold tabular-nums ${shell.balance < 0 ? 'rounded bg-bg px-1.5 text-danger' : ''}`} data-testid="balance">
              {formatMoney(t, shell.balance)}
            </p>
            <p className={`text-[11px] leading-tight ${shell.window > 0 ? 'font-semibold' : 'text-on-band/80'}`}>{t(`window.${shell.window}`)}</p>
          </div>
        </header>
      )}
      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto" id="game-main">
        <Outlet />
      </main>
      <ContinueBar />
      <TabBar items={tabs} label={t('app.name')} />
    </div>
  );
}
