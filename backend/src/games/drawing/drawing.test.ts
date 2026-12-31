import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { checkPacks } from '../packs/checkPacks.js';
import { CASUAL, SPEED } from '../turns/turns.js';
import { Album, MOST_KEPT } from './album.js';
import { BOTH_ROUNDS, BOTH_STEPS } from './both.js';
import { DrawAndGuess } from './drawing.js';
import { FINISH_ROUNDS, FINISH_STEPS } from './finish.js';
import { PACKS } from './packs/index.js';
import { costOf, LINE_COST, MOST_POINTS, shown } from './page.js';

const BLACK = { tool: 'brush', color: '#1c1e20', width: 10, alpha: 100 };

function setUp(way = 'speed') {
  const table = fakeTable();
  const game = new DrawAndGuess(table.table);
  const state = (id = 'a') => game.stateFor(id) as any;
  const begin = (which = way) => game.receive('a', { type: 'begin', way: which, picked: state().choice.picked });
  const send = (id: string, message: object) => game.receive(id, { turn: state().turn, ...message });
  const line = (id: string, points: unknown, more = {}) => send(id, { type: 'stroke', ...BLACK, points, ...more });
  const both = () => {
    const { turn } = state();
    for (const id of ['a', 'b']) game.receive(id, { type: 'done', turn });
  };
  begin();
  return { ...table, game, state, begin, send, line, both };
}
function taking() {
  const all = setUp();
  const { state, send, line } = all;
  send(state().performer, { type: 'start' });
  const artist = state().performer as string;
  return {
    ...all,
    artist,
    guesser: artist === 'a' ? 'b' : 'a',
    draw: send,
    stroke: (points: unknown, more = {}) => line(artist, points, more),
  };
}
const dot = (...points: number[]) => ({ ...BLACK, points });

test('every pack is ready to play', () => {
  checkPacks(PACKS, { least: 24, longest: 48, texts: (item) => [item] });
  assert.deepEqual(
    PACKS.filter((p) => p.kind === 'personal').map((p) => p.id),
    ['us'],
  );
});

test('lines appear for the other person as they are drawn', () => {
  const { last, state, artist, guesser, draw, stroke } = taking();
  stroke([10, 20]);
  draw(artist, { type: 'more', points: [30, 40, 50, 60] });
  assert.deepEqual(last(guesser, 'more')!.points, [30, 40, 50, 60]);
  assert.deepEqual(state(guesser).strokes, [dot(10, 20, 30, 40, 50, 60)]);
});
test('only the person drawing can draw, and only sensible lines count', () => {
  const { state, guesser, draw, stroke } = taking();
  draw(guesser, { type: 'stroke', ...BLACK, points: [1, 1] });
  for (const points of [[], [1], [1, 'x'], [-1, 5], [1, 5000], [0.5, 1], 'no', null]) stroke(points);
  assert.deepEqual(state().strokes, []);
});
test('a bad tool, colour, width, alpha or point count is ignored', () => {
  const { state, artist, draw, stroke } = taking();
  const two = [1, 1, 2, 2];
  for (const tool of ['pen', 'clear', 'constructor', 0, null, undefined]) stroke([1, 1], { tool });
  for (const color of ['#FFFFFF', '#fff', 'red', '#1c1e20ff', '#1c1e20\n', 0, null, ['#1c1e20']])
    stroke([1, 1], { color });
  for (const width of [3, 121, 10.5, '10', null]) stroke([1, 1], { width });
  for (const alpha of [9, 101, 50.5, '50', null]) stroke([1, 1], { alpha });
  stroke(two, { tool: 'fill' });
  for (const tool of ['line', 'box', 'oval', 'solidBox', 'solidOval'])
    for (const points of [
      [1, 1],
      [...two, 3, 3],
    ])
      stroke(points, { tool });
  assert.deepEqual(state().strokes, []);
  const fine = [
    { ...BLACK, tool: 'eraser', width: 120, points: [1, 1, 2, 2, 3, 3] },
    { ...BLACK, tool: 'brush', width: 4, alpha: 10, points: [1, 1] },
    ...['line', 'box', 'oval', 'solidBox', 'solidOval'].map((tool) => ({ ...BLACK, tool, points: two })),
    { ...BLACK, tool: 'fill', points: [1600, 1000] },
  ];
  for (const { points, ...more } of fine) stroke(points, more);
  // Only a brush or an eraser goes on.
  draw(artist, { type: 'more', points: [5, 5] });
  assert.deepEqual(state().strokes, fine);
});
test('undo takes back one line, and clear takes them all', () => {
  const { last, state, artist, guesser, draw, stroke } = taking();
  stroke([1, 1]);
  stroke([2, 2]);
  stroke([3, 3]);
  draw(artist, { type: 'undo' });
  assert.deepEqual(state().strokes, [dot(1, 1), dot(2, 2)]);
  assert.ok(last(guesser, 'undo'));
  draw(artist, { type: 'clear' });
  assert.deepEqual(shown(state().strokes), []);
  assert.ok(last(guesser, 'clear'));
  draw(artist, { type: 'more', points: [4, 4] });
  assert.deepEqual(shown(state().strokes), []);
});
test('undo brings back a cleared page', () => {
  const { state, artist, draw, stroke } = taking();
  draw(artist, { type: 'clear' }); // Nothing to clear.
  assert.deepEqual(state().strokes, []);
  stroke([1, 1]);
  stroke([2, 2]);
  draw(artist, { type: 'clear' });
  draw(artist, { type: 'clear' });
  draw(artist, { type: 'undo' });
  assert.deepEqual(state().strokes, [dot(1, 1), dot(2, 2)]);
});
test('redo puts back what undo took, until something new is drawn', () => {
  const { last, state, artist, guesser, draw, stroke } = taking();
  stroke([1, 1]);
  stroke([2, 2]);
  draw(artist, { type: 'clear' });
  for (let i = 0; i < 5; i++) draw(artist, { type: 'undo' });
  assert.deepEqual(state().strokes, []);
  draw(artist, { type: 'redo' });
  draw(artist, { type: 'redo' });
  assert.ok(last(guesser, 'redo'));
  assert.deepEqual(state().strokes, [dot(1, 1), dot(2, 2)]);
  draw(artist, { type: 'redo' });
  assert.deepEqual(shown(state().strokes), []);
  draw(artist, { type: 'undo' });
  draw(artist, { type: 'undo' });
  stroke([3, 3]);
  draw(artist, { type: 'redo' });
  assert.deepEqual(state().strokes, [dot(1, 1), dot(3, 3)]);
  draw(artist, { type: 'undo' });
  draw(artist, { type: 'clear' });
  assert.deepEqual(state().undone, []);
});
test('a line can’t go on after an undo, so what comes back always fits', () => {
  const { sent, state, artist, draw, stroke } = taking();
  const long = Array(400).fill(1);
  stroke([1, 1]);
  stroke([2, 2]);
  for (let i = 0; i < 30; i++) draw(artist, { type: 'more', points: long });
  const { strokes } = state();
  draw(artist, { type: 'undo' });
  sent.length = 0;
  for (let i = 0; i < 30; i++) draw(artist, { type: 'more', points: long });
  assert.deepEqual([sent.length, state().strokes], [0, [dot(1, 1)]]);
  draw(artist, { type: 'redo' });
  assert.deepEqual(state().strokes, strokes);
  draw(artist, { type: 'undo' });
  stroke([3, 3]);
  draw(artist, { type: 'more', points: [4, 4] });
  assert.deepEqual(state().strokes, [dot(1, 1), dot(3, 3, 4, 4)]);
});
test('a second clear forgets the page before the first', () => {
  const { state, artist, draw, stroke } = taking();
  stroke([1, 1]);
  draw(artist, { type: 'clear' });
  stroke([2, 2]);
  draw(artist, { type: 'clear' });
  for (let i = 0; i < 4; i++) draw(artist, { type: 'undo' });
  assert.deepEqual(state().strokes, []);
  for (let i = 0; i < 4; i++) draw(artist, { type: 'redo' });
  draw(artist, { type: 'undo' });
  assert.deepEqual(state().strokes, [dot(2, 2)]);
});
test('redo survives a reload', () => {
  const { state, artist, guesser, draw, stroke } = taking();
  stroke([1, 1]);
  stroke([2, 2]);
  draw(artist, { type: 'undo' });
  for (const id of [artist, guesser])
    assert.deepEqual([state(id).strokes, state(id).undone], [[dot(1, 1)], [dot(2, 2)]]);
  const alone = setUp('both');
  alone.both();
  alone.line('a', [1, 1]);
  alone.send('a', { type: 'undo' });
  assert.deepEqual([alone.state('a').undone, alone.state('b').undone], [[dot(1, 1)], []]);
});
test('a drawing can only get so big, and undoing makes room again', () => {
  const { state, artist, draw, stroke } = taking();
  stroke([1, 1]);
  const lots = Array(400).fill(1);
  for (let i = 0; i < MOST_POINTS / 200 + 5; i++) draw(artist, { type: 'more', points: lots });
  assert.ok(costOf(state().strokes) <= MOST_POINTS);
  for (let i = 0; i < 200; i++) stroke([1, 1]);
  assert.ok(costOf(state().strokes) <= MOST_POINTS);
});
test('a full page can be cleared and drawn on', () => {
  const { state, artist, draw, stroke } = taking();
  const most = Math.floor(MOST_POINTS / (1 + LINE_COST));
  for (let i = 0; i < most + 9; i++) stroke([1, 1]);
  assert.equal(state().strokes.length, most);
  draw(artist, { type: 'clear' });
  for (let i = 0; i < most + 9; i++) stroke([2, 2]);
  assert.deepEqual(shown(state().strokes), Array(most).fill(dot(2, 2)));
});
test('the 81st fill is refused', () => {
  const { state, stroke } = taking();
  for (let i = 0; i < 81; i++) stroke([i, i], { tool: 'fill' });
  assert.equal(state().strokes.length, 80);
  stroke([1, 1]);
  assert.equal(state().strokes.length, 80);
});
test('finished drawings leave out what was cleared', () => {
  const { state, artist, draw, stroke, pass } = taking();
  stroke([1, 1]);
  draw(artist, { type: 'clear' });
  stroke([2, 2]);
  draw(artist, { type: 'got' });
  pass(SPEED.ms);
  assert.deepEqual(state().drawings[0].strokes, [dot(2, 2)]);
});
test('a new prompt starts on an empty page, and every finished drawing can be looked back at', () => {
  const { state, artist, guesser, draw, stroke, pass } = taking();
  stroke([1, 1]);
  draw(artist, { type: 'swap' });
  assert.deepEqual(state().strokes, []);
  const { prompt } = state(artist);
  stroke([2, 2]);
  draw(artist, { type: 'got' });
  assert.deepEqual([state().strokes, state().drawings], [[], undefined]);
  draw(artist, { type: 'stroke', ...BLACK, points: [9, 9] }); // It's the other person's turn now.
  pass(SPEED.ms);
  const [first, second] = state().drawings;
  assert.deepEqual(first, { prompt, by: artist, got: true, strokes: [dot(2, 2)] });
  assert.deepEqual([second.by, second.got, second.strokes], [guesser, false, []]);
  assert.equal(state().fresh, 2);
});
test('drawings from before are kept when they play again, in any way', () => {
  const { state, artist, draw, stroke, pass, game, begin, both, line } = taking();
  stroke([1, 1]);
  draw(artist, { type: 'got' });
  pass(SPEED.ms);
  game.receive('b', { type: 'again' });
  assert.equal(state().phase, 'choose');
  begin('both');
  for (let i = 0; i < BOTH_ROUNDS; i++) {
    both();
    line('b', [3, 3]);
    both();
  }
  both();
  assert.equal(state().phase, 'over');
  assert.equal(state().fresh, BOTH_ROUNDS * 2);
  assert.equal(state().drawings.length, 2 + BOTH_ROUNDS * 2);
  game.receive('a', { type: 'again' });
  game.receive('b', { type: 'again' });
  assert.equal(state().phase, 'choose');
});

for (const kind of ['long lines', 'dots'])
  test(`a whole evening of full pages stays small enough to send: ${kind}`, () => {
    const { state, game, pass, begin, send, line } = setUp();
    const far = Array.from({ length: 200 }, () => [1600, 1000]).flat();
    let drawn = 0;
    for (let evening = 0; evening < 3; evening++) {
      if (evening) begin();
      for (let i = 0; i < 25; i++) {
        if (state().phase === 'ready') send(state().performer, { type: 'start' });
        const artist = state().performer;
        if (kind === 'dots')
          for (let j = 0; j < MOST_POINTS / 5; j++) line(artist, [1600, 1000], { tool: 'eraser', width: 120 });
        else for (let j = 0; j < MOST_POINTS / 200; j++) line(artist, far, { tool: 'eraser', width: 120 });
        send(artist, { type: 'got' });
        drawn++;
      }
      pass(SPEED.ms);
      const size = JSON.stringify(state()).length;
      assert.ok(size < 600_000, `${size} characters`);
      game.receive('a', { type: 'again' });
      drawn++;
    }
    begin();
    send(state().performer, { type: 'start' });
    pass(SPEED.ms);
    const { drawings } = state();
    assert.equal(drawings.length, drawn + 1);
    // Thinner, but none of them lost.
    assert.equal(drawings.filter((d: any) => d.strokes.length).length, 75);
  });
test('only brush and eraser lines get thinner in the album', () => {
  const album = new Album();
  const shape = { ...BLACK, tool: 'box' as const, points: [1, 1, 9, 9] },
    long = { ...BLACK, tool: 'brush' as const, points: Array(MOST_KEPT * 2 + 200).fill(1) };
  album.add({ prompt: null, by: 'a', strokes: [shape, long, { ...shape, tool: 'fill', points: [5, 5] }] });
  const [first, second, third] = album.all[0]!.strokes;
  assert.deepEqual([first!.points, third!.points], [shape.points, [5, 5]]);
  assert.ok(second!.points.length < long.points.length);
});

test('both at once: the same prompt for both, and nothing about the other’s drawing before the end', () => {
  const { state, sent, line, both, send, pass, last } = setUp('both');
  assert.deepEqual([state().phase, state().prompt], ['ready', undefined]);
  send('a', { type: 'done' });
  assert.deepEqual([state('b').phase, state('b').pressed], ['ready', ['a']]);
  send('b', { type: 'done' });
  assert.equal(state('a').phase, 'draw');
  assert.ok(state('a').prompt);
  assert.equal(state('a').prompt, state('b').prompt);
  sent.length = 0;
  line('a', [111, 222]);
  assert.equal(sent.length, 0);
  send('a', { type: 'done' });
  line('a', [7, 7]); // Done means done.
  assert.deepEqual([state('a').strokes, state('b').strokes], [[dot(111, 222)], []]);
  assert.doesNotMatch(JSON.stringify(sent.filter((m) => m.to === 'b')), /111/);
  const { prompt } = state();
  line('b', [5, 5]);
  pass(BOTH_STEPS[0]!.ms);
  assert.equal(last('b', 'state')!.phase, 'show');
  assert.deepEqual(state().drawings, [
    { prompt, by: 'a', strokes: [dot(111, 222)] },
    { prompt, by: 'b', strokes: [dot(5, 5)] },
  ]);
  both();
  assert.deepEqual([state().phase, state().round, state().strokes], ['draw', 2, []]);
});
test('both at once: late presses and one person alone can’t skip anything', () => {
  const { state, send, both, game, begin } = setUp('both');
  send('a', { type: 'done' });
  send('a', { type: 'done' });
  assert.equal(state().phase, 'ready');
  send('b', { type: 'done' });
  const { turn } = state();
  both();
  assert.equal(state().phase, 'show');
  game.receive('a', { type: 'done', turn });
  game.receive('b', { type: 'done', turn });
  begin('casual');
  game.receive('a', { type: 'again' });
  game.receive('a', { type: 'encore' });
  assert.deepEqual([state().phase, state().way], ['show', 'both']);
});
test('both at once: the clock waits while somebody is away, and lines on their way still count', () => {
  const { state, here, game, pass, line, both, send } = setUp('both');
  both();
  pass(30_000);
  here(game, 'b', false);
  line('b', [4, 4]);
  send('a', { type: 'done' });
  pass(200_000);
  assert.deepEqual([state().phase, state().left, state().endsAt, state().pressed], ['draw', 60_000, null, []]);
  here(game, 'b', true);
  assert.deepEqual(state('b').strokes, [dot(4, 4)]);
  pass(60_000);
  assert.equal(state().phase, 'show');
});
test('they can play two more, with new prompts each time', () => {
  const { state, both, send } = setUp('both');
  const prompts = new Set<string>();
  const play = () => {
    for (let i = 0; i < 30 && state().phase !== 'over'; i++) {
      if (state().phase === 'draw') prompts.add(state().prompt);
      both();
    }
  };
  play();
  assert.equal(prompts.size, BOTH_ROUNDS);
  send('b', { type: 'encore' });
  send('a', { type: 'encore' });
  play();
  assert.equal(prompts.size, BOTH_ROUNDS + 2);
});

test('finish mine: they swap squiggles, and both drawings show who did what', () => {
  const { state, line, both, pass } = setUp('finish');
  both();
  assert.equal(state().phase, 'squiggle');
  line('a', [1, 1]);
  line('b', [2, 2]);
  assert.deepEqual([state('a').given, state('a').strokes], [undefined, [dot(1, 1)]]);
  assert.doesNotMatch(JSON.stringify(state('a')), /\[2,2\]/);
  pass(FINISH_STEPS[0]!.ms);
  assert.equal(state().phase, 'draw');
  assert.deepEqual([state('a').given, state('a').strokes], [[dot(2, 2)], []]);
  assert.deepEqual(state('b').given, [dot(1, 1)]);
  line('a', [3, 3]);
  assert.doesNotMatch(JSON.stringify(state('b')), /\[3,3\]/);
  both();
  assert.deepEqual(state().drawings, [
    { prompt: null, by: 'a', strokes: [dot(3, 3)], from: { by: 'b', strokes: [dot(2, 2)] } },
    { prompt: null, by: 'b', strokes: [], from: { by: 'a', strokes: [dot(1, 1)] } },
  ]);
  for (let i = 1; i < FINISH_ROUNDS; i++) for (let j = 0; j < 3; j++) both();
  both();
  assert.deepEqual([state().phase, state().fresh], ['over', FINISH_ROUNDS * 2]);
});
test('the squiggle is always one black line', () => {
  const { state, line, both } = setUp('finish');
  both();
  line('a', [1, 1, 2, 2], { tool: 'solidBox', color: '#c8372d', width: 120, alpha: 20 });
  line('a', [3, 3], { tool: 'fill', color: 'red', width: null, alpha: undefined });
  assert.deepEqual(state('a').strokes, [dot(1, 1, 2, 2), dot(3, 3)]);
  both();
  assert.deepEqual(state('b').given, [dot(1, 1, 2, 2), dot(3, 3)]);
  line('a', [1, 1], { color: '#c8372d' });
  assert.equal(state('a').strokes[0].color, '#c8372d');
});
test('a cleared squiggle isn’t handed over', () => {
  const { state, line, both, send } = setUp('finish');
  both();
  line('a', [1, 1]);
  send('a', { type: 'clear' });
  line('a', [2, 2]);
  both();
  assert.deepEqual(state('b').given, [dot(2, 2)]);
});

test('a way that isn’t chosen from the pack screen doesn’t start', () => {
  const { game, state } = setUp('casual');
  assert.equal(state().phase, 'ready');
  game.receive('a', { type: 'begin', way: 'both', picked: state().choice.picked });
  assert.equal(state().way, 'casual');
  assert.equal(state().total, CASUAL.prompts);
  const other = new DrawAndGuess(fakeTable().table);
  other.receive('a', { type: 'begin', way: 'both', picked: 'us' });
  assert.equal((other.stateFor('a') as any).phase, 'choose');
});
test('the album agrees', () => {
  const { state, artist, draw, stroke, pass } = taking();
  stroke([1, 1]);
  draw(artist, { type: 'got' });
  draw(artist, { type: 'oops' });
  pass(SPEED.ms);
  assert.deepEqual([state().score, state().drawings[0].got, state().drawings[1].got], [0, false, false]);
});
test('a got can be taken back from the gallery', () => {
  const { state, send } = setUp('casual');
  while (state().phase !== 'over') {
    const id = state().performer;
    send(id, { type: 'start', pick: 0 });
    send(id, { type: 'got' });
  }
  const { performer } = state().last;
  assert.equal(state(performer).canOops, true);
  send(performer, { type: 'oops' });
  assert.deepEqual([state().score, state().drawings.at(-1).got, state().drawings.at(-2).got], [7, false, true]);
});
test('after the time runs out, the album takes back the drawing that was got', () => {
  const { state, artist, draw, pass } = taking();
  draw(artist, { type: 'got' });
  pass(SPEED.ms);
  draw(artist, { type: 'oops' });
  assert.deepEqual([state().score, state().drawings[0].got, state().drawings[1].got], [0, false, false]);
});
