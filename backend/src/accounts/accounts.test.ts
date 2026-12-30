import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoomError } from '../rooms/errors.js';
import { Accounts, SESSION_MS } from './accounts.js';

const maya = { username: 'Maya_27', password: 'correct horse' };
function setUp() {
  let time = 0;
  const accounts = new Accounts(':memory:', () => time);
  return { accounts, pass: (ms: number) => (time += ms) };
}
const refused =
  (status: number, field: string | null = null) =>
  (error: unknown) =>
    error instanceof RoomError && error.status === status && error.field === field;

test('signing up signs you in, and signing in again works whatever the capitals', async () => {
  const { accounts } = setUp();
  const { token, account } = await accounts.signUp(maya);
  const { id, ...rest } = account;
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(rest, { username: 'Maya_27', name: null, avatar: null, avatars: [], faces: [] });
  assert.deepEqual(accounts.who(token), account);
  const again = await accounts.signIn({ ...maya, username: ' maya_27 ' });
  assert.notEqual(again.token, token);
  assert.equal(accounts.who(again.token)?.username, 'Maya_27');
});
test('a wrong password and an unknown username get the same answer', async () => {
  const { accounts } = setUp();
  await accounts.signUp(maya);
  for (const wrong of [{ ...maya, password: 'wrong horse' }, { ...maya, username: 'nobody' }, {}, null])
    await assert.rejects(accounts.signIn(wrong), refused(401));
});
test('usernames and passwords are checked, and each username is used once', async () => {
  const { accounts } = setUp();
  for (const username of ['', 'ab', 'x'.repeat(21), 'has space', '<b>', 7])
    await assert.rejects(accounts.signUp({ ...maya, username }), refused(400, 'username'));
  for (const password of ['', 'short77', 'x'.repeat(129), 7])
    await assert.rejects(accounts.signUp({ ...maya, password }), refused(400, 'password'));
  const both = await Promise.allSettled([accounts.signUp(maya), accounts.signUp({ ...maya, username: 'MAYA_27' })]);
  assert.deepEqual(both.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  await assert.rejects(accounts.signUp(maya), refused(409, 'username'));
});
test('it remembers how you entered, for next time', async () => {
  const { accounts } = setUp();
  const { token } = await accounts.signUp(maya);
  accounts.remember(token, { name: ' Maya ', avatar: 'basic-2' });
  const now = accounts.who(token)!;
  assert.deepEqual([now.name, now.avatar], ['Maya', 'basic-2']);
  for (const avatar of ['bun', 'basic-3', '', null, 7])
    assert.throws(() => accounts.remember(token, { name: 'Maya', avatar }), refused(400));
  assert.throws(() => accounts.remember(token, { name: '', avatar: 'basic-1' }), refused(400, 'name'));
  assert.throws(() => accounts.remember('nobody', { name: 'Maya', avatar: 'basic-1' }), refused(401));
});
test('signing out, waiting too long and deleting the account all end it', async () => {
  const { accounts, pass } = setUp();
  const first = await accounts.signUp(maya),
    second = await accounts.signIn(maya);
  accounts.signOut(first.token);
  assert.equal(accounts.who(first.token), null);
  assert.ok(accounts.who(second.token));
  pass(SESSION_MS);
  assert.equal(accounts.who(second.token), null);
  const third = await accounts.signIn(maya);
  accounts.remove(third.token);
  assert.equal(accounts.who(third.token), null);
  await assert.rejects(accounts.signIn(maya), refused(401));
  for (const nonsense of ['', 'x', undefined]) assert.equal(accounts.who(nonsense), null);
});
test('neither passwords nor session tokens are kept as they are', async () => {
  const { accounts } = setUp();
  const { token } = await accounts.signUp(maya);
  const kept = JSON.stringify(accounts.dump());
  assert.ok(!kept.includes(maya.password) && !kept.includes(token));
});
