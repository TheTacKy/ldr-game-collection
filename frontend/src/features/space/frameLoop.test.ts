import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { frameLoop } from './frameLoop';

let waiting: FrameRequestCallback | null;
const draw = (time: number) => {
  const callback = waiting;
  waiting = null;
  callback?.(time);
};

beforeEach(() => {
  waiting = null;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => ((waiting = callback), 1));
  vi.stubGlobal('cancelAnimationFrame', () => (waiting = null));
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Walks for as long as each picture gives it time to move, as an avatar does. */
const walker = () => {
  const steps: number[] = [];
  return { steps, loop: frameLoop((ms) => (steps.push(ms), ms > 0)) };
};

it('still sets off when the first picture is stamped before the key was pressed', () => {
  const { steps, loop } = walker();
  loop.run();
  draw(995); // Browsers stamp a picture with when it began, which can be before the press.
  draw(1011);
  draw(1027);
  expect(steps).toEqual([16, 16]);
});
it('rests once a step has nothing to do, and runs again when asked', () => {
  const step = vi.fn(() => false),
    loop = frameLoop(step);
  loop.run();
  draw(1016);
  expect(waiting).toBeNull();
  loop.run();
  draw(1032);
  expect(step).toHaveBeenCalledTimes(2);
});
it('does not leap after a long pause, and stops when told to', () => {
  const { steps, loop } = walker();
  loop.run();
  draw(9000);
  expect(steps).toEqual([100]);
  loop.stop();
  expect(waiting).toBeNull();
});
