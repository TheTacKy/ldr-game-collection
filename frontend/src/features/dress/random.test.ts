import { expect, test } from 'vitest';
import { readLook } from '../../../../backend/src/rooms/input';
import { BASICS, EXTRA_LIMITS } from '../avatar/look';
import { randomLook } from './random';

test('whatever comes up can be worn in a room', () => {
  const looks = Array.from({ length: 300 }, () => randomLook(BASICS[0]));
  for (const look of looks) expect(readLook(look)).toEqual(look);
  expect(new Set(looks.map((look) => look.hair)).size).toBeGreaterThan(5);
  expect(Math.max(...looks.map((look) => look.extras.length))).toBe(EXTRA_LIMITS.count);
});
test('it never puts their own face on or takes it off', () => {
  expect(randomLook(BASICS[0]).ownFace).toBe(false);
  expect(randomLook({ ...BASICS[0], ownFace: true }).ownFace).toBe(true);
});
test('the highest and lowest chances work too', () => {
  for (const chance of [0, 0.999999]) expect(readLook(randomLook(BASICS[0], () => chance))).toBeTruthy();
});
