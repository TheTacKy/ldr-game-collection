import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { Choice } from './choice.js';
import type { Pack, PackKind } from './pack.js';

const pack = (id: string, kind: PackKind, size = 10): Pack => ({
  id,
  name: id,
  about: `All about ${id}`,
  kind,
  items: Array.from({ length: size }, (_, i) => `${id}-${i}`),
});
const PACKS = [
  pack('food', 'everyday'),
  pack('animals', 'everyday', 3),
  pack('anime', 'everyday'),
  pack('sweet', 'personal'),
];
function setUp() {
  const choice = new Choice(fakeTable().table, 'words', PACKS);
  const tick = (id: unknown, on: unknown = true, from = 'a') => choice.receive(from, { type: 'pack', id, on });
  return { choice, tick, from: (n: number) => choice.deal(n).map((d) => d.pack.id) };
}

test('it starts as a mix of the everyday packs', () => {
  const { choice } = setUp();
  assert.equal(choice.picked, 'food animals anime');
  assert.deepEqual(choice.stateFor('a').ticked, ['mix']);
});
test('any packs can be ticked together, and there is always something to play', () => {
  const { choice, tick } = setUp();
  tick('anime');
  assert.deepEqual([choice.picked, choice.stateFor('b').ticked], ['anime', ['anime']]); // One pack instead of all of them.
  tick('food');
  assert.equal(choice.picked, 'food anime');
  tick('mix');
  assert.deepEqual(choice.stateFor('b').ticked, ['mix']);
  tick('food');
  tick('food', false);
  assert.deepEqual(choice.stateFor('b').ticked, ['mix']);
});
test('a personal pack needs both, and nobody is told that the other has not said yes', () => {
  const { choice, tick } = setUp();
  const before = JSON.stringify(choice.stateFor('b'));
  tick('sweet');
  assert.equal(choice.picked, 'food animals anime');
  assert.equal(JSON.stringify(choice.stateFor('b')), before);
  assert.deepEqual(choice.stateFor('a').ticked, ['mix', 'sweet']);
  tick('sweet', true, 'b');
  assert.equal(choice.picked, 'food animals anime sweet');
  tick('mix', false);
  assert.equal(choice.picked, 'sweet');
  tick('sweet', false, 'b'); // Either can change their mind, and there's still something left.
  assert.equal(choice.picked, 'food animals anime');
});
test('junk changes nothing', () => {
  const { choice, tick } = setUp();
  for (const id of ['__proto__', 'constructor', '', null, 3, ['food'], 'nothing']) assert.equal(tick(id), false);
  for (const on of [1, 'true', null]) assert.equal(tick('food', on), false);
  assert.equal(tick('mix'), false);
  assert.equal(choice.picked, 'food animals anime');
});
test('packs take turns, nothing comes twice, and a small pack runs out quietly', () => {
  const { choice, tick, from } = setUp();
  const packs = from(6);
  assert.equal(packs.filter((p) => p === 'food').length, 2);
  const all = choice.deal(100).map((d) => d.item);
  assert.deepEqual([all.length, new Set(all).size], [23, 23]);
  tick('anime');
  assert.deepEqual(from(2), ['anime', 'anime']);
});
test('the items themselves are never part of the choice', () => {
  const { choice } = setUp();
  assert.ok(!JSON.stringify(choice.stateFor('a')).includes('food-0'));
});
