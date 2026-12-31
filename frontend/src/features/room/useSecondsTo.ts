import { useEffect, useState } from 'react';

/** Time until the displayed ceiling changes to the next whole second. */
export function untilSecond(remaining: number) {
  return remaining <= 0 ? 0 : remaining % 1000 || 1000;
}

/** Whole seconds until `at`, on this device's clock. */
export function useSecondsTo(at: number | null) {
  const [seen, setSeen] = useState(() => ({ at, now: Date.now() }));
  // What was last seen says nothing about a new `at`, which may come long after.
  const now = seen.at === at ? seen.now : Date.now();
  useEffect(() => {
    if (at === null) return;
    let timer = 0;
    const tick = () => {
      const now = Date.now();
      setSeen({ at, now });
      if (now < at) timer = window.setTimeout(tick, untilSecond(at - now));
    };
    tick();
    return () => clearTimeout(timer);
  }, [at]);
  return at === null ? 0 : Math.max(1, Math.ceil((at - now) / 1000));
}
