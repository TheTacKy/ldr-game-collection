import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { drawSoon } from './drawSoon';

/** Timers that only run when told to, one at a time. */
let timers: (() => void)[] = [];
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const tick = async () => {
  await settle();
  timers.shift()?.();
  await settle();
};
beforeEach(() => void vi.stubGlobal('setTimeout', (run: () => void) => timers.push(run)));
afterEach(() => vi.unstubAllGlobals());

it('draws one picture at a time, so the page can breathe in between', async () => {
  const drawn: number[] = [];
  for (const n of [1, 2, 3]) drawSoon(() => drawn.push(n), new AbortController().signal);
  expect(drawn).toEqual([]);
  for (const so of [[1], [1, 2], [1, 2, 3]]) {
    await tick();
    expect(drawn).toEqual(so);
  }
});
it('skips a picture nobody wants any more, and goes on after one that fails', async () => {
  const drawn: number[] = [],
    failures: unknown[] = [];
  vi.stubGlobal('reportError', (error: unknown) => failures.push(error));
  const gone = new AbortController(),
    wanted = new AbortController().signal;
  drawSoon(() => {
    throw new Error('no room');
  }, wanted);
  drawSoon(() => drawn.push(1), gone.signal);
  drawSoon(() => drawn.push(2), wanted);
  gone.abort();
  for (let i = 0; i < 3; i++) await tick();
  expect(drawn).toEqual([2]);
  expect(failures).toHaveLength(1);
});
