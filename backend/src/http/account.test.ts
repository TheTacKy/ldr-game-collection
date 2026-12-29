import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Accounts } from '../accounts/accounts.js';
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
  assert.deepEqual(await made.json(), { username: 'maya', name: null, avatar: null });
  const mine = cookieOf(made);
  assert.equal((await send('PUT', '/look', { name: 'Maya', avatar: 'bun' }, mine)).status, 204);
  const { account } = (await (await send('GET', '', undefined, `other=1; ${mine}`)).json()) as any;
  assert.deepEqual([account.name, account.avatar], ['Maya', 'bun']);
  assert.match((await send('DELETE', '/session', undefined, mine)).headers.get('set-cookie')!, /Max-Age=0/);
  assert.equal(((await (await send('GET', '', undefined, mine)).json()) as any).account, null);
  assert.equal((await send('POST', '/session', maya)).status, 200);
  assert.equal((await send('PUT', '/look', { name: 'Maya', avatar: 'bun' })).status, 401);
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
