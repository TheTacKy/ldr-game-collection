import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeTable } from '../fakeTable.js';
import { COLUMNS, FourInARow, winningLine } from './four.js';

function setUp() {
  const table = fakeTable();
  const game = new FourInARow(table.table);
  const state = () => game.stateFor() as any;
  const drop = (id: string, column: unknown) => game.receive(id, { type: 'drop', column, move: state().moves });
  /** Both take turns, starting with whoever's turn it is. */
  const play = (...columns: number[]) => columns.forEach((c) => drop(state().turn, c));
  return { ...table, game, state, drop, play };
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
    return winningLine(board, cells[0]!);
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
