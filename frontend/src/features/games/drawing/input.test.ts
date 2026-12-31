import { expect, it } from 'vitest';
import { keyOf } from './input';

const NONE = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const press = (key: string, more: Partial<typeof NONE> = {}, typing = false) =>
  keyOf({ key, ...NONE, ...more }, typing);

it('has a key for the tools used most', () => {
  expect(['b', 'f', 'e', 'u'].map((key) => press(key))).toEqual(['brush', 'fill', 'eraser', 'undo']);
  expect(press('B')).toBe('brush'); // Caps lock.
  expect(['c', 'z', 'y', 'Delete', ' '].map((key) => press(key))).toEqual([null, null, null, null, null]);
});
it('undoes and redoes with the usual keys', () => {
  expect(press('z', { ctrlKey: true })).toBe('undo');
  expect(press('z', { metaKey: true })).toBe('undo');
  expect(press('y', { ctrlKey: true })).toBe('redo');
  expect(press('Z', { ctrlKey: true, shiftKey: true })).toBe('redo');
});
it('leaves the browser’s own keys and typing alone', () => {
  expect(['b', 'f', 'e', 'u'].map((key) => press(key, { ctrlKey: true }))).toEqual([null, null, null, null]);
  expect(press('b', { altKey: true })).toBe(null);
  expect(press('z', { ctrlKey: true, altKey: true })).toBe(null);
  expect(press('b', {}, true)).toBe(null);
  expect(press('z', { ctrlKey: true }, true)).toBe(null);
});
