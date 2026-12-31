import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import type { Pack } from '../packs/pack.js';
import { CASUAL, EACH, ENCORE, hintFor, PromptTurns, SPEED } from './turns.js';

const PACKS: Pack[] = [
  {
    id: 'words',
    name: 'Words',
    about: 'Some words',
    kind: 'everyday',
    items: Array.from({ length: 50 }, (_, i) => `word-${i}`),
  },
  { id: 'anime', name: 'Anime', about: 'Some anime', kind: 'extra', items: ['anime-0', 'anime-1'] },
];
function setUp(way = '') {
  const table = fakeTable();
  const game = new PromptTurns(table.table, 'test', PACKS, [SPEED, CASUAL, EACH]);
  const state = (id = 'a') => game.stateFor(id) as any;
  const guesser = () => (state().performer === 'a' ? 'b' : 'a');
  const say = (id: string, type: string, more = {}) => game.receive(id, { type, turn: state().turn, ...more });
  const act = (type: string, more = {}) => say(state().performer, type, more);
  const start = () => act('start', { pick: 0 });
  if (way) game.receive('b', { type: 'begin', way, picked: 'words' });
  return { ...table, game, state, guesser, say, act, start };
}

test('either starts a way to play, and the first performer starts when they are ready', () => {
  const { game, state, start, say, guesser } = setUp();
  game.receive('a', { type: 'begin', way: 'slow', picked: 'words' });
  assert.equal(state().phase, 'choose');
  game.receive('b', { type: 'begin', way: 'casual', picked: 'words' });
  assert.equal(state().phase, 'ready');
  say(guesser(), 'start', { pick: 0 });
  assert.equal(state().phase, 'ready');
  start();
  assert.equal(state().phase, 'play');
});
test('nothing starts with packs that somebody has only just changed', () => {
  const { game, state } = setUp();
  game.receive('a', { type: 'pack', id: 'anime', on: true });
  game.receive('b', { type: 'begin', way: 'speed', picked: 'words' });
  assert.equal(state().phase, 'choose');
  game.receive('b', { type: 'begin', way: 'speed', picked: state().choice.picked });
  assert.equal(state().phase, 'ready');
});
test('only the performer is ever sent the prompts, before, during and after a swap', () => {
  const { state, start, act, say, sent, guesser } = setUp('casual');
  assert.deepEqual(state(state().performer).offer, [
    { prompt: 'word-0', pack: 'Words' },
    { prompt: 'word-1', pack: 'Words' },
  ]);
  act('start', { pick: 1 });
  assert.equal(state(state().performer).prompt, 'word-1');
  act('swap');
  const them = guesser();
  assert.deepEqual([state(them).prompt, state(them).offer, state(them).pack], [null, [], 'Words']);
  assert.ok(!JSON.stringify(sent.filter((m) => m.to === them)).includes('word-'));
  const { turn } = state();
  say(them, 'got'); // Can't mark their own guess.
  assert.equal(state().turn, turn);
  start(); // Already started.
  assert.equal(state().turn, turn);
});
test('a pick has to be one of the two', () => {
  const { state, act } = setUp('casual');
  for (const pick of [undefined, -1, 2, 0.5, '0', null, 'length']) act('start', { pick });
  assert.equal(state().phase, 'ready');
});
test('swapping keeps the clock going and scores nothing', () => {
  const { state, start, act, pass } = setUp('casual');
  start();
  const { endsAt, performer } = state();
  pass(1000);
  act('swap');
  assert.deepEqual(
    [state(performer).prompt, state().endsAt, state().score, state().performer],
    ['word-2', endsAt, 0, performer],
  );
});
test('a hint comes only when the performer gives it, and only for this prompt', () => {
  const { state, start, act, say, guesser } = setUp('speed');
  start();
  say(guesser(), 'hint');
  assert.equal(state().hint, null);
  act('hint');
  assert.deepEqual(state(guesser()).hint, { words: 1, letter: 'W' });
  act('got');
  assert.equal(state().hint, null);
  assert.deepEqual(hintFor('“Étoile” on a stick'), { words: 4, letter: 'É' });
});
test('casual: eight prompts, taking turns, and a few more if they like', () => {
  const { state, start, act, say } = setUp('casual');
  const performers: string[] = [];
  const play = () => {
    while (state().phase !== 'over') {
      performers.push(state().performer);
      start();
      act('got');
    }
  };
  play();
  assert.equal(performers.filter((p) => p === 'a').length, 4);
  assert.notEqual(performers[0], performers[1]);
  assert.deepEqual([state().score, state().history.length, state().encore], [8, 8, true]);
  say('b', 'encore');
  assert.deepEqual([state().phase, state().total], ['ready', 8 + ENCORE]);
  play();
  assert.equal(performers.filter((p) => p === 'a').length, 5);
});
test('casual: when time runs out or they give up, both see what it was', () => {
  const { state, start, act, pass } = setUp('casual');
  start();
  const { performer } = state();
  pass(CASUAL.ms - 1);
  assert.equal(state().phase, 'play');
  pass(1);
  assert.equal(state().phase, 'ready');
  for (const id of ['a', 'b'])
    assert.deepEqual(state(id).last, { prompt: 'word-0', pack: 'Words', performer, got: false });
  assert.notEqual(state().performer, performer);
  start();
  act('pass');
  assert.deepEqual([state().phase, state().last.got], ['ready', false]);
  pass(CASUAL.ms * 2); // Its clock stopped with it.
  assert.equal(state().done, 2);
});
test('speed: one clock for everything, and the next prompt comes at once', () => {
  const { state, start, act, pass } = setUp('speed');
  assert.deepEqual(state(state().performer).offer, []);
  start();
  const { endsAt, performer } = state();
  pass(60_000);
  act('got');
  assert.deepEqual([state().phase, state().endsAt, state().score], ['play', endsAt, 1]);
  assert.notEqual(state().performer, performer);
  act('pass');
  assert.deepEqual([state().phase, state().score, state().done], ['play', 1, 2]);
  pass(SPEED.ms);
  assert.deepEqual(
    [state().phase, state().history.length, state().history[2].got, state().encore],
    ['over', 3, false, false],
  );
});
test('a go each: one keeps performing until their time is up, then the other', () => {
  const { state, start, act, pass } = setUp('each');
  const { performer } = state();
  start();
  act('got');
  act('got');
  assert.deepEqual([state().phase, state().performer], ['play', performer]);
  pass(EACH.ms);
  assert.deepEqual([state().phase, state().done, state().clock], ['ready', 3, 'person']);
  const other = state().performer;
  assert.deepEqual(state(other).scores, { [performer]: 2, [other]: 0 });
  act('start', { turn: state().turn - 1 }); // Pressed as the time ran out.
  assert.equal(state().phase, 'ready');
  assert.notEqual(state().performer, performer);
  start();
  act('got');
  pass(EACH.ms);
  assert.deepEqual([state().phase, state().score, state().done], ['over', 3, 5]);
  assert.deepEqual(state().scores, { [performer]: 2, [other]: 1 });
});
test('the clock stops while somebody is away, and carries on where it was', () => {
  const { game, state, start, act, pass, here } = setUp('casual');
  start();
  pass(30_000);
  here(game, 'b', false);
  assert.deepEqual([state().endsAt, state().left], [null, CASUAL.ms - 30_000]);
  act('got'); // Nothing moves on without them.
  pass(CASUAL.ms * 2);
  assert.equal(state().phase, 'play');
  here(game, 'b', true);
  pass(CASUAL.ms - 30_001);
  assert.equal(state().phase, 'play');
  pass(1);
  assert.equal(state().phase, 'ready');
});
test('a late button press does not count for the next prompt', () => {
  const { game, state, start, act } = setUp('speed');
  start();
  const { turn } = state();
  act('got');
  game.receive(state().performer, { type: 'got', turn });
  assert.equal(state().score, 1);
});
test('playing again goes back to choosing, with the same packs ticked', () => {
  const { game, state, start, pass } = setUp();
  game.receive('a', { type: 'pack', id: 'anime', on: true });
  game.receive('b', { type: 'begin', way: 'speed', picked: 'words anime' });
  start();
  pass(SPEED.ms);
  game.receive('a', { type: 'again' });
  assert.deepEqual(
    [state().phase, state().score, state().history, state().choice.picked],
    ['choose', 0, [], 'words anime'],
  );
});
