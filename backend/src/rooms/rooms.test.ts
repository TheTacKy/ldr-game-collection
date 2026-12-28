import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newCode, readCode } from './codes.js';
import { RoomError } from './errors.js';
import { GIVE_WAY_MS, GUEST_AWAY_MS, HOST_AWAY_MS, MAX_PEOPLE, NEVER_CAME_MS, START_DELAY_MS } from './room.js';
import { Rooms } from './rooms.js';

interface Message {
  type: string;
  [key: string]: any;
}
let clock = 0;
const rooms = new Rooms(() => clock);
const open = (title = 'Room', size: 2 | '2+' = 2) => rooms.create({ title, size });
type Seat = ReturnType<typeof open>;

/** Connects a person and records everything they are sent. */
function connect(seat: Seat) {
  const inbox: Message[] = [];
  let shut = false;
  const live = rooms.connect(seat.code, seat.key, {
    send: (m) => inbox.push(m as Message),
    close: () => {
      shut = true;
    },
  });
  const last = (type: string) => inbox.findLast((m) => m.type === type);
  return {
    ...live,
    inbox,
    last,
    isShut: () => shut,
    ready: (round = 0) => live.receive({ type: 'ready', ready: true, round }),
  };
}
const refused =
  (status: number, field: string | null = null) =>
  (e: unknown) =>
    e instanceof RoomError && e.status === status && e.field === field;

test('codes mix letters and digits, never repeat, and forgive look-alikes', () => {
  const codes = Array.from({ length: 5000 }, newCode);
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) assert.match(code, /^(?=.*\d)(?=.*[a-z])[0-9a-hjkmnp-tv-z]{10}$/);
  assert.equal(readCode('ABCDEFGHIO'), 'abcdefgh10');
  for (const bad of ['', 'short', '../../../x', 'abcdefgh1u']) assert.equal(readCode(bad), null);
});
test('bad details name the field to fix', () => {
  assert.equal(open('  Beach \n day ').title, 'Beach day');
  assert.throws(() => open('   '), refused(400, 'title'));
  assert.throws(() => open('x'.repeat(31)), refused(400, 'title'));
  for (const size of [1, 3, '2', null]) assert.throws(() => rooms.create({ title: 'Size', size }), refused(400));
  assert.throws(() => rooms.create(null), refused(400, 'title'));
});
test('friends join by code until the room is full', () => {
  const pair = open('Pair'),
    friend = rooms.join(pair.code.toUpperCase());
  assert.deepEqual([friend.title, friend.host, friend.code], ['Pair', false, pair.code]);
  assert.notEqual(friend.key, pair.key);
  assert.throws(() => rooms.join(pair.code), refused(409));
  const group = open('Group', '2+');
  for (let i = 1; i < MAX_PEOPLE; i++) rooms.join(group.code);
  assert.throws(() => rooms.join(group.code), refused(409));
  assert.throws(() => rooms.join(newCode()), refused(404));
});
test('photos start together once everybody is ready, and never with one person', () => {
  const seat = open(),
    host = connect(seat);
  host.ready();
  assert.equal(host.last('start'), undefined);
  const friend = connect(rooms.join(seat.code));
  friend.ready();
  const start = host.last('start')!;
  assert.deepEqual([start.round, start.at, start.people.length], [1, clock + START_DELAY_MS, 2]);
  assert.deepEqual(friend.last('start'), start);
  assert.ok(host.last('lobby')!.people.every((p: { ready: boolean }) => !p.ready));
  host.ready(0); // Late, from the round that already started.
  assert.equal(host.last('lobby')!.people[0].ready, false);
});
test('only the host chooses the strip, and nonsense is ignored', () => {
  const seat = open(),
    host = connect(seat),
    friend = connect(rooms.join(seat.code));
  host.receive({
    type: 'strip',
    strip: { layout: '3x3', title: false, date: true },
  });
  assert.deepEqual(friend.last('lobby')!.strip, {
    layout: '3x3',
    title: false,
    date: true,
  });
  friend.receive({ type: 'strip', strip: { layout: '1x1' } });
  host.receive({ type: 'strip', strip: { layout: '<b>' } });
  for (const junk of [null, 4, 'x', {}, { type: 'nope' }]) host.receive(junk);
  friend.receive({ type: 'ready', ready: false, round: 0 });
  assert.equal(host.last('lobby')!.strip.layout, '3x3');
});
test('scene changes reach the others, and only valid parts are kept', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  friend.receive({
    type: 'scene',
    change: {
      background: '#cdd3d5',
      place: { id: guest.you, x: 0.2, y: 0.1, size: 0.8 },
    },
  });
  assert.deepEqual(host.last('scene')!.change, {
    background: '#cdd3d5',
    place: { id: guest.you, x: 0.2, y: 0.1, size: 0.8 },
  });
  // Everybody ends on the same background when two people choose at once. A drag would jump about if it came back.
  assert.deepEqual(friend.last('scene')!.change, { background: '#cdd3d5' });
  friend.receive({ type: 'scene', change: { place: { id: guest.you, x: 0.3, y: 0.1, size: 0.8 } } });
  assert.equal(host.last('scene')!.change.place.x, 0.3);
  assert.equal(friend.last('scene')!.change.place, undefined);
  const before = host.inbox.length;
  for (const change of [
    { background: 'url(x)' },
    { room: 'nobody' },
    { place: { id: guest.you, x: 99, y: 0, size: 1 } },
    { place: { id: '__proto__', x: 0, y: 0, size: 1 } },
  ])
    friend.receive({ type: 'scene', change });
  assert.equal(host.inbox.length, before);
});
test('video set-up messages go only to the person named', () => {
  const seat = open('Three', '2+'),
    host = connect(seat);
  const a = rooms.join(seat.code),
    b = rooms.join(seat.code);
  const first = connect(a),
    second = connect(b);
  host.receive({ type: 'signal', to: a.you, data: { hi: 1 } });
  assert.deepEqual(first.last('signal'), {
    type: 'signal',
    from: seat.you,
    data: { hi: 1 },
  });
  assert.equal(second.last('signal'), undefined);
});
test('the host can change the details while friends stay', () => {
  const seat = open('Before'),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  assert.deepEqual(rooms.change(seat.code, seat.key, { title: 'After', size: '2+' }), { title: 'After', size: '2+' });
  assert.equal(friend.last('lobby')!.title, 'After');
  assert.throws(() => rooms.change(guest.code, guest.key, { title: 'Mine', size: 2 }), refused(403));
  rooms.join(seat.code);
  assert.throws(() => rooms.change(seat.code, seat.key, { title: 'After', size: 2 }), refused(409));
});
test('a dropped connection keeps its place for a while', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  friend.ready();
  friend.disconnect();
  assert.deepEqual([host.last('lobby')!.people[1].here, host.last('lobby')!.people[1].ready], [false, false]);
  assert.equal(rooms.resume(guest.code, guest.key).you, guest.you);
  const back = connect(guest);
  assert.equal(back.last('lobby')!.people[1].session, 2);
  back.disconnect();
  clock += GUEST_AWAY_MS;
  rooms.sweep();
  assert.equal(host.last('lobby')!.people.length, 1);
  assert.throws(() => rooms.resume(guest.code, guest.key), refused(404));
});
test('the room closes when the host leaves, or stays away too long', () => {
  const first = open(),
    friend = connect(rooms.join(first.code));
  assert.throws(() => rooms.leave(first.code, 'wrong'), refused(404));
  rooms.leave(first.code, first.key);
  assert.ok(friend.last('closed') && friend.isShut());
  const second = open();
  connect(second).disconnect();
  clock += HOST_AWAY_MS - 1;
  rooms.sweep();
  assert.ok(rooms.resume(second.code, second.key));
  clock += 1;
  rooms.sweep();
  assert.throws(() => rooms.join(second.code), refused(404));
});
test('opening the same place twice keeps the newest', () => {
  const seat = open(),
    old = connect(seat),
    recent = connect(seat);
  old.disconnect();
  assert.ok(old.isShut() && old.last('replaced'));
  assert.equal(recent.last('lobby')!.people[0].here, true);
  old.ready(); // Still on its way when the newer connection took over.
  assert.equal(recent.last('lobby')!.people[0].ready, false);
});
test('stopping and picking reach the others, for the current round only', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest),
    friendId = guest.you;
  host.ready();
  friend.ready();
  for (const round of [0, 1]) {
    friend.receive({ type: 'picks', round, picks: [2, 0], layout: '1x2' });
    friend.receive({ type: 'stop', round });
  }
  assert.equal(host.inbox.filter((m) => m.type === 'picks' || m.type === 'stop').length, 2);
  assert.deepEqual(host.last('picks'), {
    type: 'picks',
    from: friendId,
    round: 1,
    picks: [2, 0],
    layout: '1x2',
  });
  friend.receive({ type: 'picks', round: 1, picks: ['x'], layout: '1x2' });
  assert.deepEqual(host.last('picks')!.picks, [2, 0]);
});
test('only the host can remove someone', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  friend.receive({ type: 'remove', id: seat.you });
  host.receive({ type: 'remove', id: seat.you });
  assert.equal(host.last('lobby')!.people.length, 2);
  host.receive({ type: 'remove', id: guest.you });
  assert.ok(friend.last('removed') && friend.isShut());
  assert.equal(host.last('lobby')!.people.length, 1);
  assert.throws(() => rooms.resume(guest.code, guest.key), refused(404));
});

test('when two people pick at once, everybody ends on the same photos', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  host.ready();
  friend.ready();
  host.receive({ type: 'picks', round: 1, picks: [0], layout: '1x1' });
  friend.receive({ type: 'picks', round: 1, picks: [2], layout: '1x1' });
  assert.deepEqual(host.last('picks'), friend.last('picks'));
  assert.deepEqual(connect(guest).last('lobby')!.picked, { picks: [2], layout: '1x1' });
});
test('photos start when the last person being waited for goes', () => {
  const seat = open('Three', '2+'),
    host = connect(seat),
    friend = connect(rooms.join(seat.code)),
    slow = rooms.join(seat.code);
  connect(slow);
  host.ready();
  friend.ready();
  assert.equal(host.last('start'), undefined);
  rooms.leave(slow.code, slow.key);
  assert.equal(host.last('start')!.people.length, 2);
});
test('a removed person can do nothing more', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code),
    friend = connect(guest);
  host.receive({ type: 'remove', id: guest.you });
  const before = host.inbox.length;
  friend.receive({ type: 'scene', change: { background: '#000000' } });
  assert.equal(host.inbox.length, before);
});
test('places of people who never came, or are away from a full room, are given up', () => {
  const seat = open();
  connect(seat);
  rooms.join(seat.code);
  clock += NEVER_CAME_MS;
  rooms.sweep();
  const friend = connect(rooms.join(seat.code));
  friend.disconnect();
  assert.throws(() => rooms.join(seat.code), refused(409));
  clock += GIVE_WAY_MS;
  assert.ok(rooms.join(seat.code));
});
