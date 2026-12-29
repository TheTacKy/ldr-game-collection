import { useEffect, useState } from 'react';
import { timeLeft } from './lost';
import type { SharedRoom } from './useRoom';

/** Says so when either connection drops, in the space and in every game. */
export function LostBanner({ shared: { news, me, lost, toLocal } }: { shared: SharedRoom }) {
  // Somebody who has never connected is still on their way in, not lost.
  const away = news?.people.find((p) => p.id !== me && p.awayUntil !== null && p.session > 0);
  const [now, setNow] = useState(() => Date.now());
  const waiting = !!away && !lost;
  useEffect(() => {
    if (!waiting) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [waiting]);
  return (
    <div className="lost" role="status">
      {lost ? (
        <p>Reconnecting…</p>
      ) : (
        away && (
          <p>
            {away.name} lost connection. {/* Read aloud once, not every second. */}
            <span aria-hidden="true">Waiting {timeLeft(toLocal(away.awayUntil!), now)}</span>
          </p>
        )
      )}
    </div>
  );
}
