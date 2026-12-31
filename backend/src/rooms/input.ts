import { RoomError } from './errors.js';
import { EXTRA_LIMITS, EXTRAS, PARTS, type Extra, type Look, type Part } from './look.js';

export const NAME_MAX = 20;
export interface Profile {
  name: string;
  look: Look;
}

type Loose = Record<string, unknown>;
/** Safe to look inside, whatever a device sent. */
export const asObject = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {});
export const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

/** One line, without stray spaces. */
const tidy = (value: unknown) => (typeof value === 'string' ? value.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '');

const hasOnly = (value: Loose, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const LOOK_KEYS = [...Object.keys(PARTS), 'extras', 'ownFace'];
const EXTRA_KEYS = ['id', 'x', 'y', 'size', 'tilt'];

function readExtra(input: unknown): Extra {
  const extra = asObject(input),
    { id, x, y, size, tilt } = extra;
  if (!hasOnly(extra, EXTRA_KEYS) || typeof id !== 'string' || !EXTRAS.includes(id))
    throw new RoomError(400, 'One of those accessories doesn’t exist. Pick another.');
  const { x: far, y: high, size: sizes, tilt: turn } = EXTRA_LIMITS;
  if (!within(x, -far, far) || !within(y, -high, high) || !within(size, ...sizes) || !within(tilt, -turn, turn))
    throw new RoomError(400, 'An accessory is out of place. Reset it, then try again.');
  return { id, x, y, size, tilt };
}
/** How somebody looks. Everything is checked, because it goes on to the other person as it is. */
export function readLook(input: unknown): Look {
  const look = asObject(input),
    { extras, ownFace } = look;
  const known = (Object.entries(PARTS) as [Part, readonly string[]][]).every(([part, ids]) =>
    ids.includes(look[part] as string),
  );
  if (!hasOnly(look, LOOK_KEYS) || !known || typeof ownFace !== 'boolean' || !Array.isArray(extras))
    throw new RoomError(400, 'Pick an avatar.');
  if (extras.length > EXTRA_LIMITS.count)
    throw new RoomError(400, `Wear up to ${EXTRA_LIMITS.count} accessories at once.`);
  const worn = extras.map(readExtra);
  if (new Set(worn.map((e) => e.id)).size < worn.length) throw new RoomError(400, 'Wear each accessory only once.');
  const parts = Object.fromEntries(Object.keys(PARTS).map((part) => [part, look[part]])) as Record<Part, string>;
  return { ...parts, extras: worn, ownFace };
}

export function readName(input: unknown): string {
  const name = tidy(input);
  if (!name) throw new RoomError(400, 'Add your username.', 'name');
  if ([...name].length > NAME_MAX) throw new RoomError(400, `Keep your username to ${NAME_MAX} characters.`, 'name');
  return name;
}
/** What somebody chose to be called and look like. */
export function readProfile(input: unknown): Profile {
  const { name, look } = asObject(input);
  return { name: readName(name), look: readLook(look) };
}

type Area = { width: number; height: number; border: number };
/** Somewhere on the floor or just around it, or null. */
function readPoint(input: unknown, { width, height, border }: Area) {
  const { x, y } = asObject(input);
  return within(x, -border, width + border) && within(y, -border, height + border) ? { x, y } : null;
}

/** A step, or null when it isn't somewhere on the floor. `to` is where it leads, if they are walking to a game. */
export function readStep(input: unknown, area: Area) {
  const { still, to } = asObject(input),
    place = readPoint(input, area);
  return place && { place, still: still === true, to: still === true ? null : readPoint(to, area) };
}
