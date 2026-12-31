import { expect, it } from 'vitest';
import { applyFilter, FILTERS, type Filter } from './filters';

const RED = [200, 40, 20, 255],
  GREY = [120, 120, 120, 255],
  BLACK = [0, 0, 0, 255],
  WHITE = [255, 255, 255, 255];
/** What a filter makes of these pixels. */
function through(filter: Filter, ...pixels: number[][]) {
  const data = new Uint8ClampedArray(pixels.flat());
  applyFilter(data, filter);
  return pixels.map((_, i) => [...data.slice(i * 4, i * 4 + 4)]);
}
const spread = ([r, g, b]: number[]) => Math.max(r!, g!, b!) - Math.min(r!, g!, b!);

it('leaves the photo alone without a filter', () => {
  expect(through('none', RED, GREY)).toEqual([RED, GREY]);
});
it('makes black and white as light as the eye sees it', () => {
  // 0.299 × 200 + 0.587 × 40 + 0.114 × 20
  expect(through('mono', RED, GREY, BLACK, WHITE)).toEqual([[86, 86, 86, 255], GREY, BLACK, WHITE]);
});
it('makes warm redder and less blue, and keeps black black', () => {
  const [grey, black] = through('warm', GREY, BLACK);
  expect(grey![0]).toBeGreaterThan(120);
  expect(grey![2]).toBeLessThan(120);
  expect(black).toEqual(BLACK);
});
it('fades vintage to brown, without real black or white', () => {
  const [grey, black, white] = through('vintage', GREY, BLACK, WHITE);
  expect(grey![0]).toBeGreaterThan(grey![1]!);
  expect(grey![1]).toBeGreaterThan(grey![2]!);
  expect(black![0]).toBeGreaterThan(10);
  expect(white![2]).toBeLessThan(240);
});
it('makes pastel lighter and softer', () => {
  const [red, black, white] = through('pastel', RED, BLACK, WHITE);
  expect(spread(red!)).toBeLessThan(spread(RED));
  expect(black![0]).toBeGreaterThan(30);
  expect(white).toEqual(WHITE);
});
it('never changes how solid a pixel is', () => {
  for (const { id } of FILTERS) expect(through(id, [10, 20, 30, 77])[0]![3]).toBe(77);
});
