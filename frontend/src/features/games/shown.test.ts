import { expect, it } from 'vitest';
import { endedAlone, leaveText, nextShown, type Shown } from './shown';

const game = { id: 'photobooth', visit: 3 };
const playing: Shown = { ...game, over: false };
const both = [{}, {}];

it('follows the server while there is nothing to lose', () => {
  expect(nextShown(null, { news: null, ending: null, unsaved: false })).toBeNull();
  expect(nextShown(null, { news: { game, people: both }, ending: null, unsaved: false })).toEqual(playing);
  expect(nextShown(playing, { news: { game: null, people: [{}] }, ending: null, unsaved: false })).toBeNull();
  expect(nextShown(playing, { news: { game, people: both }, ending: 'closed', unsaved: false })).toBeNull();
});
it('gives back the same object while nothing changes', () => {
  expect(nextShown(playing, { news: { game, people: both }, ending: null, unsaved: true })).toBe(playing);
});
it('keeps unsaved photos on screen when the other person has gone', () => {
  const kept = nextShown(playing, { news: { game: null, people: [{}] }, ending: null, unsaved: true });
  expect(kept).toEqual({ ...game, over: true });
  // Somebody coming back doesn't take them away either.
  expect(nextShown(kept, { news: { game: null, people: both }, ending: null, unsaved: true })).toBe(kept);
});
it('keeps unsaved photos when the room ends, also while finding a way back in', () => {
  const kept = nextShown(playing, { news: { game, people: both }, ending: 'closed', unsaved: true });
  expect(kept).toEqual({ ...game, over: true });
  expect(nextShown(kept, { news: null, ending: null, unsaved: true })).toBe(kept);
});
it('goes back when one of them chose to, because they were asked first', () => {
  expect(nextShown(playing, { news: { game: null, people: both }, ending: null, unsaved: true })).toBeNull();
});

it('says why the game is gone when the other person left, and only then', () => {
  const alone = { news: { game: null, people: [{}] }, ending: null };
  expect(endedAlone(playing, null, alone)).toBe(true);
  expect(endedAlone(null, null, alone)).toBe(false);
  expect(endedAlone(playing, { ...playing, over: true }, alone)).toBe(false);
  expect(endedAlone({ ...playing, over: true }, null, alone)).toBe(false);
  expect(endedAlone(playing, null, { ...alone, news: { game: null, people: both } })).toBe(false);
  expect(endedAlone(playing, null, { ...alone, ending: 'closed' })).toBe(false);
});
it('names what would be lost by leaving the room', () => {
  const lost = 'Photos you haven’t downloaded will be lost.';
  expect(leaveText({ over: true, host: true, lost })).toBe(lost);
  expect(leaveText({ over: false, host: true, lost })).toBe(`The room will close for both of you. ${lost}`);
  expect(leaveText({ over: false, host: false, lost: '' })).toBe('You can come back with the same link.');
});
