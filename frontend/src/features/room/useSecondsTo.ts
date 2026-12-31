import { useEffect, useState } from 'react';

/** Time until the displayed ceiling changes to the next whole second. */
export function untilSecond(remaining: number) {
  return remaining <= 0 ? 0 : remaining % 1000 || 1000;
}

/** Whole seconds until `at`, on this device's clock. */
export function useSecondsTo(at: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (at === null) return;
    let timer = 0;
    const tick = () => {
      const now = Date.now();
      setNow(now);
      if (now < at) timer = window.setTimeout(tick, untilSecond(at - now));
    };
    tick();
    return () => clearTimeout(timer);
  }, [at]);
  return at === null ? 0 : Math.max(1, Math.ceil((at - now) / 1000));
}
