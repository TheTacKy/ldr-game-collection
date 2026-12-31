import { expect, it } from 'vitest';
import { untilSecond } from './useSecondsTo';

it('schedules only at the next displayed second boundary', () => {
  expect(untilSecond(3500)).toBe(500);
  expect(untilSecond(2000)).toBe(1000);
  expect(untilSecond(1)).toBe(1);
  expect(untilSecond(0)).toBe(0);
  expect(untilSecond(-100)).toBe(0);
});
