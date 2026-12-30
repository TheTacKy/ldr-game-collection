import { expect, test } from 'vitest';
import { BASICS, STARTERS } from '../avatar/look';
import { describe } from './describe';

test('a look can be told in words', () => {
  expect(describe(BASICS[0])).toBe('Short brown hair, cream t-shirt');
  expect(describe(STARTERS.cap!)).toBe('Short black hair, purple t-shirt, cap');
  expect(describe({ ...BASICS[0], ownFace: true })).toBe('Your own face, cream t-shirt');
  expect(describe({ ...BASICS[0], hair: 'none' })).toBe('No hair, cream t-shirt');
  expect(describe({ ...BASICS[0], hair: 'buzz' })).toBe('Brown buzz cut, cream t-shirt');
});
