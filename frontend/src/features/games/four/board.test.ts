import { expect, it } from 'vitest';
import { columnForKey, describeColumn, landing } from './board';

const who = (id: string) => (id === 'a' ? 'You' : 'Leo');
it('says what is in a column, from the bottom up', () => {
  const board = Array<string | null>(7 * 6).fill(null);
  expect(describeColumn(board, 0, who, 7, 6)).toBe('Column 1: empty');
  board[5 * 7 + 2] = 'a';
  board[4 * 7 + 2] = 'b';
  expect(describeColumn(board, 2, who, 7, 6)).toBe('Column 3: You, Leo');
  for (let row = 0; row < 6; row++) board[row * 7 + 6] = 'b';
  expect(describeColumn(board, 6, who, 7, 6)).toBe('Column 7: Leo, Leo, Leo, Leo, Leo, Leo, full');
});

it('knows where a piece would land', () => {
  const board = Array<string | null>(9 * 7).fill(null);
  expect(landing(board, 8, 9, 7)).toBe(62);
  board[62] = 'a';
  expect(landing(board, 8, 9, 7)).toBe(53);
  for (let row = 0; row < 7; row++) board[row * 9] = 'a';
  expect(landing(board, 0, 9, 7)).toBe(-1);
});

it('turns number and arrow keys into columns', () => {
  expect(columnForKey('1', null, 7)).toBe(0);
  expect(columnForKey('9', null, 9)).toBe(8);
  expect(columnForKey('8', null, 7)).toBeNull();
  expect(columnForKey('0', null, 9)).toBeNull();
  expect(columnForKey('ArrowRight', 2, 7)).toBe(3);
  expect(columnForKey('ArrowRight', 6, 7)).toBe(6);
  expect(columnForKey('ArrowLeft', 0, 7)).toBe(0);
  expect(columnForKey('ArrowRight', null, 7)).toBe(0);
  expect(columnForKey('ArrowLeft', null, 7)).toBe(6);
  expect(columnForKey('a', 2, 7)).toBeNull();
});
