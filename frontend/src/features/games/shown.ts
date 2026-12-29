import type { News } from '../room/room';
import type { Ending } from '../room/roomLine';

/** The game on this person's screen. */
export interface Shown {
  id: string;
  visit: number;
  /** It has ended for the server, but stays until this person has saved what they made. */
  over: boolean;
}
interface Now {
  news: { game: News['game']; people: readonly unknown[] } | null;
  ending: Ending | null;
  /** The game holds something that would be lost with it. */
  unsaved: boolean;
}

/**
 * Which game to show, or null for the space. The server decides, except that nobody's
 * photos disappear because the other person left or a connection dropped.
 */
export function nextShown(shown: Shown | null, { news, ending, unsaved }: Now): Shown | null {
  if (shown?.over) return shown;
  const game = ending ? null : (news?.game ?? null);
  if (game) return shown?.visit === game.visit ? shown : { ...game, over: false };
  // With both still here, one of them chose to go back, and was asked first.
  const chosen = !ending && !!news && news.people.length > 1;
  return shown && unsaved && !chosen ? { ...shown, over: true } : null;
}
