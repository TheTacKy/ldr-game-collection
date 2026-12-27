/** How many people the room is for. 1 is a single shared camera. */
export type RoomSize = 1 | 2 | '2+';
export const SIZES: readonly { size: RoomSize; name: string }[] = [
  { size: 1, name: 'Shared camera' }, { size: 2, name: 'Two people' }, { size: '2+', name: '2+ people' },
];
interface Hosted { id: string; hostKey: string }
/** `hosted` is missing for a shared camera, which never touches the server. */
export interface Room { title: string; size: RoomSize; hosted?: Hosted }
export const TITLE_MAX = 30;
const KEEP_EVERY = 60_000;

export class RoomProblem extends Error {
  constructor(message: string, readonly field: 'title' | 'password' | null = null) { super(message); }
}

export async function createRoom(title: string, password: string, size: RoomSize): Promise<Room> {
  let res: Response, body: { error?: string; field?: 'title' | 'password' | null };
  try {
    res = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, password, size }), signal: AbortSignal.timeout(10_000) });
    body = await res.json();
  } catch { throw new RoomProblem('The room couldn’t be created. Check your connection, then try again.'); }
  if (!res.ok) throw new RoomProblem(body.error ?? 'The room couldn’t be created. Try again.', body.field);
  const made = body as Hosted & { title: string };
  return { title: made.title, size, hosted: { id: made.id, hostKey: made.hostKey } };
}

const asHost = (room: Hosted, method: 'PUT' | 'DELETE') =>
  void fetch(`/api/rooms/${room.id}`, { method, headers: { authorization: `Bearer ${room.hostKey}` }, keepalive: true }).catch(() => undefined);

/** Keeps the room open for as long as this page has it. Returns a way to close it. */
export function holdRoom({ hosted: room }: Room): () => void {
  if (!room) return () => undefined;
  const timer = setInterval(() => asHost(room, 'PUT'), KEEP_EVERY);
  const close = () => asHost(room, 'DELETE');
  addEventListener('pagehide', close);
  return () => { clearInterval(timer); removeEventListener('pagehide', close); close(); };
}
