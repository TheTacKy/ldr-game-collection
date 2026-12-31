import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { checkPacks } from '../packs/checkPacks.js';
import { MOST_KEPT, QuestionCards } from './cards.js';
import { CLOSING, PACKS, textOf } from './packs/index.js';

const itemsOf = (id: string) => PACKS.find((p) => p.id === id)!.items.map(textOf);

/** Starts with one pack, or stays on the packs if there's none. */
function setUp(pack = 'food') {
  const table = fakeTable();
  const game = new QuestionCards(table.table);
  const state = (id = 'a') => game.stateFor(id) as any;
  const tick = (id: string, on = true, from = 'a') => game.receive(from, { type: 'pack', id, on });
  const begin = () => game.receive('a', { type: 'begin', picked: state().choice.picked });
  const say = (id: string, type: string, more = {}) => game.receive(id, { type, turn: state().turn, ...more });
  const other = () => (state().picker === 'a' ? 'b' : 'a');
  const take = (pick = 0) => say(state().picker, 'take', { pick });
  const texts = () => state().cards.map((c: any) => c.text);
  if (pack) {
    tick(pack);
    begin();
  }
  return { ...table, game, state, tick, begin, say, other, take, texts };
}

test('it opens on the packs, and Start puts two cards from the chosen ones on the table', () => {
  const { game, state, tick, begin, texts } = setUp('');
  assert.deepEqual([state().phase, state().cards], ['choose', []]);
  tick('food');
  game.receive('b', { type: 'begin', picked: 'anime' }); // Not what is ticked.
  assert.equal(state().phase, 'choose');
  begin();
  assert.equal(state().phase, 'pick');
  assert.deepEqual(new Set(texts()), new Set(itemsOf('food').slice(0, 2)));
  assert.deepEqual(state('b').cards, state('a').cards);
  assert.equal(state().cards[0].pack, 'Food');
});
test('one person picks and answers first, then they swap, and the card left behind stays', () => {
  const { state, say, other, take, texts } = setUp();
  const [first, second] = texts(),
    { picker } = state();
  say(other(), 'take', { pick: 0 });
  for (const pick of [2, -1, '0', null, 0.5, 'length']) say(picker, 'take', { pick });
  assert.equal(state().phase, 'pick');
  take(0);
  assert.deepEqual([state().phase, state().now.text, state().picker], ['answer', first, picker]);
  say(picker, 'next');
  assert.deepEqual([state().phase, state().now], ['pick', null]);
  assert.notEqual(state().picker, picker);
  assert.deepEqual(texts(), [itemsOf('food')[2], second]);
});
test('pressing at the same time moves on once', () => {
  const { game, state, take } = setUp();
  take();
  const { turn, picker } = state();
  game.receive('a', { type: 'next', turn });
  game.receive('b', { type: 'next', turn });
  game.receive('b', { type: 'take', turn, pick: 0 });
  assert.equal(state().phase, 'pick');
  assert.notEqual(state().picker, picker);
});
test('skipping leaves the pick with the same person', () => {
  const { state, say, other, take, texts } = setUp();
  const { picker } = state(),
    [first, second] = texts();
  take(1);
  say(other(), 'skip'); // Either may, whoever picked it.
  assert.deepEqual([state().phase, state().picker, texts()[0]], ['pick', picker, first]);
  assert.notEqual(texts()[1], second);
  const before = texts();
  say(other(), 'skip');
  assert.deepEqual(texts(), before);
  say(picker, 'skip'); // Neither of the two.
  assert.ok(texts().every((t: string) => !before.includes(t)));
  assert.equal(state().picker, picker);
});
test('this or that: nobody is sent a side before both have chosen', () => {
  const { state, say, sent, take, other, texts } = setUp('this-or-that');
  assert.equal(state().cards[0].sides.length, 2);
  assert.match(texts()[0], / or .+\?$/);
  take();
  say('a', 'side', { pick: 1 });
  assert.deepEqual([state('a').mine, state('a').theirs], [1, null]);
  const { mine, theirs, waiting } = state('b');
  assert.deepEqual([mine, theirs, waiting], [null, null, true]);
  const told = sent.filter((m) => m.to === 'b').at(-1)!;
  say('a', 'side', { pick: 0 }); // Changing it looks the same to the other person.
  assert.deepEqual(sent.filter((m) => m.to === 'b').at(-1), told);
  for (const pick of [2, '1', null, -1]) say('b', 'side', { pick });
  say(other(), 'next');
  assert.deepEqual([state('b').mine, state().phase], [null, 'answer']);
  say('b', 'side', { pick: 1 });
  assert.deepEqual([state('a').mine, state('a').theirs], [0, 1]);
  assert.deepEqual([state('b').mine, state('b').theirs], [1, 0]);
  say('a', 'side', { pick: 1 });
  say('a', 'skip');
  assert.deepEqual([state('a').mine, state().phase], [0, 'answer']);
  say('b', 'next');
  take();
  assert.deepEqual([state('a').mine, state('a').theirs, state('a').waiting], [null, null, false]);
});
test('questions have no sides to choose', () => {
  const { state, say, take } = setUp();
  take();
  say('a', 'side', { pick: 1 });
  assert.equal(state().mine, null);
});
test('a card can be kept for later and brought back, up to ten', () => {
  const { state, say, other, take, texts } = setUp();
  const { picker } = state(),
    [first] = texts();
  take(0);
  say(other(), 'keep');
  assert.deepEqual([state().phase, state().picker, state().kept[0].text], ['pick', picker, first]);
  const table = texts();
  say(other(), 'bring', { pick: 0 });
  say(picker, 'bring', { pick: 1 });
  assert.equal(state().phase, 'pick');
  say(picker, 'bring', { pick: 0 });
  assert.deepEqual([state().now.text, state().saved], [first, 0]);
  say('a', 'next');
  assert.deepEqual(texts(), table); // Both cards on the table waited.
  for (let i = 0; i < MOST_KEPT + 3; i++) {
    take(0);
    say('a', 'keep');
    if (state().phase === 'answer') say('a', 'skip');
  }
  assert.equal(state().saved, MOST_KEPT);
});
test('what is on the table or kept is never dealt again', () => {
  const { state, say, take, texts } = setUp();
  take(0);
  say('a', 'keep');
  const kept = state().kept[0].text;
  let last = '';
  for (let i = 0; i < 80; i++) {
    assert.equal(new Set([...texts(), kept, last]).size, 4);
    last = texts()[0];
    take(0);
    say('a', 'next');
  }
});
test('packs can change in the middle, and kept cards stay', () => {
  const { state, say, tick, begin, take, texts } = setUp();
  take(0);
  say('a', 'keep');
  const { picker } = state(),
    before = texts();
  say('b', 'change');
  assert.deepEqual([state().phase, state().saved], ['choose', 1]);
  begin();
  assert.deepEqual([texts(), state().picker], [before, picker]); // Nothing changed after all.
  say('b', 'change');
  tick('anime');
  tick('mix');
  tick('mix', false);
  begin();
  assert.deepEqual([state().phase, state().kept.length, state().picker], ['pick', 1, picker]);
  assert.ok(state().cards.every((c: any) => c.pack === 'Anime'));
});
test('a personal pack needs both, and its cards go away if either changes their mind', () => {
  const { state, say, tick, begin, take } = setUp();
  const flirty = () => [...state().cards, ...state().kept].filter((c: any) => c.pack === 'Flirty').length;
  say('a', 'change');
  tick('flirty', true, 'a');
  tick('food', false);
  tick('mix', false);
  begin();
  assert.equal(flirty(), 0);
  say('a', 'change');
  tick('flirty', true, 'b');
  tick('mix', false);
  begin();
  assert.equal(flirty(), 2);
  take(0);
  say('a', 'keep');
  assert.equal(flirty(), 3);
  say('a', 'change');
  const shown = JSON.stringify([state('a').saved, state('a').kept, state('a').cards]);
  tick('flirty', false, 'b');
  // The other person isn't told by anything on their page.
  assert.equal(JSON.stringify([state('a').saved, state('a').kept, state('a').cards]), shown);
  begin();
  assert.equal(flirty(), 0);
  say('a', 'change');
  tick('flirty', true, 'b');
  begin();
  assert.equal(state().kept.length, 1);
});
test('one last card ends it, and they can keep going', () => {
  const { state, say, take, texts } = setUp();
  const { picker } = state(),
    [, second] = texts();
  take(0);
  say('b', 'last');
  assert.equal(state().phase, 'last');
  assert.ok(CLOSING.includes(state().now.text));
  say('a', 'keep');
  say('a', 'next');
  assert.equal(state().phase, 'last');
  say('a', 'finish');
  assert.deepEqual([state().phase, state().now], ['over', null]);
  say('b', 'resume');
  assert.deepEqual([state().phase, texts()[1]], ['pick', second]);
  assert.notEqual(state().picker, picker); // The card before it counted.
  say('b', 'last');
  assert.ok(CLOSING.includes(state().now.text));
  say('b', 'resume');
  assert.equal(state().phase, 'pick');
});
test('nothing moves while somebody is away', () => {
  const { game, state, take, here } = setUp();
  here(game, 'b', false);
  take();
  assert.equal(state().phase, 'pick');
  here(game, 'b', true);
  take();
  assert.equal(state().phase, 'answer');
});
test('questions stay on the server until they are dealt', () => {
  const { state, sent } = setUp('');
  const said = JSON.stringify([state(), sent]);
  for (const pack of PACKS) for (const item of pack.items) assert.ok(!said.includes(textOf(item)));
});
test('every pack has enough good cards', () => {
  // More than can be on the table and kept at once, so that there's always another to deal.
  checkPacks(PACKS, {
    least: 24,
    longest: 125,
    texts: (item) => (typeof item === 'string' ? [item] : [textOf(item), ...item.sides]),
  });
  for (const pack of PACKS)
    for (const item of pack.items)
      if (typeof item !== 'string') assert.ok(item.sides.every((s) => s.length <= 40));
      else assert.match(item, /[.?…”]$/);
  assert.equal(new Set(CLOSING).size, 10);
  for (const text of CLOSING) assert.doesNotMatch(text, /['"]| {2}/);
});
