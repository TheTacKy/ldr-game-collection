import { useEffect, useRef } from 'react';
import { keyTaken } from '../../../shared/lib/keys';

type Press = Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;
/** A second press this soon was probably meant for the prompt before. */
const TOO_SOON = 1000;

export const countsAsGot = (e: Press, waited: number, taken: boolean) =>
  e.key === ' ' && !(e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || taken) && waited >= TOO_SOON;

/** The biggest key, for somebody standing up. It's left alone while what has the focus uses it. */
export function useSpaceBar(on: boolean, turn: number | undefined, press: () => void) {
  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  useEffect(() => {
    if (!on) return;
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (!countsAsGot(e, performance.now() - since, keyTaken(e.key, e.target))) return;
      e.preventDefault();
      latest.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [on, turn]);
}
