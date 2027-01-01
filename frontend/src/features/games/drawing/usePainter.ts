import { useCallback, useEffect, useRef } from 'react';
import { Painter } from './painter';

/** A painter for as long as this is on the page. It lets go at once, as its pages are large. */
export function usePainter() {
  const painter = useRef<Painter | null>(null);
  useEffect(
    () => () => {
      painter.current?.letGo();
      painter.current = null;
    },
    [],
  );
  return useCallback(() => (painter.current ??= new Painter()), []);
}
