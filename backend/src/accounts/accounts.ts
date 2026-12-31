import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { RoomError } from '../rooms/errors.js';
import { asObject, readName } from '../rooms/input.js';
import { Closet, isSavedId, type SavedAvatar } from './closet.js';
import { Memory } from './memory.js';
import { prepare } from './schema.js';

export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME = /^[a-z0-9_]{3,20}$/i;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
/** What scrypt is asked for. About 50 ms, which nobody notices once but which makes guessing slow. */
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export interface Account {
  /** Random, and never used again. Browsers keep what belongs to this account under it. */
  id: string;
  username: string;
  /** How they last entered a room, to fill in next time: a name, and a saved avatar or one of the basic ones. */
  name: string | null;
  avatar: string | null;
  avatars: SavedAvatar[];
  /** The faces they asked us to keep. */
  faces: string[];
}
const BASIC = /^basic-[12]$/;

const slowHash = (password: string, salt: Uint8Array) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))),
  );
const quickHash = (token: string) => createHash('sha256').update(token).digest();

/** Optional accounts. They hold a username, a password hash, somebody's saved avatars, and the faces they asked us to keep. */
export class Accounts {
  readonly closet: Closet;
  private db: DatabaseSync;
  private memory: Memory;
  /** Compared against when there's no such person, so that the answer takes just as long. */
  private nobody = { salt: randomBytes(16), hash: randomBytes(32) };

  constructor(
    file: string,
    private now: () => number = Date.now,
  ) {
    this.db = new DatabaseSync(file);
    prepare(this.db);
    this.closet = new Closet(this.db);
    this.memory = new Memory(this.db);
  }

  async signUp(input: unknown) {
    const { username, password } = asObject(input);
    if (typeof username !== 'string' || !USERNAME.test(username.trim()))
      throw new RoomError(400, 'Use 3 to 20 letters, numbers or underscores.', 'username');
    if (typeof password !== 'string' || password.length < PASSWORD_MIN)
      throw new RoomError(400, `Use at least ${PASSWORD_MIN} characters.`, 'password');
    if (password.length > PASSWORD_MAX) throw new RoomError(400, `Keep it to ${PASSWORD_MAX} characters.`, 'password');
    const salt = randomBytes(16),
      hash = await slowHash(password, salt);
    const { changes, lastInsertRowid } = this.db
      .prepare('INSERT INTO accounts (username, salt, hash, key) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .run(username.trim(), salt, hash, randomUUID());
    if (!changes) throw new RoomError(409, 'That username is taken.', 'username');
    return this.open(Number(lastInsertRowid));
  }

  async signIn(input: unknown) {
    const { username, password } = asObject(input);
    const found =
      typeof username === 'string'
        ? this.db.prepare('SELECT id, salt, hash FROM accounts WHERE username = ?').get(username.trim())
        : undefined;
    const { salt, hash } = (found ?? this.nobody) as { salt: Uint8Array; hash: Uint8Array };
    const given = typeof password === 'string' ? password.slice(0, PASSWORD_MAX + 1) : '';
    const right = timingSafeEqual(await slowHash(given, salt), hash);
    if (!found || !right) throw new RoomError(401, 'That username and password don’t match.');
    return this.open(Number(found.id));
  }

  /** Whose session this is, or null. */
  who(token: string | undefined): Account | null {
    const id = this.idOf(token);
    if (id === null) return null;
    return {
      ...this.db.prepare('SELECT key AS id, username, name, avatar FROM accounts WHERE id = ?').get(id),
      avatars: this.closet.avatars(id),
      faces: this.closet.faces(id),
    } as unknown as Account;
  }
  /** The row that this session belongs to, for its closet. */
  owner(token: string | undefined): number {
    const id = this.idOf(token);
    if (id === null) throw new RoomError(401, 'You’re signed out. Sign in again first.');
    return id;
  }

  /** Keeps how they entered a room. */
  remember(token: string | undefined, input: unknown) {
    const id = this.owner(token),
      { name, avatar } = asObject(input);
    if (!(isSavedId(avatar) || (typeof avatar === 'string' && BASIC.test(avatar))))
      throw new RoomError(400, 'Pick an avatar.');
    this.db.prepare('UPDATE accounts SET name = ?, avatar = ? WHERE id = ?').run(readName(name), avatar, id);
  }

  /** What this person has seen before, for a game to start with something new. Nothing for guests. */
  recall(token: string | undefined) {
    const account = this.who(token);
    return account ? this.memory.recall(account.id) : undefined;
  }
  forgetSeen(token: string | undefined) {
    this.memory.forget(this.owner(token));
  }

  signOut(token: string | undefined) {
    if (token) this.db.prepare('DELETE FROM sessions WHERE token = ?').run(quickHash(token));
  }

  remove(token: string | undefined) {
    const id = this.idOf(token);
    if (id === null) return;
    // Their sessions, avatars and faces go with it.
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
    this.closet.wipe();
  }

  /** For the tests: everything that is kept. */
  dump() {
    return ['accounts', 'sessions', 'avatars', 'faces', 'seen'].map((table) =>
      this.db.prepare(`SELECT * FROM ${table}`).all(),
    );
  }
  close() {
    this.db.close();
  }

  private open(account: number) {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('DELETE FROM sessions WHERE until <= ?').run(this.now());
    this.db
      .prepare('INSERT INTO sessions (token, account, until) VALUES (?, ?, ?)')
      .run(quickHash(token), account, this.now() + SESSION_MS);
    return { token, account: this.who(token)! };
  }
  private idOf(token: string | undefined): number | null {
    if (!token) return null;
    const row = this.db
      .prepare('SELECT account FROM sessions WHERE token = ? AND until > ?')
      .get(quickHash(token), this.now());
    return row ? Number(row.account) : null;
  }
}
