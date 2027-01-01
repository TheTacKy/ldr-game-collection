import type { Person, Spot } from '../room/room';

type Waiting = Pick<Person, 'id' | 'name' | 'at' | 'camera'>;

/** Why this game can't start, if it can't. */
export function noteOn({ needsCameras }: Spot, people: readonly Pick<Person, 'camera'>[]): string {
  return needsCameras && people.some((p) => !p.camera) ? 'Needs both cameras' : '';
}

/** Where the other person is waiting, or why the game you both stand on can't start. Nothing when there's neither. */
export function statusLine(people: readonly Waiting[], me: string, spots: readonly Spot[]): string {
  const { mine, theirs, other } = standing(people, me, spots);
  if (theirs && theirs === mine) return noteOn(theirs, people) && `${theirs.name} needs both cameras`;
  return theirs ? `${other!.name} is waiting at ${theirs.name}` : '';
}

/** Where you are waiting alone. Your avatar already shows it, so this is only for who can't see that. */
export function waitingLine(people: readonly Waiting[], me: string, spots: readonly Spot[]): string {
  const { mine, theirs } = standing(people, me, spots);
  return mine && !theirs ? `You’re waiting at ${mine.name}` : '';
}

function standing(people: readonly Waiting[], me: string, spots: readonly Spot[]) {
  const spotOf = (person?: Waiting) => spots.find((s) => s.id === person?.at);
  const other = people.find((p) => p.id !== me);
  return { mine: spotOf(people.find((p) => p.id === me)), theirs: spotOf(other), other };
}
