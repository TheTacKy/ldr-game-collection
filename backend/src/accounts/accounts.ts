import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { RoomError } from '../rooms/errors.js';
import { asObject, type Profile } from '../rooms/input.js';

export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME = /^[a-z0-9_]{3,20}$/i;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
/** What scrypt is asked for. About 50 ms, which nobody notices once but which makes guessing slow. */
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export interface Account {
  username: string;
  /** How they last entered a room, to fill in next time. */
  name: string | null;
  avatar: string | null;
}

const slowHash = (password: string, salt: Uint8Array) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))),
  );
const quickHash = (token: string) => createHash('sha256').update(token).digest();

/** Optional accounts. They hold a username, a password hash and how somebody likes to look, and nothing else. */
export class Accounts {
  private db: DatabaseSync;
  /** Compared against when there's no such person, so that the answer takes just as long. */
  private nobody = { salt: randomBytes(16), hash: randomBytes(32) };

  constructor(
    file: string,
    private now: () => number = Date.now,
  ) {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        salt BLOB NOT NULL,
        hash BLOB NOT NULL,
        name TEXT,
        avatar TEXT
      ) STRICT;
      CREATE TABLE IF NOT EXISTS sessions (
        token BLOB PRIMARY KEY,
        account INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
        until INTEGER NOT NULL
      ) STRICT;
    `);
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
      .prepare('INSERT INTO accounts (username, salt, hash) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .run(username.trim(), salt, hash);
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
      ...this.db.prepare('SELECT username, name, avatar FROM accounts WHERE id = ?').get(id),
    } as unknown as Account;
  }

  /** Keeps how they entered a room. A face is never stored, so that choice isn't either. */
  remember(token: string | undefined, { name, avatar }: Profile): boolean {
    const id = this.idOf(token);
    if (id === null) return false;
    this.db.prepare('UPDATE accounts SET name = ? WHERE id = ?').run(name, id);
    if (avatar !== 'face') this.db.prepare('UPDATE accounts SET avatar = ? WHERE id = ?').run(avatar, id);
    return true;
  }

  signOut(token: string | undefined) {
    if (token) this.db.prepare('DELETE FROM sessions WHERE token = ?').run(quickHash(token));
  }

  remove(token: string | undefined) {
    const id = this.idOf(token);
    if (id !== null) this.db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  }

  /** For the tests: everything that is kept. */
  dump() {
    return ['accounts', 'sessions'].map((table) => this.db.prepare(`SELECT * FROM ${table}`).all());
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
