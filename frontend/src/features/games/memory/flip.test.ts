import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FLIP_MS, follow } from './useFlip';

const rice = { id: 'rice', name: 'Rice', twin: true };
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('holds on to a face just long enough for the card to turn back', () => {
  const show = vi.fn();
  follow(rice, show);
  follow(null, show);
  vi.advanceTimersByTime(FLIP_MS - 1);
  expect(show.mock.calls).toEqual([[rice]]);
  vi.advanceTimersByTime(1);
  expect(show).toHaveBeenLastCalledWith(null);
});
it('doesn’t forget a face that shows again in time', () => {
  const show = vi.fn();
  follow(null, show)?.();
  vi.advanceTimersByTime(FLIP_MS);
  expect(show).not.toHaveBeenCalled();
});
