import { ROOM_FORM } from '../features/room/create/CreateRoom';
import type { Direction } from '../shared/lib/slide';
import { useScrollSteps } from '../shared/lib/useScrollSteps';

export type Screen = 'home' | 'create' | 'layout' | 'lobby' | 'shoot' | 'pick' | 'result';

interface Options {
  screen: Screen;
  /** Guests, and people whose room has ended, can't go back to its details. */
  canGoBack: boolean;
  paused: boolean;
  go: (direction: Direction, to: Screen) => void;
  openBooth: () => void;
  /** Leaves the booth for good, or null while there is a room to come back to. */
  closeBooth: (() => void) | null;
  /** Whether every slot on the strip is filled. */
  picked: boolean;
}

/**
 * Where scrolling, and the Back up and Scroll down buttons, lead from each page.
 * Photos only ever start with Ready.
 */
export function useSteps({ screen, canGoBack, paused, go, openBooth, closeBooth, picked }: Options) {
  const ups: Partial<Record<Screen, () => void>> = {
    create: closeBooth ?? (() => go('up', 'home')),
    layout: () => go('up', 'create'),
    lobby: () => go('up', 'layout'),
    result: () => go('up', 'pick'),
  };
  const downs: Partial<Record<Screen, () => void>> = {
    home: openBooth,
    create: () => (document.getElementById(ROOM_FORM) as HTMLFormElement | null)?.requestSubmit(),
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
