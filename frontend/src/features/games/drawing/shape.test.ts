import { expect, it } from 'vitest';
import { corners, toolOf } from './shape';

it('goes from where the pointer went down to where it is', () => {
  expect(corners('box', [100, 200], [50, 900])).toEqual([100, 200, 50, 900]);
  expect(corners('line', [5, 5], [5, 5])).toEqual([5, 5, 5, 5]);
});
it('makes a square or a circle with Shift, in every direction and never off the page', () => {
  expect(corners('box', [100, 100], [300, 150], true)).toEqual([100, 100, 300, 300]);
  expect(corners('oval', [500, 500], [450, 200], true)).toEqual([500, 500, 200, 200]);
  expect(corners('box', [100, 900], [900, 950], true)).toEqual([100, 900, 200, 1000]);
  expect(corners('oval', [1550, 50], [1600, 900], true)).toEqual([1550, 50, 1600, 100]);
  expect(corners('box', [10, 10], [10, 60], true)).toEqual([10, 10, 60, 60]);
});
it('makes a line flat, upright or halfway with Shift', () => {
  expect(corners('line', [100, 100], [500, 130], true)).toEqual([100, 100, 500, 100]);
  expect(corners('line', [100, 100], [90, 700], true)).toEqual([100, 100, 100, 700]);
  expect(corners('line', [100, 100], [500, 420], true)).toEqual([100, 100, 500, 500]);
});
it('fills in only what has an inside', () => {
  expect(toolOf('box', true)).toBe('solidBox');
  expect(toolOf('oval', true)).toBe('solidOval');
  expect(toolOf('oval', false)).toBe('oval');
  expect(toolOf('line', true)).toBe('line');
  expect(toolOf('brush', true)).toBe('brush');
});
