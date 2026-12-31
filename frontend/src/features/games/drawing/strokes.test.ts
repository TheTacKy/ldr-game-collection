import { expect, it } from 'vitest';
import { apply, costOf, isFull, MOST_POINTS, toPage, trace, type Stroke } from './strokes';

it('builds the same drawing from the same messages', () => {
  const strokes: Stroke[] = [];
  apply(strokes, { type: 'stroke', color: 1, width: 0, points: [1, 2] });
  apply(strokes, { type: 'more', points: [3, 4] });
  apply(strokes, { type: 'stroke', color: 0, width: 1, points: [5, 6] });
  expect(strokes).toEqual([
    { color: 1, width: 0, points: [1, 2, 3, 4] },
    { color: 0, width: 1, points: [5, 6] },
  ]);
  expect(costOf(strokes)).toBe(3 + 2 * 4);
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
it('knows when there’s no room for another line', () => {
  const line = (points: number): Stroke => ({ color: 0, width: 0, points: Array(points * 2).fill(1) });
  expect(isFull([line(MOST_POINTS - 9)])).toBe(false);
  expect(isFull([line(MOST_POINTS - 8)])).toBe(true);
});
it('draws one smooth line from the first point to the last', () => {
  const steps: unknown[] = [];
  const pen = {
    moveTo: (...at: number[]) => steps.push(['move', ...at]),
    lineTo: (...at: number[]) => steps.push(['line', ...at]),
    quadraticCurveTo: (...at: number[]) => steps.push(['curve', ...at]),
  };
  trace(pen, [0, 0, 10, 0, 10, 10, 20, 20]);
  expect(steps).toEqual([
    ['move', 0, 0],
    ['curve', 10, 0, 10, 5],
    ['curve', 10, 10, 15, 15],
    ['line', 20, 20],
  ]);
  steps.length = 0;
  trace(pen, [5, 5]);
  expect(steps).toEqual([
    ['move', 5, 5],
    ['line', 5, 5],
  ]);
});
