import { useCallback, useEffect, useRef, useState } from 'react';
import { perfSpan } from '../../../../../shared/lib/perf';
import { Cutout } from './cutout';

/** Gets the cut-out ready as soon as the camera is on, so choosing a background is instant. */
export function useCutout(on: boolean) {
  const ref = useRef<Cutout | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const fail = useCallback(() => setState('failed'), []);
  useEffect(() => {
    if (!on) return;
    let live = true;
    let cutout: Cutout | null = null;
    const done = perfSpan('cutout.worker_startup');
    setState('loading');
    // React's development effect replay can cancel this mount before it starts a costly worker.
    queueMicrotask(() => {
      if (!live) return;
      try {
        cutout = new Cutout();
        ref.current = cutout;
        cutout.load().then(
          () => {
            done('ready');
            if (live) setState('ready');
          },
          () => {
            done('failed');
            if (live) fail();
          },
        );
      } catch {
        done('failed');
        fail();
      }
    });
    return () => {
      live = false;
      done('cancelled');
      if (ref.current === cutout) ref.current = null;
      cutout?.close();
    };
  }, [on, fail]);
  return { ref, state, fail };
}
export type CutoutHandle = ReturnType<typeof useCutout>;
