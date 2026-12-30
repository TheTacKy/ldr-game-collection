import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { RoomError } from '../rooms/errors.js';
import { STARTERS } from '../rooms/look.js';
import { Accounts } from './accounts.js';
import { chunk, png, webp } from './fakePictures.js';
import { MAX_PICTURE } from './schema.js';

const folder = mkdtempSync(join(tmpdir(), 'ldr-closet-'));
after(() => rmSync(folder, { recursive: true, force: true }));
const id = (n: number) => n.toString(16).padStart(32, '0');
const plain = { look: STARTERS.bun!, face: null };
const wearing = (face: string) => ({ look: { ...STARTERS.bun!, ownFace: true }, face });
const refused = (status: number) => (error: unknown) => error instanceof RoomError && error.status === status;

async function setUp(file = ':memory:') {
  const accounts = new Accounts(file);
  const [maya, leo] = [
    await accounts.signUp({ username: 'maya', password: 'correct horse' }),
    await accounts.signUp({ username: 'leo', password: 'correct horse' }),
  ];
  return {
    accounts,
    closet: accounts.closet,
    maya,
    leo,
    me: accounts.owner(maya.token),
    you: accounts.owner(leo.token),
  };
}

test('avatars are saved, changed in place, and deleted', async () => {
  const { accounts, closet, maya, me } = await setUp();
  closet.saveAvatar(me, id(1), plain);
  closet.saveAvatar(me, id(2), plain);
  closet.saveAvatar(me, id(1), wearing(id(9)));
  accounts.remember(maya.token, { name: 'Maya', avatar: id(1) });
  assert.deepEqual(accounts.who(maya.token)!.avatars, [
    { id: id(1), ...wearing(id(9)) },
    { id: id(2), ...plain },
  ]);
  closet.removeAvatar(me, id(1));
  const now = accounts.who(maya.token)!;
  assert.deepEqual([now.avatar, now.avatars.map((a) => a.id)], [null, [id(2)]]);
});
test('an avatar wears one of the faces, or a drawn one, and never both', async () => {
  const { closet, me } = await setUp();
  for (const wrong of [
    { ...plain, face: id(1) },
    { ...wearing(id(1)), face: null },
    { ...wearing(id(1)), face: 'x' },
    { look: plain.look },
    { look: { ...plain.look, hair: 'dragon' }, face: null },
    null,
  ])
    assert.throws(() => closet.saveAvatar(me, id(1), wrong), refused(400));
  assert.deepEqual(closet.avatars(me), []);
});
test('eight of each fit, and the database itself says so', async () => {
  const { accounts, closet, me, you } = await setUp();
  for (let n = 0; n < 8; n++) {
    closet.saveAvatar(me, id(n), plain);
    closet.saveFace(me, id(n), png());
  }
  assert.throws(() => closet.saveAvatar(me, id(8), plain), refused(409));
  assert.throws(() => closet.saveFace(me, id(8), png()), refused(409));
  // Changing one still works, and so does sending the same face again.
  closet.saveAvatar(me, id(3), wearing(id(1)));
  closet.saveFace(me, id(3), png());
  closet.saveAvatar(you, id(0), plain);
  const db = (accounts as any).db as DatabaseSync;
  const insert = () => db.prepare('INSERT INTO faces (account, id, picture) VALUES (?, ?, ?)').run(me, id(9), png());
  assert.throws(insert, /full/);
});
test('only small, real pictures are kept', async () => {
  const { closet, me } = await setUp();
  const heavy = png(4, chunk('tEXt', Buffer.alloc(MAX_PICTURE)));
  for (const wrong of [Buffer.from('<svg/>'), Buffer.alloc(0), heavy])
    assert.throws(() => closet.saveFace(me, id(1), wrong), refused(400));
  closet.saveFace(me, id(1), webp());
  assert.deepEqual(closet.face(me, id(1)), { picture: webp(), type: 'image/webp' });
});
test('nobody reaches anybody else’s things', async () => {
  const { closet, me, you } = await setUp();
  closet.saveFace(me, id(1), png());
  closet.saveAvatar(me, id(1), wearing(id(1)));
  assert.equal(closet.face(you, id(1)), null);
  closet.removeFace(you, id(1));
  closet.removeAvatar(you, id(1));
  closet.saveAvatar(you, id(1), plain);
  closet.saveFace(you, id(1), webp());
  assert.deepEqual(closet.face(me, id(1))!.type, 'image/png');
  assert.deepEqual(closet.avatars(me), [{ id: id(1), ...wearing(id(1)) }]);
});
test('avatars that wore a deleted face get a drawn one', async () => {
  const { closet, me } = await setUp();
  closet.saveAvatar(me, id(1), wearing(id(5)));
  closet.saveAvatar(me, id(2), wearing(id(6)));
  closet.removeFace(me, id(5)); // Even one that was only ever in their browser.
  assert.deepEqual(closet.avatars(me), [
    { id: id(1), ...plain },
    { id: id(2), ...wearing(id(6)) },
  ]);
});
test('a deleted face and a deleted account leave nothing in the file', async () => {
  const file = join(folder, 'deleted.db');
  const { accounts, closet, maya, me, you } = await setUp(file);
  const secret = (word: string) => png(4, chunk('tEXt', Buffer.from(word)));
  const has = (word: string) => [file, `${file}-wal`].some((f) => readFileSync(f).includes(word));
  closet.saveFace(me, id(1), secret('first-face'));
  closet.saveFace(me, id(2), secret('second-face'));
  closet.saveAvatar(me, id(1), wearing(id(2)));
  closet.saveFace(you, id(1), secret('leo-face'));
  assert.ok(has('first-face') && has('second-face'));
  closet.removeFace(me, id(1));
  assert.ok(!has('first-face') && has('second-face'));
  accounts.remove(maya.token);
  assert.ok(!has('second-face') && has('leo-face'));
  const [people, sessions, avatars, faces] = accounts.dump().map((rows) => rows.length);
  assert.deepEqual([people, sessions, avatars, faces], [1, 1, 0, 1]);
  accounts.close();
});

/** A file as the site made it before anybody could save avatars. */
function oldFile(name: string) {
  const file = join(folder, name),
    db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE accounts (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      salt BLOB NOT NULL, hash BLOB NOT NULL, name TEXT, avatar TEXT
    ) STRICT;
    CREATE TABLE sessions (
      token BLOB PRIMARY KEY, account INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE, until INTEGER NOT NULL
    ) STRICT;
  `);
  return { file, db };
}
test('an older file keeps its people, and the avatar each remembered is saved for them', async () => {
  const { file, db } = oldFile('old.db');
  // Taken from a new account, so that its password still has to work afterwards.
  const { accounts: fresh, maya } = await setUp();
  const [{ salt, hash }] = fresh.dump()[0] as any;
  const [{ token: kept }] = fresh.dump()[1] as any;
  const add = db.prepare('INSERT INTO accounts (id, username, salt, hash, name, avatar) VALUES (?, ?, ?, ?, ?, ?)');
  add.run(7, 'Maya', salt, hash, 'Maya', 'curls');
  add.run(8, 'leo', salt, hash, null, null);
  add.run(9, 'kim', salt, hash, 'Kim', 'constructor');
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(kept, 7, Date.now() + 60_000);
  db.close();

  const accounts = new Accounts(file);
  const still = accounts.who(maya.token)!;
  assert.equal(still.name, 'Maya');
  assert.deepEqual(still.avatars, [{ id: still.avatar, look: STARTERS.curls, face: null }]);
  const others = await Promise.all(
    ['leo', 'kim'].map((username) => accounts.signIn({ username, password: 'correct horse' })),
  );
  assert.deepEqual(
    others.map(({ account }) => [account.avatar, account.avatars.length]),
    [
      [null, 0],
      [null, 0],
    ],
  );
  assert.equal(new Set([still, ...others.map((o) => o.account)].map((a) => a.id)).size, 3);
  accounts.close();
  // Opening it again changes nothing.
  const again = new Accounts(file);
  assert.deepEqual(again.who(maya.token), still);
  again.close();
});
test('a file that can’t be brought up to date is left as it was', () => {
  const { file, db } = oldFile('stuck.db');
  db.exec('CREATE TABLE faces (mine TEXT)');
  db.close();
  assert.throws(() => new Accounts(file));
  const after = new DatabaseSync(file);
  assert.equal(after.prepare('PRAGMA user_version').get()!.user_version, 0);
  assert.equal(after.prepare("SELECT count(*) AS n FROM pragma_table_info('accounts') WHERE name = 'key'").get()!.n, 0);
  after.close();
});
