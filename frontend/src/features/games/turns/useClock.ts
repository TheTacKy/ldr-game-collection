import type { SharedRoom } from '../../room/useRoom';
import { useSecondsTo } from '../../room/useSecondsTo';

/** Seconds as “1:05”. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** What's left on the server's clock, whether it's running or stopped. */
export function useClock({ toLocal }: SharedRoom, { endsAt, left }: { endsAt: number | null; left: number }) {
  const running = useSecondsTo(endsAt === null ? null : toLocal(endsAt));
  return endsAt === null ? Math.ceil(left / 1000) : running;
}
