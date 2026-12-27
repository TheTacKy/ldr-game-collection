export interface Room { id: string; title: string; hasPassword: boolean; hostKey: string }
export const TITLE_MAX = 30;
const KEEP_EVERY = 60_000;

export class RoomProblem extends Error {
  constructor(message: string, readonly field: 'title' | 'password' | null = null) { super(message); }
}

export async function createRoom(title: string, password: string): Promise<Room> {
  let res: Response, body: { error?: string; field?: 'title' | 'password' | null };
  try {
    res = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, password }), signal: AbortSignal.timeout(10_000) });
    body = await res.json();
  } catch { throw new RoomProblem('The room couldn’t be created. Check your connection, then try again.'); }
  if (!res.ok) throw new RoomProblem(body.error ?? 'The room couldn’t be created. Try again.', body.field);
  return body as Room;
}

const asHost = (room: Room, method: 'PUT' | 'DELETE') =>
  void fetch(`/api/rooms/${room.id}`, { method, headers: { authorization: `Bearer ${room.hostKey}` }, keepalive: true }).catch(() => undefined);

/** Keeps the room open for as long as this page has it. Returns a way to close it. */
export function holdRoom(room: Room): () => void {
  const timer = setInterval(() => asHost(room, 'PUT'), KEEP_EVERY);
  const close = () => asHost(room, 'DELETE');
  addEventListener('pagehide', close);
  return () => { clearInterval(timer); removeEventListener('pagehide', close); close(); };
}
