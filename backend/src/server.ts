import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { RoomError, Rooms } from './rooms.js';

const MAX_BODY = 2048;

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
function notAllowed(res: ServerResponse, allow: string) {
  res.setHeader('allow', allow);
  sendJson(res, 405, { error: 'Method not allowed' });
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  // Browsers can't send this type from another site without asking first.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new RoomError(415, null, 'Send JSON.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new RoomError(413, null, 'That request is too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new RoomError(400, null, 'That request couldn’t be read.'); }
}

async function handle(req: IncomingMessage, res: ServerResponse, rooms: Rooms) {
  const path = (req.url ?? '/').split('?')[0]!;
  if (path === '/api/health') return req.method === 'GET' ? sendJson(res, 200, { status: 'ok' }) : notAllowed(res, 'GET');
  if (path === '/api/rooms') return req.method === 'POST' ? sendJson(res, 201, await rooms.create(await readJson(req))) : notAllowed(res, 'POST');

  const [, id, people] = /^\/api\/rooms\/([\w-]{36})(\/people)?$/.exec(path) ?? [];
  if (!id) return sendJson(res, 404, { error: 'Not found' });
  if (people) return req.method === 'POST' ? sendJson(res, 201, rooms.join(id)) : notAllowed(res, 'POST');
  const key = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
  if (req.method === 'PUT') return sendJson(res, 200, rooms.checkIn(id, key, await readJson(req)));
  if (req.method === 'PATCH') return sendJson(res, 200, await rooms.change(id, key, await readJson(req)));
  if (req.method !== 'DELETE') return notAllowed(res, 'PUT, PATCH, DELETE');
  rooms.leave(id, key);
  res.writeHead(204).end();
}

/** The room server. Hosts open rooms, and friends join with the invite link. */
export function createApp(rooms = new Rooms()): Server {
  return createServer((req, res) => {
    handle(req, res, rooms).catch((error: unknown) => {
      if (res.headersSent) return res.destroy();
      if (error instanceof RoomError) {
        if (error.status === 413) res.setHeader('connection', 'close');
        return sendJson(res, error.status, { error: error.message, field: error.field });
      }
      console.error('Request failed:', error instanceof Error ? error.message : 'unknown error');
      sendJson(res, 500, { error: 'Something went wrong. Try again.' });
    });
  });
}
