import { expect, it } from 'vitest';
import { settled, stepped } from './places';

const to = { x: 300, y: 50 };
const leo = { id: 'leo', here: true, session: 1, place: { x: 10, y: 50 } };
const start = settled({}, [leo]);
const step = (x: number, more = {}) => ({ id: 'leo', x, y: 50, ...more });

it('the path starts where somebody was when they said where they are going, and stays while they walk', () => {
  const walking = stepped(stepped(start, step(20, { to })), step(40, { to }));
  expect(walking.leo).toMatchObject({ x: 40, y: 50, path: { from: { x: 10, y: 50 }, to } });
});
it('it stays when they arrive, and goes when they turn away or walk by hand', () => {
  const walking = stepped(start, step(20, { to }));
  expect(stepped(walking, step(300)).leo!.path).toMatchObject({ to });
  expect(stepped(walking, step(40)).leo!.path).toBeNull();
  const elsewhere = { x: 0, y: 0 };
  expect(stepped(walking, step(40, { to: elsewhere })).leo!.path).toEqual({ from: { x: 20, y: 50 }, to: elsewhere });
});
it('news of the room keeps a walk going', () => {
  const walking = stepped(start, step(20, { to }));
  expect(settled(walking, [{ ...leo, place: { x: 20, y: 50 } }]).leo).toBe(walking.leo);
});
it('a dropped or new connection, or being put elsewhere, ends the path', () => {
  const walking = stepped(start, step(20, { to })),
    place = { x: 20, y: 50 };
  for (const news of [{ ...leo, place, here: false }, { ...leo, place, session: 2 }, leo])
    expect(settled(walking, [news]).leo!.path).toBeNull();
  expect(settled(walking, [])).toEqual({});
});
