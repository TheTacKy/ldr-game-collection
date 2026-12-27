/** Who the room is for. 1 is a single shared camera. */
export type RoomSize = 1 | 2 | '2+';
export const SIZES: readonly { size: RoomSize; name: string }[] = [
  { size: 1, name: 'Shared camera' }, { size: 2, name: 'Two people' }, { size: '2+', name: '2+ people' },
];
/** `hosted` is missing for a shared camera, which never touches the server. */
export interface Room { title: string; size: RoomSize; host: boolean; hosted?: { id: string; key: string; round: number } }
export interface Person { id: string; host: boolean; ready: boolean; you: boolean }
export interface Lobby { round: number; layout: string; people: Person[] }
export const TITLE_MAX = 30;
const CHECK_IN_EVERY = 1000;
const JOIN_HASH = '#join=';

export class RoomProblem extends Error {
  constructor(message: string, readonly field: 'title' | 'password' | null = null) { super(message); }
}

/** The part after # is never sent to a server, so invites stay out of logs. */
export const inviteLink = (id: string) => `${location.origin}${location.pathname}${JOIN_HASH}${id}`;
export const invitedTo = () => (location.hash.startsWith(JOIN_HASH) ? location.hash.slice(JOIN_HASH.length) : null);

async function enter(path: string, failed: string, body?: object): Promise<Room> {
  let res: Response, answer: { error?: string; field?: 'title' | 'password' | null };
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
    answer = await res.json();
  } catch { throw new RoomProblem(`${failed} Check your connection, then try again.`); }
  if (!res.ok) throw new RoomProblem(answer.error ?? `${failed} Try again.`, answer.field);
  const { id, title, size, round, key } = answer as { id: string; title: string; size: RoomSize; round: number; key: string };
  return { title, size, host: !!body, hosted: { id, key, round } };
}
export const createRoom = (title: string, password: string, size: RoomSize) => enter('/api/rooms', 'The room couldn’t be created.', { title, password, size });
export const joinRoom = (id: string) => enter(`/api/rooms/${encodeURIComponent(id)}/people`, 'You couldn’t join the room.');

const request = ({ id, key }: NonNullable<Room['hosted']>, method: 'PUT' | 'DELETE', body?: object) => fetch(`/api/rooms/${id}`, {
  method, keepalive: method === 'DELETE', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
});
export function leaveRoom(room: Room) { if (room.hosted) void request(room.hosted, 'DELETE').catch(() => undefined); }

export interface RoomLink { say: (wish: { ready?: boolean; layout?: string }) => void; close: () => void }

/** Stays in touch with the room for as long as this page is in it. */
export function linkRoom(room: Room, onLobby: (lobby: Lobby) => void, onClosed: () => void): RoomLink {
  const { hosted } = room;
  if (!hosted) return { say: () => undefined, close: () => undefined };
  const wish: { ready: boolean; layout?: string; round: number } = { ready: false, round: hosted.round };
  let live = true, busy = false, again = false, timer = 0;
  async function checkIn() {
    if (busy) { again = true; return; }
    busy = true; again = false; clearTimeout(timer);
    try {
      const res = await request(hosted!, 'PUT', wish);
      if (!live) return;
      if (res.status === 404) { live = false; return onClosed(); }
      if (res.ok) {
        const lobby = await res.json() as Lobby;
        if (!live) return;
        if (lobby.round !== wish.round) { wish.round = lobby.round; wish.ready = false; }
        onLobby(lobby);
      }
    } catch { /* A missed check-in is made up by the next one. */ } finally {
      busy = false;
      if (live) { if (again) void checkIn(); else timer = window.setTimeout(checkIn, CHECK_IN_EVERY); }
    }
  }
  const leave = () => leaveRoom(room);
  addEventListener('pagehide', leave);
  void checkIn();
  return {
    say: (change) => { Object.assign(wish, change); if (live) void checkIn(); },
    close: () => { live = false; clearTimeout(timer); removeEventListener('pagehide', leave); leave(); },
  };
}
