import { beforeEach, expect, it, vi } from 'vitest';
import type { Booth, Start } from '../../messages';
import { Retaking } from './retaking';

const start = { round: 1002, only: 3 } as Start;
const booth = (state: Partial<Booth>) => ({ retake: null, retaken: null, round: 1001, ...state }) as Booth;
const photo = new Blob(['new']);
const play = vi.fn(() => true),
  onEnd = vi.fn();
let retaking: Retaking;
beforeEach(() => {
  vi.clearAllMocks();
  retaking = new Retaking({ play, onEnd });
});

it('keeps the old photo until both devices have the new one', () => {
  retaking.begin(start);
  expect(retaking.taken(photo)).toBe(true);
  expect(play).toHaveBeenCalledWith({ type: 'retakeDone', round: 1002 });
  retaking.heard(booth({ round: 1002 }), 'me');
  expect(onEnd).not.toHaveBeenCalled();
  retaking.heard(booth({ round: 1002, retaken: 1002 }), 'me');
  retaking.heard(booth({ round: 1002, retaken: 1002 }), 'me');
  expect(onEnd.mock.calls).toEqual([['', { index: 3, blob: photo }]]);
});
it('gives up the new photo when it’s stopped, even at the last moment', () => {
  retaking.begin(start);
  retaking.taken(photo);
  expect(retaking.stop('Stopped')).toBe(true);
  retaking.heard(booth({ round: 1002, retaken: 1002 }), 'me');
  expect(onEnd.mock.calls).toEqual([['Stopped']]);
});
it('tells the other one when it’s stopped here', () => {
  expect(retaking.quit()).toBe(false);
  retaking.begin(start);
  expect(retaking.quit('No camera')).toBe(true);
  expect(play).toHaveBeenCalledWith({ type: 'stop', round: 1002 });
  expect(onEnd.mock.calls).toEqual([['No camera']]);
});
it('leaves whole sets alone', () => {
  expect(retaking.taken(photo)).toBe(false);
  expect(retaking.stop()).toBe(false);
  expect(onEnd).not.toHaveBeenCalled();
});
it('knows when the other one said no', () => {
  const asked = booth({ retake: { index: 2, by: 'me' } });
  expect(retaking.heard(asked, 'me')).toBe(null);
  expect(retaking.heard(booth({}), 'me')).toBe(2);
  expect(retaking.heard(booth({}), 'me')).toBe(null);
  // Not when it began, when we took it back, or when it was theirs.
  retaking.heard(asked, 'me');
  expect(retaking.heard(booth({ round: 1002 }), 'me')).toBe(null);
  retaking.heard(asked, 'me');
  retaking.withdraw(1001, 2);
  expect(play).toHaveBeenCalledWith({ type: 'retakeNo', round: 1001, index: 2 });
  expect(retaking.heard(booth({}), 'me')).toBe(null);
  retaking.heard(booth({ retake: { index: 2, by: 'them' } }), 'me');
  expect(retaking.heard(booth({}), 'me')).toBe(null);
});
