import { expect, it } from 'vitest';
import { move } from './move';

it('moves around a board of 24 cards, six in a row, and stops at the edges', () => {
  const go = (from: number, key: string) => move(from, key, 6, 24);
  expect([go(7, 'ArrowLeft'), go(7, 'ArrowRight'), go(7, 'ArrowUp'), go(7, 'ArrowDown')]).toEqual([6, 8, 1, 13]);
  expect([go(6, 'ArrowLeft'), go(11, 'ArrowRight'), go(3, 'ArrowUp'), go(20, 'ArrowDown')]).toEqual([6, 11, 3, 20]);
  expect([go(8, 'Home'), go(8, 'End')]).toEqual([6, 11]);
});
it('leaves other keys alone', () => expect(move(7, 'Tab', 6, 24)).toBe(null));
