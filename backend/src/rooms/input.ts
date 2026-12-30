import { RoomError } from './errors.js';

export const NAME_MAX = 20;
/** `face` is a cut-out of their own face, which goes straight to the other person and never comes here. */
export const AVATARS = ['short', 'bun', 'curls', 'long', 'cap', 'beanie', 'face'] as const;
export interface Profile {
  name: string;
  avatar: string;
}

type Loose = Record<string, unknown>;
/** Safe to look inside, whatever a device sent. */
export const asObject = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {});
export const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

/** One line, without stray spaces. */
const tidy = (value: unknown) => (typeof value === 'string' ? value.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '');

/** What somebody chose to be called and look like. */
export function readProfile(input: unknown): Profile {
  const { name: raw, avatar } = asObject(input);
  const name = tidy(raw);
  if (!name) throw new RoomError(400, 'Add your name.', 'name');
  if ([...name].length > NAME_MAX) throw new RoomError(400, `Keep your name to ${NAME_MAX} characters.`, 'name');
  const known = AVATARS.find((id) => id === avatar);
  if (!known) throw new RoomError(400, 'Pick an avatar.');
  return { name, avatar: known };
}

type Area = { width: number; height: number };
/** Somewhere on the floor, or null. */
function readPoint(input: unknown, { width, height }: Area) {
  const { x, y } = asObject(input);
  return within(x, 0, width) && within(y, 0, height) ? { x, y } : null;
}

/** A step, or null when it isn't somewhere on the floor. `to` is where it leads, if they are walking to a game. */
export function readStep(input: unknown, area: Area) {
  const { still, to } = asObject(input),
    place = readPoint(input, area);
  return place && { place, still: still === true, to: still === true ? null : readPoint(to, area) };
}
