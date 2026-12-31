import { expect, it } from 'vitest';
import { apply, costOf, isFull, MOST_POINTS, shown, SQUIGGLE, toPage, trace } from './strokes';
import type { Sketch, Stroke, StrokeMessage } from './strokes';

const line = (...points: number[]): Stroke => ({ ...SQUIGGLE, points });
const draw = (...messages: StrokeMessage[]) => {
  const sketch: Sketch = { strokes: [], undone: [] };
  for (const message of messages) apply(sketch, message);
  return sketch;
};
const start = (...points: number[]) => ({ type: 'stroke', ...line(...points) }) as const;

it('builds the same drawing from the same messages', () => {
  const { strokes } = draw(start(1, 2), { type: 'more', points: [3, 4] }, start(5, 6));
  expect(strokes).toEqual([line(1, 2, 3, 4), line(5, 6)]);
  expect(costOf(strokes)).toBe(3 + 2 * 4);
});
it('only goes on with a line that follows the pointer', () => {
  const box = { type: 'stroke', ...line(1, 1, 2, 2), tool: 'box' } as const;
  expect(draw(box, { type: 'more', points: [3, 3] }).strokes[0]!.points).toEqual([1, 1, 2, 2]);
  expect(draw({ type: 'more', points: [3, 3] }).strokes).toEqual([]);
});
it('a line can’t go on after an undo', () => {
  const more: StrokeMessage = { type: 'more', points: [9, 9] };
  const sketch = draw(start(1, 1), start(2, 2), { type: 'undo' }, more);
  expect(sketch).toEqual({ strokes: [line(1, 1)], undone: [line(2, 2)] });
  apply(sketch, start(3, 3));
  apply(sketch, more);
  expect(sketch.strokes).toEqual([line(1, 1), line(3, 3, 9, 9)]);
});
it('undoes and redoes, also a cleared page', () => {
  const undo = { type: 'undo' } as const,
    redo = { type: 'redo' } as const,
    clear = { type: 'clear' } as const;
  expect(draw(clear).strokes).toEqual([]);
  const cleared = draw(start(1, 1), start(2, 2), clear, clear);
  expect(shown(cleared.strokes)).toEqual([]);
  apply(cleared, undo);
  expect(cleared.strokes).toEqual([line(1, 1), line(2, 2)]);
  apply(cleared, undo);
  expect(cleared.strokes).toEqual([line(1, 1)]);
  apply(cleared, redo);
  apply(cleared, redo);
  expect(shown(cleared.strokes)).toEqual([]);
  expect(cleared.undone).toEqual([]);
  expect(draw(start(1, 1), undo, start(2, 2), redo).strokes).toEqual([line(2, 2)]);
  expect(draw(start(1, 1), clear, start(2, 2), clear, undo, undo, undo).strokes).toEqual([]);
});
it('finds the same place on a page of any size, and stays on it', () => {
  const box = { left: 100, top: 50, width: 800, height: 500 };
  expect(toPage(500, 300, box)).toEqual([800, 500]);
  expect(toPage(0, 9999, box)).toEqual([0, 1000]);
});
it('knows when there’s no room for another line', () => {
  const long = (points: number) => line(...Array<number>(points * 2).fill(1));
  expect(isFull([long(MOST_POINTS - 9)])).toBe(false);
  expect(isFull([long(MOST_POINTS - 8)])).toBe(true);
  expect(isFull(draw(start(...long(MOST_POINTS - 8).points), { type: 'clear' }).strokes)).toBe(false);
  expect(isFull(Array<Stroke>(80).fill({ ...line(1, 1), tool: 'fill' }))).toBe(true);
});
it('knows that a fill needs more room than a line, and a shape a little more', () => {
  const long = (cost: number) => [line(...Array<number>((cost - 4) * 2).fill(1))];
  expect(isFull(long(MOST_POINTS - 100), 'fill')).toBe(false);
  expect(isFull(long(MOST_POINTS - 99), 'fill')).toBe(true);
  expect(isFull(long(MOST_POINTS - 99))).toBe(false);
  expect(isFull(long(MOST_POINTS - 6), 'solidBox')).toBe(false);
  expect(isFull(long(MOST_POINTS - 5), 'solidBox')).toBe(true);
  expect(isFull(long(MOST_POINTS - 5), 'eraser')).toBe(false);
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
});
