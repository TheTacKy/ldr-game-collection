import { expect, it } from 'vitest';
import type { Person, Spot } from '../room/room';
import { noteOn, statusLine, waitingLine } from './status';

const spot = (id: string, name: string, more = {}): Spot => ({
  ...{ id, name, section: 'Bonding', x: 0, y: 0, w: 1, h: 1, needsCameras: false },
  ...more,
});
const spots = [spot('booth', 'Photobooth', { needsCameras: true }), spot('four', 'Four in a row')];
const person = (id: string, name: string, at: string | null, camera = true) => ({ id, name, at, camera }) as Person;
const say = (mine: string | null, theirs: string | null, camera = true) =>
  statusLine([person('m', 'Maya', mine), person('l', 'Leo', theirs, camera)], 'm', spots);
const whisper = (mine: string | null, theirs: string | null) =>
  waitingLine([person('m', 'Maya', mine), person('l', 'Leo', theirs)], 'm', spots);

it('says where the other person is waiting', () => {
  expect(say(null, 'four')).toBe('Leo is waiting at Four in a row');
  expect(say('booth', 'four')).toBe('Leo is waiting at Four in a row');
  expect(say(null, null)).toBe('');
});
it('leaves your own waiting to screen readers, while the other person waits nowhere', () => {
  expect(say('four', null)).toBe('');
  expect(whisper('four', null)).toBe('You’re waiting at Four in a row');
  expect([whisper('booth', 'four'), whisper('four', 'four'), whisper(null, null)]).toEqual(['', '', '']);
});
it('nobody waits at a game that cannot start', () => {
  expect(say('booth', 'booth', false)).toBe('Photobooth needs both cameras');
});
it('a spot says why its game cannot start', () => {
  const [booth, four] = spots as [Spot, Spot];
  const both = [person('m', 'Maya', null), person('l', 'Leo', null, false)];
  expect([booth, four].map((s) => noteOn(s, both))).toEqual(['Needs both cameras', '']);
  expect(noteOn(booth, [both[0]!])).toBe('');
});
