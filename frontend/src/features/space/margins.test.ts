import { expect, it } from 'vitest';
import { inside, NO_MARGINS, toFloor, toScreen, type Margins } from './margins';

const floor = { width: 1200, height: 440, border: 100, spots: [] };
const wide: Margins = { left: 300, right: 300, top: 80, bottom: 30 };
const narrow: Margins = { left: 20, right: 20, top: 150, bottom: 10 };

it('leaves the floor itself alone, so that games are in the same place for both', () => {
  for (const point of [
    { x: 0, y: 0 },
    { x: 710, y: 214 },
    { x: 1200, y: 440 },
  ]) {
    expect(toScreen(point, floor, wide)).toEqual(point);
    expect(toFloor(point, floor, wide)).toEqual(point);
  }
});
it('puts somebody at the edge of one screen at the edge of the other, whatever their shapes', () => {
  const corner = toFloor({ x: -300, y: 470 }, floor, wide);
  expect(corner).toEqual({ x: -100, y: 540 });
  expect(toScreen(corner, floor, narrow)).toEqual({ x: -20, y: 450 });
  const half = toFloor({ x: 1350, y: -40 }, floor, wide);
  expect(toScreen(half, floor, narrow)).toEqual({ x: 1210, y: -75 });
});
it('never goes further than the screen has room for', () => {
  expect(inside({ x: -900, y: 900 }, floor, wide)).toEqual({ x: -300, y: 470 });
  expect(inside({ x: 5000, y: -900 }, floor, narrow)).toEqual({ x: 1220, y: -150 });
  expect(inside({ x: 600, y: 200 }, floor, narrow)).toEqual({ x: 600, y: 200 });
});
it('copes with a screen that has no room around the floor', () => {
  expect(toScreen({ x: -100, y: 540 }, floor, NO_MARGINS)).toEqual({ x: 0, y: 440 });
  expect(toFloor({ x: 0, y: 440 }, floor, NO_MARGINS)).toEqual({ x: 0, y: 440 });
});
