import { expect, it } from 'vitest';
import { facing } from './facing';

it('looks the way they walk, and keeps looking there when they go straight up or down or stop', () => {
  expect(facing(false, -400)).toBe(true);
  expect(facing(true, 400)).toBe(false);
  for (const was of [true, false]) for (const across of [0, 20, -20]) expect(facing(was, across)).toBe(was);
});
