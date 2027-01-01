import { expect, it } from 'vitest';
import { keyMove, seen } from './view';

it('never shows anything beyond the ends of the strip', () => {
  expect([seen(-0.2, 0.3), seen(0.5, 0.3), seen(0.9, 0.3)]).toEqual([0, 0.5, 0.7]);
  expect(seen(0.4, 1)).toBe(0); // All of it fits.
});
it('moves along by keys, with a little of the old part still in sight', () => {
  const at = 0.3,
    share = 0.2;
  expect(keyMove('ArrowDown', at, share)).toBeCloseTo(0.35);
  expect(keyMove('ArrowUp', at, share)).toBeCloseTo(0.25);
  expect(keyMove('PageDown', at, share)).toBeCloseTo(0.48);
  expect(keyMove('PageUp', at, share)).toBeCloseTo(0.12);
  expect([keyMove('Home', at, share), keyMove('End', at, share)]).toEqual([0, 0.8]);
  expect(keyMove('b', at, share)).toBe(null);
});
