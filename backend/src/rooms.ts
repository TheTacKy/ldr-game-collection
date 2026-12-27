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
const MAX_ROOMS = 1000;

interface Room {
  id: string;
  title: string;
  /** Only a scrambled copy is ever kept. Null when the room has no password. */
  password: { salt: Buffer; hash: Buffer } | null;
  size: Size;
  hostKey: Buffer;
  lastSeen: number;
}

export interface CreatedRoom { id: string; title: string; size: Size; hasPassword: boolean; hostKey: string }

export class RoomError extends Error {
  constructor(readonly status: number, readonly field: 'title' | 'password' | null, message: string) { super(message); }
}

const isSize = (value: unknown): value is Size => SIZES.includes(value as Size);
const digest = (text: string) => createHash('sha256').update(text).digest();
const titleKey = (title: string) => title.normalize('NFKC').toLowerCase();

/** Open rooms, held in memory. They do not survive a restart. */
export class Rooms {
  private rooms = new Map<string, Room>();
  private titles = new Map<string, string>();

  constructor(private now: () => number = Date.now) {}

  async create(input: unknown): Promise<CreatedRoom> {
    const { title: rawTitle, password: rawPassword = '', size } = (input && typeof input === 'object' ? input : {}) as { title?: unknown; password?: unknown; size?: unknown };
    const title = typeof rawTitle === 'string' ? rawTitle.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '';
    if (!title) throw new RoomError(400, 'title', 'Give your room a title.');
    if ([...title].length > TITLE_MAX) throw new RoomError(400, 'title', `Keep the title to ${TITLE_MAX} characters.`);
    if (typeof rawPassword !== 'string') throw new RoomError(400, 'password', 'That password can’t be used.');
    if (rawPassword && (rawPassword.length < PASSWORD_MIN || rawPassword.length > PASSWORD_MAX)) {
      throw new RoomError(400, 'password', `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
    }

    if (!isSize(size)) throw new RoomError(400, null, 'Choose two people or 2+ people.');

    this.sweep();
    const key = titleKey(title);
    if (this.titles.has(key)) throw new RoomError(409, 'title', 'That title is taken. Try another.');
    if (this.titles.size >= MAX_ROOMS) throw new RoomError(503, null, 'Every room is in use right now. Try again in a few minutes.');

    // Claim the title before the slow hashing step, so two hosts can't both get it.
    const id = randomUUID();
    this.titles.set(key, id);
    try {
      const salt = randomBytes(16);
      const password = rawPassword ? { salt, hash: await scryptAsync(rawPassword, salt, 32) } : null;
      const hostKey = randomBytes(24).toString('base64url');
      this.rooms.set(id, { id, title, size, password, hostKey: digest(hostKey), lastSeen: this.now() });
      return { id, title, size, hasPassword: !!password, hostKey };
    } catch (error) {
      this.titles.delete(key);
      throw error;
    }
  }

  /** Keeps a room open while its host is still there. */
  keep(id: string, hostKey: string) { this.owned(id, hostKey).lastSeen = this.now(); }
  close(id: string, hostKey: string) { this.remove(this.owned(id, hostKey)); }

  private owned(id: string, hostKey: string): Room {
    this.sweep();
    const room = this.rooms.get(id);
    // The same answer either way, so nobody can probe for rooms.
    if (!room || !timingSafeEqual(room.hostKey, digest(hostKey))) throw new RoomError(404, null, 'That room is closed.');
    return room;
  }
  private remove(room: Room) {
    this.rooms.delete(room.id);
    this.titles.delete(titleKey(room.title));
  }
  private sweep() {
    for (const room of this.rooms.values()) if (this.now() - room.lastSeen >= IDLE_MS) this.remove(room);
  }
}
