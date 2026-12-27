import type { Scene } from '../scene/scene';

/** Who the room is for. 1 is a single shared camera. */
export type RoomSize = 1 | 2 | '2+';
export const SIZES: readonly { size: RoomSize; name: string }[] = [
  { size: 1, name: 'Shared camera' },
  { size: 2, name: 'Two people' },
  { size: '2+', name: '2+ people' },
];
export const TITLE_MAX = 30;

/** A place in a room on the server. The key proves it's ours. */
export interface Seat {
  code: string;
  key: string;
  you: string;
}
/** `seat` is missing for a shared camera, which never touches the server. */
export interface Room {
  title: string;
  size: RoomSize;
  host: boolean;
  seat?: Seat;
  resumed?: boolean;
}

export interface Person {
  id: string;
  host: boolean;
  ready: boolean;
  here: boolean;
  session: number;
}
/** What goes on the strip: its layout, and the small print under the photos. */
export interface StripChoice {
  layout: string;
  title: boolean;
  date: boolean;
}
export interface Lobby {
  title: string;
  strip: StripChoice;
  scene: Scene;
  round: number;
  picked: { picks: number[]; layout: string } | null;
  people: Person[];
}
/** Everything needed to take one set of photos in step with everybody else. */
export interface Start {
  round: number;
  at: number;
  scene: Scene;
  strip: StripChoice;
  people: string[];
}

export class RoomProblem extends Error {
  constructor(
    message: string,
    readonly field: 'title' | null = null,
    readonly status = 0,
  ) {
    super(message);
  }
}

interface Request {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path?: string;
  key?: string;
  body?: object;
  keepalive?: boolean;
}

async function ask<T>(failed: string, { method, path = '', key, body, keepalive }: Request): Promise<T> {
  let res: Response, answer: { error?: string; field?: 'title' | null } | null;
  try {
    res = await fetch(`/api/rooms${path}`, {
      method,
      keepalive,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      headers: { ...(body && { 'content-type': 'application/json' }), ...(key && { authorization: `Bearer ${key}` }) },
    });
    answer = res.status === 204 ? null : await res.json();
  } catch {
    throw new RoomProblem(`${failed} Check your connection, then try again.`);
  }
  if (!res.ok) throw new RoomProblem(answer?.error ?? `${failed} Try again.`, answer?.field, res.status);
  return answer as T;
}

interface Entered {
  code: string;
  title: string;
  size: RoomSize;
  you: string;
  host: boolean;
  key: string;
}

// Kept for this tab only, so reloading the page gives people their own place back.
const slot = (code: string) => `photobooth-room-${code}`;
function saveKey(code: string, key: string | null) {
  try {
    if (key) sessionStorage.setItem(slot(code), key);
    else sessionStorage.removeItem(slot(code));
  } catch {
    /* Private windows may refuse. */
  }
}
function savedKey(code: string) {
  try {
    return sessionStorage.getItem(slot(code));
  } catch {
    return null;
  }
}

function toRoom({ code, title, size, you, host, key }: Entered, resumed = false): Room {
  saveKey(code, key);
  return { title, size, host, resumed, seat: { code, key, you } };
}

export async function createRoom(title: string, size: RoomSize): Promise<Room> {
  return toRoom(await ask<Entered>('The room couldn’t be created.', { method: 'POST', body: { title, size } }));
}

/** Follows an invite link, or returns to a room this tab was already in. */
export async function enterRoom(linkCode: string): Promise<Room> {
  const failed = 'You couldn’t join the room.',
    path = `/${encodeURIComponent(linkCode)}`,
    key = savedKey(linkCode);
  if (key) {
    try {
      return toRoom({ ...(await ask<Entered>(failed, { method: 'GET', path, key })), key }, true);
    } catch (error) {
      if (!(error instanceof RoomProblem) || error.status !== 404) throw error;
      saveKey(linkCode, null);
    }
  }
  return toRoom(await ask<Entered>(failed, { method: 'POST', path: `${path}/people` }));
}

/** Changes the details of an open room. The link and everybody in it stay as they are. */
export async function changeRoom(room: Room, seat: Seat, title: string, size: RoomSize): Promise<Room> {
  const saved = await ask<{ title: string; size: RoomSize }>('The room couldn’t be changed.', {
    method: 'PATCH',
    path: `/${seat.code}`,
    key: seat.key,
    body: { title, size },
  });
  return { ...room, ...saved };
}

export function leaveRoom({ seat }: Room) {
  if (!seat) return;
  saveKey(seat.code, null);
  ask('', { method: 'DELETE', path: `/${seat.code}`, key: seat.key, keepalive: true }).catch(() => undefined);
}
