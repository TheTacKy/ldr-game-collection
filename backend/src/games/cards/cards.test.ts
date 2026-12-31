import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { checkPacks } from '../packs/checkPacks.js';
import { MOST_KEPT, QuestionCards } from './cards.js';
import { NOTE_MAX, readNote } from './note.js';
import { CLOSING, PACKS, textOf, wildcards } from './packs/index.js';

const itemsOf = (id: string) => PACKS.find((p) => p.id === id)!.items.map(textOf);

/** Starts with one pack, or stays on the packs if there's none. */
function setUp(pack = 'food', random?: () => number) {
  const table = fakeTable({ random });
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
  for (const pack of [...PACKS, wildcards]) for (const item of pack.items) assert.ok(!said.includes(textOf(item)));
});
test('every pack has enough good cards', () => {
  // More than can be on the table and kept at once, so that there's always another to deal.
  checkPacks([...PACKS, wildcards], {
    least: 24,
    longest: 125,
    texts: (item) => (typeof item === 'string' ? [item] : [textOf(item), ...item.sides]),
  });
  assert.equal(wildcards.items.length, 24);
  for (const pack of [...PACKS, wildcards])
    for (const item of pack.items)
      if (typeof item !== 'string') assert.ok(item.sides.every((s) => s.length <= 40));
      else assert.match(item, /[.?…”]$/);
  assert.equal(new Set(CLOSING).size, 10);
  for (const text of CLOSING) assert.doesNotMatch(text, /['"]| {2}/);
});

test('one dig each, for whoever isn’t answering first, and again after Start', () => {
  const { game, state, say, other, begin, take } = setUp();
  say(other(), 'dig');
  take();
  const { picker, turn } = state();
  say(picker, 'dig');
  assert.equal(state().dug, null);
  assert.deepEqual(state().digs, { mine: true, theirs: true });
  game.receive(other(), { type: 'dig', turn: turn - 1 });
  assert.equal(state().dug, null);
  const digger = other();
  say(digger, 'dig');
  say(digger, 'dig');
  assert.deepEqual([state().dug, state().turn, state().phase], [digger, turn, 'answer']);
  assert.deepEqual(
    [state(digger).digs, state(picker).digs],
    [
      { mine: false, theirs: true },
      { mine: true, theirs: false },
    ],
  );
  say('a', 'next');
  assert.equal(state().dug, null);
  take();
  say(picker, 'dig'); // Not first this time.
  assert.equal(state().dug, picker);
  say('a', 'next');
  take();
  say(digger, 'dig');
  assert.equal(state().dug, null);
  say('a', 'next');
  say('a', 'change');
  begin();
  assert.deepEqual(state().digs, { mine: true, theirs: true });
});
test('a dig is only for open questions', () => {
  const sides = setUp('this-or-that');
  sides.take();
  sides.say(sides.other(), 'dig');
  assert.equal(sides.state().dug, null);
  const wild = setUp('food', () => 0.99);
  wild.take(wild.state().cards.findIndex((c: any) => c.wild));
  assert.equal(wild.state().now.wild, true);
  wild.say(wild.other(), 'dig');
  assert.equal(wild.state().dug, null);
});
test('unskip brings back the same cards', () => {
  const { game, state, say, other, take, texts } = setUp();
  const { picker } = state(),
    before = texts();
  say(picker, 'unskip');
  assert.deepEqual([state().canUnskip, texts()], [false, before]);
  say(picker, 'skip');
  assert.equal(state('b').canUnskip, true);
  const { turn } = state();
  game.receive(other(), { type: 'unskip', turn });
  game.receive(picker, { type: 'unskip', turn });
  assert.deepEqual([texts(), state().canUnskip, state().picker], [before, false, picker]);
  for (const pick of [0, 1]) {
    take(pick);
    say(other(), 'skip');
    assert.notDeepEqual(texts(), before);
    say(other(), 'unskip');
    assert.deepEqual([texts(), state().picker], [before, picker]);
  }
  say(picker, 'skip');
  take();
  say('a', 'unskip');
  assert.equal(state().phase, 'answer');
  say('a', 'next');
  assert.equal(state().canUnskip, false);
});
test('unskip puts a card they had kept back with the kept ones', () => {
  const { state, say, take, texts } = setUp();
  take();
  say('a', 'keep');
  const table = texts(),
    { kept, picker } = state();
  say(picker, 'bring', { pick: 0 });
  say('a', 'skip');
  assert.equal(state().saved, 0);
  say('a', 'unskip');
  assert.deepEqual([texts(), state().kept], [table, kept]);
});
test('a skipped card doesn’t come back once its pack is off', () => {
  const { state, say, tick, begin, texts } = setUp();
  say(state().picker, 'skip');
  say('a', 'change');
  begin();
  assert.equal(state().canUnskip, true); // Nothing changed after all.
  say('a', 'change');
  tick('anime');
  tick('food', false);
  begin();
  const now = texts();
  say('a', 'unskip');
  assert.deepEqual([state().canUnskip, texts()], [false, now]);
});
test('a wildcard is never dealt twice in a row', () => {
  const { state, say, take } = setUp('food', () => 0.99); // Whenever one may come, it does.
  const wild = () => state().cards.findIndex((c: any) => c.wild);
  assert.equal(state().cards[wild()].pack, 'Wildcard');
  for (let i = 0; i < 40; i++) {
    assert.equal(state().cards.filter((c: any) => c.wild).length, 1);
    take(wild());
    say('a', i % 2 ? 'next' : 'skip');
    assert.equal(wild(), -1);
    take();
    say('a', 'next');
  }
});
test('taking back a skip doesn’t let two wildcards come in a row', () => {
  let chance = 0.99;
  const { state, say, take, texts } = setUp('food', () => chance);
  const wild = () => state().cards.findIndex((c: any) => c.wild);
  for (const open of [true, false]) {
    const before = texts();
    assert.notEqual(wild(), -1);
    if (open) take(wild());
    say(state().picker, 'skip');
    say(state().picker, 'unskip');
    assert.deepEqual(texts(), before);
    take(wild());
    say('a', 'next');
    assert.equal(wild(), -1);
    take();
    say('a', 'next');
  }
  // Nor when the wildcard came with the skip that was taken back.
  chance = 0;
  while (wild() !== -1) say(state().picker, 'skip');
  chance = 0.99;
  say(state().picker, 'skip');
  assert.notEqual(wild(), -1);
  say(state().picker, 'unskip');
  take();
  say('a', 'next');
  assert.equal(wild(), -1);
});
test('wildcards come about every fifth deal, whatever is ticked, and stay when the packs change', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { state, say, tick, begin, texts } = setUp('food', random);
  let wild = 0;
  for (let i = 0; i < 1000; i++) {
    say(state().picker, 'skip');
    if (state().cards.some((c: any) => c.wild)) wild++;
  }
  assert.ok(wild > 150 && wild < 250, `${wild} of 1000`);
  while (!state().cards.some((c: any) => c.wild)) say(state().picker, 'skip');
  const before = texts();
  say('a', 'change');
  begin();
  assert.deepEqual(texts(), before);
  say('a', 'change');
  tick('anime');
  tick('food', false);
  begin();
  assert.deepEqual(new Set(state().cards.map((c: any) => c.pack)), new Set(['Anime', 'Wildcard']));
});
test('a note is never in the game’s state', () => {
  const { game, state, say, sent, notes, here } = setUp();
  const write = (text: unknown, from = 'a') => game.receive(from, { type: 'note', text });
  write('Too early');
  say('a', 'last');
  write('Too early');
  say('a', 'finish');
  for (const bad of [null, 7, {}, '', ' \n ', 'x'.repeat(NOTE_MAX + 1)]) write(bad);
  here(game, 'b', false);
  write('Nobody there');
  here(game, 'b', true);
  assert.deepEqual([notes, state().noteSent], [[], false]);
  write('Sleep well');
  write('Again');
  assert.deepEqual(notes, [{ from: 'a', text: 'Sleep well' }]);
  assert.deepEqual([state('a').noteSent, state('a').theirNote], [true, false]);
  assert.deepEqual([state('b').noteSent, state('b').theirNote], [false, true]);
  say('b', 'resume');
  say('b', 'last');
  say('b', 'finish');
  write('One is enough');
  write('You too', 'b');
  assert.equal(notes.length, 2);
  assert.doesNotMatch(JSON.stringify([state('a'), state('b'), sent]), /Sleep well|You too/);
});
test('the other person hears that a note is being written, and never what it says', () => {
  const { game, state, say, sent, here } = setUp();
  const write = (on: unknown, from = 'a') => game.receive(from, { type: 'writing', on, text: 'Dear', draft: 'Dear' });
  const writing = () => [state('a').theirWriting, state('b').theirWriting];
  write(true);
  assert.deepEqual(writing(), [false, false]); // Only on the final page.
  say('a', 'last');
  say('a', 'finish');
  for (const bad of [1, 'true', null, {}]) write(bad);
  assert.deepEqual(writing(), [false, false]);
  write(true);
  assert.deepEqual(writing(), [false, true]);
  assert.equal(sent.findLast((m) => m.to === 'b')!.theirWriting, true);
  const before = sent.length;
  write(true);
  assert.equal(sent.length, before);
  write(false);
  assert.deepEqual(writing(), [false, false]);
  write(true);
  game.receive('a', { type: 'note', text: 'Bye' });
  assert.deepEqual(writing(), [false, false]);
  write(true); // Late, when it has been left already.
  assert.deepEqual(writing(), [false, false]);
  write(true, 'b');
  say('a', 'resume');
  assert.deepEqual(writing(), [false, false]);
  say('a', 'last');
  say('a', 'finish');
  write(true, 'b');
  here(game, 'b', false);
  assert.equal(sent.findLast((m) => m.to === 'a')!.theirWriting, false);
  here(game, 'b', true);
  here(game, 'a', false);
  write(true, 'b'); // Their page says so again once it's back, even if the other one isn't yet.
  assert.deepEqual(writing(), [true, false]);
  here(game, 'a', true);
  assert.deepEqual(writing(), [true, false]);
  game.playerChanged('b'); // A reload can come before the old connection has closed.
  assert.equal(sent.findLast((m) => m.to === 'a')!.theirWriting, false);
  assert.doesNotMatch(JSON.stringify([sent, state('a'), state('b')]), /Dear|Bye/);
});
test('a note is tidied, but keeps its lines', () => {
  assert.equal(readNote('  Dear\t you, \r\n\r\n\n\n sleep\u202E\u0000well. \n'), 'Dear you,\n\nsleep well.');
  assert.equal(readNote('💛'.repeat(NOTE_MAX)), '💛'.repeat(NOTE_MAX));
  assert.equal(readNote('💛'.repeat(NOTE_MAX + 1)), null);
});
