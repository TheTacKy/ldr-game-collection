import { expect, it, vi } from 'vitest';
import { PhotoInbox, type Presence } from './photoInbox';

const blob = new Blob(['photo']);
const { signal } = new AbortController();

it('keeps this round’s photos, whatever else a friend sends', async () => {
  const inbox = new PhotoInbox();
  inbox.clear(3);
  inbox.add('a', { round: 3, index: 0, blob });
  // Another round must not throw away this one, and made-up numbers must not fill the memory.
  for (const round of [2, 4, 1e9]) inbox.add('b', { round, index: 0, blob });
  for (const index of [-1, 0.5, 20, 1e6]) inbox.add('b', { round: 3, index, blob });
  expect([...(await inbox.gather(0, ['a', 'b'], (id) => (id === 'a' ? 'here' : 'gone'), signal)).keys()]).toEqual([
    'a',
  ]);
  for (const index of [-1, 0.5, 20, 1e6]) expect((await inbox.gather(index, ['b'], () => 'gone', signal)).size).toBe(0);
});

it('gives a friend whose connection dropped a few seconds to come back, not the full wait', async () => {
  vi.useFakeTimers();
  try {
    const waited = async (presence: Presence) => {
      const inbox = new PhotoInbox(),
        started = Date.now();
      let took = 0;
      void inbox.gather(0, ['a'], () => presence, signal).then(() => (took = Date.now() - started));
      await vi.advanceTimersByTimeAsync(40_000);
      return Math.round(took / 1000);
    };
    expect([await waited('gone'), await waited('away'), await waited('here')]).toEqual([0, 15, 30]);
  } finally {
    vi.useRealTimers();
  }
});
