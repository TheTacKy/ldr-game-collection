import { useEffect, useState } from 'react';
import { rememberHowTo, seenHowTo, stepHowTo, type HowTo, type Lobby } from './howTo';

/** Whether the popup that explains the lobby is open. It opens by itself until it has been closed once. */
export function useHowTo(lobby: Lobby) {
  const [state, setState] = useState<HowTo>(() => (seenHowTo() ? 'closed' : 'due'));
  const now = stepHowTo(state, lobby);
  if (now !== state) setState(now);
  useEffect(() => {
    if (now === 'closed') rememberHowTo();
  }, [now]);
  return { open: now === 'open', show: () => setState('open'), close: () => setState('closed') };
}
