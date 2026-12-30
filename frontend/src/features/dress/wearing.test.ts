import { expect, test } from 'vitest';
import { BASICS } from '../avatar/look';
import { BASIC } from '../closet/closet';
import { pickedFrom, pictureFor } from './wearing';

const mine = { id: 'a', look: { ...BASICS[0], ownFace: true }, face: 'f' };
const all = [...BASIC, mine];
const picture = new Blob(['face']);

test('somebody new starts as the first basic one', () => {
  expect(pickedFrom(all, null, null)).toBe(BASIC[0]);
  expect(pickedFrom(all, null, 'deleted')).toBe(BASIC[0]);
});
test('what they pick now comes before last time', () => {
  expect(pickedFrom(all, null, 'a')).toBe(mine);
  expect(pickedFrom(all, 'basic-2', 'a')).toBe(BASIC[1]);
  expect(pickedFrom(all, 'deleted', 'a')).toBe(mine);
});
test('an avatar with their own face needs its picture', () => {
  expect(pictureFor(BASIC[0]!, [])).toBeNull();
  expect(pictureFor(mine, [{ id: 'f', picture }])).toBe(picture);
  expect(() => pictureFor(mine, [])).toThrow(/isn’t in this browser/);
  expect(() => pictureFor(mine, [{ id: 'f', picture: null }])).toThrow(/still loading/);
});
