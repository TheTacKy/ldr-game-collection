import { expect, it } from 'vitest';
import { frameAt, replayMs } from './replay';
import { SQUIGGLE, type Stroke } from './strokes';

const stroke = (points: number, more: Partial<Stroke> = {}): Stroke => ({
  ...SQUIGGLE,
  points: Array.from({ length: points * 2 }, (_, i) => i),
  ...more,
});
const fill = stroke(1, { tool: 'fill' }),
  line = stroke(6),
  box = stroke(2, { tool: 'box' }),
  dot = stroke(1);
const all = [fill, line, box, dot];

it('starts with an empty page', () => {
  expect(frameAt(all, 0)).toEqual([]);
});
it('is half way through the points, in the middle of a line', () => {
  expect(frameAt(all, 0.5)).toEqual([fill, { ...line, points: line.points.slice(0, 8) }]);
  expect(line.points).toHaveLength(12);
});
it('ends with the whole drawing', () => {
  expect(frameAt(all, 1)).toEqual(all);
});
it('shows a shape whole or not at all', () => {
  expect(frameAt(all, 0.8)).toEqual([fill, line]);
  expect(frameAt(all, 0.9)).toEqual([fill, line, box]);
});
it('leaves out what was cleared away', () => {
  expect(frameAt([line, stroke(0, { tool: 'clear' }), dot], 1)).toEqual([dot]);
});
it('takes 2 to 8 seconds, longer the more points there are', () => {
  expect(replayMs([])).toBe(2000);
  expect(replayMs([stroke(800)])).toBe(4000);
  expect(replayMs([stroke(5000)])).toBe(8000);
});
