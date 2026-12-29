import { expect, it } from 'vitest';
import { COLUMNS, describeColumn, ROWS } from './board';

const who = (id: string) => (id === 'a' ? 'You' : 'Leo');
it('says what is in a column, from the bottom up', () => {
  const board = Array<string | null>(COLUMNS * ROWS).fill(null);
  expect(describeColumn(board, 0, who)).toBe('Column 1: empty');
  board[5 * COLUMNS + 2] = 'a';
  board[4 * COLUMNS + 2] = 'b';
  expect(describeColumn(board, 2, who)).toBe('Column 3: You, Leo');
  for (let row = 0; row < ROWS; row++) board[row * COLUMNS + 6] = 'b';
  expect(describeColumn(board, 6, who)).toBe('Column 7: Leo, Leo, Leo, Leo, Leo, Leo, full');
});
