import { useEffect, useRef, type RefObject } from 'react';
import { useLatest } from '../../../../shared/lib/useLatest';
import type { Start } from '../messages';
import { recordClip } from './clip';

/** Films a set of photos if that was chosen. Returns what stops it, after which there is no clip. */
export function film(
  start: Pick<Start, 'at' | 'every' | 'count' | 'clip'>,
  canvas: HTMLCanvasElement,
  photos: number,
  onClip: (clip: Blob) => void,
) {
  const run = new AbortController();
  if (start.clip)
    void recordClip(canvas, start, photos, run.signal).then((clip) => {
      if (clip) onClip(clip);
    });
  return () => run.abort();
}

/** Films the photos as they're taken. Nobody waits for the clip, and it may never come. */
export function useClip(
  start: Start,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  photos: number,
  lost: boolean,
  onClip: (clip: Blob) => void,
) {
  const latest = useLatest(onClip);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    stop.current = film(start, canvasRef.current, photos, (clip) => latest.current(clip));
    return () => stop.current?.();
  }, [start, canvasRef, photos, latest]);
  // The other one may have stopped the photos, and then their sign is gone.
  useEffect(() => {
    if (lost) stop.current?.();
  }, [lost]);
}
