import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { createApp } from './server.js';

const { server: app, close } = createApp();
let base = '';
before(async () => {
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
});
after(() => close());

const json = { 'content-type': 'application/json' };
const create = (body: string) => fetch(`${base}/api/rooms`, { method: 'POST', headers: json, body });

test('health check answers ok, and other methods and paths are refused', async () => {
  const res = await fetch(`${base}/api/health?x=1`);
  assert.deepEqual([res.status, await res.json()], [200, { status: 'ok' }]);
  const wrong = await fetch(`${base}/api/health`, { method: 'POST' });
  assert.deepEqual([wrong.status, wrong.headers.get('allow')], [405, 'GET']);
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});
test('unreadable, oversized and wrongly typed requests are refused', async () => {
  assert.equal((await create('{oops')).status, 400);
  assert.equal((await create(JSON.stringify({ title: 'x'.repeat(5000) }))).status, 413);
  assert.equal((await fetch(`${base}/api/rooms`, { method: 'POST', body: 'title=x' })).status, 415);
});
test('a room can be made, joined, resumed and left over HTTP', async () => {
  const seat = (await (await create('{"title":"Web","size":2}')).json()) as {
    code: string;
    key: string;
  };
  const room = `${base}/api/rooms/${seat.code}`,
    auth = { authorization: `Bearer ${seat.key}` };
  assert.equal((await fetch(`${room}/people`, { method: 'POST' })).status, 201);
  assert.equal((await fetch(room, { headers: auth })).status, 200);
  assert.equal((await fetch(room)).status, 404);
  assert.equal((await fetch(room, { method: 'DELETE', headers: auth })).status, 204);
  assert.equal((await fetch(`${room}/people`, { method: 'POST' })).status, 404);
});
test('the live connection needs the right key', async () => {
  const seat = (await (await create('{"title":"Live","size":2}')).json()) as {
    code: string;
    key: string;
  };
  const first = (key: string) =>
    new Promise<{ type: string }>((resolve, reject) => {
      const socket = new WebSocket(`${base.replace('http', 'ws')}/api/rooms/${seat.code}/live`);
      socket.on('open', () => socket.send(JSON.stringify({ key })));
      socket.on('message', (data) => {
        resolve(JSON.parse(data.toString()));
        socket.close();
      });
      socket.on('error', reject);
    });
  assert.equal((await first(seat.key)).type, 'lobby');
  assert.equal((await first('wrong')).type, 'closed');
});

test('closing ends live connections instead of waiting for them', async () => {
  const other = createApp();
  await new Promise<void>((done) => other.server.listen(0, '127.0.0.1', done));
  const socket = new WebSocket(`ws://127.0.0.1:${(other.server.address() as AddressInfo).port}/api/rooms/x/live`);
  await new Promise((done) => socket.on('open', done));
  const ended = new Promise((done) => socket.on('close', done));
  await new Promise<void>((done) => other.close(() => done()));
  await ended;
});
test('one visitor cannot use up every room', async () => {
  const other = createApp();
  await new Promise<void>((done) => other.server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(other.server.address() as AddressInfo).port}/api/rooms`;
  const make = async () =>
    (await fetch(url, { method: 'POST', headers: json, body: '{"title":"Many","size":2}' })).status;
  const answers = await Promise.all(Array.from({ length: 40 }, make));
  assert.equal(answers.filter((status) => status === 201).length, 30);
  assert.equal(answers.filter((status) => status === 429).length, 10);
  other.close();
});
