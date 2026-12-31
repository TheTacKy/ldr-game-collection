import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dealer, type Recall } from './dealer.js';

const KEYS = Array.from({ length: 10 }, (_, i) => `q${i}`);
function person(seen: Record<string, number> = {}) {
  const added: string[] = [];
  const recall: Recall = { seen: () => new Map(Object.entries(seen)), add: (_, keys) => void added.push(...keys) };
  return { recall, added };
}

test('nothing comes twice until the list has run out, even in the middle of a deal', () => {
  const dealer = new Dealer(Math.random);
  const first = dealer.deal('cards', KEYS, 7, []),
    second = dealer.deal('cards', KEYS, 7, []);
  assert.equal(new Set([...first, ...second.slice(0, 3)]).size, 10);
  assert.equal(new Set(second).size, 7);
  assert.deepEqual([dealer.deal('cards', KEYS, 50, []).length, dealer.deal('cards', KEYS, 0, []).length], [10, 0]);
});
test('what either has seen before comes up less, but still can', () => {
  const maya = person({ q0: 1 }),
    leo = person({ q0: 1, q1: 1 });
  const times = [0, 0, 0];
  for (let i = 0; i < 6000; i++) {
    const [only] = new Dealer(Math.random).deal('cards', KEYS.slice(0, 3), 1, [maya.recall, leo.recall]);
    times[only!]!++;
  }
  assert.ok(times[2]! > times[1]! * 2.5 && times[1]! > times[0]! * 1.5 && times[0]! > 200, times.join());
});
test('everybody’s account hears what came up', () => {
  const maya = person(),
    leo = person();
  const dealt = new Dealer(Math.random).deal('cards', KEYS, 3, [maya.recall, leo.recall]).map((i) => KEYS[i]);
  assert.deepEqual([maya.added, leo.added], [dealt, dealt]);
});
