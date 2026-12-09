import { createHashRouter, Navigate, Outlet } from 'react-router-dom';
import { Club } from './screens/Club';
import { GameLayout } from './screens/GameLayout';
import { Home } from './screens/Home';
import { MainMenu } from './screens/MainMenu';
import { NewGame } from './screens/NewGame';
import { Placeholder } from './screens/Placeholder';
import { Saves } from './screens/Saves';
import { Settings } from './screens/Settings';
import { ErrorBanner } from './ui/ErrorBanner';

function Root() {
  return (
    <div className="relative h-full overflow-hidden bg-bg">
      <ErrorBanner />
      <Outlet />
    </div>
  );
}

/** Hash tabanlı yönlendirme: PWA'da, alt dizinde ve Capacitor içinde sunucu ayarı gerektirmez. */
export const router = createHashRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <MainMenu /> },
      { path: '/new', element: <NewGame /> },
      { path: '/saves', element: <Saves /> },
      { path: '/settings', element: <Settings /> },
      {
        path: '/game',
        element: <GameLayout />,
        children: [
          { index: true, element: <Navigate to="/game/home" replace /> },
          { path: 'home', element: <Home /> },
          { path: 'squad', element: <Placeholder section="squad" /> },
          { path: 'competition', element: <Placeholder section="competition" /> },
          { path: 'transfers', element: <Placeholder section="transfers" /> },
          { path: 'club', element: <Club /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
