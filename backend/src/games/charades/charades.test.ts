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
