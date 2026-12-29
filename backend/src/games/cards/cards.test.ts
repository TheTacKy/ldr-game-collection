import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { QuestionCards } from './cards.js';
import { PROMPTS } from './prompts.js';

test('both see the same card, and either can draw the next', () => {
  const { table, last } = fakeTable();
  const game = new QuestionCards(table);
  const first = game.stateFor() as any;
  assert.deepEqual(first, { type: 'state', prompt: PROMPTS[0], number: 1 });
  game.receive('b', { type: 'next', number: 1 });
  assert.equal(last('a', 'state')!.prompt, PROMPTS[1]);
  assert.equal(last('b', 'state')!.prompt, PROMPTS[1]);
  game.receive('a', { type: 'next', number: 1 }); // Both pressed at once: one card, not two.
  assert.equal(game.stateFor().number, 2);
});
test('there are 60 different cards', () => {
  assert.equal(PROMPTS.length, 60);
  assert.equal(new Set(PROMPTS).size, 60);
});
