import type { Scene } from '../games/photobooth/scene/scene';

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
  resumed?: boolean;
}

export interface Person extends Profile {
  id: string;
  host: boolean;
  ready: boolean;
  here: boolean;
  session: number;
  /** When their place is given up, in server time. Null while they are connected. */
  awayUntil: number | null;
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

function toRoom({ code, title, you, host, name, avatar, key }: Entered, resumed = false): Room {
  saveKey(code, key);
  return { title, host, resumed, seat: { code, key, you }, profile: { name, avatar } };
}

export async function createRoom(title: string, profile: Profile): Promise<Room> {
  return toRoom(await ask<Entered>('The room couldn’t be created.', { method: 'POST', body: { title, ...profile } }));
}

const pathOf = (code: string) => `/${encodeURIComponent(code)}`;
const isGone = (error: unknown) => error instanceof RoomProblem && error.status === 404;

/** Goes back to this person's own place, or gives null when there isn't one to go back to. */
export async function returnToRoom(code: string): Promise<Room | null> {
  const mine = tabKey(code),
    key = mine ?? lastKey(code);
  if (!key) return null;
  try {
    const request = { method: 'GET', path: pathOf(code), key } as const;
    const seat = await ask<Entered & { here: boolean }>('You couldn’t get back in.', request);
    // In use by another tab. This tab's own place counts even so: after a reload, the old connection may linger.
    if (!mine && seat.here) return null;
    return toRoom({ ...seat, key }, true);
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
