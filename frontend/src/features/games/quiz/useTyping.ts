import { useEffect, useState } from 'react';
import type { SharedRoom } from '../../room/useRoom';

/** How long after the last sign of it they still count as typing. */
const LINGER = 3000;

/** Whether the other person is typing an answer to this question. It starts afresh once they've answered. */
export function useTyping(listen: SharedRoom['listen'], turn: number, answered: boolean) {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    let timer = 0;
    const stop = listen((message) => {
      if (message.type !== 'typing' || message.turn !== turn) return;
      setTyping(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTyping(false), LINGER);
    });
    return () => {
      stop();
      window.clearTimeout(timer);
      setTyping(false);
    };
  }, [listen, turn, answered]);
  return typing;
}
