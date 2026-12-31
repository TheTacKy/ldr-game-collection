import assert from 'node:assert/strict';
import fs, { mkdirSync, mkdtempSync, rmSync, writeFileSync, type ReadStream } from 'node:fs';
import { get, type IncomingHttpHeaders } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { createApp } from './server.js';

const root = mkdtempSync(join(tmpdir(), 'photobooth-site-'));
const site = join(root, 'site');
mkdirSync(join(site, 'assets'), { recursive: true });
writeFileSync(join(root, 'secret.txt'), 'secret');
writeFileSync(join(site, 'index.html'), '<p>home</p>');
writeFileSync(join(site, 'assets/app-1.js'), 'run()');
writeFileSync(join(site, 'assets/app-1.js.gz'), gzipSync('run()'));
writeFileSync(join(site, 'assets/grain.png'), 'image');
writeFileSync(join(site, 'scrapbook-home.svg'), '<svg/>');
const BIG = 30_000_000;
writeFileSync(join(site, 'assets/big.wasm'), Buffer.alloc(BIG));

const { server, close } = createApp({ siteDir: site });
let port = 0;
before(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});
after(() => {
  close();
  rmSync(root, { recursive: true });
});

/** Unlike fetch, this sends the path exactly as written. */
const ask = (path: string, headers = {}) =>
  new Promise<{ status?: number; headers: IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    get({ port, path, headers, host: '127.0.0.1' }, async (res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of res) chunks.push(chunk as Buffer);
      resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
    }).on('error', reject);
  });

test('pages open the frontend, and are never kept', async () => {
  for (const path of ['/', '/room', '/room/7k2m9xq4hd?x=1', '/room/7k2m9xq4hd.']) {
    const page = await ask(path);
    assert.deepEqual([page.status, page.body.toString()], [200, '<p>home</p>'], path);
    assert.equal(page.headers['cache-control'], 'no-cache');
  }
});
test('files are sent compressed only to browsers that can read them', async () => {
  const plain = await ask('/assets/app-1.js');
  assert.deepEqual([plain.body.toString(), plain.headers['content-encoding']], ['run()', undefined]);
  assert.match(plain.headers['content-type']!, /javascript/);
  assert.match(plain.headers['cache-control']!, /immutable/);
  const zipped = await ask('/assets/app-1.js', { 'accept-encoding': 'gzip, br' });
  assert.deepEqual([zipped.headers['content-encoding'], zipped.body], ['gzip', gzipSync('run()')]);
});
test('images have their correct type and unversioned artwork can be refreshed', async () => {
  const png = await ask('/assets/grain.png');
  assert.equal(png.headers['content-type'], 'image/png');
  const art = await ask('/scrapbook-home.svg');
  assert.equal(art.headers['content-type'], 'image/svg+xml');
  assert.equal(art.headers['cache-control'], 'no-cache');
});
test('missing files, the API and anything outside the folder stay apart from the site', async () => {
  for (const path of ['/assets/old.js', '/../secret.txt', '/..%2fsecret.txt', '/..\\secret.txt', '/api', '/api/nope'])
    assert.equal((await ask(path)).status, 404, path);
  assert.equal((await ask('/api/health')).body.toString(), '{"status":"ok"}');
});
test('a download given up halfway closes its file', async () => {
  const files: ReadStream[] = [],
    real = fs.createReadStream;
  fs.createReadStream = ((...args: Parameters<typeof real>) => {
    const file = real(...args);
    files.push(file);
    return file;
  }) as typeof real;
  syncBuiltinESMExports();
  try {
    await new Promise<void>((done) => {
      get({ port, path: '/assets/big.wasm', host: '127.0.0.1' }, (res) => {
        res.on('error', () => undefined).on('close', done);
        res.once('data', () => res.destroy());
      });
    });
    await new Promise((done) => setTimeout(done, 200));
    assert.deepEqual(
      files.map((file) => file.destroyed),
      [true],
    );
  } finally {
    fs.createReadStream = real;
    syncBuiltinESMExports();
  }
});
test('closing lets a download finish first', async () => {
  const other = createApp({ siteDir: site });
  await new Promise<void>((done) => other.server.listen(0, '127.0.0.1', done));
  const started = Date.now();
  let closed!: Promise<void>;
  const size = await new Promise<number>((resolve, reject) => {
    const at = { port: (other.server.address() as AddressInfo).port, path: '/assets/big.wasm', host: '127.0.0.1' };
    get(at, async (res) => {
      closed = new Promise((done) => other.close(done));
      let got = 0;
      try {
        for await (const chunk of res) got += (chunk as Buffer).length;
        resolve(got);
      } catch (error) {
        reject(error);
      }
    }).on('error', reject);
  });
  assert.equal(size, BIG);
  await closed;
  assert.ok(Date.now() - started < 4000);
});
