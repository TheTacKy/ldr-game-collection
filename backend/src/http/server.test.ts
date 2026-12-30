import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { connect, type AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { STARTERS } from '../rooms/look.js';
import { createApp } from './server.js';

/** The test runner catches what would end a real server, so crashes are noted here. */
const crashes: unknown[] = [];
process.on('uncaughtExceptionMonitor', (error) => crashes.push(error));

const { server: app, close } = createApp();
let base = '';
before(async () => {
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
});
after(() => close());

const MAYA = JSON.stringify({ name: 'Maya', look: STARTERS.bun });
const LEO = JSON.stringify({ name: 'Leo', look: STARTERS.cap });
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
  assert.equal((await create(JSON.stringify({ name: 'x'.repeat(5000) }))).status, 413);
  assert.equal((await fetch(`${base}/api/rooms`, { method: 'POST', body: 'name=x' })).status, 415);
});
test('a room can be made, joined, resumed and left over HTTP', async () => {
  const seat = (await (await create(MAYA)).json()) as {
    code: string;
    key: string;
  };
  const room = `${base}/api/rooms/${seat.code}`,
    auth = { authorization: `Bearer ${seat.key}` };
  const join = () => fetch(`${room}/people`, { method: 'POST', headers: json, body: LEO });
  const door = await fetch(`${room}/door`);
  assert.deepEqual([door.status, await door.json()], [200, { title: 'Maya’s room', full: false }]);
  assert.equal((await join()).status, 201);
  assert.equal((await fetch(room, { headers: auth })).status, 200);
  const dress = (look: unknown, headers = {}) =>
    fetch(`${room}/look`, { method: 'PUT', headers: { ...json, ...headers }, body: JSON.stringify({ look }) });
  assert.equal((await dress(STARTERS.long, auth)).status, 204);
  assert.equal((await dress(STARTERS.long)).status, 404);
  const wrong = await dress({ ...STARTERS.long, hair: 'dragon' }, auth);
  assert.deepEqual([wrong.status, await wrong.json()], [400, { error: 'Pick an avatar.', field: null }]);
  assert.equal((await fetch(room)).status, 404);
  assert.equal((await fetch(room, { method: 'PATCH', headers: auth })).status, 405);
  assert.equal((await fetch(room, { method: 'DELETE', headers: auth })).status, 204);
  assert.equal((await join()).status, 404);
});
test('the live connection needs the right key', async () => {
  const seat = (await (await create(MAYA)).json()) as {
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
  assert.equal((await first(seat.key)).type, 'room');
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
  const make = async () => (await fetch(url, { method: 'POST', headers: json, body: MAYA })).status;
  const answers = await Promise.all(Array.from({ length: 40 }, make));
  assert.equal(answers.filter((status) => status === 201).length, 30);
  assert.equal(answers.filter((status) => status === 429).length, 10);
  other.close();
});
test('a message nested too deeply to pass on ends that connection, not the server', async () => {
  const seat = (await (await create(MAYA)).json()) as {
    code: string;
    key: string;
  };
  const socket = new WebSocket(`${base.replace('http', 'ws')}/api/rooms/${seat.code}/live`);
  await new Promise((done) => socket.on('open', done));
  const ended = new Promise((done) => socket.on('close', done));
  socket.send(JSON.stringify({ key: seat.key }));
  socket.send(`{"type":"time","sent":${'['.repeat(30_000)}${']'.repeat(30_000)}}`);
  await ended;
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  assert.deepEqual(crashes, []);
});
test('a visitor who hangs up during a refused upgrade does no harm', async () => {
  const port = (app.address() as AddressInfo).port;
  for (let i = 0; i < 20; i++) {
    const socket = connect(port, '127.0.0.1');
    await new Promise((done) => socket.on('connect', done));
    socket.on('error', () => undefined);
    socket.write('GET /nope HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');
    await new Promise((done) => setTimeout(done, i % 4));
    socket.resetAndDestroy();
  }
  await new Promise((done) => setTimeout(done, 50));
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  assert.deepEqual(crashes, []);
});
test('changing the end of an IPv6 address does not get around the limit', async () => {
  const other = createApp({ behindProxy: true });
  await new Promise<void>((done) => other.server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(other.server.address() as AddressInfo).port}/api/rooms/x/people`;
  const tries = async (from: (i: number) => string) => {
    const ask = async (_: unknown, i: number) =>
      (await fetch(url, { method: 'POST', headers: { 'x-forwarded-for': `made-up, ${from(i)}` } })).status;
    const answers = await Promise.all(Array.from({ length: 40 }, ask));
    return answers.filter((status) => status === 429).length;
  };
  assert.equal(await tries((i) => `2001:db8:1:2:${i.toString(16)}::1`), 10);
  assert.equal(await tries((i) => `2001:db8:${i.toString(16)}::1`), 0);
  assert.equal(await tries((i) => `::ffff:192.0.2.${i}`), 0);
  other.close();
});
