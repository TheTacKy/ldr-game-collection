import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROMPTS as CHARADES } from '../charades/prompts.js';
import { PROMPTS as DRAWING } from '../drawing/prompts.js';
import { fakeTable } from '../fakeTable.js';
import { CASUAL_MS, CASUAL_PROMPTS, PromptTurns, SPEED_MS } from './turns.js';

const WORDS = Array.from({ length: 50 }, (_, i) => `word-${i}`);
function setUp(mode = '') {
  const table = fakeTable();
  const game = new PromptTurns(table.table, 'words', WORDS);
  const state = (id = 'a') => game.stateFor(id) as any;
  const say = (id: string, type: string) => game.receive(id, { type, turn: state().turn });
  const begin = () => say(state().performer, 'start');
  if (mode) game.receive('b', { type: 'choose', mode });
  return { ...table, game, state, say, begin };
}

test('either chooses how to play, and the first performer starts when they are ready', () => {
  const { game, state, say } = setUp();
  game.receive('a', { type: 'choose', mode: 'slow' });
  assert.equal(state().phase, 'choose');
  game.receive('b', { type: 'choose', mode: 'casual' });
  const { performer } = state();
  assert.equal(state().phase, 'ready');
  say(performer === 'a' ? 'b' : 'a', 'start');
  assert.equal(state().phase, 'ready');
  say(performer, 'start');
  assert.equal(state().phase, 'play');
});
test('only the performer is ever sent the prompt', () => {
  const { state, begin, say, sent } = setUp('speed');
  begin();
  const { performer } = state(),
    guesser = performer === 'a' ? 'b' : 'a';
  assert.equal(state(performer).prompt, 'word-0');
  assert.equal(state(guesser).prompt, null);
  assert.ok(!JSON.stringify(sent.filter((m) => m.to === guesser)).includes('word-0'));
  say(guesser, 'got'); // Can't mark their own guess.
  assert.equal(state().turn, 1);
});
test('swapping gives another prompt, keeps the clock going, and scores nothing', () => {
  const { state, begin, say, pass } = setUp('casual');
  begin();
  const { endsAt, performer } = state();
  pass(1000);
  say(performer, 'swap');
  assert.deepEqual(
    [state(performer).prompt, state().endsAt, state().score, state().performer],
    ['word-1', endsAt, 0, performer],
  );
});
test('casual: eight prompts, taking turns, with a pause between', () => {
  const { state, begin, say } = setUp('casual');
  const performers: string[] = [];
  while (state().phase !== 'over') {
    performers.push(state().performer);
    begin();
    say(state().performer, 'got');
  }
  assert.equal(performers.length, CASUAL_PROMPTS);
  assert.equal(performers.filter((p) => p === 'a').length, 4);
  assert.notEqual(performers[0], performers[1]);
  assert.deepEqual([state().score, state().history.length], [8, 8]);
});
test('casual: when time runs out, both see what it was', () => {
  const { state, begin, pass } = setUp('casual');
  begin();
  const { performer } = state();
  pass(CASUAL_MS - 1);
  assert.equal(state().phase, 'play');
  pass(1);
  assert.equal(state().phase, 'ready');
  for (const id of ['a', 'b']) assert.deepEqual(state(id).last, { prompt: 'word-0', performer, got: false });
  assert.notEqual(state().performer, performer);
});
test('speed: one clock for everything, and the next prompt comes at once', () => {
  const { state, begin, say, pass } = setUp('speed');
  begin();
  const { endsAt, performer } = state();
  pass(60_000);
  say(performer, 'got');
  assert.deepEqual([state().phase, state().endsAt, state().score], ['play', endsAt, 1]);
  assert.notEqual(state().performer, performer);
  pass(SPEED_MS);
  assert.deepEqual([state().phase, state().history.length, state().history[1].got], ['over', 2, false]);
});
test('the clock stops while somebody is away, and carries on where it was', () => {
  const { game, state, begin, say, pass, here } = setUp('casual');
  begin();
  pass(30_000);
  here(game, 'b', false);
  assert.deepEqual([state().endsAt, state().left], [null, CASUAL_MS - 30_000]);
  say(state().performer, 'got'); // Nothing moves on without them.
  pass(CASUAL_MS * 2);
  assert.equal(state().phase, 'play');
  here(game, 'b', true);
  pass(CASUAL_MS - 30_001);
  assert.equal(state().phase, 'play');
  pass(1);
  assert.equal(state().phase, 'ready');
});
test('a late button press does not count for the next prompt', () => {
  const { game, state, begin, say } = setUp('speed');
  begin();
  say(state().performer, 'got');
  game.receive(state().performer, { type: 'got', turn: 1 });
  assert.equal(state().score, 1);
});
test('playing again goes back to choosing', () => {
  const { game, state, begin, pass } = setUp('speed');
  begin();
  pass(SPEED_MS);
  game.receive('a', { type: 'again' });
  assert.deepEqual([state().phase, state().score, state().history], ['choose', 0, []]);
});
test('there are enough different prompts', () => {
  for (const list of [CHARADES, DRAWING]) assert.deepEqual([list.length, new Set(list).size], [100, 100]);
});
