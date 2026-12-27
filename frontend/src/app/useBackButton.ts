import { useEffect } from 'react';
import { useLatest } from '../shared/lib/useLatest';

/**
 * The browser's Back button leaves the booth instead of the site. While `stay`
 * holds an address there is something to lose, so it asks first.
 */
export function useBackButton(stay: string | null, onAsk: () => void, onLeave: () => void) {
  const latest = useLatest({ stay, onAsk, onLeave });
  useEffect(() => {
    const onPop = () => {
      const { stay, onAsk, onLeave } = latest.current;
      if (stay === null) return onLeave();
      history.pushState(null, '', stay);
      onAsk();
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [latest]);
}
