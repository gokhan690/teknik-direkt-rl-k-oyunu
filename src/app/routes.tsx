import { createHashRouter, Navigate, Outlet } from 'react-router-dom';
import { Club } from './screens/Club';
import { ClubInfo } from './screens/ClubInfo';
import { Compare } from './screens/Compare';
import { Competition } from './screens/Competition';
import { Editor } from './screens/Editor';
import { Director } from './screens/Director';
import { Expiring } from './screens/Expiring';
import { GameLayout } from './screens/GameLayout';
import { Home } from './screens/Home';
import { Inbox } from './screens/Inbox';
import { Staff } from './screens/Staff';
import { Press } from './screens/Press';
import { MainMenu } from './screens/MainMenu';
import { Match } from './screens/Match';
import { National } from './screens/National';
import { NewGame } from './screens/NewGame';
import { Player } from './screens/Player';
import { Records } from './screens/Records';
import { Report } from './screens/Report';
import { Saves } from './screens/Saves';
import { Season } from './screens/Season';
import { Settings } from './screens/Settings';
import { Squad } from './screens/Squad';
import { Transfers } from './screens/Transfers';
import { ErrorBanner } from './ui/ErrorBanner';
import { NoticeBanner } from './ui/NoticeBanner';

function Root() {
  return (
    <div className="relative h-full overflow-hidden bg-bg">
      <ErrorBanner />
      <NoticeBanner />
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
      { path: '/editor', element: <Editor /> },
      {
        path: '/game',
        element: <GameLayout />,
        children: [
          { index: true, element: <Navigate to="/game/home" replace /> },
          { path: 'home', element: <Home /> },
          { path: 'inbox', element: <Inbox /> },
          { path: 'press', element: <Press /> },
          { path: 'staff', element: <Staff /> },
          { path: 'director', element: <Director /> },
          { path: 'records', element: <Records /> },
          { path: 'national', element: <National /> },
          { path: 'squad', element: <Squad /> },
          { path: 'expiring', element: <Expiring /> },
          { path: 'player/:id', element: <Player /> },
          { path: 'compare/:id', element: <Compare /> },
          { path: 'competition', element: <Competition /> },
          { path: 'transfers', element: <Transfers /> },
          { path: 'club', element: <Club /> },
          { path: 'club/:id', element: <ClubInfo /> },
          { path: 'match', element: <Match /> },
          { path: 'report', element: <Report /> },
          { path: 'season', element: <Season /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
