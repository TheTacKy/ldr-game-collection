import { beforeEach, expect, it, vi } from 'vitest';
import type { Start } from '../messages';
import { useShoot } from './useShoot';

const heard = vi.hoisted(() => [] as string[]);
/** Runs the hook once, as when the shooting screen opens. `stop` is what closing that screen does. */
const react = vi.hoisted(() => ({
  stop: () => {},
  useRef: (current: unknown) => ({ current }),
  useState: (first: unknown) => [first, () => undefined],
  useEffect(run: () => () => void) {
    react.stop = run();
  },
}));
vi.mock('react', () => react);
vi.mock('../../../../shared/lib/sounds', () => ({ playSound: (name: string) => void heard.push(name) }));
// Every moment waited for comes at once.
vi.mock('../../../../shared/lib/draw', () => {
  // Stopping it while it waits ends the wait, as with the real one.
  const at = async (_: number, signal: AbortSignal) => {
    await null;
    signal.throwIfAborted();
  };
  return { wait: at, waitUntil: at };
});

const take = async () => ({ finished: Promise.resolve(new Blob()), thumbnail: '' });
/** Counts down and takes them, and says what was heard. */
async function shoot(count: number, photos: number, only: number | null = null) {
  await new Promise<void>((done) =>
    useShoot({ count, only, at: 0, every: 20_000 } as Start, { photos, take, onDone: () => done(), onFail: done }),
  );
  return heard.splice(0).join(' ');
}

beforeEach(() => void heard.splice(0));

it('ticks the last three seconds, whatever the timer, and clicks with each photo', async () => {
  for (const count of [3, 5, 10]) {
    expect(await shoot(count, 2)).toBe('tick tick tick shutter tick tick tick shutter');
  }
});
it('clicks for a photo taken again', async () => {
  expect(await shoot(5, 1, 2)).toBe('tick tick tick shutter');
});
it('makes no click for one that is stopped before it is taken', async () => {
  const done = vi.fn();
  useShoot({ count: 3, only: 0, at: 0, every: 20_000 } as Start, { photos: 1, take, onDone: done, onFail: done });
  react.stop();
  await new Promise((later) => setTimeout(later));
  expect(heard).toEqual([]);
  expect(done).not.toHaveBeenCalled();
});
