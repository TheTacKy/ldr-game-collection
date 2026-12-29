import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newCode, readCode } from './codes.js';
import { RoomError } from './errors.js';
import { NEVER_CAME_MS, START_DELAY_MS } from './room.js';
import { Rooms } from './rooms.js';

interface Message {
  type: string;
  [key: string]: any;
}
let clock = 0;
const rooms = new Rooms(() => clock);
const maya = { name: 'Maya', avatar: 'fox' };
const leo = { name: 'Leo', avatar: 'bear' };
const open = (title = 'Room') => rooms.create({ title, ...maya });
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
  assert.throws(() => rooms.create(null), refused(400, 'title'));
});
test('everybody has a name and an avatar', () => {
  const seat = rooms.create({ title: 'Friday', ...maya }),
    host = connect(seat);
  rooms.join(seat.code, leo);
  assert.deepEqual(
    host.last('lobby')!.people.map((p: any) => [p.name, p.avatar]),
    [
      ['Maya', 'fox'],
      ['Leo', 'bear'],
    ],
  );
});
test('names are tidied, and unusable ones are refused', () => {
  const named = (name: unknown, avatar: unknown = 'cat') => rooms.create({ title: 'T', name, avatar }).name;
  assert.equal(named('  Mary \n Ann '), 'Mary Ann');
  assert.equal(named('💛'.repeat(20)), '💛'.repeat(20));
  assert.equal(named('<b>'), '<b>');
  for (const bad of ['', '   ', 'x'.repeat(21), null]) assert.throws(() => named(bad), refused(400, 'name'));
  assert.throws(() => named('Maya', 'dragon'), refused(400));
  const seat = rooms.create({ title: 'Twins', ...maya });
  assert.equal(rooms.join(seat.code, maya).name, 'Maya');
});
test('knocking tells the title and whether there is space', () => {
  const seat = rooms.create({ title: 'Friday', ...maya });
  assert.deepEqual(rooms.knock(seat.code), { title: 'Friday', full: false });
  rooms.join(seat.code, leo);
  assert.deepEqual(rooms.knock(seat.code), { title: 'Friday', full: true });
  assert.throws(() => rooms.knock(newCode()), refused(404));
});
test('friends join by code until the room is full', () => {
  const pair = open('Pair'),
    friend = rooms.join(pair.code.toUpperCase(), leo);
  assert.deepEqual([friend.title, friend.host, friend.code], ['Pair', false, pair.code]);
  assert.notEqual(friend.key, pair.key);
  assert.throws(() => rooms.join(pair.code, leo), refused(409));
  assert.throws(() => rooms.join(newCode(), leo), refused(404));
});
test('photos start together once everybody is ready, and never with one person', () => {
  const seat = open(),
    host = connect(seat);
  host.ready();
  assert.equal(host.last('start'), undefined);
  const friend = connect(rooms.join(seat.code, leo));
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
    friend = connect(rooms.join(seat.code, leo));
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
    guest = rooms.join(seat.code, leo),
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
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  host.receive({ type: 'signal', to: guest.you, data: { hi: 1 } });
  assert.deepEqual(friend.last('signal'), { type: 'signal', from: seat.you, data: { hi: 1 } });
  assert.equal(host.last('signal'), undefined);
});
test('a dropped connection keeps its place, but is no longer ready', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  friend.ready();
  friend.disconnect();
  assert.deepEqual([host.last('lobby')!.people[1].here, host.last('lobby')!.people[1].ready], [false, false]);
  assert.equal(rooms.resume(guest.code, guest.key).you, guest.you);
  const back = connect(guest);
  assert.equal(back.last('lobby')!.people[1].session, 2);
  assert.equal(back.last('lobby')!.people[1].awayUntil, null);
});
test('either place is held for one minute, and nobody can take it meanwhile', () => {
  for (const who of ['host', 'guest'] as const) {
    const seat = open(),
      guest = rooms.join(seat.code, leo);
    const lines = { host: connect(seat), guest: connect(guest) };
    const mine = who === 'host' ? seat : guest,
      other = who === 'host' ? lines.guest : lines.host;
    assert.equal(rooms.resume(mine.code, mine.key).here, true);
    lines[who].disconnect();
    assert.equal(other.last('lobby')!.people.find((p: any) => p.id === mine.you).awayUntil, clock + 60_000);
    clock += 59_999;
    rooms.sweep();
    assert.equal(rooms.resume(mine.code, mine.key).here, false);
    assert.throws(() => rooms.join(seat.code, leo), refused(409));
    clock += 1;
    rooms.sweep();
    assert.throws(() => rooms.resume(mine.code, mine.key), refused(404));
    if (who === 'host') assert.ok(other.last('closed'));
    else assert.equal(rooms.knock(seat.code).full, false);
  }
});
test('the room closes when the host leaves', () => {
  const seat = open(),
    friend = connect(rooms.join(seat.code, leo));
  assert.throws(() => rooms.leave(seat.code, 'wrong'), refused(404));
  rooms.leave(seat.code, seat.key);
  assert.ok(friend.last('closed') && friend.isShut());
  assert.throws(() => rooms.join(seat.code, leo), refused(404));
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
    guest = rooms.join(seat.code, leo),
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
    guest = rooms.join(seat.code, leo),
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
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  host.ready();
  friend.ready();
  host.receive({ type: 'picks', round: 1, picks: [0], layout: '1x1' });
  friend.receive({ type: 'picks', round: 1, picks: [2], layout: '1x1' });
  assert.deepEqual(host.last('picks'), friend.last('picks'));
  assert.deepEqual(connect(guest).last('lobby')!.picked, { picks: [2], layout: '1x1' });
});
test('a removed person can do nothing more', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  host.receive({ type: 'remove', id: guest.you });
  const before = host.inbox.length;
  friend.receive({ type: 'scene', change: { background: '#000000' } });
  assert.equal(host.inbox.length, before);
});
test('the place of someone who never came is given up sooner', () => {
  const seat = open();
  connect(seat);
  rooms.join(seat.code, leo);
  clock += NEVER_CAME_MS - 1;
  rooms.sweep();
  assert.throws(() => rooms.join(seat.code, leo), refused(409));
  clock += 1;
  rooms.sweep();
  assert.ok(rooms.join(seat.code, leo));
});
