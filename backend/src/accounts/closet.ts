import type { DatabaseSync } from 'node:sqlite';
import { RoomError } from '../rooms/errors.js';
import { asObject, readLook } from '../rooms/input.js';
import type { Look } from '../rooms/look.js';
import { pictureType } from './picture.js';
import { MAX_KEPT, MAX_PICTURE } from './schema.js';

export interface SavedAvatar {
  id: string;
  look: Look;
  /** Which of their faces it wears. The picture may be in their browser only. */
  face: string | null;
}
const ID = /^[0-9a-f]{32}$/;
export const isSavedId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

/** The avatars that each account saved, and the faces it was asked to keep. Everybody only ever reaches their own. */
export class Closet {
  constructor(private db: DatabaseSync) {}

  avatars(account: number): SavedAvatar[] {
    return this.db
      .prepare('SELECT id, look, face FROM avatars WHERE account = ? ORDER BY rowid')
      .all(account)
      .map(({ id, look, face }) => ({ id, look: JSON.parse(String(look)), face }) as SavedAvatar);
  }

  saveAvatar(account: number, id: string, input: unknown) {
    const { look: raw, face } = asObject(input);
    const look = readLook(raw);
    if (look.ownFace ? !isSavedId(face) : face !== null) throw new RoomError(400, 'Pick one of your faces.');
    const kept = JSON.stringify(look),
      wears = face as string | null;
    const { changes } = this.db
      .prepare('UPDATE avatars SET look = ?, face = ? WHERE account = ? AND id = ?')
      .run(kept, wears, account, id);
    if (changes) return;
    this.add('avatars', () =>
      this.db
        .prepare('INSERT INTO avatars (account, id, look, face) VALUES (?, ?, ?, ?)')
        .run(account, id, kept, wears),
    );
  }

  removeAvatar(account: number, id: string) {
    this.db.prepare('DELETE FROM avatars WHERE account = ? AND id = ?').run(account, id);
    this.db.prepare('UPDATE accounts SET avatar = NULL WHERE id = ? AND avatar = ?').run(account, id);
  }

  /** The ids of the faces kept here. The pictures are asked for one by one. */
  faces(account: number): string[] {
    const rows = this.db.prepare('SELECT id FROM faces WHERE account = ? ORDER BY rowid').all(account);
    return rows.map(({ id }) => String(id));
  }

  face(account: number, id: string) {
    const row = this.db.prepare('SELECT picture FROM faces WHERE account = ? AND id = ?').get(account, id);
    if (!row) return null;
    const picture = Buffer.from(row.picture as Uint8Array);
    return { picture, type: pictureType(picture)! };
  }

  saveFace(account: number, id: string, picture: Buffer) {
    if (picture.length > MAX_PICTURE || !pictureType(picture))
      throw new RoomError(400, 'That picture can’t be used. Make a new one.');
    // A face never changes once it's made, so sending it again only means that the first answer got lost.
    if (this.db.prepare('SELECT 1 FROM faces WHERE account = ? AND id = ?').get(account, id)) return;
    this.add('faces', () =>
      this.db.prepare('INSERT INTO faces (account, id, picture) VALUES (?, ?, ?)').run(account, id, picture),
    );
  }

  /** Also for a face that was never kept here: the avatars that wore it get a drawn one instead. */
  removeFace(account: number, id: string) {
    this.db.prepare('DELETE FROM faces WHERE account = ? AND id = ?').run(account, id);
    for (const avatar of this.avatars(account)) {
      if (avatar.face !== id) continue;
      const look = JSON.stringify({ ...avatar.look, ownFace: false });
      this.db
        .prepare('UPDATE avatars SET look = ?, face = NULL WHERE account = ? AND id = ?')
        .run(look, account, avatar.id);
    }
    this.wipe();
  }

  /** The log beside the file still holds what was deleted, until it's folded in. */
  wipe() {
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  /** The database counts, so that two tabs at once can't get past the limit either. */
  private add(what: 'avatars' | 'faces', insert: () => unknown) {
    try {
      insert();
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'full') throw error;
      throw new RoomError(409, `Your account has ${MAX_KEPT} ${what}, which is all it can hold. Delete one first.`);
    }
  }
}
