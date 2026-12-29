import { expect, it } from 'vitest';
import { apply, countPoints, toPage, type Stroke } from './strokes';

it('builds the same drawing from the same messages', () => {
  const strokes: Stroke[] = [];
  apply(strokes, { type: 'stroke', color: 1, width: 0, points: [1, 2] });
  apply(strokes, { type: 'more', points: [3, 4] });
  apply(strokes, { type: 'stroke', color: 0, width: 1, points: [5, 6] });
  expect(strokes).toEqual([
    { color: 1, width: 0, points: [1, 2, 3, 4] },
    { color: 0, width: 1, points: [5, 6] },
  ]);
  expect(countPoints(strokes)).toBe(3);
  apply(strokes, { type: 'undo' });
  expect(strokes).toHaveLength(1);
  apply(strokes, { type: 'clear' });
  apply(strokes, { type: 'undo' });
  apply(strokes, { type: 'more', points: [1, 1] });
  expect(strokes).toEqual([]);
});
it('finds the same place on a page of any size, and stays on it', () => {
  const box = { left: 100, top: 50, width: 800, height: 500 };
  expect(toPage(500, 300, box)).toEqual([800, 500]);
  expect(toPage(0, 9999, box)).toEqual([0, 1000]);
});
