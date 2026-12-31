import { expect, it } from 'vitest';
import { SQUIGGLE } from './strokes';
import { captionOf, layoutOf, worthKeeping, type Drawing } from './sheet';

const names = (id: string) => ({ a: 'Maya', b: 'Leo' })[id] ?? '';
const strokes = [{ ...SQUIGGLE, points: [1, 1] }];

it('fits any number of drawings on one picture that a browser can make', () => {
  for (const count of [1, 2, 3, 8, 9, 40, 200]) {
    const { columns, rows, width, height } = layoutOf(count);
    expect(columns * rows).toBeGreaterThanOrEqual(count);
    expect(columns * (rows - 1)).toBeLessThan(count);
    expect(Math.max(width, height)).toBeLessThanOrEqual(6000);
    expect(width * height).toBeLessThan(30_000_000);
  }
});
it('says what each drawing is and who drew it', () => {
  expect(captionOf({ prompt: 'ramen', by: 'a', strokes }, names)).toEqual(['ramen', 'by Maya']);
  expect(captionOf({ prompt: null, by: 'a', strokes, from: { by: 'b', strokes } }, names)).toEqual([
    'Finished by Maya',
    'from Leo’s squiggle',
  ]);
});
it('leaves out pages where nothing was drawn', () => {
  const squiggle: Drawing = { prompt: null, by: 'a', strokes: [], from: { by: 'b', strokes } };
  expect(worthKeeping([{ prompt: 'ramen', by: 'a', strokes: [] }, squiggle])).toEqual([squiggle]);
});
