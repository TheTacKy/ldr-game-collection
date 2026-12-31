import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { STARTERS } from '../rooms/look.js';
import { SEEN } from './memory.js';

/** How many avatars, and how many faces, somebody can keep. */
export const MAX_KEPT = 8;
/** In bytes. The website's cut-outs are about 15 KB, or up to 115 KB in browsers that can only make PNGs. */
export const MAX_PICTURE = 128 * 1024;
/** Goes up with every change below. The file remembers which one it has had. */
const VERSION = 1;

const FIRST = `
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
`;
const upTo = (table: string) => `
  CREATE TRIGGER ${table}_full BEFORE INSERT ON ${table}
  WHEN (SELECT count(*) FROM ${table} WHERE account = NEW.account) >= ${MAX_KEPT}
  BEGIN SELECT RAISE(ABORT, 'full'); END;
`;
/**
 * `key` tells accounts apart in browsers, because a deleted account's id and username can be used again.
 * An avatar's `face` may be one that only its owner's browser has, so it doesn't refer to the faces here.
 */
const CLOSETS = `
  ALTER TABLE accounts ADD COLUMN key TEXT;
  CREATE UNIQUE INDEX account_keys ON accounts (key);
  CREATE TABLE avatars (
    account INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    look TEXT NOT NULL,
    face TEXT,
    PRIMARY KEY (account, id)
  ) STRICT;
  CREATE TABLE faces (
    account INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    picture BLOB NOT NULL CHECK (length(picture) <= ${MAX_PICTURE}),
    PRIMARY KEY (account, id)
  ) STRICT;
  ${upTo('avatars')}
  ${upTo('faces')}
`;

/** Older accounts remember one of six ready-made avatars by its name. It becomes their first saved one. */
function saveStarters(db: DatabaseSync) {
  for (const { id, avatar } of db.prepare('SELECT id, avatar FROM accounts').all()) {
    const look = typeof avatar === 'string' && Object.hasOwn(STARTERS, avatar) ? STARTERS[avatar] : null;
    const saved = look ? randomUUID().replaceAll('-', '') : null;
    if (saved)
      db.prepare('INSERT INTO avatars (account, id, look) VALUES (?, ?, ?)').run(id!, saved, JSON.stringify(look));
    db.prepare('UPDATE accounts SET avatar = ? WHERE id = ?').run(saved, id!);
  }
}

/** Every time, because an older version of the site, run on this file for a while, makes accounts without one. */
function giveKeys(db: DatabaseSync) {
  for (const { id } of db.prepare('SELECT id FROM accounts WHERE key IS NULL').all())
    db.prepare('UPDATE accounts SET key = ? WHERE id = ?').run(randomUUID(), id!);
}

/** Makes the tables, or brings an older file up to date. Either all of it happens or nothing does. */
export function prepare(db: DatabaseSync) {
  // Deleted pictures are wiped from the file, not only forgotten.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
  db.exec('BEGIN IMMEDIATE');
  try {
    const version = Number(db.prepare('PRAGMA user_version').get()!.user_version);
    if (version > VERSION) throw new Error('This accounts file was made by a newer version of the site.');
    if (version < 1) {
      db.exec(FIRST + CLOSETS);
      saveStarters(db);
    }
    giveKeys(db);
    db.exec(SEEN);
    db.exec(`PRAGMA user_version = ${VERSION}`);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }
}
