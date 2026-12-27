import { useCallback, useEffect, useRef, useState } from 'react';
import { Cutout } from './cutout';

/** Gets the cut-out ready as soon as the camera is on, so choosing a background is instant. */
export function useCutout(on: boolean) {
  const ref = useRef<Cutout | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const fail = useCallback(() => setState('failed'), []);
  useEffect(() => {
    if (!on) return;
    let cutout: Cutout;
    try {
      cutout = new Cutout();
    } catch {
      return fail();
    }
    ref.current = cutout;
    setState('loading');
    const isCurrent = () => ref.current === cutout;
    cutout.load().then(
      () => isCurrent() && setState('ready'),
      () => isCurrent() && fail(),
    );
    return () => {
      if (isCurrent()) ref.current = null;
      cutout.close();
    };
  }, [on, fail]);
  return { ref, state, fail };
}
export type CutoutHandle = ReturnType<typeof useCutout>;
