import { expect, test } from 'vitest';
import { BASICS } from '../avatar/look';
import {
  dropAvatar,
  dropFace,
  EMPTY,
  newId,
  putAvatar,
  putFace,
  whatFits,
  whatStays,
  type SavedAvatar,
  type SavedFace,
} from './closet';

const avatar = (id: string, face: string | null = null): SavedAvatar => ({
  id,
  face,
  look: { ...BASICS[0], ownFace: !!face },
});
const face = (id: string): SavedFace => ({ id, picture: new Blob([id]) });
const ids = (list: readonly { id: string }[]) => list.map((item) => item.id).join('');
const letters = [...'abcdefgh'];

test('new ids are long and never the same', () => {
  expect(newId()).toMatch(/^[0-9a-f]{32}$/);
  expect(newId()).not.toBe(newId());
});
test('saving again changes an avatar in its place', () => {
  const shelf = [avatar('a'), avatar('b')].reduce(putAvatar, EMPTY);
  const changed = putAvatar(shelf, avatar('a', 'f'));
  expect(ids(changed.avatars)).toBe('ab');
  expect(changed.avatars[0]!.face).toBe('f');
});
test('eight of each fit, and changing one still works then', () => {
  const full = letters.map((id) => avatar(id)).reduce(putAvatar, letters.map(face).reduce(putFace, EMPTY));
  expect(() => putAvatar(full, avatar('i'))).toThrow(/8 saved avatars/);
  expect(() => putFace(full, face('i'))).toThrow(/8 saved faces/);
  expect(putAvatar(full, avatar('c', 'f')).avatars).toHaveLength(8);
});
test('avatars that wore a deleted face get their drawn one back', () => {
  const shelf = dropFace([avatar('a', 'f'), avatar('b', 'g')].reduce(putAvatar, putFace(EMPTY, face('f'))), 'f');
  expect(shelf.faces).toEqual([]);
  expect(shelf.avatars).toEqual([avatar('a'), avatar('b', 'g')]);
});
test('a deleted avatar is no longer the chosen one', () => {
  const shelf = { ...[avatar('a'), avatar('b')].reduce(putAvatar, EMPTY), chosen: 'a' };
  expect(dropAvatar(shelf, 'b').chosen).toBe('a');
  expect(dropAvatar(shelf, 'a')).toMatchObject({ chosen: null, avatars: [{ id: 'b' }] });
});
test('something new can be offered to an account again', () => {
  expect(putAvatar({ ...EMPTY, offered: ['maya'] }, avatar('a')).offered).toEqual([]);
});
test('everything moves into an empty account', () => {
  const guest = { ...putAvatar(putFace(EMPTY, face('f')), avatar('a', 'f')), chosen: 'a' };
  const fits = whatFits(guest, EMPTY);
  expect([ids(fits.avatars), ids(fits.faces)]).toEqual(['a', 'f']);
  expect(whatStays(guest, fits)).toMatchObject({ avatars: [], faces: [], chosen: null });
});
test('what doesn’t fit stays, together with the faces it wears', () => {
  const guest = [avatar('a', 'f'), avatar('b', 'f'), avatar('c', 'g')].reduce(
    putAvatar,
    [face('f'), face('g')].reduce(putFace, EMPTY),
  );
  // Room for one face, and for one avatar.
  const held = { avatars: letters.slice(1).map((l) => avatar(l + l)), faces: letters.slice(1).map((l) => face(l + l)) };
  const fits = whatFits(guest, held);
  expect([ids(fits.avatars), ids(fits.faces)]).toEqual(['a', 'f']);
  const left = whatStays(guest, fits);
  expect([ids(left.avatars), ids(left.faces)]).toEqual(['bc', 'fg']);
});
test('trying again doesn’t need room for what already moved', () => {
  const guest = [avatar('a'), avatar('b')].reduce(putAvatar, EMPTY);
  const held = { avatars: [avatar('a'), ...letters.slice(0, 7).map((l) => avatar(l + l))], faces: [] };
  expect(ids(whatFits(guest, held).avatars)).toBe('a');
});
