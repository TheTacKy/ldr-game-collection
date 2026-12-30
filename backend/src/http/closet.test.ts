import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Accounts } from '../accounts/accounts.js';
import { png, webp } from '../accounts/fakePictures.js';
import { STARTERS } from '../rooms/look.js';
import { createApp } from './server.js';

const app = createApp({ accounts: new Accounts(':memory:'), behindProxy: true });
let base = '';
/** Each test comes from its own address, so that they don't share one limit. */
let visitor = '';
before(async () => {
  await new Promise<void>((done) => app.server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}/api/account`;
});
after(() => app.close());

type Body = { type: string; body: string | Buffer };
const json = (value: unknown): Body => ({ type: 'application/json', body: JSON.stringify(value) });
const send = (method: string, path: string, cookie = '', { type, body }: Partial<Body> = {}) =>
  fetch(base + path, {
    method,
    headers: { cookie, 'x-forwarded-for': visitor, ...(type && { 'content-type': type }) },
    body: body as BodyInit | undefined,
  });
async function signUp(username: string) {
  const made = await send('POST', '', '', json({ username, password: 'correct horse' }));
  return made.headers.get('set-cookie')!.split(';')[0]!;
}
const id = (n: number) => n.toString(16).padStart(32, '0');
const plain = json({ look: STARTERS.bun, face: null });

test('a face goes back to its owner only, and no copy is left on the way', async () => {
  visitor = '192.0.2.1';
  const maya = await signUp('maya'),
    leo = await signUp('leo');
  const path = `/faces/${id(1)}`;
  assert.equal((await send('PUT', path, maya, { type: 'image/webp', body: webp() })).status, 204);
  const got = await send('GET', path, maya);
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), webp());
  assert.equal(got.headers.get('content-type'), 'image/webp');
  assert.equal(got.headers.get('cache-control'), 'private, no-store');
  assert.equal(got.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(got.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.match(got.headers.get('content-security-policy')!, /default-src 'none'/);
  assert.equal((await send('GET', path, leo)).status, 404);
  assert.equal((await send('GET', path)).status, 401);
  assert.equal((await send('DELETE', path, leo)).status, 204);
  assert.equal((await send('GET', path, maya)).status, 200);
  assert.equal((await send('DELETE', path, maya)).status, 204);
  assert.equal((await send('GET', path, maya)).status, 404);
});
test('only pictures are taken, by what they are and not what they are called', async () => {
  visitor = '192.0.2.2';
  const kim = await signUp('kim');
  const put = async (type: string, body: Buffer) => (await send('PUT', `/faces/${id(2)}`, kim, { type, body })).status;
  assert.equal(await put('text/plain', png()), 415); // What another site could send without asking.
  assert.equal(await put('image/svg+xml', png()), 415);
  assert.equal(await put('image/png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), 400);
  assert.equal(await put('image/png', Buffer.alloc(200_000)), 413);
  assert.equal((await send('PUT', `/faces/${id(2)}`, '', { type: 'image/png', body: png() })).status, 401);
  // Named wrongly, but a real picture: it goes back as what it is.
  assert.equal(await put('image/png', webp()), 204);
  assert.equal((await send('GET', `/faces/${id(2)}`, kim)).headers.get('content-type'), 'image/webp');
  assert.equal((await send('PUT', '/faces/1', kim, { type: 'image/png', body: png() })).status, 404);
});
test('avatars come with the account, and only its owner can change them', async () => {
  visitor = '192.0.2.3';
  const zoe = await signUp('zoe');
  const path = `/avatars/${id(1)}`;
  assert.equal((await send('PUT', path, zoe, plain)).status, 204);
  assert.equal((await send('PUT', path, '', plain)).status, 401);
  assert.equal((await send('PUT', path, zoe, { ...plain, type: 'text/plain' })).status, 415);
  assert.equal((await send('PUT', path, zoe, json({ look: {}, face: null }))).status, 400);
  const mine = async () => ((await (await send('GET', '', zoe)).json()) as any).account.avatars;
  assert.deepEqual(await mine(), [{ id: id(1), look: STARTERS.bun, face: null }]);
  for (let n = 2; n <= 8; n++) await send('PUT', `/avatars/${id(n)}`, zoe, plain);
  const full = await send('PUT', `/avatars/${id(9)}`, zoe, plain);
  assert.equal(full.status, 409);
  assert.match(((await full.json()) as any).error, /8 avatars/);
  assert.equal((await send('DELETE', path, zoe)).status, 204);
  assert.equal((await mine()).length, 7);
});
test('one visitor cannot keep the closet busy', async () => {
  visitor = '192.0.2.4';
  const tries = await Promise.all(Array.from({ length: 130 }, () => send('GET', `/faces/${id(1)}`)));
  assert.equal(tries.filter((r) => r.status === 429).length, 10);
});
