import type { Direction } from '../../../shared/lib/slide';
import { useScrollSteps } from '../../../shared/lib/useScrollSteps';

export type Screen = 'home' | 'create' | 'arrive' | 'enter' | 'layout' | 'lobby' | 'shoot' | 'pick' | 'result';

interface Options {
  screen: Screen;
  /** Guests, and people whose room has ended, can't go back to the layout. */
  canGoBack: boolean;
  paused: boolean;
  go: (direction: Direction, to: Screen) => void;
  /** Whether every slot on the strip is filled. */
  picked: boolean;
}

/**
 * Where scrolling, and the Back up and Scroll down buttons, lead from each page
 * of the photobooth. Photos only ever start with Ready.
 */
export function useSteps({ screen, canGoBack, paused, go, picked }: Options) {
  const ups: Partial<Record<Screen, () => void>> = {
    lobby: () => go('up', 'layout'),
    result: () => go('up', 'pick'),
  };
  const downs: Partial<Record<Screen, () => void>> = {
    layout: () => go('down', 'lobby'),
    pick: () => {
      if (picked) go('down', 'result');
    },
  };
  const up = canGoBack || screen === 'result' ? ups[screen] : undefined;
  const down = () => downs[screen]?.();
  useScrollSteps((direction) => {
    if (!paused) (direction === 'up' ? up : down)?.();
  });
  return { up, down };
}
