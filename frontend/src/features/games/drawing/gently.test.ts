import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { oneMoreFill, paintGently } from './gently';
import type { Painter } from './painter';
import { SQUIGGLE, type Stroke } from './strokes';

const line: Stroke = { ...SQUIGGLE, points: [1, 1, 2, 2] },
  fill: Stroke = { ...SQUIGGLE, tool: 'fill', points: [1, 1] };
const fillsIn = (strokes: readonly Stroke[]) => strokes.filter((s) => s.tool === 'fill').length;
const ctx = {} as CanvasRenderingContext2D;

/** Timers that only run when told to, one at a time. */
let timers: (() => void)[] = [];
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const tick = async () => {
  await settle();
  timers.shift()?.();
  await settle();
};
beforeEach(() => {
  timers = [];
  vi.stubGlobal('setTimeout', (run: () => void) => timers.push(run));
});
afterEach(() => vi.unstubAllGlobals());

function fakePainter() {
  const drawn: number[] = [];
  const painter = { draw: (_: unknown, strokes: Stroke[]) => void drawn.push(strokes.length) };
  return { drawn, painter: painter as unknown as Painter };
}

it('gives a painter at most one more fill than it has', () => {
  const strokes = [line, fill, line, fill, fill, line];
  expect(oneMoreFill(strokes, 0)).toEqual([line, fill, line]);
  expect(oneMoreFill(strokes, 1)).toEqual([line, fill, line, fill]);
  expect(oneMoreFill(strokes, 2)).toEqual(strokes);
  expect(oneMoreFill([line], 0)).toEqual([line]);
});
it('breathes between one fill and the next', async () => {
  const { drawn, painter } = fakePainter();
  const strokes = [fill, line, fill, fill];
  const finished = paintGently(painter, ctx, strokes);
  expect(drawn).toEqual([]);
  for (const so of [[2], [2, 3], [2, 3, 4]]) {
    await tick();
    expect(drawn).toEqual(so);
  }
  expect(await finished).toBe(true);
});
it('stops when a newer request takes over', async () => {
  const { painter } = fakePainter();
  const seen: number[] = [];
  painter.draw = (_, strokes) => void seen.push(fillsIn(strokes) * (strokes[0] === line ? 10 : 1));
  const old = new AbortController();
  const first = paintGently(painter, ctx, [fill, fill, fill], [], old.signal);
  await tick();
  old.abort();
  const second = paintGently(painter, ctx, [line, fill, fill], []);
  for (let i = 0; i < 6; i++) await tick();
  expect(seen).toEqual([1, 10, 20]);
  expect([await first, await second]).toEqual([false, true]);
});
it('takes turns with everything else that is painting, a frame apart', async () => {
  const frames: (() => void)[] = [];
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
  vi.stubGlobal('document', { hidden: false });
  const { drawn, painter } = fakePainter();
  const both = [paintGently(painter, ctx, [fill, fill]), paintGently(painter, ctx, [fill, fill])];
  for (let n = 1; n <= 4; n++) {
    await tick();
    expect(drawn).toHaveLength(n - 1);
    frames.splice(0).forEach((run) => run());
    await tick();
    expect(drawn).toHaveLength(n);
  }
  await Promise.all(both);
});
