import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Recall } from '../rooms/dealer.js';

/**
 * Made whenever it's missing, without a new version of the file, because older versions of the site can ignore it.
 */
export const SEEN = `
  CREATE TABLE IF NOT EXISTS seen (
    account INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    list TEXT NOT NULL,
    item TEXT NOT NULL,
    times INTEGER NOT NULL,
    PRIMARY KEY (account, list, item)
  ) STRICT, WITHOUT ROWID;
`;
const short = (key: string) => createHash('sha256').update(key).digest('base64url').slice(0, 12);

/** Which prompts have come up for an account, so that new ones come first. Never what anybody answered. */
export class Memory {
  constructor(private db: DatabaseSync) {}

  /** `key` is the account's own, because its row may belong to somebody else once it's deleted. */
  recall(key: string): Recall {
    // A game goes on without this if the file can't be used.
    const attempt = <T>(action: () => T, otherwise: T): T => {
      try {
        return action();
      } catch (error) {
        console.error('Seen prompts are unavailable:', error instanceof Error ? error.message : 'unknown error');
        return otherwise;
      }
    };
    return {
      seen: (list) =>
        attempt(() => {
          const rows = this.db
            .prepare('SELECT item, times FROM seen JOIN accounts ON id = account WHERE key = ? AND list = ?')
            .all(key, list);
          const times = new Map(rows.map((row) => [String(row.item), Number(row.times)]));
          return { get: (item: string) => times.get(short(item)) };
        }, new Map<string, number>()),
      add: (list, keys) =>
        attempt(() => {
          const add = this.db.prepare(
            `INSERT INTO seen (account, list, item, times) SELECT id, ?, ?, 1 FROM accounts WHERE key = ?
             ON CONFLICT DO UPDATE SET times = times + 1`,
          );
          this.db.exec('BEGIN');
          try {
            for (const item of keys) add.run(list, short(item), key);
          } finally {
            this.db.exec('COMMIT');
          }
        }, undefined),
    };
  }
  forget(account: number) {
    this.db.prepare('DELETE FROM seen WHERE account = ?').run(account);
  }
}
