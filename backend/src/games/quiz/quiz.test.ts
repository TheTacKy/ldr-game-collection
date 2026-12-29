import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { GUESSING, LIKELY } from './questions.js';
import { Quiz } from './quiz.js';

function setUp() {
  const table = fakeTable();
  const game = new Quiz(table.table);
  const state = (id = 'a') => game.stateFor(id) as any;
  const say = (id: string, type: string, more = {}) => game.receive(id, { type, index: state().index, ...more });
  /** Answers and passes the question that's showing. */
  const pass = (right = true) => {
    const { kind, subject } = state();
    say('a', 'answer', { answer: kind === 'likely' ? 'a' : 'x' });
    say('b', 'answer', { answer: kind === 'likely' ? 'b' : 'y' });
    if (kind === 'guess') say(subject, 'mark', { right });
    say('a', 'next');
  };
  return { ...table, game, state, say, pass };
}

test('ten questions: four about each person, and two about who is more likely', () => {
  const { state, pass } = setUp();
  const asked: string[] = [];
  while (state().phase !== 'over') {
    asked.push(state().kind === 'guess' ? state().subject : 'likely');
    pass();
  }
  assert.equal(asked.length, 10);
  for (const who of ['a', 'b']) assert.equal(asked.filter((x) => x === who).length, 4);
  assert.deepEqual(state().score, { a: 4, b: 4 });
});
test('neither answer is sent to the other person until both are in', () => {
  const { state, say, sent } = setUp();
  say('a', 'answer', { answer: '  Pancakes  ' });
  assert.deepEqual([state('a').mine, state('b').mine, state('b').answered], ['Pancakes', null, ['a']]);
  assert.ok(!JSON.stringify(sent.filter((m) => m.to === 'b')).includes('Pancakes'));
  say('b', 'answer', { answer: 'Toast' });
  assert.deepEqual([state('b').phase, state('b').answers], ['reveal', { a: 'Pancakes', b: 'Toast' }]);
  say('a', 'answer', { answer: 'Toast' }); // Too late to change.
  assert.equal(state().answers.a, 'Pancakes');
});
test('only the person it is about says whether the guess was right, and only once', () => {
  const { state, say } = setUp();
  const { subject } = state(),
    guesser = subject === 'a' ? 'b' : 'a';
  say(subject, 'mark', { right: true }); // Nothing to mark yet.
  say('a', 'answer', { answer: 'x' });
  say('b', 'answer', { answer: 'y' });
  say(guesser, 'mark', { right: true });
  say('a', 'next'); // Not marked yet.
  assert.deepEqual([state().right, state().index], [null, 0]);
  say(subject, 'mark', { right: true });
  say(subject, 'mark', { right: true });
  assert.deepEqual([state().right, state().score[guesser], state().score[subject]], [true, 1, 0]);
});
test('who is more likely takes a person, and scores nothing', () => {
  const { state, say, pass } = setUp();
  while (state().kind !== 'likely') pass(false);
  say('a', 'answer', { answer: 'Maya' });
  assert.deepEqual(state().answered, []);
  say('a', 'answer', { answer: 'b' });
  say('b', 'answer', { answer: 'b' });
  assert.deepEqual([state().phase, state().score], ['reveal', { a: 0, b: 0 }]);
});
test('empty, long and late answers', () => {
  const { game, state, say, pass } = setUp();
  for (const answer of ['', '   ', 7, null]) say('a', 'answer', { answer });
  assert.deepEqual(state().answered, []);
  say('a', 'answer', { answer: 'x'.repeat(500) });
  assert.equal(state().mine.length, 80);
  pass();
  game.receive('b', { type: 'next', index: 0 });
  assert.equal(state().index, 1);
});
test('it can be played again, with the score back at nothing', () => {
  const { game, state, pass } = setUp();
  while (state().phase !== 'over') pass();
  game.receive('b', { type: 'again' });
  assert.deepEqual([state().phase, state().index, state().score], ['answer', 0, { a: 0, b: 0 }]);
});
test('there are enough different questions', () => {
  assert.deepEqual([new Set(GUESSING).size, new Set(LIKELY).size], [48, 12]);
});
