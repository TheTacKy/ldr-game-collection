import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);

export const TITLE_MAX = 30;
export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 64;
/** Exactly two people, or two and more. */
const SIZES = [2, '2+'] as const;
type Size = (typeof SIZES)[number];
/** A room closes when nobody has been in touch for this long. */
export const IDLE_MS = 5 * 60_000;
/** A guest is dropped sooner. Background tabs may only check in once a minute. */
export const GUEST_IDLE_MS = 90_000;
/** The most a 2+ room takes, so one link can't fill the server. */
export const MAX_PEOPLE = 8;
const MAX_ROOMS = 1000;
const CLOSED = 'This room is closed.';

interface Person { id: string; key: Buffer; host: boolean; ready: boolean; lastSeen: number }

interface Room {
  id: string;
  title: string;
  /** Only a scrambled copy is ever kept. Null when the room has no password. */
  password: { salt: Buffer; hash: Buffer } | null;
  size: Size;
  /** The host is always first. */
  people: Person[];
  layout: string;
  /** Goes up by one each time everybody is ready, which starts the photos. */
  round: number;
}

/** What one person gets back when they open or join a room. The key is theirs alone. */
export interface Joined { id: string; title: string; size: Size; round: number; key: string }
export interface Lobby { title: string; round: number; layout: string; people: { id: string; host: boolean; ready: boolean; you: boolean }[] }

export class RoomError extends Error {
  constructor(readonly status: number, readonly field: 'title' | 'password' | null, message: string) { super(message); }
}

const isSize = (value: unknown): value is Size => SIZES.includes(value as Size);
const isLayout = (value: unknown): value is string => typeof value === 'string' && /^[1-3]x[1-4]$/.test(value);
const digest = (text: string) => createHash('sha256').update(text).digest();
const titleKey = (title: string) => title.normalize('NFKC').toLowerCase();

/** Checks what a host typed. Used for new rooms and for changes. */
function readDetails(input: unknown) {
  const { title: rawTitle, password = '', size } = (input && typeof input === 'object' ? input : {}) as { title?: unknown; password?: unknown; size?: unknown };
  const title = typeof rawTitle === 'string' ? rawTitle.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '';
  if (!title) throw new RoomError(400, 'title', 'Give your room a title.');
  if ([...title].length > TITLE_MAX) throw new RoomError(400, 'title', `Keep the title to ${TITLE_MAX} characters.`);
  if (typeof password !== 'string') throw new RoomError(400, 'password', 'That password can’t be used.');
  if (password && (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)) {
    throw new RoomError(400, 'password', `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
  }
  if (!isSize(size)) throw new RoomError(400, null, 'Choose two people or 2+ people.');
  return { title, password, size };
}
async function scramble(password: string): Promise<Room['password']> {
  if (!password) return null;
  const salt = randomBytes(16);
  return { salt, hash: await scryptAsync(password, salt, 32) };
}

/** Open rooms, held in memory. They do not survive a restart. */
export class Rooms {
  private rooms = new Map<string, Room>();
  private titles = new Map<string, string>();

  constructor(private now: () => number = Date.now) {}

  async create(input: unknown): Promise<Joined> {
    const { title, password, size } = readDetails(input);
    this.sweep();
    if (this.titles.size >= MAX_ROOMS) throw new RoomError(503, null, 'Every room is in use right now. Try again in a few minutes.');
    const id = randomUUID();
    this.claim(title, id);
    try {
      const room: Room = { id, title, size, password: await scramble(password), people: [], layout: '1x4', round: 0 };
      this.rooms.set(id, room);
      return this.enter(room, true);
    } catch (error) {
      this.titles.delete(titleKey(title));
      throw error;
    }
  }

  /** Changes an open room's details. Everybody in it stays, and the invite link keeps working. */
  async change(id: string, key: string, input: unknown): Promise<{ title: string; size: Size }> {
    const { title, password, size } = readDetails(input);
    const { room, person } = this.find(id, key);
    if (!person.host) throw new RoomError(403, null, 'Only the host can change the room.');
    if (size === 2 && room.people.length > 2) throw new RoomError(409, null, `${room.people.length} people are already here.`);
    const before = titleKey(room.title), after = titleKey(title);
    if (after !== before) this.claim(title, id);
    try {
      room.password = await scramble(password);
    } catch (error) {
      if (after !== before) this.titles.delete(after);
      throw error;
    }
    // It may have closed during the slow step above.
    if (this.rooms.get(id) !== room) { this.titles.delete(after); throw new RoomError(404, null, CLOSED); }
    if (after !== before) this.titles.delete(before);
    room.title = title;
    room.size = size;
    return { title, size };
  }

  /** Takes the title before any slow step, so two rooms can't both get it. */
  private claim(title: string, id: string) {
    const key = titleKey(title);
    if (this.titles.has(key)) throw new RoomError(409, 'title', 'That title is taken. Try another.');
    this.titles.set(key, id);
  }

  /** Lets in whoever has the invite link. The room's id can't be guessed, so the link is the invitation. */
  join(id: string): Joined {
    this.sweep();
    const room = this.rooms.get(id);
    if (!room) throw new RoomError(404, null, CLOSED);
    if (room.people.length >= (room.size === 2 ? 2 : MAX_PEOPLE)) throw new RoomError(409, null, 'This room is full.');
    return this.enter(room, false);
  }

  /** Each person checks in about once a second, saying whether they're ready, and hears how the lobby stands. */
  checkIn(id: string, key: string, input: unknown): Lobby {
    const { room, person } = this.find(id, key);
    const { ready, round, layout } = (input && typeof input === 'object' ? input : {}) as { ready?: unknown; round?: unknown; layout?: unknown };
    person.lastSeen = this.now();
    if (person.host && isLayout(layout)) room.layout = layout;
    // A late "ready" from the round that just started must not count towards the next one.
    if (round === room.round) person.ready = ready === true;
    if (room.people.length > 1 && room.people.every((p) => p.ready)) {
      room.round++;
      for (const p of room.people) p.ready = false;
    }
    return { title: room.title, round: room.round, layout: room.layout, people: room.people.map((p) => ({ id: p.id, host: p.host, ready: p.ready, you: p === person })) };
  }

  /** The room closes when its host leaves. */
  leave(id: string, key: string) {
    const { room, person } = this.find(id, key);
    if (person.host) this.remove(room);
    else room.people = room.people.filter((p) => p !== person);
  }

  private enter(room: Room, host: boolean): Joined {
    const key = randomBytes(24).toString('base64url');
    room.people.push({ id: randomUUID(), key: digest(key), host, ready: false, lastSeen: this.now() });
    return { id: room.id, title: room.title, size: room.size, round: room.round, key };
  }
  private find(id: string, key: string) {
    this.sweep();
    const room = this.rooms.get(id);
    const given = digest(key);
    const person = room?.people.find((p) => timingSafeEqual(p.key, given));
    // The same answer either way, so nobody can probe for rooms.
    if (!room || !person) throw new RoomError(404, null, CLOSED);
    return { room, person };
  }
  private remove(room: Room) {
    this.rooms.delete(room.id);
    this.titles.delete(titleKey(room.title));
  }
  private sweep() {
    const now = this.now();
    for (const room of this.rooms.values()) {
      room.people = room.people.filter((p) => now - p.lastSeen < (p.host ? IDLE_MS : GUEST_IDLE_MS));
      if (!room.people[0]?.host) this.remove(room);
    }
  }
}
