import type { Scene } from '../scene/scene';

export const TITLE_MAX = 30;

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
  method: 'GET' | 'POST' | 'DELETE';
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
  you: string;
  host: boolean;
  key: string;
}

// Kept for this tab only, so reloading the page gives people their own place back.
const slot = (code: string) => `ldr-room-${code}`;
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

function toRoom({ code, title, you, host, key }: Entered, resumed = false): Room {
  saveKey(code, key);
  return { title, host, resumed, seat: { code, key, you } };
}

export async function createRoom(title: string): Promise<Room> {
  return toRoom(await ask<Entered>('The room couldn’t be created.', { method: 'POST', body: { title } }));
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

export function leaveRoom({ seat }: Room) {
  saveKey(seat.code, null);
  ask('', { method: 'DELETE', path: `/${seat.code}`, key: seat.key, keepalive: true }).catch(() => undefined);
}
