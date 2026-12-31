import { useEffect, useRef, useState } from 'react';
import { wait, waitUntil } from '../../../../shared/lib/draw';
import { playSound } from '../../../../shared/lib/sounds';
import type { Start } from '../messages';

const SECOND = 1000;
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
        const begins = start.at + i * start.every;
        for (let n = start.count; n > 0; n--) {
          await waitUntil(begins + (start.count - n) * SECOND, signal);
          setCount(n);
          if (n <= 3) playSound('tick'); // Only the last three, however long the timer.
        }
        await waitUntil(begins + start.count * SECOND, signal);
        setCount(0);
        playSound('shutter');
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
