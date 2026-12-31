import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPacks } from '../packs/checkPacks.js';
import { PACKS } from './packs/index.js';
import { LENGTHS, planFor } from './plan.js';
import { groupOf } from './question.js';

test('the packs are the right size, and everything in them fits', () => {
  checkPacks(PACKS, {
    least: 20,
    longest: 80,
    texts: (q) => [q.id, q.more, ...(q.kind === 'pick' ? q.choices : [])],
  });
  assert.deepEqual(
    PACKS.map((p) => p.items.length),
    [34, 34, 34, 34, 34, 24, 24, 20, 24, 24, 24],
  );
});
test('every question can be answered', () => {
  for (const q of PACKS.flatMap((p) => p.items)) {
    if (q.kind === 'pick') {
      assert.ok(q.choices.length >= 2 && q.choices.length <= 4, q.id);
      assert.equal(new Set(q.choices).size, q.choices.length, q.id);
      for (const choice of q.choices) assert.ok(choice.length <= 32, `“${choice}” is too long for its button`);
    }
    if (q.kind === 'number') assert.ok(q.min >= 0 && q.max > q.min + 4 && q.max <= 200, q.id);
    if (q.kind === 'likely') assert.match(q.id, /^[a-z].*[^?.]$/, 'it finishes “Who’s more likely to…”');
    else assert.match(q.id, /^\p{Lu}.*[?.…]$/u);
  }
});
test('no follow-up is used twice', () => {
  const mores = PACKS.flatMap((p) => p.items.map((q) => q.more));
  assert.deepEqual(
    mores.filter((m, i) => mores.indexOf(m) !== i),
    [],
  );
});
test('any pack on its own is enough for a long game', () => {
  for (const { id, items } of PACKS) {
    const have = { tap: 0, write: 0, likely: 0 };
    for (const q of items) have[groupOf(q)]++;
    assert.ok(have.tap >= 6 && have.write >= 6 && have.likely >= 4, `${id}: ${JSON.stringify(have)}`);
    assert.deepEqual(
      LENGTHS.map((length) => planFor(length, have, ['a', 'b'], Math.random).length),
      [6, 10, 16],
    );
  }
});
