import assert from 'node:assert/strict';
import { MIX } from './choice.js';
import { keyOf, type Pack } from './pack.js';

/** For the tests: what must be true of every game's packs. `texts` gives everything people will read in an item. */
export function checkPacks<Item extends string | { id: string }>(
  packs: readonly Pack<Item>[],
  { least, longest, texts }: { least: number; longest: number; texts: (item: Item) => string[] },
) {
  const seen = new Map<string, string>();
  assert.equal(new Set(packs.map((p) => p.id)).size, packs.length, 'two packs have the same id');
  assert.ok(packs.some((p) => p.kind === 'everyday'));
  for (const { id, name, about, items } of packs) {
    assert.match(id, /^[a-z][a-z-]*$/);
    assert.notEqual(id, MIX);
    assert.ok(name.length <= 24, `“${name}” is too long for its button`);
    assert.ok(about.length <= 48, `“${about}” is too long for its button`);
    assert.ok(items.length >= least, `${id} has only ${items.length}`);
    for (const item of items) {
      const key = keyOf(item).toLowerCase();
      assert.ok(!seen.has(key), `“${key}” is in ${seen.get(key)} and in ${id}`);
      seen.set(key, id);
      for (const text of [name, about, ...texts(item)]) {
        assert.equal(text, text.trim());
        assert.ok(text && text.length <= longest, `“${text}” is ${text.length} characters`);
        assert.doesNotMatch(text, /['"]| {2}/, `“${text}” needs curly quotes`);
      }
    }
  }
}
