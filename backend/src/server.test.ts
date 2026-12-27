import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { createApp } from './server.js';

const app = createApp();
let base = '';
before(async () => {
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
});
after(() => app.close());

test('health check answers ok', async () => {
  const res = await fetch(`${base}/api/health?x=1`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});
test('health check rejects other methods', async () => {
  assert.equal((await fetch(`${base}/api/health`, { method: 'POST' })).status, 405);
});
test('unknown paths are 404', async () => {
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});
