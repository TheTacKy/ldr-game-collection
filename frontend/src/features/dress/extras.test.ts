import { expect, test } from 'vitest';
import { EXTRA_LIMITS, OPTIONS, type Extra } from '../avatar/look';
import { EXTRA_BOXES } from '../avatar/people';
import { adjust, boxOf, normalPlace, nudge, reach, refit, toggle } from './extras';

const NORMAL = normalPlace('cap', false);
const add = (extras: readonly Extra[], id: string) => toggle(extras, id, false);
const none: readonly Extra[] = [];

const cap = { id: 'cap', ...NORMAL };

test('every accessory has a box', () => {
  expect(Object.keys(EXTRA_BOXES).sort()).toEqual(OPTIONS.extra.map((o) => o.id).sort());
});
test('accessories go on and off, up to three', () => {
  const three = ['cap', 'glasses', 'flower'].reduce(add, none);
  expect(three.map((e) => e.id)).toEqual(['cap', 'glasses', 'flower']);
  expect(add(three, 'beanie')).toBe(three);
  expect(add(three, 'glasses').map((e) => e.id)).toEqual(['cap', 'flower']);
  expect(three[0]).toEqual(cap);
});
test('only the one being changed moves', () => {
  const extras = ['cap', 'flower'].reduce(add, none);
  expect(adjust(extras, 'cap', { x: 3, tilt: 20 })).toEqual([{ ...cap, x: 3, tilt: 20 }, extras[1]]);
});
test('nothing goes past the limits, or out of sight', () => {
  for (const id of Object.keys(EXTRA_BOXES)) {
    const { x, y } = boxOf(id);
    for (const far of [-999, 999]) {
      const [moved] = adjust([{ id, ...NORMAL }], id, { x: far, y: far, size: far, tilt: far });
      expect(Math.abs(moved!.x)).toBeLessThanOrEqual(EXTRA_LIMITS.x);
      expect(Math.abs(moved!.y)).toBeLessThanOrEqual(EXTRA_LIMITS.y);
      expect(EXTRA_LIMITS.size).toContain(moved!.size);
      expect(Math.abs(moved!.tilt)).toBe(EXTRA_LIMITS.tilt);
      expect(x + moved!.x).toBeGreaterThanOrEqual(-4);
      expect(y + moved!.y).toBeGreaterThanOrEqual(-8);
    }
    expect(reach(id).x[0]).toBeLessThan(0);
  }
});
test('numbers stay short, to be sent many times', () => {
  expect(adjust([cap], 'cap', { x: 1 / 3 })[0]!.x).toBe(0.33);
});
test('arrow keys move by one, and by five with Shift', () => {
  expect(nudge({ ...NORMAL, x: 2 }, 'ArrowLeft', false)).toEqual({ x: 1, y: 0 });
  expect(nudge(NORMAL, 'ArrowDown', true)).toEqual({ x: 0, y: 5 });
  expect(nudge(NORMAL, 'Enter', false)).toBeNull();
});
test('glasses sit higher on their own face, unless somebody moved them', () => {
  const [glasses] = toggle([], 'glasses', true);
  expect(glasses!.y).toBe(-10);
  const drawn = ['glasses', 'cap'].reduce(add, none);
  expect(refit(drawn, true).map((e) => e.y)).toEqual([-10, 0]);
  expect(refit(refit(drawn, true), false)).toEqual(drawn);
  const moved = adjust(drawn, 'glasses', { x: 4 });
  expect(refit(moved, true)).toEqual(moved);
});
