import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { BOARDS, FourInARow, winningLine } from './four.js';

const COLUMNS = 7;

function setUp({ begun = true } = {}) {
  const table = fakeTable();
  const game = new FourInARow(table.table);
  if (begun) game.receive('a', { type: 'begin', board: 0 });
  const state = () => game.stateFor('a') as any;
  const drop = (id: string, column: unknown) => game.receive(id, { type: 'drop', column, move: state().moves });
  /** Both take turns, starting with whoever's turn it is. */
  const play = (...columns: number[]) => columns.forEach((c) => drop(state().turn, c));
  const view = (id: string) => game.stateFor(id) as any;
  const ask = (id: string) => game.receive(id, { type: 'askBack', move: state().moves });
  const answer = (id: string, yes: unknown, move = state().moves) =>
    game.receive(id, { type: 'answerBack', yes, move });
  const size = (id: string, board: unknown) => game.receive(id, { type: 'size', board });
  const begin = (id: string, board: unknown) => game.receive(id, { type: 'begin', board });
  const change = (id: string, move = state().moves) => game.receive(id, { type: 'change', move });
  return { ...table, game, state, drop, play, view, ask, answer, size, begin, change };
}

test('pieces fall to the lowest free place, and turns alternate', () => {
  const { state, drop } = setUp();
  assert.equal(state().turn, 'a');
  drop('b', 3); // Not their turn.
  assert.equal(state().moves, 0);
  drop('a', 3);
  drop('b', 3);
  assert.deepEqual([state().board[5 * COLUMNS + 3], state().board[4 * COLUMNS + 3], state().last], ['a', 'b', 31]);
});
test('only legal moves count, and a double click is one move', () => {
  const { game, state, drop, play } = setUp();
  for (const column of [-1, 7, 1.5, '3', null]) drop('a', column);
  assert.equal(state().moves, 0);
  play(0, 0, 0, 0, 0, 0);
  drop('a', 0); // Full.
  assert.equal(state().moves, 6);
  game.receive('a', { type: 'drop', column: 1, move: 6 });
  game.receive('b', { type: 'drop', column: 1, move: 6 });
  assert.equal(state().moves, 7);
});
test('four in a line wins in every direction', () => {
  const line = (cells: number[]) => {
    const board = Array<string | null>(42).fill(null);
    cells.forEach((c) => (board[c] = 'a'));
    return winningLine(board, cells[0]!, 7, 6);
  };
  for (const cells of [
    [35, 36, 37, 38],
    [3, 10, 17, 24],
    [0, 8, 16, 24],
    [6, 12, 18, 24],
  ])
    // prettier-ignore
    assert.deepEqual(line(cells)?.sort((x, y) => x - y), cells);
  assert.equal(line([35, 36, 37]), null);
  assert.equal(line([5, 6, 7, 8]), null); // Doesn't go round the edge.
});
test('the winner is shown, nothing more can be played, and the loser starts again', () => {
  const { game, state, drop, play } = setUp();
  play(0, 1, 0, 1, 0, 1, 0);
  assert.equal(state().winner, 'a');
  assert.equal(state().line.length, 4);
  drop('b', 5);
  assert.equal(state().moves, 7);
  game.receive('a', { type: 'again' });
  assert.deepEqual([state().moves, state().winner, state().turn], [0, null, 'b']);
  game.receive('a', { type: 'again' }); // Not in the middle of a game.
  play(2);
  game.receive('a', { type: 'again' });
  assert.equal(state().moves, 1);
});
test('a full board without a line is a draw', () => {
  const { state, play } = setUp();
  play(0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5);
  play(6, 6, 6, 6, 6, 6);
  assert.deepEqual([state().moves, state().winner, state().full], [42, null, true]);
});
test('nobody moves while the other is away', () => {
  const { game, here, state, drop } = setUp();
  here(game, 'b', false);
  drop('a', 3);
  assert.equal(state().moves, 0);
  here(game, 'b', true);
  drop('a', 3);
  assert.equal(state().moves, 1);
});
test('every board can be won in each direction', () => {
  assert.deepEqual(BOARDS, [[7, 6], [8, 7], [9, 7]]); // prettier-ignore
  for (const [columns, rows] of BOARDS) {
    const win = (from: number, step: number) => {
      const board = Array<string | null>(columns * rows).fill(null);
      const cells = [0, 1, 2, 3].map((i) => from + i * step);
      cells.forEach((c) => (board[c] = 'a'));
      return assert.deepEqual(
        winningLine(board, cells[3]!, columns, rows)?.sort((x, y) => x - y),
        cells,
      );
    };
    const end = columns * rows - 1;
    win(end - 3, 1); // Along the bottom, up to the right edge.
    win(end - 3 * columns, columns); // Down the right edge.
    win(end - 3 * (columns + 1), columns + 1);
    win(end - columns + 1 - 3 * (columns - 1), columns - 1);
    const board = Array<string | null>(columns * rows).fill(null);
    [columns - 2, columns - 1, columns, columns + 1].forEach((c) => (board[c] = 'a'));
    assert.equal(winningLine(board, columns, columns, rows), null); // Doesn't go round the edge.
  }
});
test('they pick a board first, and nobody drops until one of them starts', () => {
  const { state, size, begin, drop } = setUp({ begun: false });
  drop('a', 3);
  assert.deepEqual([state().phase, state().moves, state().size], ['choose', 0, 0]);
  for (const board of [-1, 3, 1.5, '1', null]) size('a', board);
  assert.equal(state().columns, 7);
  size('b', 2);
  assert.deepEqual([state().columns, state().rows, state().board.length, state().size], [9, 7, 63, 2]);
  begin('a', 0); // Not the one that’s picked now.
  assert.equal(state().phase, 'choose');
  begin('a', 2);
  assert.equal(state().phase, 'play');
  size('a', 0);
  drop('a', 8);
  assert.deepEqual([state().last, state().columns], [62, 9]);
});
test('they can change the board before the first move or after the end, and it keeps', () => {
  const { game, state, play, size, begin, change } = setUp();
  change('b');
  assert.equal(state().phase, 'choose');
  size('b', 1);
  begin('b', 1);
  play(0, 1, 0, 1, 0, 1, 0);
  assert.equal(state().winner, 'a');
  game.receive('a', { type: 'again' });
  assert.deepEqual([state().phase, state().columns, state().turn], ['play', 8, 'b']);
  play(0, 1, 0, 1, 0, 1, 0);
  change('a');
  assert.deepEqual([state().phase, state().moves, state().winner, state().turn], ['choose', 0, null, 'a']);
});
test('the board can’t change mid-game', () => {
  const { state, play, size, change } = setUp();
  play(3);
  size('a', 2);
  change('a');
  change('b', 0); // Sent before that move.
  assert.deepEqual([state().phase, state().columns, state().moves], ['play', 7, 1]);
});
test('only the last mover may ask, once', () => {
  const { game, play, view, ask, answer, state } = setUp();
  assert.equal(view('a').canAsk, false);
  ask('a');
  assert.equal(state().asking, null);
  play(3);
  assert.deepEqual([view('a').canAsk, view('b').canAsk], [true, false]);
  ask('b');
  game.receive('a', { type: 'askBack', move: 0 });
  assert.equal(state().asking, null);
  ask('a');
  assert.deepEqual([view('b').asking, view('a').canAsk], ['a', false]);
  answer('a', true); // Not theirs to answer.
  answer('b', 'yes');
  assert.equal(state().asking, 'a');
  answer('b', false);
  assert.deepEqual([state().asking, state().moves, view('a').canAsk], [null, 1, false]);
  ask('a');
  assert.equal(state().asking, null);
  play(2); // A new move can be asked for again, by whoever made it.
  assert.deepEqual([view('a').canAsk, view('b').canAsk], [false, true]);
});
test('yes takes the piece out and gives the turn back', () => {
  const { play, view, ask, answer, state, drop } = setUp();
  play(3, 3);
  ask('b');
  answer('a', true);
  assert.deepEqual(
    [state().moves, state().turn, state().last, state().board[4 * COLUMNS + 3], state().asking],
    [1, 'b', 38, null, null],
  );
  assert.deepEqual([view('a').canAsk, view('b').canAsk], [false, false]); // Only the newest move.
  drop('b', 4);
  assert.equal(state().moves, 2);
});
test('a taken-back winning move reopens the game', () => {
  const { play, ask, answer, state } = setUp();
  play(0, 1, 0, 1, 0, 1, 0);
  ask('a');
  answer('b', true);
  assert.deepEqual([state().winner, state().line, state().turn, state().moves], [null, [], 'a', 6]);
  play(2);
  assert.equal(state().moves, 7);
});
test('nobody drops while asked', () => {
  const { game, play, ask, drop, state, change, answer } = setUp();
  play(3);
  ask('a');
  drop('b', 4);
  change('b');
  assert.deepEqual([state().moves, state().phase], [1, 'play']);
  answer('b', false);
  play(0, 3, 0, 3, 0, 3);
  assert.equal(state().winner, 'a');
  ask('a');
  game.receive('b', { type: 'again' });
  change('b');
  assert.deepEqual([state().moves, state().asking, state().phase], [7, 'a', 'play']);
});
test('a late answer is ignored', () => {
  const { play, ask, answer, state } = setUp();
  play(3);
  ask('a');
  answer('b', true, 0);
  assert.equal(state().asking, 'a');
  answer('b', false);
  answer('b', true);
  assert.equal(state().moves, 1);
  play(2);
  ask('b');
  answer('a', true, 1);
  assert.deepEqual([state().moves, state().asking], [2, 'b']);
});
test('a pending question survives a reload', () => {
  const { game, here, play, ask, answer, view, state } = setUp();
  play(3);
  ask('a');
  here(game, 'b', false);
  answer('b', true);
  here(game, 'b', true);
  assert.deepEqual([view('b').asking, state().moves], ['a', 1]);
  game.playerChanged('b', 'left');
  assert.equal(state().asking, null);
});
