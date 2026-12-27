import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { IDLE_MS, Rooms, type CreatedRoom } from './rooms.js';
import { createApp } from './server.js';

let clock = 0;
const rooms = new Rooms(() => clock);
const app = createApp(rooms);
let base = '';
before(async () => {
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api/rooms`;
});
after(() => app.close());

const post = (body: string | object | null) => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body && { size: 2, ...body }) });
const asHost = (method: string, room: CreatedRoom, key = room.hostKey) => fetch(`${base}/${room.id}`, { method, headers: { authorization: `Bearer ${key}` } });
const failure = async (res: Response) => { const { field } = await res.json() as { field: string | null }; return [res.status, field]; };

test('a password is optional', async () => {
  const open = await post({ title: '  Beach \n day ' });
  assert.equal(open.status, 201);
  const room = await open.json() as CreatedRoom;
  assert.deepEqual([room.title, room.hasPassword], ['Beach day', false]);
  const locked = await (await post({ title: 'Locked', password: 'sunny' })).json() as CreatedRoom;
  assert.equal(locked.hasPassword, true);
});
test('the plain password is never kept or sent back', async () => {
  const text = await (await post({ title: 'Secret', password: 'marmalade' })).text();
  assert.ok(!text.includes('marmalade'));
  const stored = (rooms as unknown as { rooms: Map<string, unknown> }).rooms;
  assert.ok(!JSON.stringify([...stored.values()]).includes('marmalade'));
});
test('bad details name the field to fix', async () => {
  assert.deepEqual(await failure(await post({ title: '   ' })), [400, 'title']);
  assert.deepEqual(await failure(await post({ title: 'x'.repeat(31) })), [400, 'title']);
  assert.deepEqual(await failure(await post({ title: 'Short', password: 'abc' })), [400, 'password']);
  assert.deepEqual(await failure(await post({ title: 'Odd', password: 1234 })), [400, 'password']);
  assert.deepEqual(await failure(await post(null)), [400, 'title']);
});
test('a room is for two people or up to four', async () => {
  const four = await (await post({ title: 'Four', size: 4 })).json() as CreatedRoom;
  assert.equal(four.size, 4);
  for (const size of [1, 3, 5, '2', null]) assert.deepEqual(await failure(await post({ title: 'Size', size })), [400, null]);
});
test('two open rooms cannot share a title, even at the same moment', async () => {
  const both = await Promise.all([post({ title: 'Twins', password: 'first' }), post({ title: 'TWINS', password: 'second' })]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
});
test('only the host can close a room, and its title is then free', async () => {
  const room = await (await post({ title: 'Mine' })).json() as CreatedRoom;
  assert.equal((await asHost('DELETE', room, 'wrong')).status, 404);
  assert.equal((await post({ title: 'Mine' })).status, 409);
  assert.equal((await asHost('DELETE', room)).status, 204);
  assert.equal((await post({ title: 'Mine' })).status, 201);
});
test('idle rooms close after five minutes unless the host is still there', async () => {
  const kept = await (await post({ title: 'Kept' })).json() as CreatedRoom;
  await post({ title: 'Left' });
  clock += IDLE_MS - 1;
  assert.equal((await asHost('PUT', kept)).status, 204);
  clock += 1;
  assert.equal((await post({ title: 'Left' })).status, 201);
  assert.equal((await post({ title: 'Kept' })).status, 409);
});
test('unreadable, oversized and wrongly typed requests are refused', async () => {
  assert.equal((await post('{oops')).status, 400);
  assert.equal((await post({ title: 'x'.repeat(5000) })).status, 413);
  assert.equal((await fetch(base, { method: 'POST', body: 'title=x' })).status, 415);
  assert.equal((await fetch(base)).status, 405);
});
