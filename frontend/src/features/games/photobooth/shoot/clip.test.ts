import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clipName, recordClip } from './clip';

/** Two photos, five seconds apart, with a count of three. */
const START = { at: 1000, every: 5000, count: 3 };
let log: [when: number, what: string][] = [];
let broken = '';
const note = (what: string) => {
  if (what === broken) throw new Error(what);
  log.push([Date.now(), what]);
};
class FakeRecorder {
  state = 'inactive';
  mimeType = 'video/webm;codecs=vp8';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() {
    note('new');
  }
  start() {
    note('start');
    this.state = 'recording';
  }
  pause() {
    note('pause');
    this.state = 'paused';
  }
  resume() {
    note('resume');
    this.state = 'recording';
  }
  stop() {
    note('stop');
    this.state = 'inactive';
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(['clip']) });
      this.onstop?.();
    }, 100);
  }
}
const track = { stop: () => note('let go') };
const canvas = {
  captureStream: () => {
    note('watch');
    return { getTracks: () => [track] };
  },
} as unknown as HTMLCanvasElement;
/** What became of a recording, once there's nothing left to wait for. */
async function record({ signal = new AbortController().signal, of = canvas } = {}) {
  const clip = recordClip(of, START, 2, signal);
  await vi.runAllTimersAsync();
  return clip;
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  log = [];
  broken = '';
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('records the two seconds before each flash, and nothing between them', async () => {
  const clip = await record();
  expect(log).toEqual([
    [2000, 'watch'],
    [2000, 'new'],
    [2000, 'start'],
    [4000, 'pause'],
    [7000, 'resume'],
    [9000, 'stop'],
    [9000, 'let go'],
  ]);
  expect([clip?.size, clip?.type]).toEqual([4, 'video/webm;codecs=vp8']);
});
it('is no clip without a recorder, or in a browser that can’t watch a canvas', async () => {
  expect(await record({ of: {} as HTMLCanvasElement })).toBe(null);
  vi.stubGlobal('MediaRecorder', undefined);
  expect(await record()).toBe(null);
  expect(log).toEqual([]);
});
it('is no clip when anything fails, and still lets go', async () => {
  for (broken of ['new', 'start', 'pause', 'resume']) {
    log = [];
    vi.setSystemTime(0);
    expect(await record()).toBe(null);
    expect(log.at(-1)![1]).toBe('let go');
  }
});
it('stops at once and keeps nothing when they leave', async () => {
  const run = new AbortController();
  const clip = recordClip(canvas, START, 2, run.signal);
  await vi.advanceTimersByTimeAsync(3000);
  run.abort();
  expect(await clip).toBe(null);
  expect(log.slice(-2)).toEqual([
    [3000, 'stop'],
    [3000, 'let go'],
  ]);
});
it('is still kept when the last photo is ready before the clip', async () => {
  const run = new AbortController();
  const clip = recordClip(canvas, START, 2, run.signal);
  await vi.advanceTimersByTimeAsync(9050);
  run.abort();
  await vi.runAllTimersAsync();
  expect((await clip)?.size).toBe(4);
});
it('is named after what the browser made', () => {
  expect(clipName(new Blob([], { type: 'video/mp4;codecs=avc1' }))).toBe('photobooth-clip.mp4');
  expect(clipName(new Blob([], { type: 'video/webm;codecs=vp8' }))).toBe('photobooth-clip.webm');
});
