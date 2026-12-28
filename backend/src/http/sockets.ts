import type { Server } from 'node:http';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { asObject } from '../rooms/input.js';
import type { Rooms } from '../rooms/rooms.js';

const PATH = /^\/api\/rooms\/([^/]+)\/live$/;
const HELLO_MS = 5000;
const PING_MS = 15_000;
const MAX_MESSAGE = 64 * 1024;
const MAX_PER_SECOND = 200;
/** Someone this far behind isn't reading any more. */
const MAX_UNREAD = 1024 * 1024;

const parse = (data: RawData): unknown => {
  try {
    return JSON.parse(data.toString());
  } catch {
    return null;
  }
};

/** One live connection per person. The first message must be their key, which keeps it out of the address. */
function welcome(socket: WebSocket, code: string, rooms: Rooms) {
  let seat: ReturnType<Rooms['connect']> | null = null;
  let answered = true,
    count = 0;
  const tooSlow = setTimeout(() => socket.close(), HELLO_MS);
  const ping = setInterval(() => {
    if (!answered) return socket.terminate();
    answered = false;
    socket.ping();
  }, PING_MS);
  const quota = setInterval(() => {
    count = 0;
  }, 1000);

  socket.on('pong', () => {
    answered = true;
  });
  socket.on('error', () => socket.terminate());
  socket.on('close', () => {
    clearTimeout(tooSlow);
    clearInterval(ping);
    clearInterval(quota);
    seat?.disconnect();
  });
  socket.on('message', (data) => {
    if (++count > MAX_PER_SECOND) return socket.close();
    const message = parse(data);
    if (seat) {
      try {
        return seat.receive(message);
      } catch {
        // Such as nesting too deep to pass on. Uncaught, it would end every room.
        return socket.terminate();
      }
    }
    clearTimeout(tooSlow);
    try {
      seat = rooms.connect(code, String(asObject(message).key), {
        send: (m) => (socket.bufferedAmount > MAX_UNREAD ? socket.terminate() : socket.send(JSON.stringify(m))),
        close: () => socket.close(),
      });
    } catch {
      socket.send(JSON.stringify({ type: 'closed' }));
      socket.close();
    }
  });
}

/** Returns a function that ends every connection. */
export function attachSockets(server: Server, rooms: Rooms) {
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE,
  });
  server.on('upgrade', (req, socket, head) => {
    const code = PATH.exec(req.url ?? '')?.[1];
    if (!code) {
      // Node leaves these errors to us, and an unhandled one would stop the server.
      socket.on('error', () => socket.destroy());
      // Cutting it off without an answer can make a load balancer think the server is broken.
      socket.once('finish', () => socket.destroy());
      return void socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    }
    sockets.handleUpgrade(req, socket, head, (ws) => welcome(ws, code, rooms));
  });
  return () => {
    for (const ws of sockets.clients) ws.terminate();
  };
}
