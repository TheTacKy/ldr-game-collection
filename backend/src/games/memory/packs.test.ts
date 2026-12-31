import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPacks } from '../packs/checkPacks.js';
import { PACKS } from './packs/index.js';

test('every pack has 24 pairs that fit on a card', () => {
  checkPacks(PACKS, { least: 24, longest: 48, texts: (pair) => pair.faces.map((f) => f.name) });
  for (const { items } of PACKS)
    for (const { name } of items.flatMap((p) => p.faces)) {
      assert.ok(name.length <= 28, `“${name}” is too long`);
      assert.ok(Math.max(...name.split(/[\s-]/).map((word) => word.length)) <= 13, `“${name}” has too long a word`);
    }
});
test('no card is in two pairs, in any pack', () => {
  const plain = (name: string) =>
    name
      .normalize('NFD')
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase();
  const pairs = PACKS.flatMap((p) => p.items);
  const faces = pairs.flatMap(({ faces: [a, b] }) => (a === b ? [a] : [a, b]));
  for (const all of [
    faces.map((f) => f.id),
    faces.map((f) => plain(f.name)),
    faces.map((f) => plain(f.name).replace(/s$/, '')),
  ])
    assert.deepEqual(
      all.filter((x, i) => all.indexOf(x) !== i),
      [],
    );
  // An id is sent with its card, so it can't name the other one.
  for (const { id } of faces) assert.match(id, /^[a-z0-9-]+$/);
});
