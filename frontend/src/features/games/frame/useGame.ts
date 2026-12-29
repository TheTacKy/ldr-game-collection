import { useEffect, useState } from 'react';
import type { SharedRoom } from '../../room/useRoom';

/** The game as the server last described it to us. Null until it has. */
export function useGame<State>({ listen, refresh, connection }: SharedRoom): State | null {
  const [state, setState] = useState<State | null>(null);
  useEffect(
    () =>
      listen((message) => {
        if (message.type === 'state') setState(message as unknown as State);
      }),
    [listen],
  );
  // After a lost connection too, as things may have moved on.
  useEffect(() => refresh(), [refresh, connection]);
  return state;
}
