import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../games/list.js';
import { readStep } from './input.js';
import { beside, entrance, FLOOR, spotAt } from './space.js';

test('every game has exactly one spot', () => {
  assert.deepEqual(FLOOR.spots.map((s) => s.id).sort(), GAMES.map((g) => g.id).sort());
  const booth = FLOOR.spots.find((s) => s.id === 'photobooth')!;
  assert.deepEqual([booth.name, booth.section, booth.needsCameras], ['Photobooth', 'Bonding', true]);
});
test('spots fit on the floor and never overlap', () => {
  for (const a of FLOOR.spots) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= FLOOR.width && a.y + a.h <= FLOOR.height, a.id);
    for (const b of FLOOR.spots)
      if (a !== b) assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y, a.id + b.id);
  }
});
test('the edge of a spot counts as on it', () => {
  const { id, x, y, w, h } = FLOOR.spots[0]!;
  for (const point of [
    { x, y },
    { x: x + w, y: y + h },
  ])
    assert.equal(spotAt(point)?.id, id);
  assert.equal(spotAt({ x: x + w + 1, y }), null);
});
test('people can walk around the floor, but no further than its border', () => {
  const step = (x: unknown, y: unknown) => readStep({ x, y }, FLOOR)?.place ?? null;
  assert.deepEqual(step(-100, 540), { x: -100, y: 540 });
  assert.deepEqual(step(1300, -100), { x: 1300, y: -100 });
  for (const [x, y] of [
    [-101, 0],
    [1301, 0],
    [0, -101],
    [0, 541],
    [NaN, 0],
    ['5', 0],
  ])
    assert.equal(step(x, y), null);
  assert.equal(spotAt({ x: -100, y: 100 }), null);
});
test('nobody arrives, or comes back from a game, standing on a spot', () => {
  assert.deepEqual([entrance(0), entrance(1)], [{ x: 560, y: 410 }, { x: 640, y: 410 }]); // prettier-ignore
  const places = FLOOR.spots.flatMap((spot) => [beside(spot, 0), beside(spot, 1)]);
  for (const place of [entrance(0), entrance(1), ...places]) {
    assert.equal(spotAt(place), null);
    assert.ok(place.x >= 0 && place.x <= FLOOR.width && place.y >= 0 && place.y <= FLOOR.height);
  }
});
