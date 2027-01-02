import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import type { PackKind } from '../packs/pack.js';
import { likely, number, pick, write, type Question, type QuizPack } from './question.js';
import { Quiz } from './quiz.js';

const many = (n: number, make: (i: number) => Question) => Array.from({ length: n }, (_, i) => make(i));
const pack = (id: string, kind: PackKind, items: Question[]): QuizPack => ({ id, name: id, about: id, kind, items });
const PACKS = [
  pack('food', 'everyday', [
    ...many(10, (i) => pick(`pick-${i}`, ['Tea', 'Coffee'], `more-pick-${i}`)),
    ...many(10, (i) => write(`write-${i}`, `more-write-${i}`)),
    ...many(6, (i) => likely(`likely-${i}`, `more-likely-${i}`)),
  ]),
  pack(
    'numbers',
    'everyday',
    many(4, (i) => number(`number-${i}`, 0, 10, `more-number-${i}`)),
  ),
  pack(
    'sweet',
    'personal',
    many(4, (i) => write(`sweet-${i}`, `more-sweet-${i}`)),
  ),
];

function setUp({ length = 'usual', packs = PACKS }: { length?: string; packs?: QuizPack[] } = {}) {
  const table = fakeTable();
  const game = new Quiz(table.table, packs);
  game.receive('a', { type: 'pack', id: 'food', on: true });
  const state = (id = 'a') => game.stateFor(id) as any;
  const say = (id: string, type: string, more = {}) => game.receive(id, { type, turn: state().turn, ...more });
  const begin = (length: string, picked = state().choice.picked) => say('a', 'begin', { length, picked });
  if (length) begin(length);
  const guesser = () => (state().subject === 'a' ? 'b' : 'a');
  /** Something that fits whatever is being asked. */
  const fine = () => ({ write: 'Toast', pick: 'Tea', number: 3, likely: 'a' })[state().kind as Question['kind']];
  const answer = (id: string, answer: unknown = fine()) => say(id, 'answer', { answer });
  /** Answers and passes the question that's showing. */
  const pass = (right = true) => {
    const { subject, kind } = state();
    answer(subject ?? 'a');
    answer(subject ? guesser() : 'b', kind === 'write' ? 'Pancakes' : undefined);
    if (subject) say(subject, 'mark', { right });
    say('b', 'next');
  };
  const until = (kind: string) => {
    while (state().kind !== kind) {
      assert.notEqual(state().phase, 'over', `never asked a ${kind}`);
      pass(false);
    }
  };
  return { ...table, game, state, say, begin, guesser, answer, pass, until };
}

test('it starts with the packs that person saw, and a length', () => {
  const { state, begin, say } = setUp({ length: '' });
  assert.equal(state().phase, 'choose');
  begin('endless');
  begin('usual', 'food numbers');
  assert.equal(state().phase, 'choose');
  say('b', 'pack', { id: 'numbers', on: true });
  begin('usual', 'food');
  assert.equal(state().phase, 'choose');
  begin('usual');
  assert.deepEqual([state().phase, state().index, state().total], ['answer', 0, 10]);
});
test('a personal pack is only played with once both have ticked it', () => {
  const { state, say, sent } = setUp({ length: '' });
  say('a', 'pack', { id: 'sweet', on: true });
  assert.equal(state('a').choice.picked, 'food');
  assert.ok(!state('b').choice.ticked.includes('sweet'));
  say('b', 'pack', { id: 'sweet', on: true });
  assert.equal(state('b').choice.picked, 'food sweet');
  assert.ok(!JSON.stringify(sent).includes('sweet-0'));
});
test('as many about each, all different, and quick ones are all taps', () => {
  for (const [length, about] of [
    ['quick', 2],
    ['usual', 4],
    ['long', 6],
  ] as const) {
    const { state, pass } = setUp({ length });
    const asked: any[] = [];
    while (state().phase !== 'over') {
      asked.push(state());
      pass();
    }
    assert.equal(new Set(asked.map((s) => s.text)).size, asked.length);
    for (const who of ['a', 'b']) assert.equal(asked.filter((s) => s.subject === who).length, about);
    assert.equal(
      asked.some((s) => s.kind === 'write'),
      length !== 'quick',
    );
    assert.deepEqual(state().score, { a: about + 1, b: about + 1 });
  }
});
test('nothing is sent to the other person until both have answered', () => {
  const { state, answer, sent, until, guesser } = setUp();
  until('write');
  const { subject } = state();
  sent.length = 0;
  answer(subject, '  Pancakes  ');
  assert.equal(state(subject).mine, 'Pancakes');
  assert.deepEqual([state(guesser()).mine, state(guesser()).answers, state().answered], [null, null, [subject]]);
  assert.ok(!JSON.stringify(sent.filter((m) => m.to !== subject)).includes('Pancakes'));
  assert.ok(!JSON.stringify(sent).includes('more-'));
});
test('the person it is about sees the guess first, and the reveal is theirs', () => {
  const { state, say, answer, sent, until, guesser } = setUp();
  until('write');
  const { subject } = state(),
    other = guesser();
  sent.length = 0;
  say(subject, 'mark', { right: true }); // Nothing to mark yet.
  answer(other, 'Toast');
  answer(subject, 'Pancakes');
  assert.deepEqual([state().phase, state(subject).answers], ['mark', { [subject]: 'Pancakes', [other]: 'Toast' }]);
  assert.equal(state(other).answers, null);
  assert.ok(!JSON.stringify(sent.filter((m) => m.to === other)).includes('Pancakes'));
  answer(subject, 'Toast'); // Too late to change.
  say(other, 'mark', { right: true });
  say(other, 'next');
  say(subject, 'mark', { right: 'yes' });
  assert.equal(state().phase, 'mark');
  say(subject, 'mark', { right: false });
  say(subject, 'mark', { right: true });
  assert.deepEqual(
    [state(other).phase, state(other).right, state(other).answers[subject]],
    ['reveal', false, 'Pancakes'],
  );
  assert.match(state(other).more, /^more-write/);
});
test('nobody argues with two answers that are the same, or with a choice that isn’t', () => {
  const { state, say, answer, until, guesser } = setUp();
  until('write');
  answer('a', 'fried  RICE');
  answer('b', 'Fried rice');
  const { subject } = state();
  assert.equal(state(subject).exact, true);
  say(subject, 'mark', { right: false });
  assert.equal(state().right, true);
  say('a', 'next');
  until('pick');
  answer(state().subject, 'Tea');
  answer(guesser(), 'Coffee');
  assert.equal(state(state().subject).exact, false);
  assert.equal(state(guesser()).exact, null);
  say(state().subject, 'mark', { right: true });
  assert.equal(state().right, false);
});
test('who is more likely takes a person, and simply shows both', () => {
  const { state, answer, until } = setUp();
  until('likely');
  const { score } = state();
  answer('a', 'Maya');
  assert.deepEqual(state().answered, []);
  answer('a', 'b');
  answer('b', 'b');
  assert.deepEqual([state('b').phase, state('b').answers, state().score], ['reveal', { a: 'b', b: 'b' }, score]);
});
test('a choice has to be one of them, and a number has to be in range', () => {
  const { state, say, begin, answer, until } = setUp({ length: '' });
  say('a', 'pack', { id: 'numbers', on: true });
  begin('long');
  until('pick');
  for (const junk of ['Water', 0, '', null, ['Tea']]) answer('a', junk);
  assert.deepEqual(state().answered, []);
  until('number');
  for (const junk of [-1, 11, 2.5, NaN, '3', null]) answer('a', junk);
  assert.deepEqual(state().answered, []);
  answer('a', 0);
  assert.equal(state().mine, '0');
});
test('empty, long and unusual typed answers', () => {
  const { state, answer, until } = setUp();
  until('write');
  for (const junk of ['', '   ', '\u200b\u200d', 7, null]) answer('a', junk);
  assert.deepEqual(state().answered, []);
  answer('a', 'x'.repeat(5000));
  assert.equal(state().mine.length, 100);
  answer('a', '👩‍👩‍👧‍👦'.repeat(50)); // Never cut in the middle of one.
  assert.equal(state().mine, '👩‍👩‍👧‍👦'.repeat(9));
  answer('a', 'رز\nمقلي');
  assert.equal(state().mine, 'رز مقلي');
});
test('either can skip until both have answered, and another of its kind takes its place', () => {
  const { state, say, answer, until } = setUp();
  until('write');
  const before = state();
  answer('a', 'Secret');
  say('b', 'skip');
  const after = state('b');
  assert.deepEqual([after.kind, after.subject, after.index, after.total], ['write', before.subject, before.index, 10]);
  assert.notEqual(after.text, before.text);
  assert.deepEqual([after.skipped, state('a').mine, after.answered], [true, null, []]);
  assert.ok(!JSON.stringify(after).includes('Secret'));
  answer('a', 'x');
  answer('b', 'y');
  say('a', 'skip');
  assert.equal(state().text, after.text);
});
test('skipping everything ends it, without ever asking the same one again', () => {
  const { state, say } = setUp({ length: 'quick' });
  const asked: string[] = [];
  while (state().phase !== 'over') {
    asked.push(state().text);
    say('a', 'skip');
  }
  assert.deepEqual([asked.length, new Set(asked).size, state().history], [16, 16, []]);
});
test('a late press doesn’t count for the next question', () => {
  const { game, state, answer, say } = setUp();
  const { turn, text } = state();
  say('a', 'skip');
  game.receive('b', { type: 'skip', turn });
  game.receive('b', { type: 'answer', answer: 'Tea', turn });
  assert.notEqual(state().text, text);
  assert.deepEqual([state().turn, state().answered], [turn + 1, []]);
  answer('b');
  assert.deepEqual(state().answered, ['b']);
});
test('nothing moves while somebody is away', () => {
  const { game, state, answer, say, here } = setUp();
  here(game, 'b', false);
  answer('a');
  say('a', 'skip');
  assert.deepEqual([state().answered, state().turn], [[], 1]);
  here(game, 'b', true);
  answer('a');
  assert.deepEqual(state().answered, ['a']);
});
test('the end has what they knew and what was new, and nothing about it before then', () => {
  const { state, pass } = setUp({ length: 'quick' });
  let right = true;
  while (state().phase !== 'over') {
    assert.deepEqual(state().history, []);
    if (state().subject) right = !right;
    pass(right);
  }
  // All of these are the same choice, so all were right.
  assert.equal(state().history.length, 4);
  assert.deepEqual(Object.keys(state().history[0]).sort(), ['answer', 'guess', 'right', 'subject', 'text', 'worth']);
});
test('it can be played again the same way, or with something else', () => {
  const { state, say, pass } = setUp({ length: 'quick' });
  while (state().phase !== 'over') pass();
  say('b', 'again');
  assert.deepEqual([state().phase, state().index, state().total, state().score], ['answer', 0, 6, { a: 0, b: 0 }]);
  while (state().phase !== 'over') pass();
  say('b', 'change');
  assert.deepEqual([state().phase, state().choice.picked], ['choose', 'food']);
});
test('points add up', () => {
  const { state, say, pass, answer, guesser } = setUp({ length: 'quick' });
  const points = { a: 0, b: 0 };
  let doubles = 0;
  while (state().phase !== 'over') {
    const { subject, worth } = state();
    if (worth === 2) {
      say('a', 'skip');
      // The replacement still counts double.
      assert.deepEqual([state().subject, state().worth], [subject, 2]);
      doubles++;
    }
    // The double about a is missed, and everything else is right.
    const right = !(worth === 2 && subject === 'a');
    if (subject && right) points[subject === 'a' ? 'b' : 'a'] += worth;
    if (right) pass();
    else {
      // Two taps that differ can't be argued with.
      answer(subject, 'Tea');
      answer(guesser(), 'Coffee');
      say(subject, 'mark', { right });
      say('a', 'next');
    }
  }
  assert.equal(doubles, 2);
  assert.deepEqual([points, state().score], [{ a: 3, b: 1 }, points]);
  for (const who of ['a', 'b']) {
    const about = state().history.filter((h: any) => h.subject === who);
    assert.equal(
      about.reduce((sum: number, h: any) => sum + h.worth, 0),
      3,
    );
  }
});
test('likely answers only at the end', () => {
  const { state, say, answer, pass, until } = setUp({ length: 'quick' });
  until('likely');
  const { text } = state();
  answer('a', 'b');
  assert.deepEqual(state().both, []);
  answer('b', 'b');
  assert.deepEqual(state().both, []);
  say('a', 'next');
  while (state().phase !== 'over') {
    assert.deepEqual(state().both, []);
    // A skipped one isn't listed.
    if (state().kind === 'likely') say('a', 'skip');
    if (state().phase !== 'over') pass();
  }
  assert.deepEqual(state().both[0], { text, picks: { a: 'b', b: 'b' } });
  const listed = state().both.length;
  say('a', 'again');
  while (state().phase !== 'over') pass();
  assert.ok(state().both.length <= 2 && listed <= 2);
  assert.ok(state().both.every((q: any) => q.text !== text));
});
test('typing is passed on without any text, only on typed questions', () => {
  const { game, state, say, sent, until, here } = setUp();
  sent.length = 0;
  say('a', 'typing'); // A tap.
  assert.deepEqual(sent, []);
  until('write');
  const { turn } = state();
  sent.length = 0;
  say('a', 'typing', { text: 'Pancakes', answer: 'Pancakes' });
  assert.deepEqual(sent, [{ to: 'b', type: 'typing', turn }]);
  sent.length = 0;
  game.receive('a', { type: 'typing', turn: turn - 1 });
  game.receive('a', { type: 'typing' });
  here(game, 'b', false);
  say('a', 'typing');
  here(game, 'b', true);
  assert.deepEqual(sent, []);
  until('likely');
  sent.length = 0;
  say('a', 'typing');
  assert.deepEqual(sent, []);
});
/** One pack on its own, with only so many of each kind. */
const small = (taps: number, writes: number) => [
  pack('small', 'everyday', [
    ...many(taps, (i) => pick(`pick-${i}`, ['Tea', 'Coffee'], `more-pick-${i}`)),
    ...many(writes, (i) => write(`write-${i}`, `more-write-${i}`)),
    ...many(4, (i) => likely(`likely-${i}`, `more-likely-${i}`)),
  ]),
];
test('when typed questions run out, a tap stands in, and keeps whose it is and what it’s worth', () => {
  const { state, say, pass } = setUp({ length: 'long', packs: small(20, 6) });
  const asked: any[] = [];
  let skipped = false;
  while (state().phase !== 'over') {
    if (!skipped && state().kind === 'write') {
      say('a', 'skip');
      skipped = true;
    }
    asked.push(state());
    pass();
  }
  assert.deepEqual([asked.length, asked.at(-1).total], [16, 16]);
  for (const who of ['a', 'b']) {
    const worths = asked.filter((s) => s.subject === who).map((s) => s.worth);
    assert.deepEqual(worths, [1, 1, 1, 1, 1, 2]);
  }
});
test('however many are skipped, whoever still has a question to come has a double', () => {
  // Skips at each place in turn, until there is hardly anything left to ask.
  for (let place = 0; place < 6; place++)
    for (let skips = 1; skips <= 14; skips++) {
      const { state, say, pass } = setUp({ length: 'quick', packs: small(10, 10) });
      for (let i = 0; i < place; i++) pass();
      for (let i = 0; i < skips && state().phase !== 'over'; i++) say('a', 'skip');
      const asked: any[] = [];
      while (state().phase !== 'over') {
        assert.notEqual(state().kind, 'write');
        asked.push(state());
        pass();
      }
      for (const who of ['a', 'b']) {
        const about = asked.filter((s) => s.subject === who);
        if (about.length)
          assert.equal(about.filter((s) => s.worth === 2).length, 1, `${who}, place ${place}, ${skips} skips`);
      }
      // Nothing is counted on that can't be asked.
      if (asked.length) assert.ok(asked.every((s) => s.total === asked.at(-1).total));
    }
});
test('both see the length picked before starting, and it can’t change after', () => {
  const { game, state } = setUp({ length: '' });
  assert.equal(state('b').length, 'usual');
  game.receive('a', { type: 'set', length: 'long' });
  assert.equal(state('b').length, 'long');
  for (const length of ['nope', null, undefined]) game.receive('b', { type: 'set', length });
  assert.equal(state('a').length, 'long');
  game.receive('a', { type: 'begin', length: 'long', picked: state('a').choice.picked });
  game.receive('a', { type: 'set', length: 'quick' });
  assert.equal(state('a').length, 'long');
});
