import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { SPEED } from '../turns/turns.js';
import { DrawAndGuess, MOST_POINTS } from './drawing.js';

function setUp() {
  const table = fakeTable();
  const game = new DrawAndGuess(table.table);
  const state = (id = 'a') => game.stateFor(id) as any;
  game.receive('a', { type: 'begin', way: 'speed', picked: state().choice.picked });
  game.receive(state().performer, { type: 'start', turn: state().turn });
  const artist = state().performer as string,
    guesser = artist === 'a' ? 'b' : 'a';
  const draw = (id: string, message: object) => game.receive(id, { turn: state().turn, ...message });
  const stroke = (points: unknown, more = {}) => draw(artist, { type: 'stroke', color: 0, width: 0, points, ...more });
  return { ...table, game, state, artist, guesser, draw, stroke };
}

test('lines appear for the other person as they are drawn', () => {
  const { last, state, artist, guesser, draw, stroke } = setUp();
  stroke([10, 20]);
  draw(artist, { type: 'more', points: [30, 40, 50, 60] });
  assert.deepEqual(last(guesser, 'more')!.points, [30, 40, 50, 60]);
  assert.deepEqual(state(guesser).strokes, [{ color: 0, width: 0, points: [10, 20, 30, 40, 50, 60] }]);
});
test('only the person drawing can draw, and only sensible lines count', () => {
  const { state, guesser, draw, stroke } = setUp();
  draw(guesser, { type: 'stroke', color: 0, width: 0, points: [1, 1] });
  for (const points of [[], [1], [1, 'x'], [-1, 5], [1, 5000], [0.5, 1], 'no', null]) stroke(points);
  stroke([1, 1], { color: 99 });
  stroke([1, 1], { width: 2 });
  assert.deepEqual(state().strokes, []);
});
test('undo takes back one line, and clear takes them all', () => {
  const { last, state, artist, guesser, draw, stroke } = setUp();
  stroke([1, 1]);
  stroke([2, 2]);
  stroke([3, 3]);
  draw(artist, { type: 'undo' });
  assert.equal(state().strokes.length, 2);
  assert.ok(last(guesser, 'undo'));
  draw(artist, { type: 'clear' });
  assert.deepEqual(state().strokes, []);
});
test('a drawing can only get so big', () => {
  const { state, artist, draw, stroke } = setUp();
  stroke([1, 1]);
  const lots = Array(400).fill(1);
  for (let i = 0; i < MOST_POINTS / 200 + 5; i++) draw(artist, { type: 'more', points: lots });
  assert.ok(state().strokes[0].points.length <= MOST_POINTS * 2);
});
test('a new prompt starts on an empty page, and every finished drawing can be looked back at', () => {
  const { state, artist, draw, stroke, pass } = setUp();
  stroke([1, 1]);
  draw(artist, { type: 'swap' });
  assert.deepEqual(state().strokes, []);
  stroke([2, 2]);
  draw(artist, { type: 'got' });
  assert.deepEqual([state().strokes, state().drawings], [[], undefined]);
  draw(artist, { type: 'stroke', color: 0, width: 0, points: [9, 9] }); // It's the other person's turn now.
  pass(SPEED.ms);
  assert.deepEqual(state().drawings, [[{ color: 0, width: 0, points: [2, 2] }], []]);
});
