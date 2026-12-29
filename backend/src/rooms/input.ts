import { RoomError } from './errors.js';

export const TITLE_MAX = 30;
export const NAME_MAX = 20;
export const AVATARS = ['bear', 'cat', 'fox', 'rabbit'] as const;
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

/** The room's title, as the host typed it. */
export function readTitle(input: unknown): string {
  const title = tidy(asObject(input).title);
  if (!title) throw new RoomError(400, 'Add a title.', 'title');
  if ([...title].length > TITLE_MAX) throw new RoomError(400, `Keep the title to ${TITLE_MAX} characters.`, 'title');
  return title;
}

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

/** A step, or null when it isn't somewhere on the floor. */
export function readStep(input: unknown, { width, height }: { width: number; height: number }) {
  const { x, y, still } = asObject(input);
  return within(x, 0, width) && within(y, 0, height) ? { place: { x, y }, still: still === true } : null;
}
