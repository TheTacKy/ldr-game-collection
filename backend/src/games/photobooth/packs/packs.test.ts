import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPacks } from '../../packs/checkPacks.js';
import { PACKS } from './index.js';

test('every idea is new, and short enough to read from a few steps back', () => {
  // The longest strip has 14 photos, and one pack alone must be enough for it.
  checkPacks(PACKS, { least: 14, longest: 56, texts: (idea) => (typeof idea === 'string' ? [idea] : [...idea.cues]) });
  assert.deepEqual(
    PACKS.map((p) => [p.id, p.kind, p.items.length]),
    [
      ['easy', 'everyday', 16],
      ['scenes', 'everyday', 20],
      ['show', 'everyday', 16],
      ['halves', 'extra', 14],
      ['anime', 'extra', 24],
      ['drama', 'extra', 16],
      ['closer', 'personal', 16],
    ],
  );
});
