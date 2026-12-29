import type { Person, Spot } from '../room/room';

type Waiting = Pick<Person, 'id' | 'name' | 'at' | 'camera'>;

/** Why this game can't start, if it can't. */
export function noteOn({ built, needsCameras }: Spot, people: readonly Pick<Person, 'camera'>[]): string {
  if (!built) return 'Coming soon';
  return needsCameras && people.some((p) => !p.camera) ? 'Needs both cameras' : '';
}

/** Who is waiting where, or nothing when nobody is. */
export function statusLine(people: readonly Waiting[], me: string, spots: readonly Spot[]): string {
  const spotOf = (person?: Waiting) => spots.find((s) => s.built && s.id === person?.at);
  const mine = spotOf(people.find((p) => p.id === me)),
    other = people.find((p) => p.id !== me),
    theirs = spotOf(other);
  if (theirs && theirs === mine) return noteOn(theirs, people) && `${theirs.name} needs both cameras`;
  if (theirs) return `${other!.name} is waiting at ${theirs.name}`;
  return mine ? `You’re waiting at ${mine.name}` : '';
}
