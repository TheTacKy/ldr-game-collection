import { flushSync } from 'react-dom';

let latest = 0;

/** Moves the whole view down (or back up) to the next part, as one continuous page. */
export function slide(direction: 'down' | 'up', update: () => void) {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return update();
  const root = document.documentElement, mine = ++latest;
  root.dataset.slide = direction;
  const move = document.startViewTransition(() => flushSync(update));
  // A newer slide cuts this one short, which is fine.
  move.ready.catch(() => undefined);
  move.finished.catch(() => undefined).then(() => { if (latest === mine) delete root.dataset.slide; });
}
