import { expect, it } from 'vitest';
import { fitIn, sizeFor } from './smallCopy';

it('keeps the shape of the picture, and never makes it larger', () => {
  expect(sizeFor({ width: 1920, height: 1080 })).toEqual({ width: 640, height: 360 });
  expect(sizeFor({ width: 720, height: 1280 })).toEqual({ width: 360, height: 640 });
  expect(sizeFor({ width: 427, height: 240 })).toEqual({ width: 427, height: 240 });
  expect(sizeFor({})).toEqual({ width: 640, height: 360 });
});
it('never stretches a picture of another shape than was expected', () => {
  const canvas = { width: 640, height: 360 };
  expect(fitIn(canvas, 1280, 720)).toEqual([0, 0, 640, 360]);
  expect(fitIn(canvas, 640, 480)).toEqual([80, 0, 480, 360]);
  expect(fitIn(canvas, 640, 200)).toEqual([0, 80, 640, 200]);
});
