import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { iceServers, RELAY_MS } from './ice.js';

const STUN = { urls: ['stun:stun.l.google.com:19302'] };

test('without a relay, there is only a way to find a direct route', () => {
  assert.deepEqual(iceServers({}, 0), [STUN]);
  assert.deepEqual(iceServers({ TURN_URLS: 'turn:x' }, 0), [STUN]); // No way to sign in to it.
});
test('a relay with a shared secret gets a password that runs out', () => {
  const [, relay] = iceServers({ TURN_URLS: 'turn:x:3478, turns:x:5349', TURN_SECRET: 's' }, 5000);
  const username = String((5000 + RELAY_MS) / 1000);
  assert.deepEqual(relay, {
    urls: ['turn:x:3478', 'turns:x:5349'],
    username,
    credential: createHmac('sha1', 's').update(username).digest('base64'),
  });
  assert.ok(!JSON.stringify(relay).includes('"s"'));
});
test('a relay with a fixed username and password is passed on', () => {
  const [, relay] = iceServers({ TURN_URLS: 'turn:x', TURN_USERNAME: 'u', TURN_PASSWORD: 'p' }, 0);
  assert.deepEqual(relay, { urls: ['turn:x'], username: 'u', credential: 'p' });
});
