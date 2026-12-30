import { Problem } from '../../shared/lib/api';
import { BASICS, type Look } from '../avatar/look';

/** How many avatars, and how many faces, somebody can keep. */
export const MAX_KEPT = 8;

export interface SavedAvatar {
  id: string;
  look: Look;
  /** Which saved face it wears, exactly when its look says so. */
  face: string | null;
}
export interface SavedFace {
  id: string;
  picture: Blob;
}
/** What one person keeps in this browser. */
export interface Shelf {
  avatars: readonly SavedAvatar[];
  faces: readonly SavedFace[];
  /** The avatar they entered with last. */
  chosen: string | null;
  /** Accounts that these things were already offered to. */
  offered: readonly string[];
}
export const EMPTY: Shelf = { avatars: [], faces: [], chosen: null, offered: [] };

/** The two that everybody has. They can't be changed or deleted. */
export const BASIC: readonly SavedAvatar[] = BASICS.map((look, i) => ({ id: `basic-${i + 1}`, look, face: null }));
export const isBasic = (id: string) => BASIC.some((avatar) => avatar.id === id);

/** Unlike crypto.randomUUID, this also works on pages without HTTPS. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export const fullOf = (what: 'avatars' | 'faces') =>
  new Problem(`You have ${MAX_KEPT} saved ${what}, which is as many as fit. Delete one to make room.`);

/** Replaces the one with the same id, or adds it at the end if there's room. */
function put<T extends { id: string }>(list: readonly T[], item: T, what: 'avatars' | 'faces'): readonly T[] {
  if (list.some((old) => old.id === item.id)) return list.map((old) => (old.id === item.id ? item : old));
  if (list.length >= MAX_KEPT) throw fullOf(what);
  return [...list, item];
}
const without = <T extends { id: string }>(list: readonly T[], id: string) => list.filter((item) => item.id !== id);

/** Avatars that wore this face get their drawn one back. */
export const undress = (avatars: readonly SavedAvatar[], face: string): readonly SavedAvatar[] =>
  avatars.map((avatar) =>
    avatar.face === face ? { ...avatar, face: null, look: { ...avatar.look, ownFace: false } } : avatar,
  );

// Something new is worth offering to an account again.
export const putAvatar = (shelf: Shelf, avatar: SavedAvatar): Shelf => ({
  ...shelf,
  avatars: put(shelf.avatars, avatar, 'avatars'),
  offered: [],
});
export const putFace = (shelf: Shelf, face: SavedFace): Shelf => ({
  ...shelf,
  faces: put(shelf.faces, face, 'faces'),
  offered: [],
});
export const dropAvatar = (shelf: Shelf, id: string): Shelf => ({
  ...shelf,
  avatars: without(shelf.avatars, id),
  chosen: shelf.chosen === id ? null : shelf.chosen,
});
export const dropFace = (shelf: Shelf, id: string): Shelf => ({
  ...shelf,
  avatars: undress(shelf.avatars, id),
  faces: without(shelf.faces, id),
});

/** Which of a guest's things fit into an account that already holds some. */
export function whatFits(guest: Shelf, held: { avatars: readonly { id: string }[]; faces: readonly { id: string }[] }) {
  const has = (list: readonly { id: string }[], id: string) => list.some((item) => item.id === id);
  /** Things that made it there in an earlier try don't need room again. */
  const fitting = <T extends { id: string }>(mine: readonly T[], theirs: readonly { id: string }[]) => {
    let room = MAX_KEPT - theirs.length;
    return mine.filter(({ id }) => has(theirs, id) || room-- > 0);
  };
  const faces = fitting(guest.faces, held.faces);
  // An avatar without its face would be somebody else.
  const whole = guest.avatars.filter(({ face }) => !face || has(faces, face));
  return { faces, avatars: fitting(whole, held.avatars) };
}
/** What stays behind once those have moved. A face stays while an avatar that stays wears it. */
export function whatStays(
  guest: Shelf,
  moved: { avatars: readonly { id: string }[]; faces: readonly { id: string }[] },
) {
  const gone = (list: readonly { id: string }[], id: string) => list.some((item) => item.id === id);
  const avatars = guest.avatars.filter(({ id }) => !gone(moved.avatars, id));
  const faces = guest.faces.filter(({ id }) => !gone(moved.faces, id) || avatars.some(({ face }) => face === id));
  const chosen = avatars.some(({ id }) => id === guest.chosen) ? guest.chosen : null;
  return { ...guest, avatars, faces, chosen };
}
