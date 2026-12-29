import { expect, it } from 'vitest';
import { timeLeft } from './lost';

it('counts down in whole seconds, rounded up', () => {
  expect(timeLeft(60_000, 0)).toBe('1:00');
  expect(timeLeft(41_200, 0)).toBe('0:42');
  expect(timeLeft(9000, 0)).toBe('0:09');
});
it('stops at nothing once the time has passed', () => {
  expect(timeLeft(1000, 1000)).toBe('0:00');
  expect(timeLeft(1000, 5000)).toBe('0:00');
});
