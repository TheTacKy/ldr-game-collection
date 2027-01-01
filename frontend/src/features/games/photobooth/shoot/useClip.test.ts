import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { film } from './useClip';

const recorders = vi.fn(),
  watch = vi.fn(() => ({ getTracks: () => [] }));
class FakeRecorder {
  state = 'inactive';
  constructor() {
    recorders();
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
  }
}
const canvas = { captureStream: watch } as unknown as HTMLCanvasElement;
const start = (clip: boolean) => ({ at: 1000, every: 5000, count: 3, clip });

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.clearAllMocks();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('never makes a recorder or a stream when the clip is off', async () => {
  const onClip = vi.fn();
  const stop = film(start(false), canvas, 1, onClip);
  await vi.runAllTimersAsync();
  stop();
  expect([recorders, watch, onClip].map((f) => f.mock.calls.length)).toEqual([0, 0, 0]);
});
it('films when it’s on, until it’s stopped', async () => {
  const onClip = vi.fn();
  const stop = film(start(true), canvas, 1, onClip);
  await vi.advanceTimersByTimeAsync(2500);
  expect([recorders, watch].map((f) => f.mock.calls.length)).toEqual([1, 1]);
  stop();
  await vi.runAllTimersAsync();
  expect(onClip).not.toHaveBeenCalled();
});
