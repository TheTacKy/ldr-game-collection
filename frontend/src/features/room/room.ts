export const TITLE_MAX = 30;

/** What somebody chose to be called and look like. */
export interface Profile {
  name: string;
  avatar: string;
}

/** A place in a room on the server. The key proves it's ours. */
export interface Seat {
  code: string;
  key: string;
  you: string;
}
export interface Room {
  title: string;
  host: boolean;
  seat: Seat;
  profile: Profile;
  floor: Floor;
}

export interface Point {
  x: number;
  y: number;
}
/** Where a game is played from. `x` and `y` are its top left corner. */
export interface Spot extends Point {
  id: string;
  name: string;
  section: string;
  w: number;
  h: number;
  needsCameras: boolean;
  built: boolean;
}
/** The space to walk around in. The server says how big it is and what's on it. */
export interface Floor {
  width: number;
  height: number;
  spots: Spot[];
}

export interface Person extends Profile {
  id: string;
  host: boolean;
  here: boolean;
  session: number;
  /** When their place is given up, in server time. Null while they are connected. */
  awayUntil: number | null;
  /** Whether their camera is on. */
  camera: boolean;
  place: Point;
  /** The game they are standing still on. */
  at: string | null;
}
/** The room as it stands. */
export interface News {
  title: string;
  people: Person[];
  /** The game about to start, and when, in server time. */
  soon: { game: string; at: number } | null;
  /** The game being played. `visit` tells it apart from earlier ones. */
  game: { id: string; visit: number } | null;
}

type Field = 'title' | 'name' | null;
export class RoomProblem extends Error {
  constructor(
    message: string,
    readonly field: Field = null,
    readonly status = 0,
  ) {
    super(message);
  }
}

interface Request {
  method: 'GET' | 'POST' | 'DELETE';
  path?: string;
  key?: string;
  body?: object;
  keepalive?: boolean;
}

async function ask<T>(failed: string, { method, path = '', key, body, keepalive }: Request): Promise<T> {
  let res: Response, answer: { error?: string; field?: Field } | null;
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

interface Entered extends Profile {
  code: string;
  title: string;
  you: string;
  host: boolean;
  floor: Floor;
  key: string;
}

// Each tab keeps the key of its own room, so reloading gives people their place back. The latest room's key is
// also kept for new tabs, so closing the tab and opening the link again does too.
const LAST_SEAT = 'ldr-last-seat';
const slot = (code: string) => `ldr-room-${code.toLowerCase()}`;
/** Private windows may refuse to store anything. */
function attempt<T>(step: () => T): T | null {
  try {
    return step();
  } catch {
    return null;
  }
}
function saveKey(code: string, key: string) {
  attempt(() => sessionStorage.setItem(slot(code), key));
  attempt(() => localStorage.setItem(LAST_SEAT, JSON.stringify({ code: code.toLowerCase(), key })));
}
const tabKey = (code: string) => attempt(() => sessionStorage.getItem(slot(code)));
const lastKey = (code: string) =>
  attempt(() => {
    const last = JSON.parse(localStorage.getItem(LAST_SEAT) ?? 'null') as { code: string; key: string } | null;
    return last?.code === code.toLowerCase() ? last.key : null;
  });
function forgetKey(code: string, key: string) {
  attempt(() => tabKey(code) === key && sessionStorage.removeItem(slot(code)));
  attempt(() => lastKey(code) === key && localStorage.removeItem(LAST_SEAT));
}

function toRoom({ code, title, you, host, name, avatar, floor, key }: Entered): Room {
  saveKey(code, key);
  return { title, host, floor, seat: { code, key, you }, profile: { name, avatar } };
}

export async function createRoom(title: string, profile: Profile): Promise<Room> {
  return toRoom(await ask<Entered>('The room couldn’t be created.', { method: 'POST', body: { title, ...profile } }));
}

const pathOf = (code: string) => `/${encodeURIComponent(code)}`;
const isGone = (error: unknown) => error instanceof RoomProblem && error.status === 404;

/**
 * Goes back to this person's own place, or gives null when there isn't one to go back to. A place that
 * another tab is using is left alone, unless they ask to `takeOver`.
 */
export async function returnToRoom(code: string, takeOver = false): Promise<Room | 'in use' | null> {
  const mine = tabKey(code),
    key = mine ?? lastKey(code);
  if (!key) return null;
  try {
    const request = { method: 'GET', path: pathOf(code), key } as const;
    const seat = await ask<Entered & { here: boolean }>('You couldn’t get back in.', request);
    // This tab's own place always counts: after a reload, the old connection may linger.
    if (!mine && seat.here && !takeOver) return 'in use';
    return toRoom({ ...seat, key });
  } catch (error) {
    if (!isGone(error)) throw error;
    forgetKey(code, key);
    return null;
  }
}

/** What an invite link leads to, without going in. Null when the room has closed. */
export async function knock(code: string): Promise<{ title: string; full: boolean } | null> {
  try {
    return await ask('The room couldn’t be found.', { method: 'GET', path: `${pathOf(code)}/door` });
  } catch (error) {
    if (!isGone(error)) throw error;
    return null;
  }
}

export async function joinRoom(code: string, profile: Profile): Promise<Room> {
  const request = { method: 'POST', path: `${pathOf(code)}/people`, body: profile } as const;
  return toRoom(await ask<Entered>('You couldn’t enter the room.', request));
}

export function leaveRoom({ seat }: Room) {
  forgetKey(seat.code, seat.key);
  ask('', { method: 'DELETE', path: `/${seat.code}`, key: seat.key, keepalive: true }).catch(() => undefined);
}
