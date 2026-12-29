import { useEffect, useRef, useState } from 'react';
import { wait, waitUntil } from '../../../../shared/lib/draw';
import type { Start } from '../../../room/room';

const COUNT_FROM = 3;
const SECOND = 1000;
/** From one photo to the next: the countdown, then a moment to see the flash. */
const PERIOD = COUNT_FROM * SECOND + 1200;
const FLASH_MS = 700;

interface Shoot {
  photos: number;
  /** Takes photo number `index` and returns the finished picture, which may take a while. */
  take: (index: number, signal: AbortSignal) => Promise<{ finished: Promise<Blob>; thumbnail: string }>;
  onDone: (photos: Blob[]) => void;
  onFail: () => void;
}

/** Runs one set of photos against the clock, so every device in the room fires together. */
export function useShoot(start: Start, shoot: Shoot) {
  const shootRef = useRef(shoot);
  shootRef.current = shoot;
  const [count, setCount] = useState<number | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    const run = new AbortController(),
      { signal } = run;
    setShots([]);
    setCount(null);
    setFinishing(false);
    (async () => {
      const finished: Promise<Blob>[] = [];
      for (let i = 0; i < shootRef.current.photos; i++) {
        const begins = start.at + i * PERIOD;
        for (let n = COUNT_FROM; n > 0; n--) {
          await waitUntil(begins + (COUNT_FROM - n) * SECOND, signal);
          setCount(n);
        }
        await waitUntil(begins + COUNT_FROM * SECOND, signal);
        setCount(0);
        const shot = await shootRef.current.take(i, signal);
        shot.finished.catch(() => undefined); // Dealt with below, once they're all in.
        finished.push(shot.finished);
        setShots((now) => [...now, shot.thumbnail]);
      }
      await wait(FLASH_MS, signal);
      setFinishing(true);
      const photos = await Promise.all(finished);
      signal.throwIfAborted();
      shootRef.current.onDone(photos);
    })().catch(() => {
      if (!signal.aborted) shootRef.current.onFail();
    });
    return () => run.abort();
  }, [start]);

  return { count, shots, finishing };
}
