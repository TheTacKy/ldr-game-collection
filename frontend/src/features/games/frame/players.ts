import type { Person } from '../../room/room';

/** The two people in a game, and what to call them. */
export function playersOf(people: readonly Person[], me: string) {
  const other = people.find((p) => p.id !== me);
  const theirName = other?.name ?? 'The other person';
  return {
    other,
    theirName,
    /** Somebody's connection is lost, so nothing moves until they're back. */
    paused: people.some((p) => !p.here),
    /** “You”, or their name. */
    who: (id: string) => (id === me ? 'You' : theirName),
    /** What they look like, this person first. */
    looks: [people.find((p) => p.id === me)?.look, other?.look],
    /** For what tells the two apart, like the pieces of a board game: 0 for whoever made the room. */
    seatOf: (id: string) => people.findIndex((p) => p.id === id),
  };
}
