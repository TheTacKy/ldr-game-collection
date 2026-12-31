import '@fontsource-variable/schibsted-grotesk/wght.css';
import './index.css';
import { lazy, StrictMode, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useAccount } from '../features/account/useAccount';
import type { AccountStep } from '../features/account/AccountDialog';
import { GameBoundary } from '../features/games/GameBoundary';
import { Home } from '../features/home/Home';
import { NEW_ROOM } from '../shared/lib/routes';
import { Connecting } from '../shared/ui/Connecting';

const FullApp = lazy(() => import('./App').then(({ App }) => ({ default: App })));

/** The home page can paint without downloading the room, camera, and games. */
function HomeFirst() {
  const account = useAccount();
  const [intent, setIntent] = useState<{ dialog: AccountStep | null } | null>(null);
  const home = (
    <Home
      username={account.account?.username}
      onAccount={account.available ? () => setIntent({ dialog: account.account ? 'mine' : 'up' }) : undefined}
      onStart={() => {
        if (account.available && !account.account) return setIntent({ dialog: 'choose' });
        history.pushState(null, '', NEW_ROOM);
        setIntent({ dialog: null });
      }}
    />
  );
  if (!intent) return home;
  return (
    <Suspense fallback={home}>
      <FullApp initialDialog={intent.dialog} initialAccount={account} />
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameBoundary what="The page">
      {location.pathname === '/' ? (
        <HomeFirst />
      ) : (
        <Suspense fallback={<Connecting />}>
          <FullApp />
        </Suspense>
      )}
    </GameBoundary>
  </StrictMode>,
);
