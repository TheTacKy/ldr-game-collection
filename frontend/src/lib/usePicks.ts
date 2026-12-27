import { useCallback, useRef, useState } from 'react';

/**
 * Everybody picks together, and ends up with the same strip. Our own picks show
 * at once; the server then decides the order when two people pick together.
 */
export function usePicks() {
  const [picks, setPicks] = useState<number[]>([]);
  /** How many of our picks the server hasn't sent back yet. Until it has, anything older is out of date. */
  const waiting = useRef(0);

  const forgetWaiting = useCallback(() => {
    waiting.current = 0;
  }, []);
  const clearPicks = useCallback(() => {
    waiting.current = 0;
    setPicks([]);
  }, []);
  /** `sent` is whether the server will send this back. */
  const showMine = (next: number[], sent: boolean) => {
    setPicks(next);
    if (sent) waiting.current++;
  };
  /** Returns whether these are the newest picks. */
  const receive = (next: number[], isMine: boolean) => {
    if (isMine) waiting.current = Math.max(0, waiting.current - 1);
    if (waiting.current) return false;
    setPicks(next);
    return true;
  };
  return { picks, showMine, receive, clearPicks, forgetWaiting };
}
