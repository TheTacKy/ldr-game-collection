import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newCode, readCode } from './codes.js';
import { GAMES } from '../games/list.js';
import { RoomError } from './errors.js';
import { STARTERS } from './look.js';
import { NEVER_CAME_MS } from './room.js';
import { Rooms } from './rooms.js';
import { beside, entrance, FLOOR } from './space.js';

interface Message {
  type: string;
  [key: string]: any;
}
let clock = 0;
let jobs: { at: number; run: () => void }[] = [];
const rooms = new Rooms(
  () => clock,
  (ms, run) => {
    const job = { at: clock + ms, run };
    jobs.push(job);
    return () => void (jobs = jobs.filter((j) => j !== job));
  },
);
/** Lets time go by, running whatever was planned for it. */
function pass(ms: number) {
  const end = clock + ms;
  for (;;) {
    const next = jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at)[0];
    if (!next) break;
    jobs = jobs.filter((j) => j !== next);
    clock = Math.max(clock, next.at);
    next.run();
  }
  clock = end;
}
const spot = (id: string) => FLOOR.spots.find((s) => s.id === id)!;
const maya = { name: 'Maya', look: STARTERS.bun! };
const leo = { name: 'Leo', look: STARTERS.cap! };
const open = () => rooms.create(maya);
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
  const walk = (x: unknown, y: unknown, still = true) => live.receive({ type: 'walk', x, y, still });
  return {
    ...live,
    inbox,
    last,
    isShut: () => shut,
    walk,
    camera: (on: boolean) => live.receive({ type: 'camera', on }),
    /** Walks to the middle of a game's spot. */
    stand: (id: string, still = true) => walk(spot(id).x + spot(id).w / 2, spot(id).y + spot(id).h / 2, still),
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
test('a room is ready at once, named after whoever made it', () => {
  assert.equal(open().title, 'Maya’s room');
  assert.throws(() => rooms.create(null), refused(400, 'name'));
});
test('everybody has a name and an avatar', () => {
  const seat = rooms.create(maya),
    host = connect(seat);
  rooms.join(seat.code, leo);
  assert.deepEqual(
    host.last('room')!.people.map((p: any) => [p.name, p.look]),
    [
      ['Maya', STARTERS.bun],
      ['Leo', STARTERS.cap],
    ],
  );
});
test('names are tidied, and unusable ones are refused', () => {
  const named = (name: unknown) => rooms.create({ name, look: STARTERS.curls }).name;
  assert.equal(named('  Mary \n Ann '), 'Mary Ann');
  assert.equal(named('💛'.repeat(20)), '💛'.repeat(20));
  assert.equal(named('<b>'), '<b>');
  for (const bad of ['', '   ', 'x'.repeat(21), null]) assert.throws(() => named(bad), refused(400, 'name'));
  const seat = rooms.create(maya);
  assert.equal(rooms.join(seat.code, maya).name, 'Maya');
});
test('knocking tells the title and whether there is space', () => {
  const seat = rooms.create(maya);
  assert.deepEqual(rooms.knock(seat.code), { title: 'Maya’s room', full: false });
  rooms.join(seat.code, leo);
  assert.deepEqual(rooms.knock(seat.code), { title: 'Maya’s room', full: true });
  assert.throws(() => rooms.knock(newCode()), refused(404));
});
test('friends join by code until the room is full', () => {
  const pair = open(),
    friend = rooms.join(pair.code.toUpperCase(), leo);
  assert.deepEqual([friend.title, friend.host, friend.code], ['Maya’s room', false, pair.code]);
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
test('unknown games cannot be started', () => {
  const { host, room } = pair();
  room.startGame('nope');
  assert.equal(host.last('room')!.game, null);
});

/** A pair with both cameras on, standing on the same game. */
function together(id: string) {
  const all = pair();
  all.host.camera(true);
  all.guest.camera(true);
  all.host.stand(id);
  all.guest.stand(id);
  return all;
}
const nothingStarts = ({ last }: ReturnType<typeof connect>) => {
  pass(5000);
  assert.equal(last('room')!.game, null);
  assert.equal(last('room')!.soon, null);
};

test('standing on the same game counts down for three seconds, then starts it', () => {
  const { host, guest } = pair();
  host.camera(true);
  guest.camera(true);
  host.stand('photobooth');
  assert.equal(guest.last('room')!.people[0].at, 'photobooth');
  assert.equal(guest.last('room')!.soon, null);
  guest.stand('photobooth');
  assert.deepEqual(host.last('room')!.soon, { game: 'photobooth', at: clock + 3000 });
  pass(2999);
  guest.stand('photobooth'); // Shuffling about on the spot doesn't begin the count again.
  assert.equal(host.last('room')!.game, null);
  pass(1);
  assert.equal(host.last('room')!.game.id, 'photobooth');
  assert.equal(host.last('room')!.soon, null);
});
test('stepping off cancels the countdown', () => {
  const { host, guest } = together('photobooth');
  pass(2000);
  guest.walk(600, 390, false);
  assert.equal(host.last('room')!.soon, null);
  nothingStarts(host);
});
test('a dropped connection cancels the countdown', () => {
  const { host, guest } = together('photobooth');
  assert.ok(host.last('room')!.soon);
  guest.disconnect();
  nothingStarts(host);
});
test('walking across a game does not count as standing on it', () => {
  const { host, guest } = together('photobooth');
  guest.stand('photobooth', false);
  assert.equal(host.last('room')!.people[1].at, null);
  nothingStarts(host);
});
test('a game that needs cameras waits for both', () => {
  const { host, guest } = pair();
  host.camera(true);
  host.stand('photobooth');
  guest.stand('photobooth');
  assert.deepEqual(
    guest.last('room')!.people.map((p: any) => p.camera),
    [true, false],
  );
  nothingStarts(host);
  guest.camera(true);
  assert.ok(host.last('room')!.soon);
  pass(1000);
  host.camera(false);
  nothingStarts(host);
});
test('a camera has to be reported again after reconnecting', () => {
  const { host, guest, other } = pair();
  guest.camera(true);
  guest.disconnect();
  connect(other);
  assert.equal(host.last('room')!.people[1].camera, false);
});
test('every game can be opened, and what one had planned never happens once it has ended', () => {
  for (const { id } of GAMES) {
    const { host, guest } = together(id);
    pass(3000);
    const { game } = host.last('room')!;
    assert.equal(game.id, id);
    host.receive({ type: 'state', visit: game.visit });
    assert.ok(host.last('play'));
    guest.receive({ type: 'back', visit: game.visit });
    const before = host.last('play');
    pass(600_000);
    assert.equal(host.last('play'), before);
  }
});
test('after a game both stand beside its spot, and nothing starts again by itself', () => {
  const { host, guest } = together('photobooth');
  pass(3000);
  guest.receive({ type: 'back', visit: guest.last('room')!.game.visit });
  const { people } = host.last('room')!;
  assert.deepEqual(
    people.map((p: any) => [p.place, p.at]),
    [
      [beside(spot('photobooth'), 0), null],
      [beside(spot('photobooth'), 1), null],
    ],
  );
  nothingStarts(host);
});
test('when one person goes during a game, the other is back in the space', () => {
  const { host, other } = together('photobooth');
  pass(3000);
  rooms.leave(other.code, other.key);
  const [left] = host.last('room')!.people;
  assert.deepEqual([left.place, left.at], [beside(spot('photobooth'), 0), null]);
});
test('positions reach the other person and nonsense is ignored', () => {
  const { host, guest, seat } = together('cards');
  assert.deepEqual(seat.floor, FLOOR);
  assert.deepEqual(
    pair()
      .host.last('room')!
      .people.map((p: any) => p.place),
    [entrance(0), entrance(1)],
  );
  host.walk(100, 100, false);
  assert.deepEqual(guest.last('walk'), { type: 'walk', id: seat.you, x: 100, y: 100 });
  assert.equal(host.last('walk')!.id === seat.you, false);
  const before = guest.inbox.length;
  for (const [x, y] of [
    [NaN, 0],
    [-101, 0],
    [1301, 0],
    [0, 541],
    ['5', 5],
    [undefined, 5],
  ])
    host.walk(x, y);
  assert.equal(guest.inbox.length, before);
  host.stand('photobooth');
  guest.stand('photobooth');
  pass(3000);
  const playing = guest.inbox.length;
  host.walk(100, 100);
  assert.equal(guest.inbox.length, playing);
});
test('where a walk leads goes along with its steps, and is not kept for whoever comes later', () => {
  const { host, guest, seat, other } = pair();
  const going = (to: unknown, x = 100) => host.receive({ type: 'walk', x, y: 100, still: false, to });
  going({ x: 300, y: 80, extra: 'no' });
  assert.deepEqual(guest.last('walk'), { type: 'walk', id: seat.you, x: 100, y: 100, to: { x: 300, y: 80 } });
  // A step still counts when what it says about the rest doesn't.
  for (const [i, to] of [undefined, null, 'cards', { x: 300 }, { x: -101, y: 0 }, { x: 0, y: 541 }, [1, 2]].entries()) {
    going(to, i);
    assert.deepEqual(guest.last('walk'), { type: 'walk', id: seat.you, x: i, y: 100 });
  }
  going({ x: 300, y: 80 });
  const back = connect(other);
  assert.equal(JSON.stringify(back.inbox).includes('"to"'), false);
  // Somebody who has stopped isn't going anywhere.
  host.receive({ type: 'walk', x: 120, y: 100, still: true, to: { x: 300, y: 80 } });
  assert.deepEqual(back.last('walk'), { type: 'walk', id: seat.you, x: 120, y: 100 });
});
test('steps do not send the whole room each time', () => {
  const { host, guest } = pair();
  const count = () => guest.inbox.filter((m) => m.type === 'room').length;
  const before = count();
  for (let x = 560; x < 700; x += 20) host.walk(x, 390, false);
  assert.equal(count(), before);
});
test('a closed room never starts a game', () => {
  const { guest, seat } = together('photobooth');
  rooms.leave(seat.code, seat.key);
  const before = guest.inbox.length;
  pass(5000);
  assert.equal(guest.inbox.length, before);
});
test('everybody can see who has their microphone on, and a new connection starts without', () => {
  const seat = open(),
    host = connect(seat),
    guest = connect(rooms.join(seat.code, leo));
  const mics = () => guest.last('room')!.people.map((p: any) => p.mic);
  host.receive({ type: 'mic', on: true });
  assert.deepEqual(mics(), [true, false]);
  host.receive({ type: 'mic', on: 'yes' });
  assert.deepEqual(mics(), [false, false]);
  host.receive({ type: 'mic', on: true });
  connect(seat);
  assert.deepEqual(mics(), [false, false]);
});
test('changing your look reaches the other person, and waits while a game is on', () => {
  const { seat, host, guest } = together('photobooth');
  const look = { ...STARTERS.long!, ownFace: true };
  rooms.dress(seat.code, seat.key, { look });
  assert.deepEqual(guest.last('room')!.people[0].look, look);
  assert.deepEqual(rooms.resume(seat.code, seat.key).look, look);
  assert.throws(() => rooms.dress(seat.code, 'wrong', { look }), refused(404));
  assert.throws(() => rooms.dress(seat.code, seat.key, { look: 'bun' }), refused(400));
  pass(3000);
  assert.throws(() => rooms.dress(seat.code, seat.key, { look: STARTERS.bun }), refused(409));
  assert.deepEqual(host.last('room')!.people[0].look, look);
});
test('no game starts while somebody is changing their look', () => {
  const { host, guest } = together('photobooth');
  guest.receive({ type: 'dressing', on: true });
  assert.equal(host.last('room')!.people[1].dressing, true);
  nothingStarts(host);
  guest.receive({ type: 'dressing', on: false });
  assert.ok(host.last('room')!.soon);
});

/** A pair on the final page of the question cards, where the guest has just left a note. */
function noted() {
  const all = pair();
  all.room.startGame('cards');
  const { visit } = all.host.last('room')!.game;
  const say = (from: typeof all.host, message: object) => from.receive({ type: 'play', visit, message });
  const turn = () => {
    all.host.receive({ type: 'state', visit });
    return all.host.last('play')!.message;
  };
  say(all.host, { type: 'begin', picked: turn().choice.picked });
  say(all.host, { type: 'last', turn: turn().turn });
  say(all.host, { type: 'finish', turn: turn().turn });
  say(all.guest, { type: 'note', text: 'Night,\nKoala' });
  return { ...all, back: () => all.host.receive({ type: 'back', visit }) };
}
const NOTE = [{ from: 'Leo', text: 'Night,\nKoala' }];
const heard = ({ inbox }: ReturnType<typeof connect>) => JSON.stringify(inbox).includes('Koala');

test('a note arrives once both are back, and once only', () => {
  const { seat, host, guest, back, room } = noted();
  assert.equal(host.last('play')!.message.theirNote, true);
  assert.deepEqual(host.last('room')!.notes, []);
  assert.ok(!heard(host));
  back();
  assert.deepEqual(host.last('room')!.notes, NOTE);
  assert.deepEqual(guest.last('room')!.notes, []);
  guest.receive({ type: 'opened' }); // Not theirs to open.
  host.disconnect();
  const again = connect(seat);
  assert.deepEqual(again.last('room')!.notes, NOTE); // A reload before it was read.
  again.receive({ type: 'opened' });
  again.receive({ type: 'opened' });
  assert.deepEqual(again.last('room')!.notes, []);
  room.startGame('cards');
  again.receive({ type: 'back', visit: again.last('room')!.game.visit });
  assert.deepEqual(again.last('room')!.notes, []);
  assert.ok(!heard(guest));
});
test('a note waits while either connection is lost', () => {
  const { other, host, guest, back } = noted();
  guest.disconnect();
  back();
  assert.deepEqual(host.last('room')!.notes, []);
  host.receive({ type: 'opened' }); // Nothing has been shown yet.
  connect(other);
  assert.deepEqual(host.last('room')!.notes, NOTE);
});
test('a note never reaches anybody else', () => {
  const { seat, other, host, back } = noted();
  rooms.leave(other.code, other.key);
  connect(rooms.join(seat.code, leo));
  assert.ok(!heard(host)); // They were never both back.
  const second = noted();
  second.host.receive({
    type: 'play',
    visit: second.host.last('room')!.game.visit,
    message: { type: 'note', text: 'Hi' },
  });
  second.back();
  rooms.leave(second.other.code, second.other.key);
  const newcomer = connect(rooms.join(second.seat.code, leo));
  assert.deepEqual(newcomer.last('room')!.notes, []);
  assert.deepEqual(second.host.last('room')!.notes, NOTE); // Already delivered, so it can still be read.
  back();
});

const reactions = (inbox: Message[]) => inbox.filter((m) => m.type === 'react');

test('a reaction reaches both', () => {
  const { seat, host, guest } = pair();
  host.receive({ type: 'react', kind: 'hearts', from: 'somebody else' });
  const sent = [{ type: 'react', from: seat.you, kind: 'hearts' }];
  assert.deepEqual(reactions(host.inbox), sent);
  assert.deepEqual(reactions(guest.inbox), sent);
});
test('the sixth in three seconds is dropped', () => {
  const { host, guest } = pair();
  for (let i = 0; i < 6; i++) host.receive({ type: 'react', kind: 'like' });
  assert.equal(reactions(guest.inbox).length, 5);
  guest.receive({ type: 'react', kind: 'like' }); // Each has a count of their own.
  assert.equal(reactions(guest.inbox).length, 6);
  pass(2999);
  host.receive({ type: 'react', kind: 'like' });
  assert.equal(reactions(guest.inbox).length, 6);
  pass(1); // The ignored ones didn't count, so there is room again.
  host.receive({ type: 'react', kind: 'like' });
  assert.equal(reactions(guest.inbox).length, 7);
});
test('an unknown kind is ignored', () => {
  const { host, guest } = pair();
  for (const kind of ['boo', '', 'length', '__proto__', 1, null, undefined, ['hearts']])
    host.receive({ type: 'react', kind });
  assert.equal(reactions(guest.inbox).length, 0);
  // Nor do they use up any of the five.
  for (const kind of ['hearts', 'balloons', 'confetti', 'fireworks', 'rain']) host.receive({ type: 'react', kind });
  assert.equal(reactions(guest.inbox).length, 5);
});
test('works in the space and in a game', () => {
  const { host, guest, room } = pair();
  host.receive({ type: 'react', kind: 'rain' });
  room.startGame('photobooth');
  guest.receive({ type: 'react', kind: 'rain' });
  assert.equal(reactions(host.inbox).length, 2);
  assert.equal(host.last('room')!.game.id, 'photobooth');
});
