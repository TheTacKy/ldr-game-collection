import { expect, it } from 'vitest';
import type { Person, Spot } from '../room/room';
import { noteOn, statusLine } from './status';

const spot = (id: string, name: string, more = {}): Spot => ({
  ...{ id, name, section: 'Bonding', x: 0, y: 0, w: 1, h: 1, needsCameras: false, built: true },
  ...more,
});
const spots = [
  spot('booth', 'Photobooth', { needsCameras: true }),
  spot('four', 'Four in a row'),
  spot('cards', 'Question cards', { built: false }),
];
const person = (id: string, name: string, at: string | null, camera = true) => ({ id, name, at, camera }) as Person;
const say = (mine: string | null, theirs: string | null, camera = true) =>
  statusLine([person('m', 'Maya', mine), person('l', 'Leo', theirs, camera)], 'm', spots);

it('says who is waiting, and where', () => {
  expect(say(null, 'four')).toBe('Leo is waiting at Four in a row');
  expect(say('four', null)).toBe('You’re waiting at Four in a row');
  expect(say('booth', 'four')).toBe('Leo is waiting at Four in a row');
  expect(say(null, null)).toBe('');
});
it('nobody waits at a game that cannot start', () => {
  expect(say(null, 'cards')).toBe('');
  expect(say('booth', 'booth', false)).toBe('Photobooth needs both cameras');
});
it('a spot says why its game cannot start', () => {
  const [booth, four, cards] = spots as [Spot, Spot, Spot];
  const both = [person('m', 'Maya', null), person('l', 'Leo', null, false)];
  expect([booth, four, cards].map((s) => noteOn(s, both))).toEqual(['Needs both cameras', '', 'Coming soon']);
  expect(noteOn(booth, [both[0]!])).toBe('');
});
