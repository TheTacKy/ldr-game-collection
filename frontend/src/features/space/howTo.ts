/** One short sentence for each page. The pictures are in HowToScenes. */
export const PAGES = [
  'Click anywhere to walk there, or use the arrow keys.',
  'Click a game to go and wait there.',
  'Stand on the same game together and it starts.',
] as const;
const LAST = PAGES.length - 1;

type Key = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'repeat'>;

/** The page a key leads to. Alt with an arrow is the browser's own way back. */
export function pageAfter(page: number, { key, altKey, ctrlKey, metaKey, repeat }: Key): number {
  if (altKey || ctrlKey || metaKey || repeat) return page;
  if (key === 'ArrowRight') return Math.min(LAST, page + 1);
  return key === 'ArrowLeft' ? Math.max(0, page - 1) : page;
}

const SEEN = 'how-to-seen';

export function seenHowTo() {
  try {
    return localStorage.getItem(SEEN) === 'yes';
  } catch {
    return false;
  }
}
export function rememberHowTo() {
  try {
    localStorage.setItem(SEEN, 'yes');
  } catch {
    // It opens again next time.
  }
}

/** Due means it opens as soon as nothing is in its way. */
export type HowTo = 'due' | 'open' | 'closed';
export interface Lobby {
  /** We know who is here. */
  ready: boolean;
  /** A note from the other person is on screen. */
  note: boolean;
  /** A game is about to start. */
  counting: boolean;
}

/** A note is read first and the popup comes back after it, but a game that starts ends it. */
export function stepHowTo(state: HowTo, { ready, note, counting }: Lobby): HowTo {
  if (state === 'open') return counting ? 'closed' : note ? 'due' : 'open';
  return state === 'due' && ready && !note && !counting ? 'open' : state;
}
