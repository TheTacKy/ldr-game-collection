import { expect, it } from 'vitest';
import { clipLine, SUGGESTIONS } from './line';

it('keeps up to 40 characters, and never half an emoji', () => {
  expect(clipLine('Same time next week')).toBe('Same time next week');
  expect(clipLine('a'.repeat(50))).toBe('a'.repeat(40));
  expect(clipLine('🍜'.repeat(50))).toBe('🍜'.repeat(40));
  // A family is five characters that are drawn as one.
  expect(clipLine('👩‍👩‍👧'.repeat(20))).toBe('👩‍👩‍👧'.repeat(8));
  expect(clipLine('a'.repeat(38) + '👩‍👩‍👧')).toBe('a'.repeat(38));
});
it('only suggests what fits', () => {
  for (const line of SUGGESTIONS) expect(clipLine(line)).toBe(line);
});
