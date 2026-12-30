import { useEffect, useState } from 'react';

/** Longer than the limbs take to come to rest, see avatar.css. */
const SETTLE_MS = 320;

/** The class for the legs. They swing on for a moment after the last step, smaller and smaller, instead of snapping. */
export function useStride(walking: boolean): string {
  const [moving, setMoving] = useState(walking);
  useEffect(() => {
    if (walking) return setMoving(true);
    const timer = setTimeout(() => setMoving(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [walking]);
  return walking ? 'is-moving is-walking' : moving ? 'is-moving' : '';
}
