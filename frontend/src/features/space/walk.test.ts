import { expect, it } from 'vitest';
import { PLATFORM, SPEED, standOn, stepBy, stepToward } from './walk';

const middle = { x: 600, y: 200 };
const keys = (...names: string[]) => new Set(names);

it('walks toward a place at an even speed, and stops exactly there', () => {
  expect(stepToward({ x: 0, y: 0 }, { x: SPEED, y: 0 }, 500)).toEqual({ x: SPEED / 2, y: 0 });
  expect(stepToward({ x: 0, y: 0 }, { x: 10, y: 5 }, 500)).toEqual({ x: 10, y: 5 });
  expect(stepToward(middle, middle, 16)).toEqual(middle);
});
it('arrow keys walk as fast diagonally as straight', () => {
  expect(stepBy({ x: 0, y: 200 }, keys('ArrowRight'), 1000)).toEqual({ x: SPEED, y: 200 });
  const { x, y } = stepBy({ x: 0, y: 0 }, keys('ArrowRight', 'ArrowDown'), 1000);
  expect(Math.hypot(x, y)).toBeCloseTo(SPEED);
  expect(x).toBeCloseTo(y);
});
it('opposite arrows cancel out', () => {
  expect(stepBy(middle, keys('ArrowLeft', 'ArrowRight'), 1000)).toEqual(middle);
});
it('two people stand on a game side by side', () => {
  const spot = { x: 710, y: 200, w: 230, h: 160 };
  const [a, b] = [standOn(spot, 0), standOn(spot, 1)];
  // Each has a platform there, which is all on the game and clear of the other one.
  const w = PLATFORM.w / 2,
    h = PLATFORM.h / 2;
  expect(b.x - a.x).toBeGreaterThan(PLATFORM.w);
  for (const { x, y } of [a, b]) expect(x - w > 710 && x + w < 940 && y - h > 200 && y + h < 360).toBe(true);
});
