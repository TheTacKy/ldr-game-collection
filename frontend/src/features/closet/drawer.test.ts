import { expect, test } from 'vitest';
import { BASICS } from '../avatar/look';
import { EMPTY, putAvatar, type Shelf } from './closet';
import { Drawer, type Storage } from './drawer';

const add = (id: string) => (shelf: Shelf) => putAvatar(shelf, { id, look: BASICS[0], face: null });
const ids = ({ avatars }: Shelf) => avatars.map((avatar) => avatar.id);
/** A browser that stores things until `broken` is set. */
function browser() {
  const kept = new Map<string, Shelf>(),
    state = { broken: false };
  const storage: Storage = async (owner, step) => {
    if (state.broken) throw new DOMException('No room', 'QuotaExceededError');
    const shelf = kept.get(owner) ?? EMPTY,
      next = step ? step(shelf) : shelf;
    kept.set(owner, next);
    return next;
  };
  return { storage, state };
}

test('everybody has a shelf of their own', async () => {
  const drawer = new Drawer(browser().storage);
  await drawer.change('guest', add('a'));
  await drawer.change('maya', add('b'));
  expect([ids(await drawer.read('guest')), ids(await drawer.read('maya'))]).toEqual([['a'], ['b']]);
  expect(await drawer.read('leo')).toEqual(EMPTY);
  await drawer.clear('maya');
  expect([ids(await drawer.read('guest')), ids(await drawer.read('maya'))]).toEqual([['a'], []]);
});
test('a browser that stores nothing still keeps them until the page closes', async () => {
  const { storage, state } = browser();
  state.broken = true;
  const drawer = new Drawer(storage);
  expect(await drawer.read('guest')).toEqual(EMPTY);
  await drawer.change('guest', add('a'));
  expect(ids(await drawer.read('guest'))).toEqual(['a']);
  expect(drawer.lasts).toBe(false);
});
test('nothing is lost when the browser stops storing halfway', async () => {
  const { storage, state } = browser();
  const drawer = new Drawer(storage);
  await drawer.change('guest', add('a'));
  state.broken = true;
  expect(ids(await drawer.change('guest', add('b')))).toEqual(['a', 'b']);
});
test('a full shelf is a problem to tell about, not a broken browser', async () => {
  const drawer = new Drawer(browser().storage);
  for (const id of 'abcdefgh') await drawer.change('guest', add(id));
  await expect(drawer.change('guest', add('i'))).rejects.toThrow(/8 saved avatars/);
  expect(drawer.lasts).toBe(true);
  expect(ids(await drawer.read('guest'))).toHaveLength(8);
});
