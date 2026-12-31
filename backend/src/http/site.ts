import { createReadStream, readdirSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative } from 'node:path';
import { pipeline } from 'node:stream';

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

function caching(path: string) {
  if (path === '/index.html') return 'no-cache';
  // Vite puts a hash in these names, so they never change.
  return path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
}

/** Serves the built frontend. A file with a `.gz` copy beside it is sent compressed. */
export function createSite(dir: string) {
  // Only files listed here can be asked for, so an address can't reach outside the folder.
  const sizes = new Map<string, number>(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [`/${relative(dir, file).replaceAll('\\', '/')}`, statSync(file).size];
      }),
  );
  if (!sizes.has('/index.html')) throw new Error(`No index.html in ${dir}`);

  /** Returns false when there is no such file. */
  return (req: IncomingMessage, res: ServerResponse, address: string): boolean => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    // Pages such as /room/<code> aren't files. The frontend works out what to show.
    const path = extname(address) && !address.startsWith('/room/') ? address : '/index.html';
    if (!sizes.has(path)) return false;

    const zipped = sizes.has(`${path}.gz`);
    const sendZipped = zipped && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    const file = sendZipped ? `${path}.gz` : path;
    res.writeHead(200, {
      'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
      'content-length': sizes.get(file)!,
      'cache-control': caching(path),
      'x-content-type-options': 'nosniff',
      'content-security-policy': "frame-ancestors 'none'",
      ...(zipped && { vary: 'accept-encoding' }),
      ...(sendZipped && { 'content-encoding': 'gzip' }),
    });
    if (req.method === 'HEAD') res.end();
    // Unlike pipe, this also closes the file when the visitor leaves halfway.
    else pipeline(createReadStream(join(dir, file)), res, () => undefined);
    return true;
  };
}
