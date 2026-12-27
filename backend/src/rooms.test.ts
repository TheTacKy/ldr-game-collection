import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { GUEST_IDLE_MS, IDLE_MS, MAX_PEOPLE, Rooms, type Joined, type Lobby } from './rooms.js';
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
const as = (method: string, who: Joined, body?: object, key = who.key) => fetch(`${base}/${who.id}`, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
const open = async (title: string, size: 2 | '2+' = 2) => await (await post({ title, size })).json() as Joined;
const join = (room: Joined) => fetch(`${base}/${room.id}/people`, { method: 'POST' });
const joined = async (room: Joined) => await (await join(room)).json() as Joined;
const checkIn = async (who: Joined, body: object = {}) => await (await as('PUT', who, body)).json() as Lobby;
const failure = async (res: Response) => { const { field } = await res.json() as { field: string | null }; return [res.status, field]; };

test('a password is optional', async () => {
  const made = await post({ title: '  Beach \n day ' });
  assert.equal(made.status, 201);
  const room = await made.json() as Joined;
  assert.equal(room.title, 'Beach day');
  assert.equal((await post({ title: 'Locked', password: 'sunny' })).status, 201);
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
test('a room is for two people or 2+', async () => {
  const more = await (await post({ title: 'More', size: '2+' })).json() as Joined;
  assert.equal(more.size, '2+');
  for (const size of [1, 3, 4, '2', null]) assert.deepEqual(await failure(await post({ title: 'Size', size })), [400, null]);
});
test('two open rooms cannot share a title, even at the same moment', async () => {
  const both = await Promise.all([post({ title: 'Twins', password: 'first' }), post({ title: 'TWINS', password: 'second' })]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
});
test('only the host can close a room, and its title is then free', async () => {
  const room = await (await post({ title: 'Mine' })).json() as Joined;
  assert.equal((await as('DELETE', room, undefined, 'wrong')).status, 404);
  assert.equal((await post({ title: 'Mine' })).status, 409);
  assert.equal((await as('DELETE', room)).status, 204);
  assert.equal((await post({ title: 'Mine' })).status, 201);
});
test('idle rooms close after five minutes unless the host is still there', async () => {
  const kept = await (await post({ title: 'Kept' })).json() as Joined;
  await post({ title: 'Left' });
  clock += IDLE_MS - 1;
  assert.equal((await as('PUT', kept, {})).status, 200);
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
test('friends join by link until the room is full', async () => {
  const pair = await open('Pair');
  const friend = await joined(pair);
  assert.deepEqual([friend.title, friend.id], ['Pair', pair.id]);
  assert.notEqual(friend.key, pair.key);
  assert.deepEqual(await failure(await join(pair)), [409, null]);
  const group = await open('Group', '2+');
  for (let i = 1; i < MAX_PEOPLE; i++) assert.equal((await join(group)).status, 201);
  assert.equal((await join(group)).status, 409);
  assert.equal((await join({ ...pair, id: pair.id.replace(/./g, 'a') })).status, 404);
});
test('photos start once everybody is ready, and never with one person', async () => {
  const host = await open('Go');
  assert.equal((await checkIn(host, { ready: true, round: 0 })).round, 0);
  const friend = await joined(host);
  const waiting = await checkIn(friend, { ready: false, round: 0 });
  assert.deepEqual(waiting.people.map((p) => [p.host, p.ready, p.you]), [[true, true, false], [false, false, true]]);
  assert.equal((await checkIn(friend, { ready: true, round: 0 })).round, 1);
  const late = await checkIn(host, { ready: true, round: 0 });
  assert.equal(late.round, 1);
  assert.ok(late.people.every((p) => !p.ready));
});
test('only the host chooses the layout', async () => {
  const host = await open('Layouts');
  const friend = await joined(host);
  assert.equal((await checkIn(host, { layout: '3x3' })).layout, '3x3');
  assert.equal((await checkIn(friend, { layout: '1x1' })).layout, '3x3');
  assert.equal((await checkIn(host, { layout: '<b>' })).layout, '3x3');
});
test('a guest can leave or go quiet, but the host leaving closes the room', async () => {
  const host = await open('Leaving');
  const first = await joined(host);
  assert.equal((await as('DELETE', first)).status, 204);
  assert.equal((await checkIn(host)).people.length, 1);
  await joined(host);
  clock += GUEST_IDLE_MS;
  assert.equal((await checkIn(host)).people.length, 1);
  const last = await joined(host);
  assert.equal((await as('DELETE', host)).status, 204);
  assert.equal((await as('PUT', last, {})).status, 404);
});
test('the host can change the title, size and password while friends stay', async () => {
  const host = await open('Before');
  const friend = await joined(host);
  const patch = (who: Joined, body: object) => as('PATCH', who, { size: 2, ...body });
  assert.equal((await patch(host, { title: 'After', size: '2+', password: 'sunny' })).status, 200);
  assert.equal((await checkIn(friend)).title, 'After');
  assert.equal((await post({ title: 'Before' })).status, 201);
  assert.deepEqual(await failure(await patch(host, { title: 'before' })), [409, 'title']);
  assert.equal((await patch(host, { title: 'AFTER', size: '2+' })).status, 200);
  assert.deepEqual(await failure(await patch(host, { title: 'After', password: 'abc' })), [400, 'password']);
  assert.equal((await patch(friend, { title: 'Mine now' })).status, 403);
  assert.equal((await join(host)).status, 201);
  assert.deepEqual(await failure(await patch(host, { title: 'After', size: 2 })), [409, null]);
  assert.equal((await as('DELETE', host)).status, 204);
  assert.equal((await post({ title: 'After' })).status, 201);
});
