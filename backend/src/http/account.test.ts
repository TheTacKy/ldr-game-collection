import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Accounts } from '../accounts/accounts.js';
import { STARTERS } from '../rooms/look.js';
import { Rooms } from '../rooms/rooms.js';
import { createApp } from './server.js';

const app = createApp({ accounts: new Accounts(':memory:'), behindProxy: true });
const without = createApp();
let base = '',
  bare = '';
const listen = async ({ server }: typeof app) => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/account`;
};
before(async () => {
  base = await listen(app);
  bare = await listen(without);
});
after(() => [app, without].forEach(({ close }) => close()));

const send = (method: string, path = '', body?: object, cookie = '') =>
  fetch(base + path, {
    method,
    headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
const maya = { username: 'maya', password: 'correct horse' };
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0]!;

test('the session is a cookie that scripts cannot read', async () => {
  assert.deepEqual(await (await send('GET')).json(), { available: true, account: null });
  const made = await send('POST', '', maya);
  assert.equal(made.status, 201);
  const cookie = made.headers.get('set-cookie')!;
  for (const part of ['HttpOnly', 'SameSite=Lax', 'Secure', 'Path=/api']) assert.ok(cookie.includes(part), part);
  assert.equal(((await made.json()) as any).username, 'maya');
  const mine = cookieOf(made);
  assert.equal((await send('PUT', '/look', { name: 'Maya', avatar: 'basic-2' }, mine)).status, 204);
  const { account } = (await (await send('GET', '', undefined, `other=1; ${mine}`)).json()) as any;
  assert.deepEqual([account.name, account.avatar], ['Maya', 'basic-2']);
  assert.match((await send('DELETE', '/session', undefined, mine)).headers.get('set-cookie')!, /Max-Age=0/);
  assert.equal(((await (await send('GET', '', undefined, mine)).json()) as any).account, null);
  assert.equal((await send('POST', '/session', maya)).status, 200);
  assert.equal((await send('PUT', '/look', { name: 'Maya', avatar: 'basic-2' })).status, 401);
});
test('guessing passwords is slowed down', async () => {
  const tries = await Promise.all(
    Array.from({ length: 14 }, () => send('POST', '/session', { ...maya, password: 'nope nope' })),
  );
  assert.ok(tries.some((r) => r.status === 429));
});
test('a server without a place to keep accounts says so', async () => {
  assert.deepEqual(await (await fetch(bare)).json(), { available: false, account: null });
  const res = await fetch(bare, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 404);
});
type Seat = ReturnType<Rooms['create']>;
test('rooms start with what somebody’s account hasn’t seen, until they clear it', async (t) => {
  const accounts = new Accounts(':memory:'),
    rooms = new Rooms(),
    other = createApp({ accounts, rooms });
  await new Promise<void>((done) => other.server.listen(0, done));
  t.after(() => other.close());
  const { token } = await accounts.signUp({ username: 'ana', password: 'password-1' });
  const at = `http://localhost:${(other.server.address() as AddressInfo).port}/api`,
    headers = { cookie: `ldr-session=${token}`, 'content-type': 'application/json' };
  const body = JSON.stringify({ name: 'Ana', look: STARTERS.bun });
  const ana = (await (await fetch(`${at}/rooms`, { method: 'POST', headers, body })).json()) as Seat;
  const leo = rooms.join(ana.code, { name: 'Leo', look: STARTERS.cap });
  let picked = '';
  const [live] = [ana, leo].map(({ code, key }) =>
    rooms.connect(code, key, { send: (m: any) => (picked = m.message?.choice?.picked ?? picked), close() {} }),
  );
  rooms.get(ana.code)!.startGame('charades');
  live!.receive({ type: 'state', visit: 1 });
  live!.receive({ type: 'play', visit: 1, message: { type: 'begin', way: 'casual', picked } });
  assert.equal(accounts.dump().at(-1)!.length, 2); // The two on offer.
  assert.equal((await fetch(`${at}/account/seen`, { method: 'DELETE' })).status, 401);
  assert.equal((await fetch(`${at}/account/seen`, { method: 'DELETE', headers })).status, 204);
  assert.equal(accounts.dump().at(-1)!.length, 0);
});
