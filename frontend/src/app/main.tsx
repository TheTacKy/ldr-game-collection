import '@fontsource-variable/schibsted-grotesk/wght.css';
import './index.css';
import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useAccount } from '../features/account/useAccount';
import type { AccountStep } from '../features/account/AccountDialog';
import { GameBoundary } from '../features/games/GameBoundary';
import { Home } from '../features/home/Home';
import { GoHome } from '../shared/ui/Logo';
import { Connecting } from '../shared/ui/Connecting';

const loadApp = () => import('./App');
const FullApp = lazy(() => loadApp().then(({ App }) => ({ default: App })));

/** The home page can paint without downloading the room, camera, and games. */
function HomeFirst() {
  const account = useAccount();
  const [intent, setIntent] = useState<{ dialog?: AccountStep } | null>(null);
  // Once this page is up, so that the first click doesn't have to wait.
  useEffect(() => void loadApp().catch(() => undefined), []);
  const home = (
    <Home
      username={account.account?.username}
      onAccount={account.available ? (dialog) => setIntent({ dialog }) : undefined}
      onStart={() => setIntent({})}
    />
  );
  const here = <GoHome value={() => scrollTo(0, 0)}>{home}</GoHome>;
  if (!intent) return here;
  return (
    <Suspense fallback={here}>
      <FullApp initialDialog={intent.dialog} starting={!intent.dialog} initialAccount={account} />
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
