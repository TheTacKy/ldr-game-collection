import { useEffect, type RefObject } from 'react';
import { useLatest } from '../../../../shared/lib/useLatest';
import type { Start } from '../messages';
import { recordClip } from './clip';

/** Films a whole set of photos, but not a single one taken again. Nobody waits for it, and it may never come. */
export function useClip(
  start: Start,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  photos: number,
  onClip: (clip: Blob) => void,
) {
  const latest = useLatest(onClip);
  useEffect(() => {
    if (start.only !== null || !canvasRef.current) return;
    const run = new AbortController();
    void recordClip(canvasRef.current, start, photos, run.signal).then((clip) => {
      if (clip) latest.current(clip);
    });
    return () => run.abort();
  }, [start, canvasRef, photos, latest]);
}
