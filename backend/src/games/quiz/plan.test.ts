import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LENGTHS, planFor, type Length } from './plan.js';

const plenty = { tap: 50, write: 50, likely: 50 };
const count = (slots: { group: string; subject: string | null }[], what: (s: (typeof slots)[number]) => boolean) =>
  slots.filter(what).length;
const plan = (length: Length, have = plenty) => planFor(length, have, ['a', 'b'], Math.random);

test('each length has its number of questions, shared evenly, with something for both now and then', () => {
  const sizes = { quick: 6, usual: 10, long: 16 };
  for (const length of LENGTHS) {
    const slots = plan(length);
    assert.equal(slots.length, sizes[length]);
    assert.equal(
      count(slots, (s) => s.subject === 'a'),
      count(slots, (s) => s.subject === 'b'),
    );
    assert.ok(slots.every((s) => (s.subject === null) === (s.group === 'likely')));
    // Both type as often as each other.
    for (const who of ['a', 'b'])
      assert.equal(
        count(slots, (s) => s.group === 'write' && s.subject === who) * 2,
        count(slots, (s) => s.group === 'write'),
      );
    assert.equal(slots[0]!.group, 'tap');
    assert.equal(slots.at(-1)!.group, 'likely');
  }
  assert.equal(
    count(plan('quick'), (s) => s.group === 'write'),
    0,
  );
});
test('when a kind runs short, others take its place, and it is still shared evenly', () => {
  const cases: [Length, typeof plenty, number][] = [
    ['usual', { tap: 50, write: 0, likely: 50 }, 10],
    ['usual', { tap: 0, write: 50, likely: 50 }, 10],
    ['usual', { tap: 50, write: 50, likely: 0 }, 10],
    ['usual', { tap: 1, write: 2, likely: 50 }, 10],
    ['quick', { tap: 1, write: 50, likely: 50 }, 6], // No typing, even now.
    ['long', { tap: 3, write: 4, likely: 2 }, 8], // Shorter, as that’s all there is.
    ['quick', { tap: 0, write: 50, likely: 0 }, 0],
  ];
  for (const [length, have, size] of cases) {
    const slots = plan(length, have);
    assert.equal(slots.length, size, JSON.stringify(have));
    for (const group of ['tap', 'write', 'likely'] as const)
      assert.ok(count(slots, (s) => s.group === group) <= have[group]);
    assert.equal(
      count(slots, (s) => s.subject === 'a'),
      count(slots, (s) => s.subject === 'b'),
    );
    if (length === 'quick')
      assert.equal(
        count(slots, (s) => s.group === 'write'),
        0,
      );
  }
});
test('exactly one double about each person, the last', () => {
  for (const length of LENGTHS)
    for (let i = 0; i < 20; i++) {
      const slots = plan(length);
      for (const who of ['a', 'b']) {
        const worths = slots.filter((s) => s.subject === who).map((s) => s.worth);
        assert.deepEqual(worths, [...worths.slice(1).fill(1), 2]);
      }
      assert.ok(slots.every((s) => s.subject !== null || s.worth === 1));
    }
});
