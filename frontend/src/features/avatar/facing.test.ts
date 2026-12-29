import { expect, it } from 'vitest';
import { facing } from './facing';

it('people look where they walk, and keep looking that way when they stop', () => {
  const at = (x: number, y = 0) => ({ x, y });
  expect(facing(false, at(10), at(5))).toBe(true);
  expect(facing(true, at(5), at(10))).toBe(false);
  for (const left of [true, false]) {
    expect(facing(left, at(5), at(5))).toBe(left);
    expect(facing(left, at(5), at(5, 90))).toBe(left);
  }
});
