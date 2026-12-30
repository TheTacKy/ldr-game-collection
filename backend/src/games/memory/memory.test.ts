import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { PICTURES, WORDS } from './faces.js';
import { LOOK_MS, MemoryMatch } from './memory.js';

function setUp(kind = 'words') {
  const table = fakeTable({ random: () => 0.999 }); // Leaves the cards in order: 0 and 1 match, 2 and 3…
  const game = new MemoryMatch(table.table);
  const state = () => game.stateFor() as any;
  const turn = (id: string, card: unknown) => game.receive(id, { type: 'turn', card });
  if (kind) game.receive('b', { type: 'choose', kind });
  return { ...table, game, state, turn };
}

test('either person chooses pictures or words, and 24 cards are dealt face down', () => {
  const { game, state } = setUp('');
  game.receive('a', { type: 'choose', kind: 'nope' });
  assert.equal(state().phase, 'choose');
  game.receive('b', { type: 'choose', kind: 'pictures' });
  assert.equal(state().phase, 'play');
  assert.equal(state().cards.length, 24);
  assert.ok(state().cards.every((c: any) => c.face === null && c.by === null));
});
test('a face-down card is never sent, not even what it would match', () => {
  const { state, turn } = setUp();
  const first = state().turn;
  turn(first, 5);
  const text = JSON.stringify(state());
  assert.equal(WORDS.filter((w) => text.includes(`"${w.show}"`)).length, 1);
});
test('a pair is yours and you go again', () => {
  const { state, turn } = setUp();
  const first = state().turn;
  turn(first, 0);
  turn(first, 1);
  assert.deepEqual([state().cards[0].by, state().cards[1].by, state().turn, state().up], [first, first, first, []]);
  assert.ok(state().cards[0].face);
});
test('the same card can’t be its own pair, whatever it is called', () => {
  const { state, turn } = setUp();
  const first = state().turn;
  turn(first, 0);
  for (const card of ['0', [0], 'length', -0.5]) turn(first, card);
  assert.deepEqual([state().up, state().cards[0].by], [[0], null]);
});
test('nothing but a card can be turned over, or every room on the server could be spoiled', () => {
  const { state, turn } = setUp();
  for (const card of ['__proto__', 'constructor', 'map']) turn(state().turn, card);
  assert.deepEqual([state().up, 'by' in Array.prototype], [[], false]);
});
test('two different cards are shown for a moment, then the other person has a turn', () => {
  const { state, turn, pass } = setUp();
  const first = state().turn,
    second = first === 'a' ? 'b' : 'a';
  turn(second, 0); // Not their turn.
  turn(first, 0);
  turn(first, 0); // The same card.
  turn(first, 99);
  turn(first, 'x');
  assert.deepEqual(state().up, [0]);
  turn(first, 2);
  turn(first, 4); // Only two at once.
  assert.deepEqual([state().up, state().turn], [[0, 2], first]);
  pass(LOOK_MS);
  assert.deepEqual([state().up, state().turn, state().cards[0].face], [[], second, null]);
});
test('the cards wait for somebody whose connection dropped', () => {
  const { game, state, turn, pass, here } = setUp();
  const first = state().turn;
  turn(first, 0);
  turn(first, 2);
  here(game, 'b', false);
  pass(LOOK_MS * 5);
  assert.deepEqual(state().up, [0, 2]);
  here(game, 'b', true);
  pass(LOOK_MS);
  assert.deepEqual(state().up, []);
});
test('it ends when every pair is found, and can be dealt again', () => {
  const { game, state, turn } = setUp();
  const first = state().turn;
  for (let card = 0; card < 24; card++) turn(first, card);
  assert.equal(state().phase, 'over');
  game.receive('a', { type: 'again' });
  assert.equal(state().phase, 'choose');
});
test('there are enough different faces', () => {
  for (const faces of [PICTURES, WORDS]) {
    assert.equal(faces.length, 24);
    assert.equal(new Set(faces.map((f) => f.show)).size, 24);
  }
});
