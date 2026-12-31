import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Accounts } from '../accounts/accounts.js';
import { closed, RoomError } from '../rooms/errors.js';
import { accountRoutes, tokenOf } from './account.js';
import { closetRoutes } from './closet.js';
import { iceServers } from './ice.js';
import { Limiter, visitorAt } from './limiter.js';
import { Rooms } from '../rooms/rooms.js';
import { createSite } from './site.js';
import { attachSockets } from './sockets.js';

const MAX_BODY = 2048;
const SWEEP_MS = 1000;
/** Cloud Run allows ten seconds to stop. */
const FINISH_MS = 5000;
/** New rooms, knocks and joins, per visitor. Friends often share one address. */
const MAX_ENTRIES = 30;
const ENTRIES_PER_MS = 60_000;
/** Signing up or in, per visitor. */
const MAX_SIGN_INS = 10;
/** Saving and loading avatars and faces, per visitor. Opening the page may load eight faces. */
const MAX_CLOSET = 120;

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > max) throw new RoomError(413, 'That request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req: IncomingMessage): Promise<unknown> {
  // Browsers can't send this type from another site without asking first.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new RoomError(415, 'Send JSON.');
  const body = await readBody(req, MAX_BODY);
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new RoomError(400, 'That request couldn’t be read.');
  }
}

export type Handler = (
  req: IncomingMessage,
  code: string,
  res: ServerResponse,
) => Promise<[status: number, body?: unknown]>;
const keyOf = (req: IncomingMessage) => req.headers.authorization?.replace(/^Bearer /, '') ?? '';

/** A place in a room, with how to reach the other person. */
const seated = <T extends object>(seat: T) => ({ ...seat, ice: iceServers(process.env, Date.now()) });

function routes(
  rooms: Rooms,
  accounts: Accounts | null,
  admit: (req: IncomingMessage) => void,
): [path: RegExp, methods: Record<string, Handler>][] {
  return [
    [/^\/api\/health$/, { GET: async () => [200, { status: 'ok' }] }],
    [
      /^\/api\/rooms$/,
      {
        POST: async (req) => {
          const details = await readJson(req);
          admit(req);
          return [201, seated(rooms.create(details, accounts?.recall(tokenOf(req))))];
        },
      },
    ],
    [
      /^\/api\/rooms\/([^/]+)\/people$/,
      {
        POST: async (req, code) => {
          admit(req);
          return [201, seated(rooms.join(code, await readJson(req), accounts?.recall(tokenOf(req))))];
        },
      },
    ],
    [
      /^\/api\/rooms\/([^/]+)\/door$/,
      {
        GET: async (req, code) => {
          admit(req);
          return [200, rooms.knock(code)];
        },
      },
    ],
    [
      /^\/api\/rooms\/([^/]+)\/look$/,
      {
        PUT: async (req, code) => {
          admit(req);
          rooms.dress(code, keyOf(req), await readJson(req));
          return [204];
        },
      },
    ],
    [
      /^\/api\/rooms\/([^/]+)$/,
      {
        GET: async (req, code) => [200, seated(rooms.resume(code, keyOf(req)))],
        DELETE: async (req, code) => {
          rooms.leave(code, keyOf(req));
          return [204];
        },
      },
    ],
  ];
}

interface Options {
  rooms?: Rooms;
  /** Without it, nobody can sign up, and the site doesn't offer it. */
  accounts?: Accounts | null;
  /** Behind a load balancer, the visitor's address is in a header instead. Never set this without one. */
  behindProxy?: boolean;
  /** The built frontend. Without it, only the API is served. */
  siteDir?: string;
}

export function createApp({ rooms = new Rooms(), accounts = null, behindProxy = false, siteDir }: Options = {}) {
  const site = siteDir ? createSite(siteDir) : null;
  const entries = new Limiter(MAX_ENTRIES, ENTRIES_PER_MS);
  const signIns = new Limiter(MAX_SIGN_INS, ENTRIES_PER_MS);
  const closets = new Limiter(MAX_CLOSET, ENTRIES_PER_MS);
  const admitBy = (limiter: Limiter) => (req: IncomingMessage) => {
    const forwarded =
      behindProxy &&
      String(req.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)!
        .trim();
    if (!limiter.allows(visitorAt(forwarded || (req.socket.remoteAddress ?? ''))))
      throw new RoomError(429, 'Too many tries. Wait a minute, then try again.');
  };
  const table = [
    ...routes(rooms, accounts, admitBy(entries)),
    ...accountRoutes(accounts, { readJson, admit: admitBy(signIns), secure: behindProxy }),
    ...closetRoutes(accounts, { readJson, readBody, admit: admitBy(closets) }),
  ];

  async function answer(req: IncomingMessage, res: ServerResponse) {
    const path = (req.url ?? '/').split('?')[0]!;
    for (const [pattern, methods] of table) {
      const match = pattern.exec(path);
      if (!match) continue;
      const handler = methods[req.method ?? ''];
      if (!handler) {
        res.setHeader('allow', Object.keys(methods).join(', '));
        return sendJson(res, 405, { error: 'Method not allowed' });
      }
      const [status, body] = await handler(req, match[1] ?? '', res);
      if (body instanceof Uint8Array) return void res.writeHead(status, { 'content-length': body.length }).end(body);
      return body === undefined ? void res.writeHead(status).end() : sendJson(res, status, body);
    }
    if (path.startsWith('/api/rooms/')) throw closed();
    if (!/^\/api(\/|$)/.test(path) && site?.(req, res, path)) return;
    sendJson(res, 404, { error: 'Not found' });
  }

  const server = createServer((req, res) => {
    // While closing, a finished connection would otherwise wait for another request.
    res.on('close', () => setImmediate(() => server.listening || server.closeIdleConnections()));
    answer(req, res).catch((error: unknown) => {
      if (res.headersSent) return res.destroy();
      if (error instanceof RoomError) {
        if (error.status === 413) res.setHeader('connection', 'close');
        return sendJson(res, error.status, {
          error: error.message,
          field: error.field,
        });
      }
      console.error('Request failed:', error instanceof Error ? error.message : 'unknown error');
      sendJson(res, 500, { error: 'Something went wrong. Try again.' });
    });
  });
  const endSockets = attachSockets(server, rooms);
  const sweeping = setInterval(() => rooms.sweep(), SWEEP_MS);
  sweeping.unref();
  server.on('close', () => clearInterval(sweeping));
  /** Ends live connections, which would otherwise keep the server open, and lets downloads finish. */
  const close = (done?: () => void) => {
    server.close(done);
    endSockets();
    setTimeout(() => server.closeAllConnections(), FINISH_MS).unref();
  };
  return { server, close };
}
