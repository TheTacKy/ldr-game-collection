import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Accounts } from './accounts.js';

const login = { username: 'maya', password: 'password-1' };
async function setUp() {
  const accounts = new Accounts(':memory:');
  const { token } = await accounts.signUp(login);
  return { accounts, token };
}

test('an account remembers how often each prompt came up, and nothing readable', async () => {
  const { accounts, token } = await setUp();
  const mine = accounts.recall(token)!;
  mine.add('cards:everyday', ['What made you smile?', 'Tea or coffee?']);
  mine.add('cards:everyday', ['Tea or coffee?']);
  const seen = accounts.recall(token)!.seen('cards:everyday');
  assert.deepEqual([seen.get('Tea or coffee?'), seen.get('What made you smile?'), seen.get('New?')], [2, 1, undefined]);
  assert.equal(mine.seen('quiz:everyday').get('Tea or coffee?'), undefined);
  assert.ok(!JSON.stringify(accounts.dump()).includes('coffee'));
});
test('it can be cleared, and goes with the account', async () => {
  const { accounts, token } = await setUp();
  const mine = accounts.recall(token)!;
  mine.add('cards:everyday', ['Tea or coffee?']);
  accounts.forgetSeen(token);
  assert.equal(mine.seen('cards:everyday').get('Tea or coffee?'), undefined);
  mine.add('cards:everyday', ['Tea or coffee?']);
  accounts.remove(token);
  await accounts.signUp({ username: 'leo', password: 'password-2' }); // May get the same row.
  mine.add('cards:everyday', ['Tea or coffee?']); // A game that was still going.
  assert.equal(accounts.dump().at(-1)!.length, 0);
});
test('guests have nothing to remember', async () => {
  const { accounts } = await setUp();
  assert.equal(accounts.recall(undefined), undefined);
  assert.equal(accounts.recall('nobody'), undefined);
  assert.throws(() => accounts.forgetSeen(undefined), { status: 401 });
});
test('a game goes on if the file cannot be used', async (t) => {
  const { accounts, token } = await setUp();
  const mine = accounts.recall(token)!;
  accounts.close();
  t.mock.method(console, 'error', () => undefined);
  mine.add('cards:everyday', ['Tea or coffee?']);
  assert.equal(mine.seen('cards:everyday').get('Tea or coffee?'), undefined);
});
