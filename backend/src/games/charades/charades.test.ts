import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { checkPacks } from '../packs/checkPacks.js';
import { Charades } from './charades.js';
import { PACKS } from './packs/index.js';

const items = PACKS.flatMap((p) => p.items);

test('every pack is full, tidy and has nothing that is in another', () => {
  checkPacks(PACKS, { least: 16, longest: 48, texts: (item) => [item] });
  // It's read from across the room.
  for (const item of items) assert.ok(item.length <= 38, `“${item}” is too long to read while standing`);
});
test('prompts name the other person only in the personal packs, and never first, because a hint gives that away', () => {
  for (const { items, kind } of PACKS)
    for (const item of items) {
      assert.doesNotMatch(item.replaceAll('{them}', ''), /[{}]/);
      if (item.includes('{them}')) assert.equal(kind, 'personal');
      assert.ok(!item.startsWith('{them}'), item);
    }
});
test('there are three ways to play, and a minute each gives both a go', () => {
  for (const way of ['casual', 'speed', 'each']) {
    const { table, pass } = fakeTable();
    const game = new Charades(table);
    const state = () => game.stateFor('a') as any;
    game.receive('a', { type: 'begin', way, picked: state().choice.picked });
    assert.equal(state().phase, 'ready');
    if (way !== 'each') continue;
    const first = state().performer;
    for (const performer of [first, first === 'a' ? 'b' : 'a']) {
      assert.deepEqual([state().phase, state().performer], ['ready', performer]);
      game.receive(performer, { type: 'start', turn: state().turn });
      pass(60_000);
    }
    assert.equal(state().phase, 'over');
  }
});
test('a clock for each prompt or person can be 30, 60 or 90 seconds', () => {
  for (const [way, usual] of [
    ['casual', 90],
    ['each', 60],
  ] as const)
    for (const seconds of [undefined, 30, 60, 90]) {
      const game = new Charades(fakeTable().table);
      const state = () => game.stateFor('a') as any;
      game.receive('a', { type: 'begin', way, picked: state().choice.picked, seconds });
      assert.equal(state().seconds, seconds ?? usual);
    }
});
const NONE = { mine: false, both: false, theyAsked: false, hear: false, waiting: false, ended: false };
/** Charades, with what each person is told about replays. */
function withReplays() {
  const table = fakeTable();
  const game = new Charades(table.table);
  const replays = (id: string) => (game.stateFor(id) as any).replays;
  const say = (id: string, on: unknown) => game.receive(id, { type: 'replays', on });
  /** Their page says that its recorder and clips are gone. */
  const heard = (id: string, heard: unknown = true) => game.receive(id, { type: 'replays', heard });
  return { ...table, game, replays, say, heard };
}

test('replays: needs both', () => {
  const { game, replays, say } = withReplays();
  assert.deepEqual(replays('a'), NONE);
  for (const on of [undefined, null, 1, 'true', {}]) say('a', on);
  assert.equal(replays('a').mine, false);
  say('a', true);
  assert.deepEqual([replays('a').both, replays('b').both], [false, false]);
  const state = game.stateFor('a') as any;
  game.receive('a', { type: 'begin', way: 'casual', picked: state.choice.picked });
  say('b', true); // In any phase.
  for (const id of ['a', 'b']) assert.deepEqual(replays(id), { ...NONE, mine: true, both: true, theyAsked: true });
});
test('replays: one no ends it for both', () => {
  for (const id of ['a', 'b']) {
    const { replays, say, sent } = withReplays();
    say('a', true);
    say('b', true);
    sent.length = 0;
    say(id, false);
    // Neither yes is kept, so nothing records again until both have said so again.
    for (const who of ['a', 'b']) {
      assert.deepEqual(replays(who), { ...NONE, hear: who !== id, waiting: who === id, ended: true });
      assert.equal(sent.find((m) => m.to === who)?.replays.both, false);
    }
    say(id, true);
    assert.equal(replays(id).both, false);
  }
});
test('replays: nobody is told more than that the other asked', () => {
  const { replays, say, sent } = withReplays();
  say('a', true);
  assert.deepEqual(replays('b'), { ...NONE, theyAsked: true });
  assert.deepEqual(replays('a'), { ...NONE, mine: true });
  sent.length = 0;
  say('b', false); // Not even that they said no.
  say('a', true);
  assert.deepEqual([sent.length, replays('a')], [0, { ...NONE, mine: true }]);
  say('a', false);
  assert.equal(replays('b').theyAsked, false);
});
test('replays: a no counts while the other person is away, and a yes waits', () => {
  const { game, replays, say, here } = withReplays();
  say('a', true);
  here(game, 'b', false);
  say('b', true);
  assert.equal(replays('b').mine, false);
  here(game, 'b', true);
  say('b', true);
  here(game, 'b', false);
  assert.equal(replays('b').both, true); // As it was, for when they have reloaded.
  say('a', false);
  assert.equal(replays('b').both, false);
});
test('replays: whoever said no is told until the other page has heard it, and only that page can say so', () => {
  const { game, replays, say, heard, here, sent } = withReplays();
  say('a', true);
  say('a', false); // Nothing was recording yet.
  assert.deepEqual(replays('a'), NONE);
  say('a', true);
  say('b', true);
  here(game, 'b', false);
  say('a', false);
  assert.deepEqual([replays('a').waiting, replays('b').hear], [true, true]);
  heard('a'); // Not theirs to say.
  for (const junk of [false, 1, 'true', null]) heard('b', junk);
  here(game, 'b', true);
  here(game, 'b', false);
  here(game, 'b', true);
  assert.deepEqual(
    [replays('a'), replays('b')],
    [
      { ...NONE, waiting: true, ended: true },
      { ...NONE, hear: true, ended: true },
    ],
  );
  heard('b');
  // The same for both, so neither is told who it was.
  for (const id of ['a', 'b']) assert.deepEqual(replays(id), { ...NONE, ended: true });
  sent.length = 0;
  heard('b');
  assert.equal(sent.length, 0);
});
test('replays: both can say yes again before the no was heard', () => {
  const { replays, say, heard } = withReplays();
  for (const id of ['a', 'b']) say(id, true);
  say('a', false);
  for (const id of ['a', 'b']) say(id, true);
  assert.deepEqual([replays('a').both, replays('a').waiting, replays('b').hear], [true, true, true]);
  heard('b');
  for (const id of ['a', 'b']) assert.deepEqual(replays(id), { ...NONE, mine: true, both: true, theyAsked: true });
});
test('replays: nobody waits for somebody who has left', () => {
  const { game, table, replays, say } = withReplays();
  for (const id of ['a', 'b']) say(id, true);
  say('a', false);
  const [a] = table.players();
  for (const next of [[a!], [a!, { id: 'c', host: false, here: true }]]) {
    table.players = () => next;
    game.playerChanged('b', 'left');
    assert.equal(replays('a').waiting, false);
  }
  assert.equal(replays('c').hear, false);
});
test('replays: a yes puts an earlier end behind them, and taking back a question ends nothing', () => {
  const { replays, say, heard } = withReplays();
  say('a', true);
  say('a', false);
  assert.equal(replays('b').ended, false);
  for (const id of ['a', 'b']) say(id, true);
  say('b', false);
  heard('a');
  assert.deepEqual([replays('a').ended, replays('b').ended], [true, true]);
  say('a', true);
  assert.deepEqual([replays('a').ended, replays('b').ended], [false, false]);
});
