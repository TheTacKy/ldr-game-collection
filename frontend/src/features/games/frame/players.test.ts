import { expect, it } from 'vitest';
import type { Person } from '../../room/room';
import { playersOf } from './players';

const person = (id: string, name: string, here = true) => ({ id, name, here }) as Person;

it('calls people by name, and you “You”, even when both share a name', () => {
  const { who, theirName, seatOf } = playersOf([person('a', 'Sam'), person('b', 'Sam')], 'b');
  expect([who('a'), who('b'), theirName, seatOf('a'), seatOf('b')]).toEqual(['Sam', 'You', 'Sam', 0, 1]);
});
it('pauses while either connection is lost', () => {
  expect(playersOf([person('a', 'Maya'), person('b', 'Leo')], 'a').paused).toBe(false);
  expect(playersOf([person('a', 'Maya'), person('b', 'Leo', false)], 'a').paused).toBe(true);
});
