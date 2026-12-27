import { flushSync } from 'react-dom';

export type Direction = 'down' | 'up';
let latest = 0,
  moving = false;
const onSettle = new Set<() => void>();

export const isSliding = () => moving;
export function whenSettled(callback: () => void) {
  onSettle.add(callback);
  return () => {
    onSettle.delete(callback);
  };
}

/** Moves the whole view down (or back up) to the next part, as one continuous page. */
export function slide(direction: Direction, update: () => void) {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return update();
  const root = document.documentElement,
    mine = ++latest;
  root.dataset.slide = direction;
  moving = true;
  const move = document.startViewTransition(() => flushSync(update));
  // A newer slide cuts this one short, which is fine.
  move.ready.catch(() => undefined);
  move.finished
    .catch(() => undefined)
    .then(() => {
      if (latest !== mine) return;
      delete root.dataset.slide;
      moving = false;
      onSettle.forEach((callback) => callback());
    });
}
