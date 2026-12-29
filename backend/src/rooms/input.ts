import { RoomError } from './errors.js';

export interface StripChoice {
  layout: string;
  title: boolean;
  date: boolean;
}
/** Where a cut-out person stands. All values are shares of the scene's width. */
export interface Place {
  x: number;
  y: number;
  size: number;
}
export interface Scene {
  /** A colour, or `original` to use somebody's real room. */
  background: string;
  /** Whose room it is when the background is `original`. */
  room: string | null;
  places: Record<string, Place>;
}
export interface SceneChange {
  background?: string;
  room?: string;
  place?: Place & { id: string };
}

export const TITLE_MAX = 30;
export const NAME_MAX = 20;
export const AVATARS = ['bear', 'cat', 'fox', 'rabbit'] as const;
export interface Profile {
  name: string;
  avatar: string;
}

type Loose = Record<string, unknown>;
export const asObject = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {});
const within = (value: unknown, min: number, max: number): value is number =>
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

const isLayout = (value: unknown): value is string => typeof value === 'string' && /^[1-3]x[1-4]$/.test(value);

export function readStrip(input: unknown): StripChoice | null {
  const { layout, title, date } = asObject(input);
  if (!isLayout(layout)) return null;
  return { layout, title: title !== false, date: date !== false };
}

/** Which photos are on the strip. Everybody in the room picks together. */
export function readPicks(input: unknown) {
  const { picks, layout } = asObject(input);
  const fine =
    Array.isArray(picks) && picks.length <= 12 && picks.every((p) => Number.isInteger(p) && within(p, 0, 19));
  return fine && isLayout(layout) ? { picks: picks as number[], layout } : null;
}

/** Keeps only the parts of a change that make sense for the people in the room. */
export function readSceneChange(input: unknown, isHere: (id: string) => boolean): SceneChange | null {
  const { background, room, place } = asObject(input);
  const { id, x, y, size } = asObject(place);
  const change: SceneChange = {};
  if (typeof background === 'string' && /^(original|#[0-9a-f]{6})$/.test(background)) change.background = background;
  if (typeof room === 'string' && isHere(room)) change.room = room;
  if (typeof id === 'string' && isHere(id) && within(x, -2, 2) && within(y, -2, 2) && within(size, 0.1, 2))
    change.place = { id, x, y, size };
  return Object.keys(change).length ? change : null;
}
