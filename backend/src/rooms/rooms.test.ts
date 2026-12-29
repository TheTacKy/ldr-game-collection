import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newCode, readCode } from './codes.js';
import { RoomError } from './errors.js';
import { NEVER_CAME_MS } from './room.js';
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
  };
}
/** Two people, connected, and the room they are in. */
function pair() {
  const seat = open(),
    other = rooms.join(seat.code, leo);
  return { seat, other, host: connect(seat), guest: connect(other), room: rooms.get(seat.code)! };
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
    host.last('room')!.people.map((p: any) => [p.name, p.avatar]),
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
test('video set-up messages go only to the person named', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  host.receive({ type: 'signal', to: guest.you, data: { hi: 1 } });
  assert.deepEqual(friend.last('signal'), { type: 'signal', from: seat.you, data: { hi: 1 } });
  assert.equal(host.last('signal'), undefined);
});
test('a dropped connection keeps its place', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  friend.disconnect();
  assert.equal(host.last('room')!.people[1].here, false);
  assert.equal(rooms.resume(guest.code, guest.key).you, guest.you);
  const back = connect(guest);
  assert.equal(back.last('room')!.people[1].session, 2);
  assert.equal(back.last('room')!.people[1].awayUntil, null);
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
    assert.equal(other.last('room')!.people.find((p: any) => p.id === mine.you).awayUntil, clock + 60_000);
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
  assert.equal(recent.last('room')!.people[0].here, true);
  const before = recent.inbox.length;
  old.receive({ type: 'time', sent: 1 }); // Still on its way when the newer connection took over.
  assert.equal(recent.inbox.length, before);
});
test('only the host can remove someone', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  friend.receive({ type: 'remove', id: seat.you });
  host.receive({ type: 'remove', id: seat.you });
  assert.equal(host.last('room')!.people.length, 2);
  host.receive({ type: 'remove', id: guest.you });
  assert.ok(friend.last('removed') && friend.isShut());
  assert.equal(host.last('room')!.people.length, 1);
  assert.throws(() => rooms.resume(guest.code, guest.key), refused(404));
});

test('a removed person can do nothing more', () => {
  const seat = open(),
    host = connect(seat),
    guest = rooms.join(seat.code, leo),
    friend = connect(guest);
  host.receive({ type: 'remove', id: guest.you });
  const before = host.inbox.length;
  friend.receive({ type: 'signal', to: seat.you, data: {} });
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
test('a game gets its own messages, and late ones from the last game are ignored', () => {
  const { host, guest, room } = pair();
  room.startGame('photobooth');
  const { visit } = host.last('room')!.game;
  host.receive({ type: 'play', visit, message: { type: 'scene', change: { background: '#000000' } } });
  assert.equal(guest.last('play')!.visit, visit);
  assert.equal(guest.last('play')!.message.type, 'scene');
  host.receive({ type: 'back', visit });
  assert.equal(guest.last('room')!.game, null);
  room.startGame('photobooth');
  const now = guest.last('room')!.game.visit;
  assert.notEqual(now, visit);
  const before = guest.inbox.length;
  host.receive({ type: 'play', visit, message: { type: 'scene', change: { background: '#ffffff' } } });
  host.receive({ type: 'back', visit });
  assert.equal(guest.inbox.length, before);
  assert.equal(guest.last('room')!.game.visit, now);
});
test('someone who reloads can ask for the game as it stands', () => {
  const { host, guest, other, room } = pair();
  room.startGame('photobooth');
  const { visit } = host.last('room')!.game;
  host.receive({ type: 'play', visit, message: { type: 'scene', change: { background: '#000000' } } });
  guest.disconnect();
  const back = connect(other);
  assert.deepEqual(back.last('room')!.game, { id: 'photobooth', visit });
  const before = back.inbox.length;
  back.receive({ type: 'state', visit: visit + 1 });
  assert.equal(back.inbox.length, before);
  back.receive({ type: 'state', visit });
  assert.equal(back.inbox.length, before + 1);
  assert.equal(back.last('play')!.message.type, 'booth');
  assert.equal(back.last('play')!.message.scene.background, '#000000');
});
test('the game ends when only one person is left', () => {
  const { host, other, room } = pair();
  room.startGame('photobooth');
  host.receive({ type: 'remove', id: other.you });
  assert.equal(host.last('room')!.game, null);
});
test('games that are unknown or not built yet cannot be started', () => {
  const { host, room } = pair();
  for (const id of ['cards', 'nope']) room.startGame(id);
  assert.equal(host.last('room')!.game, null);
});
