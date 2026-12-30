import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunk, png, webp } from './fakePictures.js';
import { pictureType } from './picture.js';

test('real pictures are told apart by what is in them', () => {
  assert.equal(pictureType(png()), 'image/png');
  assert.equal(pictureType(webp()), 'image/webp');
});
test('anything that only looks like a picture is refused', () => {
  const page = Buffer.from('<script>alert(1)</script>');
  const broken = png();
  broken[45]! ^= 1;
  const animated = webp();
  animated.write('ANIM', 12, 'latin1');
  const noSize = webp();
  noSize.writeUInt32LE(9999, 4);
  for (const bytes of [
    Buffer.alloc(0),
    page,
    png().subarray(0, 8),
    png().subarray(0, -1),
    Buffer.concat([png(), page]),
    Buffer.concat([webp(), page]),
    png(513),
    broken,
    animated,
    noSize,
    webp().subarray(0, -2),
  ])
    assert.equal(pictureType(bytes), null);
  assert.equal(pictureType(png(4, chunk('sRGB', Buffer.from([0])))), 'image/png');
});
