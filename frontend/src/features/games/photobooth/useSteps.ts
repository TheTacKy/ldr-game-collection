import type { Direction } from '../../../shared/lib/slide';
import { useScrollSteps } from '../../../shared/lib/useScrollSteps';

export type Screen = 'layout' | 'lobby' | 'shoot' | 'pick' | 'result';

interface Options {
  screen: Screen | null;
  /** Guests, and people whose room has ended, can't go back to the layout. */
  canGoBack: boolean;
  go: (direction: Direction, to: Screen) => void;
  /** Whether every slot on the strip is filled. */
  picked: boolean;
}

/**
 * Where scrolling, and the Back up and Scroll down buttons, lead from each page. Photos only ever start with Ready.
 */
export function useSteps({ screen, canGoBack, go, picked }: Options) {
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
  const up = screen && (canGoBack || screen === 'result') ? ups[screen] : undefined;
  const down = () => {
    if (screen) downs[screen]?.();
  };
  useScrollSteps((direction) => {
    // While drawing on the strip, the wheel is for the brush and a swipe is a line.
    if (document.querySelector('dialog[open], .doodles-page')) return;
    (direction === 'up' ? up : down)?.();
  });
  return { up, down };
}
