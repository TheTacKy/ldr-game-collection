import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { canRecord, extensionOf, MAX_CLIPS, Replays, type Clip } from './replays';

/** Records nothing, but hands over what it has when it is stopped, a moment later, as a browser does. */
class FakeRecorder {
  static made: FakeRecorder[] = [];
  /** Whether any picture arrives while it records. */
  static pictures = true;
  /** How many were going whenever one started. */
  static busiest: number[] = [];
  static isTypeSupported = (type: string) => type.startsWith('video/webm');
  static get running() {
    return FakeRecorder.made.filter((r) => r.state === 'recording');
  }
  state = 'inactive';
  mimeType: string;
  born = Date.now();
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(
    readonly stream: { tracks: unknown[] },
    { mimeType }: { mimeType: string },
  ) {
    this.mimeType = mimeType;
    FakeRecorder.made.push(this);
  }
  start() {
    this.state = 'recording';
    FakeRecorder.busiest.push(FakeRecorder.running.length);
  }
  stop() {
    if (this.state === 'inactive') throw new Error('already stopped');
    this.state = 'inactive';
    const seconds = (Date.now() - this.born) / 1000;
    setTimeout(() => {
      this.ondataavailable?.({
        data: new Blob([FakeRecorder.pictures ? `${seconds}`.padEnd(3000) : 'header'.padEnd(110)], {
          type: this.mimeType,
        }),
      });
      this.onstop?.();
    });
  }
}

const track = { kind: 'video' } as MediaStreamTrack;
const urls = new Set<string>();
let clips: readonly Clip[] = [];
let replays: Replays;
/** The small copies of the picture that were made to record from. */
let copies: { of: MediaStreamTrack; track: MediaStreamTrack; live: boolean }[];
const settle = () => vi.advanceTimersByTime(1);
/** Acts prompt number `done` for so many seconds, and finishes it. */
const act = (done: number, seconds = 5) => {
  replays.follow(track, { turn: done * 2 + 1, done });
  vi.advanceTimersByTime(seconds * 1000);
  replays.follow(null, { turn: done * 2 + 2, done: done + 1 });
  settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  let made = 0;
  FakeRecorder.made = [];
  FakeRecorder.busiest = [];
  FakeRecorder.pictures = true;
  urls.clear();
  clips = [];
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('MediaStream', class { constructor(readonly tracks: unknown[]) {} }); // prettier-ignore
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const url = `blob:${++made}`;
    urls.add(url);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => void urls.delete(url));
  copies = [];
  replays = new Replays(
    (now) => (clips = now),
    (of) => {
      const copy = {
        of,
        track: { kind: 'video' } as MediaStreamTrack,
        live: true,
        stop: () => void (copy.live = false),
      };
      copies.push(copy);
      return copy;
    },
  );
});
afterEach(() => {
  replays.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('makes one clip for each prompt, of a copy of the picture only', () => {
  act(0);
  act(1);
  expect(clips.map((c) => c.index)).toEqual([0, 1]);
  expect(
    FakeRecorder.made.every((r, i) => r.stream.tracks.length === 1 && r.stream.tracks[0] === copies[i]!.track),
  ).toBe(true);
  expect(FakeRecorder.running).toEqual([]);
});
it('keeps at most the last 30 seconds', async () => {
  for (const [index, seconds] of [5, 29, 31, 45, 74, 90].entries()) {
    act(index, seconds);
    const kept = Number(await clips.at(-1)!.blob.text());
    expect(kept).toBeLessThanOrEqual(30);
    expect(kept).toBeGreaterThanOrEqual(Math.min(seconds, 15) - 0.01);
    expect(FakeRecorder.running).toEqual([]);
  }
});
it('keeps the whole last 30 seconds when the time runs out', async () => {
  for (const [index, seconds] of [30.05, 60.05, 90.05].entries()) {
    act(index, seconds);
    const kept = Number(await clips.at(-1)!.blob.text());
    expect(kept).toBeGreaterThan(29);
    expect(kept).toBeLessThanOrEqual(30);
    expect(Math.max(...FakeRecorder.busiest)).toBeLessThanOrEqual(2);
  }
});
it('keeps the end when somebody guesses a while after the older recording stopped', async () => {
  act(0, 33);
  expect(Number(await clips[0]!.blob.text())).toBeCloseTo(18, 0);
});
it('lets go of the recording it was holding on a no', () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(30_050);
  replays.clear();
  replays.follow(null, { turn: 2, done: 1 });
  vi.advanceTimersByTime(60_000);
  expect([clips, urls.size, FakeRecorder.running]).toEqual([[], 0, []]);
});
it('records while it is on, and stops and lets go of everything as soon as it isn’t', () => {
  act(0);
  replays.update(true, track, { turn: 3, done: 1 });
  expect([FakeRecorder.running.length, clips.length]).toEqual([1, 1]);
  replays.update(false, track, { turn: 3, done: 1 });
  vi.advanceTimersByTime(60_000);
  expect([clips, urls.size, FakeRecorder.running]).toEqual([[], 0, []]);
});
it('never has more than two recorders going', () => {
  replays.follow(track, { turn: 1, done: 0 });
  for (let s = 0; s < 90; s++) {
    vi.setSystemTime(Date.now() - 1); // Timers can be a little early by the clock.
    vi.advanceTimersByTime(1000);
    expect(FakeRecorder.running.length).toBeLessThanOrEqual(2);
  }
});
it('keeps at most 20 clips, and lets go of the oldest', () => {
  for (let i = 0; i < MAX_CLIPS + 3; i++) act(i, 1);
  expect([clips.length, clips[0]!.index, urls.size]).toEqual([20, 3, 20]);
});
it('forgets everything on a no, even what a recorder was still handing over', () => {
  act(0);
  replays.follow(track, { turn: 3, done: 1 });
  vi.advanceTimersByTime(3000);
  replays.follow(null, { turn: 4, done: 2 });
  replays.clear();
  vi.advanceTimersByTime(60_000);
  expect([clips, urls.size, FakeRecorder.running]).toEqual([[], 0, []]);
});
it('stops a recording that is going when they say no', () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(20_000);
  replays.clear();
  vi.advanceTimersByTime(60_000);
  expect([clips, urls.size, FakeRecorder.running, FakeRecorder.made.length]).toEqual([[], 0, [], 2]);
});
it('drops what was acted before a swap', async () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(5000);
  replays.follow(track, { turn: 2, done: 0 });
  vi.advanceTimersByTime(2000);
  replays.follow(null, { turn: 3, done: 1 });
  settle();
  expect(clips.length).toBe(1);
  expect(Number(await clips[0]!.blob.text())).toBe(2);
});
it('stops while somebody is away, and what was recorded until then goes with a swap', () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(5000);
  replays.follow(null, { turn: 1, done: 0 });
  expect(FakeRecorder.running).toEqual([]);
  settle();
  expect(clips.length).toBe(1);
  replays.follow(null, { turn: 2, done: 0 });
  expect([clips.length, urls.size]).toEqual([0, 0]);
});
it('lets go of the last game’s clips when another starts', () => {
  act(0);
  act(1);
  replays.follow(null, { turn: 4, done: 0 }); // Back to choosing, which isn't a new turn.
  expect([clips.length, urls.size]).toEqual([0, 0]);
});
it('keeps what there is when the camera is turned off, which stops the recorder by itself', () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(4000);
  FakeRecorder.made[0]!.stop();
  settle();
  replays.follow(null, { turn: 1, done: 0 });
  settle();
  expect(clips.length).toBe(1);
});
it('plays on without a clip when the recorder can’t start', () => {
  vi.stubGlobal('MediaRecorder', class { constructor() { throw new Error('no'); } }); // prettier-ignore
  expect(() => act(0)).not.toThrow();
  expect(clips).toEqual([]);
});
it('knows whether this browser can record', () => {
  expect(canRecord()).toBe(true);
  vi.stubGlobal('MediaRecorder', undefined);
  expect(canRecord()).toBe(false);
});
it('names the file after what is in it', () => {
  expect([extensionOf('video/webm;codecs=vp8'), extensionOf('video/mp4')]).toEqual(['webm', 'mp4']);
});
it('makes no clip when no picture came, only the beginning of a file', () => {
  act(0);
  FakeRecorder.pictures = false;
  act(1);
  expect([clips.map((c) => c.index), urls.size]).toEqual([[0], 1]);
});
it('makes one copy of the picture for each prompt, and stops it with the recording', () => {
  replays.follow(track, { turn: 1, done: 0 });
  vi.advanceTimersByTime(50_000);
  expect(copies.map(({ of, live }) => [of === track, live])).toEqual([[true, true]]);
  replays.follow(track, { turn: 2, done: 1 });
  expect(copies.map(({ live }) => live)).toEqual([false, true]);
  replays.clear();
  expect(copies.map(({ live }) => live)).toEqual([false, false]);
});
