import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import type { Player } from '../game.js';
import { EVERY_MS, Photobooth, START_DELAY_MS, WITH_IDEAS_MS } from './photobooth.js';
import { HALVES } from './packs/halves.js';

const NOW = 5000;
/** Two people at a table that records what each of them is sent. */
function setUp({ visit = 1, random }: { visit?: number; random?: () => number } = {}) {
  let players: Player[] | null = null;
  const fake = fakeTable({ visit, random });
  const table = { ...fake.table, players: () => players ?? fake.table.players() };
  fake.pass(NOW);
  const game = new Photobooth(table);
  const state = (id = 'a') => game.stateFor(id) as Record<string, any>;
  const ready = (id: string, round = visit * 1000) => {
    const { choice, prompts } = state(id);
    game.receive(id, { type: 'ready', ready: true, round, picked: choice.picked, prompts });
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
  game.receive('a', { type: 'ready', ready: true, round: 1000, picked, prompts: true });
  assert.deepEqual(state().ready, []);
  ready('a');
  game.receive('b', { type: 'prompts', on: false });
  assert.deepEqual(state().ready, []);
  game.receive('a', { type: 'ready', ready: true, round: 1000, picked: state().choice.picked, prompts: true });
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
