import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Player, Table } from '../game.js';
import { Photobooth, START_DELAY_MS } from './photobooth.js';
import { POSES } from './poses.js';

const NOW = 5000;
/** Two people at a table that records what each of them is sent. */
function setUp({ visit = 1 } = {}) {
  let players: Player[] = [
    { id: 'a', host: true, here: true },
    { id: 'b', host: false, here: true },
  ];
  const sent: { to: string; [key: string]: any }[] = [];
  const send = (to: string, message: object) => void sent.push({ to, ...message });
  const table: Table = {
    visit,
    now: () => NOW,
    players: () => players,
    later: () => () => undefined,
    random: () => 0,
    draw: () => 0,
    deal: () => [0],
    send,
    sendAll: (message) => players.forEach(({ id }) => send(id, message)),
    sendOthers: (from, message) => players.filter(({ id }) => id !== from).forEach(({ id }) => send(id, message)),
  };
  const game = new Photobooth(table);
  const last = (to: string, type: string) => sent.findLast((m) => m.to === to && m.type === type);
  const ready = (id: string, round = visit * 1000) => game.receive(id, { type: 'ready', ready: true, round });
  const state = () => game.stateFor('a') as Record<string, any>;
  return { game, sent, last, ready, state, seat: (next: Player[]) => (players = next) };
}

test('photos start together once both are ready, and never with one person', () => {
  const { sent, last, ready, state } = setUp();
  ready('a');
  assert.deepEqual(last('b', 'booth')!.ready, ['a']);
  assert.equal(last('a', 'start'), undefined);
  ready('b');
  const { to: _, ...start } = last('a', 'start')!;
  assert.deepEqual([start.round, start.at, start.people], [1001, NOW + START_DELAY_MS, ['a', 'b']]);
  assert.deepEqual(last('b', 'start'), { to: 'b', ...start });
  assert.deepEqual(state().ready, []);
  ready('a', 1000); // Late, from the round that already started.
  assert.deepEqual(state().ready, []);

  const alone = setUp();
  alone.seat([{ id: 'a', host: true, here: true }]);
  alone.ready('a');
  assert.equal(alone.last('a', 'start'), undefined);
  assert.ok(sent.length);
});
test('only the host chooses the strip, and nonsense is ignored', () => {
  const { game, last, state } = setUp();
  assert.equal(state().fresh, true);
  game.receive('b', { type: 'strip', strip: { layout: '1x1' } });
  assert.equal(state().fresh, true);
  game.receive('a', { type: 'strip', strip: { layout: '3x3', title: false, date: true } });
  assert.deepEqual(last('b', 'booth')!.strip, { layout: '3x3', title: false, date: true });
  assert.equal(state().fresh, false);
  game.receive('b', { type: 'strip', strip: { layout: '1x1' } });
  game.receive('a', { type: 'strip', strip: { layout: '<b>' } });
  for (const junk of [{}, { type: 'nope' }, { type: 'strip' }, { type: 'scene' }]) game.receive('a', junk);
  assert.equal(state().strip.layout, '3x3');
});
test('scene changes reach the other person, and only valid parts are kept', () => {
  const { game, sent, last } = setUp();
  const place = { id: 'b', x: 0.2, y: 0.1, size: 0.8 };
  game.receive('b', { type: 'scene', change: { background: '#cdd3d5', place } });
  assert.deepEqual(last('a', 'scene')!.change, { background: '#cdd3d5', place });
  // Both end on the same background when they choose at once. A drag would jump about if it came back.
  assert.deepEqual(last('b', 'scene')!.change, { background: '#cdd3d5' });
  game.receive('b', { type: 'scene', change: { place: { ...place, x: 0.3 } } });
  assert.equal(last('a', 'scene')!.change.place.x, 0.3);
  assert.equal(last('b', 'scene')!.change.place, undefined);
  const before = sent.length;
  for (const change of [
    { background: 'url(x)' },
    { room: 'nobody' },
    { place: { ...place, x: 99 } },
    { place: { ...place, id: '__proto__' } },
  ])
    game.receive('b', { type: 'scene', change });
  assert.equal(sent.length, before);
});
test('stopping and picking reach the other person, for the current round only', () => {
  const { game, sent, last, ready } = setUp();
  ready('a');
  ready('b');
  for (const round of [1000, 1001]) {
    game.receive('b', { type: 'picks', round, picks: [2, 0], layout: '1x2' });
    game.receive('b', { type: 'stop', round });
  }
  assert.equal(sent.filter((m) => m.to === 'a' && (m.type === 'picks' || m.type === 'stop')).length, 2);
  assert.deepEqual(last('a', 'picks'), {
    to: 'a',
    type: 'picks',
    from: 'b',
    round: 1001,
    picks: [2, 0],
    layout: '1x2',
  });
  game.receive('b', { type: 'picks', round: 1001, picks: ['x'], layout: '1x2' });
  assert.deepEqual(last('a', 'picks')!.picks, [2, 0]);
});
test('when two people pick at once, both end on the same photos', () => {
  const { game, last, ready, state } = setUp();
  ready('a');
  ready('b');
  game.receive('a', { type: 'picks', round: 1001, picks: [0], layout: '1x1' });
  game.receive('b', { type: 'picks', round: 1001, picks: [2], layout: '1x1' });
  assert.deepEqual([last('a', 'picks')!.picks, last('b', 'picks')!.picks], [[2], [2]]);
  assert.deepEqual(state().picked, { picks: [2], layout: '1x1' });
});
test('a new visit never reuses a round number, so late photos cannot land in it', () => {
  assert.equal(setUp({ visit: 1 }).state().round, 1000);
  assert.equal(setUp({ visit: 2 }).state().round, 2000);
});
test('it remembers whether photos have begun, so that nobody loses them by surprise', () => {
  const { ready, state } = setUp();
  assert.equal(state().taken, false);
  ready('a');
  ready('b');
  assert.equal(state().taken, true);
});
test('someone who drops out or comes back is no longer ready', () => {
  for (const how of ['away', 'back'] as const) {
    const { game, sent, ready } = setUp();
    ready('a');
    game.playerChanged('a', how);
    ready('b');
    assert.equal(
      sent.some((m) => m.type === 'start'),
      false,
    );
  }
});
test('photos stop when somebody drops out, instead of going on without them', () => {
  for (const how of ['away', 'back'] as const) {
    const { game, last, ready } = setUp();
    game.playerChanged('b', how);
    assert.equal(last('a', 'stop'), undefined);
    ready('a');
    ready('b');
    game.playerChanged('b', how);
    assert.deepEqual(last('a', 'stop'), { to: 'a', type: 'stop', round: 1001 });
  }
});
test('either can ask for a pose, and both see the same one', () => {
  const { game, last, state } = setUp();
  assert.equal(state().pose, null);
  game.receive('b', { type: 'inspire' });
  assert.equal(last('a', 'booth')!.pose, POSES[0]);
  assert.equal(last('b', 'booth')!.pose, POSES[0]);
  assert.deepEqual([POSES.length, new Set(POSES).size], [20, 20]);
});
test('they can stand side by side instead of in one scene', () => {
  const { game, state } = setUp();
  game.receive('b', { type: 'scene', change: { background: 'apart' } });
  assert.equal(state().scene.background, 'apart');
});
