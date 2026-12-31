import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { LOOK_MS, MemoryMatch, SIZES } from './memory.js';
import { PACKS } from './packs/index.js';

const NAMES = [...new Set(PACKS.flatMap((p) => p.items.flatMap((i) => i.faces.map((f) => f.name))))];

function setUp({ size = 'evening', way = 'turns', pack = 'food', begin = true } = {}) {
  const table = fakeTable({ random: () => 0.999 }); // Leaves the cards in order: 0 and 1 match, 2 and 3…
  const game = new MemoryMatch(table.table);
  const state = (id = 'a') => game.stateFor(id) as any;
  /** Something somebody presses, with what they can see. */
  const press = (from: string, type: string, more: object = {}) => {
    const { step, size, way, choice } = state(from);
    game.receive(from, { type, step, size, way, picked: choice.picked, ...more });
  };
  const turn = (card: unknown, from = state().turn) => press(from, 'turn', { card });
  const findAll = () => state().cards.forEach((_: unknown, card: number) => turn(card));
  press('a', 'pack', { id: pack, on: true });
  press('a', 'set', { size });
  press('b', 'set', { way });
  if (begin) press('b', 'begin');
  const other = (id: string) => (id === 'a' ? 'b' : 'a');
  return { ...table, game, state, press, turn, findAll, other };
}

test('it opens ready for twelve pairs from the everyday packs, taking turns', () => {
  const { table } = fakeTable();
  const state = new MemoryMatch(table).stateFor('a') as any;
  assert.deepEqual([state.phase, state.size, state.way, state.choice.ticked], ['choose', 'evening', 'turns', ['mix']]);
});
test('either person sets the size and the way, and every size deals that many different pairs', () => {
  for (const [size, { pairs }] of Object.entries(SIZES)) {
    const { state, findAll } = setUp({ size });
    assert.equal(state('b').cards.length, pairs * 2);
    assert.ok(state().cards.every((c: any) => c.face === null && c.by === null));
    findAll();
    assert.equal(new Set(state().cards.map((c: any) => c.face.id)).size, pairs);
  }
});
test('nobody starts something that was just changed', () => {
  const { state, press } = setUp({ begin: false });
  for (const old of [{ size: 'quick' }, { way: 'together' }, { picked: 'animals' }, { step: 9 }])
    press('a', 'begin', old);
  assert.equal(state().phase, 'choose');
  press('a', 'begin');
  assert.equal(state().phase, 'play');
});
test('junk is refused', () => {
  const { game, state } = setUp({ begin: false });
  const before = JSON.stringify(state());
  for (const junk of ['__proto__', 'constructor', '', null, 3, ['quick'], {}]) {
    game.receive('a', { type: 'set', size: junk });
    game.receive('a', { type: 'set', way: junk });
    game.receive('a', { type: junk, step: state().step });
  }
  assert.equal(JSON.stringify(state()), before);
});
test('a face-down card is never sent, not even what it would match', () => {
  const { sent, state, turn } = setUp({ pack: 'together' });
  assert.equal(NAMES.filter((n) => JSON.stringify(sent).includes(`"${n}"`)).length, 0);
  turn(5);
  for (const text of [JSON.stringify(sent), JSON.stringify(state('b'))])
    assert.equal(NAMES.filter((n) => text.includes(`"${n}"`)).length, 1);
  assert.deepEqual(Object.keys(state().cards[5]).sort(), ['by', 'face']);
  assert.deepEqual(Object.keys(state().cards[5].face).sort(), ['id', 'name', 'twin']);
  assert.deepEqual(Object.keys(state().cards[4]).sort(), ['by', 'face']);
});
test('two different cards can belong together', () => {
  const { state, turn } = setUp({ pack: 'together' });
  turn(0);
  assert.equal(state().cards[0].face.twin, false);
  turn(1);
  const [a, b] = state().cards;
  assert.ok(a.by && a.by === b.by && a.face.name !== b.face.name);
  assert.deepEqual(state().last, [0, 1]);
});
test('a pair is yours and you go again', () => {
  const { state, turn } = setUp();
  const first = state().turn;
  turn(0);
  turn(1);
  assert.deepEqual([state().cards[0].by, state().cards[1].by, state().turn, state().up], [first, first, first, []]);
});
test('the same card can’t be its own pair, whatever it is called', () => {
  const { state, turn } = setUp();
  turn(0);
  for (const card of [0, '0', [0], 'length', -0.5]) turn(card);
  assert.deepEqual([state().up, state().cards[0].by], [[0], null]);
});
test('nothing but a card can be turned over, or every room on the server could be spoiled', () => {
  const { state, turn } = setUp();
  for (const card of ['__proto__', 'constructor', 'map']) turn(card);
  assert.deepEqual([state().up, 'by' in Array.prototype], [[], false]);
});
test('two cards that don’t match are shown for a moment, then the other person has a turn', () => {
  const { state, turn, pass, other } = setUp();
  const first = state().turn;
  turn(0, other(first)); // Not their turn.
  turn(0);
  turn(99);
  assert.deepEqual(state().up, [0]);
  turn(2);
  turn(4); // Only two at once.
  assert.deepEqual([state().up, state().turn, state().misses], [[0, 2], first, 1]);
  pass(LOOK_MS);
  assert.deepEqual([state().up, state().turn, state().cards[0].face], [[], other(first), null]);
});
test('a press meant for the last two cards can’t turn one of the next', () => {
  const { state, press, turn } = setUp();
  const { step, turn: me } = state();
  turn(0);
  press(me, 'turn', { step, card: 1 }); // Quicker than the answer to the first press, which is fine.
  assert.equal(state().cards[1].by, me);
  press(me, 'turn', { step, card: 2 });
  assert.deepEqual(state().up, []);
});
test('together, one turns the first card and the other the second, and they take turns to begin', () => {
  const { state, turn, pass, other } = setUp({ way: 'together' });
  const first = state().turn,
    second = other(first);
  turn(0);
  assert.equal(state().turn, second);
  turn(1, first); // That's for the other to do.
  assert.deepEqual(state().up, [0]);
  turn(1);
  assert.deepEqual([state().cards[0].by !== null, state().turn], [true, second]);
  turn(2);
  assert.equal(state().turn, first);
  turn(4);
  assert.deepEqual([state().misses, state().target], [1, SIZES.evening.target]);
  pass(LOOK_MS);
  assert.deepEqual([state().up, state().turn], [[], first]);
});
test('the cards wait for somebody whose connection dropped', () => {
  const { game, state, turn, pass, here } = setUp();
  turn(0);
  turn(2);
  here(game, 'b', false);
  pass(LOOK_MS * 5);
  assert.deepEqual(state().up, [0, 2]);
  here(game, 'b', true);
  pass(LOOK_MS);
  assert.deepEqual(state().up, []);
});
test('at the end each keeps a card in secret, and both are shown together', () => {
  const { state, press, findAll } = setUp();
  findAll();
  assert.equal(state().phase, 'keep');
  for (const card of ['0', -1, 99, null, '__proto__']) press('a', 'keep', { card });
  assert.equal(state().mine, null);
  press('a', 'keep', { card: 2 });
  press('a', 'keep', { card: 4 }); // They can change their mind while they wait.
  assert.deepEqual([state('a').mine, state('b').mine, state('b').theyKept, state('b').kept], [4, null, true, []]);
  press('b', 'keep', { card: 0 });
  assert.equal(state().phase, 'over');
  assert.deepEqual(
    state('b').kept.map((k: any) => [k.id, k.face.name]),
    [
      ['a', state().cards[4].face.name],
      ['b', state().cards[0].face.name],
    ],
  );
  assert.equal(state().fit, null);
});
test('it notices when they keep the same card, or two that belong together', () => {
  for (const [pack, fit] of [
    ['food', 'same'],
    ['together', 'partners'],
  ]) {
    const { state, press, findAll } = setUp({ pack });
    findAll();
    press('a', 'keep', { card: 2 });
    press('b', 'keep', { card: 3 });
    assert.equal(state().fit, fit);
  }
});
test('they can play again as it was with new cards, or change something first', () => {
  const { state, press, findAll } = setUp({ size: 'quick', way: 'together' });
  const finish = () => {
    findAll();
    const names = state().cards.map((c: any) => c.face.name);
    press('a', 'keep', { card: 0 });
    press('b', 'keep', { card: 0 });
    return names;
  };
  const before = finish(),
    { step } = state();
  press('a', 'begin');
  assert.deepEqual([state().phase, state().cards.length, state().misses], ['play', 16, 0]);
  assert.ok(finish().every((n: string) => !before.includes(n)));
  press('b', 'change');
  assert.deepEqual([state().phase, state().size, state().way, state().cards], ['choose', 'quick', 'together', []]);
  press('a', 'begin', { step }); // Pressed before the change arrived.
  assert.equal(state().phase, 'choose');
});
/** Two cards up that don’t match. */
function wrong(options = {}) {
  const made = setUp(options);
  made.turn(0);
  made.turn(2);
  return made;
}
test('both seen turns them back at once', () => {
  const { state, press, pass, other } = wrong();
  const first = state().turn;
  press('a', 'seen');
  press('b', 'seen');
  assert.deepEqual([state().up, state().seen, state().turn], [[], [], other(first)]);
  pass(LOOK_MS * 2); // The timer was called off, so the turn doesn’t come straight back.
  assert.equal(state().turn, other(first));
});
test('one is not enough', () => {
  const { state, press, pass } = wrong();
  press('a', 'seen');
  press('a', 'seen'); // A double click counts once.
  assert.deepEqual([state().up, state().seen], [[0, 2], ['a']]);
  pass(LOOK_MS);
  assert.deepEqual([state().up, state().seen], [[], []]);
});
test('a late “got it” can’t count for the next two cards, and there is nothing to see with one up', () => {
  const { state, press, turn, pass } = wrong();
  const { step } = state();
  pass(LOOK_MS);
  turn(0);
  press('a', 'seen');
  assert.deepEqual(state().seen, []);
  turn(2);
  press('a', 'seen', { step });
  press('b', 'seen', { step });
  assert.deepEqual([state().up, state().seen], [[0, 2], []]);
});
test('who has seen them is kept while somebody is away', () => {
  const { game, state, press, pass, here } = wrong();
  press('a', 'seen');
  here(game, 'b', false);
  press('b', 'seen'); // Not while it’s paused.
  assert.deepEqual([state().up, state('b').seen], [[0, 2], ['a']]);
  here(game, 'b', true);
  pass(LOOK_MS);
  assert.deepEqual(state().up, []);
});
test('a hint holds the partner and one other', () => {
  for (const way of ['turns', 'together']) {
    const { state, turn, press } = setUp({ way });
    turn(5);
    const me = state().turn;
    press(me, 'hint');
    const { hinted, cards, hints } = state();
    assert.equal(hinted.length, 2);
    assert.ok(hinted.includes(4) && !hinted.includes(5));
    assert.deepEqual(
      hinted,
      [...hinted].sort((x: number, y: number) => x - y),
    ); // The order says nothing.
    assert.ok(hinted.every((i: number) => !cards[i].face && !cards[i].by));
    assert.equal(hints[me], 0);
    assert.deepEqual(state('b').hinted, hinted); // Both see it, also after a reload.
    turn(7);
    assert.deepEqual(state().hinted, []);
  }
});
test('one hint each', () => {
  const { state, turn, press, pass, other } = setUp();
  const first = state().turn;
  for (const who of [first, other(first)]) {
    turn(0);
    press(who, 'hint');
    assert.equal(state().hinted.length, 2);
    press(who, 'hint');
    turn(2);
    pass(LOOK_MS);
  }
  turn(0);
  press(first, 'hint');
  assert.deepEqual([state().hinted, state().hints], [[], { a: 0, b: 0 }]);
});
test('no hint without a card up', () => {
  const { state, press, turn, findAll, other } = setUp({ size: 'quick' });
  const me = state().turn;
  press(me, 'hint');
  turn(0);
  press(other(me), 'hint'); // Not their go.
  assert.deepEqual([state().hinted, state().hints], [[], { a: 1, b: 1 }]);
  turn(2);
  press(me, 'hint'); // Two up.
  assert.deepEqual([state().hinted, state().hints], [[], { a: 1, b: 1 }]);
});
test('no hint when only one card is left face down', () => {
  const { state, turn, press } = setUp({ size: 'quick' });
  for (let card = 0; card < 15; card++) turn(card);
  press(state().turn, 'hint');
  assert.deepEqual([state().hinted, state().hints], [[], { a: 1, b: 1 }]);
});
test('new cards bring new hints', () => {
  const { state, turn, press, findAll } = setUp({ size: 'quick' });
  turn(0);
  press(state().turn, 'hint');
  turn(1);
  findAll();
  press('a', 'keep', { card: 0 });
  press('b', 'keep', { card: 0 });
  press('a', 'begin');
  assert.deepEqual([state().hints, state().hinted, state().seen], [{ a: 1, b: 1 }, [], []]);
});
test('nothing about unturned faces is sent', () => {
  const { sent, state, turn, press } = setUp({ pack: 'together' });
  turn(5);
  press(state().turn, 'hint');
  turn(7);
  press('a', 'seen');
  for (const message of sent) {
    const shown = message.cards.filter((c: any) => c.face).length;
    assert.equal(shown, message.up.length);
  }
  assert.equal(NAMES.filter((n) => JSON.stringify(state('b')).includes(`"${n}"`)).length, 2);
});
