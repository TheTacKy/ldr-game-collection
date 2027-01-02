import { expect, it } from 'vitest';
import { widths } from './widths';

it('fills every row of three, with wider squares where there are too few', () => {
  expect(widths(3)).toEqual([2, 2, 2]);
  expect(widths(1)).toEqual([6]);
  expect(widths(2)).toEqual([3, 3]);
  expect(widths(4)).toEqual([3, 3, 3, 3]);
  expect(widths(5)).toEqual([2, 2, 2, 3, 3]);
  expect(widths(7)).toEqual([2, 2, 2, 3, 3, 3, 3]);
});
it('can make the first one wide', () => {
  expect(widths(8, true)).toEqual([4, 2, 2, 2, 2, 2, 2, 2]);
  expect(widths(3, true)).toEqual([6, 3, 3]);
  for (let n = 1; n < 20; n++)
    for (const wide of [false, true]) {
      const all = widths(n, wide);
      expect(all.length).toBe(n);
      expect(all.reduce((a, b) => a + b, 0) % 6).toBe(0);
    }
});
