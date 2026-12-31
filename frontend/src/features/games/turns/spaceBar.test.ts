import { expect, it } from 'vitest';
import { countsAsGot } from './spaceBar';

const press = { key: ' ', repeat: false, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false };

it('takes one press of the space bar, when nothing else would use it', () => {
  expect(countsAsGot(press, 2000, false)).toBe(true);
  expect(countsAsGot(press, 2000, true)).toBe(false);
});
it('ignores other keys, a key held down, and a second press straight after the first', () => {
  expect(countsAsGot({ ...press, key: 'Enter' }, 2000, false)).toBe(false);
  expect(countsAsGot({ ...press, repeat: true }, 2000, false)).toBe(false);
  expect(countsAsGot({ ...press, ctrlKey: true }, 2000, false)).toBe(false);
  expect(countsAsGot(press, 400, false)).toBe(false);
});
