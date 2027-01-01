import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

/** What's above and below the strip while drawing. The same as in result.css. */
const AROUND = 96;
/** Narrower than this, a strip is too small to draw on, so it's shown larger and a part at a time. */
const COMFORTABLE = 380;

const watch = (changed: () => void) => {
  addEventListener('resize', changed);
  return () => removeEventListener('resize', changed);
};
/** Whether a whole strip of this shape would be too narrow to draw on. */
export const useIsTall = (ratio: number) =>
  useSyncExternalStore(watch, () => (innerHeight - AROUND) * ratio < COMFORTABLE);

/** How much of the sheet's height its window shows. */
export function useShare(frame: RefObject<HTMLElement | null>, sheet: RefObject<HTMLElement | null>) {
  const [share, setShare] = useState(1);
  useEffect(() => {
    const measure = () => {
      const [part, whole] = [frame.current?.clientHeight, sheet.current?.clientHeight];
      if (part && whole) setShare(Math.min(1, part / whole));
    };
    const size = new ResizeObserver(measure);
    for (const { current } of [frame, sheet]) if (current) size.observe(current);
    return () => size.disconnect();
  }, [frame, sheet]);
  return share;
}
