import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoomError } from './errors.js';
import { readLook } from './input.js';
import { STARTERS } from './look.js';

const plain = STARTERS.short!;
const worn = (id: string, moved = {}) => ({ id, x: 0, y: 0, size: 1, tilt: 0, ...moved });
const wearing = (...extras: unknown[]) => ({ ...plain, extras });
const refusal = (look: unknown) => {
  try {
    readLook(look);
  } catch (error) {
    if (error instanceof RoomError && error.status === 400) return error.message;
    throw error;
  }
  return null;
};

test('a look made of known parts is passed on as it is', () => {
  for (const look of Object.values(STARTERS)) assert.deepEqual(readLook(look), look);
  const full = wearing(
    worn('glasses', { x: -40, y: 60, size: 0.5, tilt: 180 }),
    worn('cap', { x: 40, y: -60, size: 2, tilt: -180 }),
    worn('flower', { x: 0.25 }),
  );
  assert.deepEqual(readLook({ ...full, ownFace: true }), { ...full, ownFace: true });
});
test('anything else is refused', () => {
  const { skin: _, ...missing } = plain;
  for (const look of [null, 'bun', [], {}, missing, { ...plain, skin: 'green' }, { ...plain, hair: ['short'] }])
    assert.equal(refusal(look), 'Pick an avatar.');
  for (const look of [
    { ...plain, note: 'hi' },
    { ...plain, ownFace: 1 },
    { ...plain, extras: {} },
  ])
    assert.equal(refusal(look), 'Pick an avatar.');
  assert.equal(refusal(JSON.parse(JSON.stringify(plain).replace('{', '{"__proto__":{},'))), 'Pick an avatar.');
});
test('accessories are few, known, different and near their place', () => {
  const all = ['glasses', 'cap', 'beanie', 'flower'].map((id) => worn(id));
  assert.match(refusal(wearing(...all))!, /up to 3/);
  assert.match(refusal(wearing(worn('cap'), worn('cap', { x: 5 })))!, /only once/);
  for (const extra of [worn('crown'), worn('cap', { colour: 'red' }), { id: 'cap' }, null, 'cap'])
    assert.match(refusal(wearing(extra))!, /doesn’t exist/);
  for (const moved of [
    { x: 40.1 },
    { y: -61 },
    { size: 0.4 },
    { size: 2.1 },
    { tilt: 181 },
    { x: NaN },
    { y: Infinity },
  ])
    assert.match(refusal(wearing(worn('cap', moved)))!, /out of place/);
  for (const x of ['1', null, [1]]) assert.match(refusal(wearing(worn('cap', { x })))!, /out of place/);
});
