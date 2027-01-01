import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import type { Player } from '../game.js';
import { EVERY_MS, Photobooth, START_DELAY_MS } from './photobooth.js';
import { pageFor } from './doodles.js';
import { HALVES } from './packs/halves.js';

const NOW = 5000;
/** A second more when there's an idea to read. */
const WITH_IDEAS_MS = EVERY_MS + 1000;
/** Two people at a table that records what each of them is sent. */
function setUp({ visit = 1, random }: { visit?: number; random?: () => number } = {}) {
  let players: Player[] | null = null;
  const fake = fakeTable({ visit, random });
  const table = { ...fake.table, players: () => players ?? fake.table.players() };
  fake.pass(NOW);
  const game = new Photobooth(table);
  const state = (id = 'a') => game.stateFor(id) as Record<string, any>;
  const ready = (id: string, round = visit * 1000) => {
    const { choice, prompts, timer, clip } = state(id);
    game.receive(id, { type: 'ready', ready: true, round, picked: choice.picked, prompts, timer, clip });
  };
  const both = () => ['a', 'b'].forEach((id) => ready(id, state().round));
  const tick = (id: string, on = true, from = 'a') => game.receive(from, { type: 'pack', id, on });
  const { sent, last, pass, here } = fake;
  return { game, sent, last, ready, both, tick, state, pass, here, seat: (next: Player[]) => (players = next) };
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
test('they can stand side by side instead of in one scene', () => {
  const { game, state } = setUp();
  game.receive('b', { type: 'scene', change: { background: 'apart' } });
  assert.equal(state().scene.background, 'apart');
});
test('there is an idea for every photo, none twice, and the spare ones have theirs too', () => {
  for (const [layout, photos] of [
    ['1x1', 3],
    ['1x4', 6],
    ['3x3', 11],
  ] as const) {
    const { game, last, both } = setUp();
    game.receive('a', { type: 'strip', strip: { layout } });
    both();
    const { ideas, every } = last('a', 'start')!;
    assert.deepEqual(
      [ideas.length, new Set(ideas.map((i: any) => i.text)).size, every],
      [photos, photos, WITH_IDEAS_MS],
    );
    assert.ok(ideas.every((i: any) => i.half === false));
    assert.deepEqual(last('b', 'start')!.ideas, ideas);
  }
});
test('they can do without ideas, at the old pace', () => {
  const { game, last, both, state } = setUp();
  game.receive('b', { type: 'prompts', on: false });
  assert.equal(state().prompts, false);
  both();
  assert.deepEqual([last('a', 'start')!.ideas, last('a', 'start')!.every], [[], EVERY_MS]);
});
test('nobody is ready for ideas they haven’t seen', () => {
  const { game, ready, tick, state, last } = setUp();
  const { picked } = state().choice;
  ready('a');
  tick('anime', true, 'b');
  assert.deepEqual(state().ready, []);
  game.receive('a', { type: 'ready', ready: true, round: 1000, picked, prompts: true, timer: 3, clip: false });
  assert.deepEqual(state().ready, []);
  ready('a');
  game.receive('b', { type: 'prompts', on: false });
  assert.deepEqual(state().ready, []);
  game.receive('a', {
    type: 'ready',
    ready: true,
    round: 1000,
    picked: state().choice.picked,
    prompts: true,
    timer: 3,
    clip: false,
  });
  assert.deepEqual(state().ready, []);
  assert.equal(last('a', 'start'), undefined);
});
test('a personal pack joins in only once both have ticked it, and nothing shows before that', () => {
  const { ready, tick, state } = setUp();
  ready('b');
  const before = JSON.stringify(state('b'));
  tick('closer', true, 'a');
  assert.equal(JSON.stringify(state('b')), before);
  assert.ok(state('a').choice.ticked.includes('closer'));
  tick('closer', true, 'b');
  assert.ok(state('b').choice.picked.includes('closer'));
});
test('two halves: nobody gets the other’s cue before that photo has been taken', () => {
  for (const random of [() => 0, () => 0.9]) {
    const { game, sent, last, tick, both, pass, state } = setUp({ random });
    tick('halves');
    tick('mix', false);
    both();
    const mine = last('a', 'start')!.ideas,
      theirs = last('b', 'start')!.ideas;
    assert.ok(mine.every((i: any) => i.half));
    const cues = mine.map((_: unknown, i: number) => HALVES.items.find((h) => h.cues.includes(mine[i].text))!.cues);
    cues.forEach((pair: string[], i: number) =>
      assert.deepEqual(new Set([mine[i].text, theirs[i].text]), new Set(pair)),
    );
    /** Whether anything `who` was ever sent, or would be now, has this in it. */
    const knows = (who: string, text: string) =>
      JSON.stringify([sent.filter((m) => m.to === who), game.stateFor(who)]).includes(text);
    pass(START_DELAY_MS);
    for (let photo = 0; photo < mine.length; photo++) {
      // Anything can make the server send everything again.
      game.receive('b', { type: 'frame', frame: 'slate' });
      for (let later = photo; later < mine.length; later++) {
        assert.ok(!knows('a', theirs[later].text));
        assert.ok(!knows('b', mine[later].text));
      }
      pass(WITH_IDEAS_MS);
      assert.deepEqual(state().halves[photo], { photo, cues: { a: mine[photo].text, b: theirs[photo].text } });
    }
    assert.equal(last('a', 'booth')!.halves.length, mine.length); // Sent without anybody asking.
  }
});
test('photos that were stopped never give their secret cues away', () => {
  for (const how of ['stop', 'away'] as const) {
    const { game, tick, both, pass, state, here, last } = setUp();
    tick('halves');
    tick('mix', false);
    both();
    pass(START_DELAY_MS + WITH_IDEAS_MS);
    if (how === 'stop') game.receive('b', { type: 'stop', round: 1001 });
    else here(game, 'b', false);
    pass(60_000);
    assert.deepEqual([state().halves, last('a', 'booth')!.halves], [[], []]);
  }
});
test('cues stay readable after the photos, also when somebody drops out then', () => {
  const { game, tick, both, pass, state, here } = setUp();
  tick('halves');
  tick('mix', false);
  both();
  pass(60_000);
  here(game, 'b', false);
  assert.equal(state().halves.length, 6);
});
test('a drop just after the last photo keeps the ideas with the set', () => {
  const { game, tick, both, pass, state, here, last } = setUp();
  tick('halves');
  tick('mix', false);
  both();
  const { at, every, count } = last('a', 'start')!;
  pass(at - NOW + 5 * every + count * 1000 + 500);
  here(game, 'b', false);
  here(game, 'b', true);
  pass(60_000);
  assert.equal(state().halves.length, 6);
  for (const id of ['a', 'b']) game.receive(id, { type: 'retakeOne', round: 1001, index: 2 });
  assert.equal(last('a', 'start')!.ideas.length, 1);
});
test('both share the frame and a line of their own, and the last change wins', () => {
  const { game, last, state } = setUp();
  assert.deepEqual([state().frame, state().line, state().lineBy], ['white', '', null]);
  game.receive('a', { type: 'frame', frame: 'slate' });
  game.receive('b', { type: 'frame', frame: 'stone' });
  game.receive('b', { type: 'line', line: '  Same  time\nnext week ' });
  for (const id of ['a', 'b']) {
    const { frame, line, lineBy } = last(id, 'booth')!;
    assert.deepEqual([frame, line, lineBy], ['stone', 'Same time next week', 'b']);
  }
  game.receive('a', { type: 'line', line: '' });
  assert.deepEqual([state().line, state().lineBy], ['', 'a']);
});
test('a line may be 40 characters in any language, and nothing that upsets the strip', () => {
  const { game, state } = setUp();
  const say = (line: unknown) => {
    game.receive('a', { type: 'line', line });
    return state().line;
  };
  assert.equal(say('🍜'.repeat(40)), '🍜'.repeat(40));
  assert.equal(say('🍜'.repeat(41)), '🍜'.repeat(40));
  assert.equal(say('نفس الموعد الأسبوع القادم'), 'نفس الموعد الأسبوع القادم');
  assert.equal(say('👩‍👩‍👧 \u202Eback\u2066wards\uD800'), '👩‍👩‍👧 backwards');
  for (const junk of [null, 4, {}, ['x']]) assert.equal(say(junk), '👩‍👩‍👧 backwards');
  for (const frame of ['pink', '#fff', '__proto__', null, {}]) game.receive('a', { type: 'frame', frame });
  assert.equal(state().frame, 'white');
});
test('the photos can take turns between their two rooms', () => {
  const { game, state } = setUp();
  game.receive('b', { type: 'scene', change: { background: 'original', room: 'turns' } });
  assert.equal(state().scene.room, 'turns');
});

/** Two people who have just taken a whole set, and may ask to take one of its photos again. */
function withPhotos({
  random,
  prepare,
}: { random?: () => number; prepare?: (at: ReturnType<typeof setUp>) => void } = {}) {
  const at = setUp({ random });
  prepare?.(at);
  at.both();
  at.pass(60_000);
  const { game, state, sent } = at;
  const ask = (from: string, index: unknown, round: unknown = state().round) =>
    game.receive(from, { type: 'retakeOne', round, index });
  const no = (from: string, index: unknown = state().retake?.index, round: unknown = state().round) =>
    game.receive(from, { type: 'retakeNo', round, index });
  const done = (from: string, round: unknown = state().round) => game.receive(from, { type: 'retakeDone', round });
  const starts = () => sent.filter((m) => m.to === 'a' && m.type === 'start').length;
  return { ...at, ask, no, done, starts };
}

test('a clip is only filmed once it was chosen and both were ready with it showing', () => {
  const { game, last, ready, both, state, sent } = setUp();
  assert.equal(state().clip, false);
  ready('a');
  game.receive('b', { type: 'clip', on: true });
  for (const id of ['a', 'b']) assert.deepEqual([last(id, 'booth')!.clip, last(id, 'booth')!.ready], [true, []]);
  // Pressed just before the change arrived, or by a page that says nothing about it.
  const { choice, prompts, timer } = state();
  const late = { type: 'ready', ready: true, round: 1000, picked: choice.picked, prompts, timer };
  for (const clip of [false, undefined, null, 1, 'true']) game.receive('a', { ...late, clip });
  assert.deepEqual(state().ready, []);
  ready('a');
  assert.deepEqual(state().ready, ['a']);
  const before = sent.length;
  for (const on of [true, undefined, null, 0, 'false', {}]) game.receive('b', { type: 'clip', on });
  assert.deepEqual([state().clip, state().ready, sent.length], [true, ['a'], before]);
  game.receive('nobody', { type: 'clip', on: false });
  assert.equal(state().clip, true);
  both();
  for (const id of ['a', 'b']) assert.equal(last(id, 'start')!.clip, true);
});
test('a change to the clip counts for the next set, and one photo taken again is never filmed', () => {
  const { game, last, both, state, pass } = setUp();
  game.receive('a', { type: 'clip', on: true });
  both();
  pass(60_000);
  for (const id of ['a', 'b']) game.receive(id, { type: 'retakeOne', round: 1001, index: 2 });
  assert.deepEqual([last('a', 'start')!.only, last('a', 'start')!.clip, state().clip], [2, false, true]);
  for (const id of ['a', 'b']) game.receive(id, { type: 'retakeDone', round: 1002 });
  both();
  assert.deepEqual([last('a', 'start')!.only, last('a', 'start')!.clip], [null, true]);
  game.receive('b', { type: 'clip', on: false }); // While that one is being taken.
  assert.equal(last('a', 'start')!.clip, true);
  game.playerChanged('a', 'back');
  both();
  assert.equal(last('b', 'start')!.clip, false);
});
test('the timer sets the time between photos', () => {
  for (const [seconds, plain, withIdeas] of [
    [3, 4200, 5200],
    [5, 6200, 7200],
    [10, 11200, 12200],
  ] as const)
    for (const on of [true, false]) {
      const { game, last, both, state, pass } = setUp();
      game.receive('b', { type: 'timer', seconds });
      game.receive('a', { type: 'prompts', on });
      assert.equal(state().timer, seconds);
      both();
      const { count, every, only, at } = last('b', 'start')!;
      assert.deepEqual([count, every, only, at], [seconds, on ? withIdeas : plain, null, NOW + START_DELAY_MS]);
      pass(START_DELAY_MS);
    }
});
test('changing the timer clears who is ready, and nonsense changes nothing', () => {
  const { game, ready, state, last } = setUp();
  ready('a');
  for (const seconds of [3, 4, 0, -5, '5', null, [5], {}]) game.receive('b', { type: 'timer', seconds });
  assert.deepEqual([state().timer, state().ready], [3, ['a']]);
  game.receive('b', { type: 'timer', seconds: 5 });
  assert.deepEqual([state().timer, state().ready, last('a', 'booth')!.timer], [5, [], 5]);
  // Pressed just before the change arrived.
  const { choice, prompts, round } = state();
  game.receive('a', { type: 'ready', ready: true, round, picked: choice.picked, prompts, timer: 3, clip: false });
  assert.deepEqual(state().ready, []);
});
test('one retake needs both', () => {
  const { ask, starts, state, last } = withPhotos();
  ask('a', 2);
  ask('a', 2); // A double click.
  assert.deepEqual(
    [state().retake, last('b', 'booth')!.retake, starts()],
    [{ index: 2, by: 'a' }, { index: 2, by: 'a' }, 1],
  );
  ask('b', 3); // Pressed at the same time, for another one.
  assert.deepEqual([state().retake, starts()], [{ index: 2, by: 'a' }, 1]);
  ask('b', 2);
  assert.deepEqual([state().retake, starts()], [null, 2]);
});
test('either of them can say no', () => {
  for (const who of ['a', 'b']) {
    const { ask, no, state, starts } = withPhotos();
    ask('a', 2);
    no(who);
    assert.equal(state().retake, null);
    ask('b', 2);
    assert.deepEqual([state().retake, starts()], [{ index: 2, by: 'b' }, 1]);
  }
});
test('a late no doesn’t refuse a newer request', () => {
  const { ask, no, state } = withPhotos();
  ask('a', 2);
  no('a');
  ask('a', 4);
  for (const index of [2, null, '4']) no('b', index);
  assert.deepEqual(state().retake, { index: 4, by: 'a' });
});
test('start says which photo', () => {
  const { game, ask, last } = withPhotos();
  const before = last('a', 'start')!;
  game.receive('b', { type: 'timer', seconds: 10 });
  game.receive('b', { type: 'scene', change: { background: '#cdd3d5', place: { id: 'a', x: 0.1, y: 1, size: 1 } } });
  ask('a', 4);
  ask('b', 4);
  const { only, round, count, at, scene, strip, people, ideas, every } = last('a', 'start')!;
  assert.deepEqual([only, round, count, every], [4, 1002, 10, 12200]);
  assert.equal(at, NOW + 60_000 + START_DELAY_MS);
  // As it was then, whatever has been changed since.
  assert.deepEqual([scene, strip, people], [before.scene, before.strip, before.people]);
  assert.deepEqual(ideas, [before.ideas[4]]);
});
test('a retake without ideas has none, and each still gets their own half', () => {
  const plain = withPhotos({ prepare: ({ game }) => game.receive('a', { type: 'prompts', on: false }) });
  ['a', 'b'].forEach((id) => plain.ask(id, 0));
  assert.deepEqual([plain.last('a', 'start')!.ideas, plain.last('a', 'start')!.every], [[], EVERY_MS]);

  const { ask, last, state } = withPhotos({
    prepare({ tick }) {
      tick('halves');
      tick('mix', false);
    },
  });
  const { cues } = state().halves[1];
  ['a', 'b'].forEach((id) => ask(id, 1));
  for (const id of ['a', 'b']) assert.deepEqual(last(id, 'start')!.ideas, [{ text: cues[id], half: true }]);
  assert.equal(state().halves.length, 6);
});
test('picks stay', () => {
  const { game, ask, done, state, last } = withPhotos();
  const pick = (from: string, picks: number[]) =>
    game.receive(from, { type: 'picks', round: 1001, picks, layout: '1x4' });
  pick('a', [3, 1]);
  game.receive('a', { type: 'frame', frame: 'slate' });
  game.receive('b', { type: 'line', line: 'Us' });
  ask('a', 3);
  ask('b', 3);
  assert.deepEqual([state().set, state().round], [1001, 1002]);
  pick('b', [3, 1, 0]); // Sent just before the photo began.
  assert.deepEqual(last('b', 'picks')!.round, 1001);
  done('a');
  done('b');
  const { picked, frame, line, set } = state();
  assert.deepEqual([picked, frame, line, set], [{ picks: [3, 1, 0], layout: '1x4' }, 'slate', 'Us', 1001]);
});
test('the new photo counts only once both have it', () => {
  const { ask, done, state, last } = withPhotos();
  ask('a', 3);
  ask('b', 3);
  done('a');
  done('a');
  done('b', 1001);
  assert.equal(state().retaken, null);
  done('b');
  assert.deepEqual([state().retaken, last('a', 'booth')!.retaken, last('b', 'booth')!.retaken], [1002, 1002, 1002]);
});
test('a retake that is stopped, or that somebody drops out of, leaves the old photo', () => {
  const ways: ((at: ReturnType<typeof withPhotos>) => void)[] = [
    ({ game }) => game.receive('b', { type: 'stop', round: 1002 }),
    ({ game, here }) => here(game, 'b', false),
    ({ game }) => game.playerChanged('b', 'back'), // In a second tab, or before the server noticed.
    ({ game }) => game.playerChanged('b', 'left'),
    ({ pass }) => pass(60_000), // One device never answers.
  ];
  for (const stop of ways) {
    const at = withPhotos();
    ['a', 'b'].forEach((id) => at.ask(id, 3));
    at.done('a');
    stop(at);
    assert.deepEqual(at.last('a', 'stop'), { to: 'a', type: 'stop', round: 1002 });
    at.done('b'); // Too late.
    assert.equal(at.state().retaken, null);
  }
});
test('once both have the new photo, dropping out doesn’t undo it', () => {
  const { game, sent, ask, done, here, state, pass } = withPhotos();
  ['a', 'b'].forEach((id) => ask(id, 3));
  ['a', 'b'].forEach((id) => done(id));
  here(game, 'b', false);
  here(game, 'b', true);
  pass(60_000);
  assert.equal(
    sent.some((m) => m.type === 'stop'),
    false,
  );
  assert.equal(state().retaken, 1002);
  // And another can follow.
  ['a', 'b'].forEach((id) => ask(id, 0));
  assert.equal(state().round, 1003);
});
test('a late no or a bad index is ignored', () => {
  const { ask, no, state, starts, sent } = withPhotos();
  const before = sent.length;
  for (const index of [-1, 6, 1.5, '2', null, undefined, NaN, [1], {}]) ask('a', index);
  for (const round of [1000, 1002, '1001', null]) ask('a', 2, round);
  no('a');
  assert.deepEqual([state().retake, sent.length], [null, before]);
  ask('a', 2);
  ask('b', 2);
  no('b', 1001);
  assert.deepEqual([starts(), sent.some((m) => m.type === 'stop')], [2, false]);
  no('b'); // This one is under way, so there is nothing left to say no to.
  ask('a', 2);
  assert.deepEqual([state().retake, sent.some((m) => m.type === 'stop')], [null, false]);
});
test('only a whole set can have one taken again', () => {
  const { game, both, state, pass } = setUp();
  const press = () => game.receive('a', { type: 'retakeOne', round: state().round, index: 0 });
  press();
  assert.equal(state().retake, null);
  both();
  pass(START_DELAY_MS + 10_000);
  press(); // While the rest are being taken.
  assert.equal(state().retake, null);
  game.receive('b', { type: 'stop', round: 1001 });
  pass(60_000);
  press();
  assert.equal(state().retake, null);
});
test('a pending retake survives a reload', () => {
  const { game, ask, no, here, state, starts } = withPhotos();
  ask('a', 2);
  here(game, 'b', false);
  assert.deepEqual(state('b').retake, { index: 2, by: 'a' });
  // Nothing moves on while somebody is away.
  ask('b', 2);
  no('b');
  assert.deepEqual([state('b').retake, starts()], [{ index: 2, by: 'a' }, 1]);
  here(game, 'b', true);
  assert.deepEqual(state('b').retake, { index: 2, by: 'a' });
  ask('b', 2);
  assert.equal(starts(), 2);
});
test('taking them all again forgets a pending retake', () => {
  const { ask, both, state } = withPhotos();
  ask('a', 2);
  both();
  assert.deepEqual([state().retake, state().set], [null, 1002]);
});
test('both share the filter, and nonsense changes nothing', () => {
  const { game, last, state } = setUp();
  assert.equal(state().filter, 'none');
  for (const filter of ['mono', 'warm', 'vintage', 'pastel', 'none']) {
    game.receive('b', { type: 'filter', filter });
    assert.deepEqual([last('a', 'booth')!.filter, last('b', 'booth')!.filter], [filter, filter]);
  }
  game.receive('a', { type: 'filter', filter: 'mono' });
  for (const filter of ['sepia', '', null, 1, ['warm'], '__proto__', {}]) game.receive('a', { type: 'filter', filter });
  assert.equal(state().filter, 'mono');
});

const LINE = { tool: 'brush', color: '#c8372d', width: 20, alpha: 100, points: [10, 20] };
/** After a whole set, for drawing on its strip of four. */
function withStrip() {
  const at = withPhotos();
  const mark = (from: string, type: string, more: object = {}) =>
    at.game.receive(from, { type, round: at.state().set, layout: '1x4', ...(type === 'stroke' && LINE), ...more });
  const layout = (id: string, from = 'a') =>
    at.game.receive(from, { type: 'picks', round: at.state().set, picks: [0], layout: id });
  /** How many marks each of them has. */
  const counts = () => ['a', 'b'].map((id) => at.state().doodles[id].strokes.length);
  return { ...at, mark, layout, counts };
}

test('each person’s marks are their own', () => {
  const { mark, state, counts, last } = withStrip();
  mark('a', 'stroke');
  mark('b', 'stroke', { color: '#1c1e20' });
  mark('a', 'more', { points: [30, 40] });
  const { to: _, ...told } = last('b', 'more')!;
  assert.deepEqual(told, { type: 'more', points: [30, 40], by: 'a', round: 1001, layout: '1x4' });
  assert.equal(last('a', 'more'), undefined);
  assert.deepEqual(state().doodles.a.strokes, [{ ...LINE, points: [10, 20, 30, 40] }]);
  mark('b', 'undo');
  mark('b', 'undo');
  assert.deepEqual(counts(), [1, 0]);
  mark('b', 'redo');
  mark('a', 'clear');
  assert.deepEqual([counts(), state().doodles.a.strokes[1].tool], [[2, 1], 'clear']);
  // The same for both of them, also after a reload.
  assert.deepEqual(state('a').doodles, state('b').doodles);
});
test('marks from an earlier round are ignored', () => {
  const { mark, both, counts, state } = withStrip();
  mark('a', 'stroke');
  both(); // A new set.
  assert.deepEqual(counts(), [0, 0]);
  for (const round of [1000, 1001, '1002', null]) mark('a', 'stroke', { round });
  assert.deepEqual(counts(), [0, 0]);
  mark('a', 'stroke');
  assert.deepEqual([counts(), state().set], [[1, 0], 1002]);
});
test('a doodle outside the page is refused', () => {
  const { mark, counts, layout } = withStrip();
  for (const points of [[1001, 5], [5, 3888], [-1, 5], [5, 5.5], [5], []]) mark('a', 'stroke', { points });
  for (const tool of ['fill', 'line', 'box', 'clear', null])
    mark('a', 'stroke', { tool, points: tool === 'line' ? [1, 1, 2, 2] : [1, 1] });
  assert.deepEqual(counts(), [0, 0]);
  mark('a', 'stroke', { points: [1000, 3887] });
  assert.deepEqual(counts(), [1, 0]);
  layout('3x1');
  mark('a', 'stroke', { layout: '3x1', points: [5, 435] });
  assert.deepEqual(counts(), [0, 0]);
  mark('a', 'stroke', { layout: '3x1', points: [5, 434] });
  assert.deepEqual(counts(), [1, 0]);
});
test('marks stay with other photos or a retake, and go with another layout', () => {
  const { game, mark, layout, counts, ask, done, state, last } = withStrip();
  mark('a', 'stroke');
  mark('b', 'stroke');
  game.receive('b', { type: 'picks', round: 1001, picks: [5, 1], layout: '1x4' });
  ['a', 'b'].forEach((id) => ask(id, 1));
  mark('a', 'stroke');
  ['a', 'b'].forEach((id) => done(id));
  assert.deepEqual([counts(), state().set, state().sheet], [[2, 1], 1001, '1x4']);
  layout('2x2', 'b');
  assert.deepEqual([counts(), last('a', 'booth')!.sheet], [[0, 0], '2x2']);
  mark('a', 'stroke'); // Drawn just before the change arrived.
  assert.deepEqual(counts(), [0, 0]);
});
test('the page over a strip is as large as the website thinks', () => {
  // The same numbers as in stripPicture.test.ts.
  const heights = { '1x1': 1120, '1x2': 2062, '1x3': 2974, '1x4': 3887, '2x1': 616, '2x2': 1090, '2x3': 1564 };
  for (const [layout, height] of Object.entries({ ...heights, '3x1': 434, '3x2': 753, '3x3': 1072 }))
    assert.deepEqual(pageFor(layout), { width: 1000, height });
});
test('nobody draws before there are photos', () => {
  const { game, state } = setUp();
  game.receive('a', { type: 'stroke', round: 1000, layout: '1x4', ...LINE });
  assert.deepEqual(state().doodles, {});
});
