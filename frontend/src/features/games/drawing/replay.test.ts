import { expect, it } from 'vitest';
import { frameAt, replayMs, replayOf } from './replay';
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
it('is half way through the drawing, in the middle of a line', () => {
  expect(frameAt([line, box, dot, dot, dot, dot], 0.25)).toEqual([{ ...line, points: line.points.slice(0, 6) }]);
  expect(line.points).toHaveLength(12);
});
it('ends with the whole drawing', () => {
  expect(frameAt(all, 1)).toEqual(all);
});
it('gives a fill the time of nine points', () => {
  expect(frameAt(all, 0.4)).toEqual([]);
  expect(frameAt(all, 0.5)).toEqual([fill]);
  expect(replayMs(Array<Stroke>(80).fill(fill))).toBe(3600);
});
it('shows a shape whole or not at all', () => {
  expect(frameAt(all, 0.85)).toEqual([fill, line]);
  expect(frameAt(all, 0.95)).toEqual([fill, line, box]);
});
it('leaves out what was cleared away', () => {
  expect(frameAt([line, stroke(0, { tool: 'clear' }), dot], 1)).toEqual([dot]);
});
it('takes 2 to 8 seconds, longer the more points there are', () => {
  expect(replayMs([])).toBe(2000);
  expect(replayMs([stroke(800)])).toBe(4000);
  expect(replayMs([stroke(5000)])).toBe(8000);
});

/** Runs a replay whose frames each take `frame` milliseconds, and notes the fills and the time. */
function watch(strokes: Stroke[], frame: number) {
  const next = replayOf(strokes);
  const fills: number[] = [];
  for (let elapsed = 0; fills.length < 2000; elapsed = frame) {
    const { part, done } = next(elapsed);
    fills.push(part.filter((s) => s.tool === 'fill').length);
    if (done) return { fills, part };
  }
  throw new Error('never finished');
}
const full = Array<Stroke>(80).fill(fill);

it('never paints more than one new fill in a frame, however slow the frames are', () => {
  for (const frame of [16, 100, 4000]) {
    const { fills, part } = watch(full, frame);
    expect(Math.max(...fills.map((n, i) => n - (fills[i - 1] ?? 0)))).toBe(1);
    expect(part).toEqual(full);
  }
});
it('keeps to its length when the frames are quick', () => {
  const frames = watch(full, 16).fills.length;
  expect(frames * 16).toBeGreaterThanOrEqual(3600);
  expect(frames * 16).toBeLessThan(4000);
});
it('holds the clock until the picture has caught up', () => {
  const next = replayOf([...full, line]);
  next(0);
  // Far behind after this, so the line waits for every fill.
  for (let i = 0; i < 20; i++) expect(next(4000).part).not.toContain(line);
});
