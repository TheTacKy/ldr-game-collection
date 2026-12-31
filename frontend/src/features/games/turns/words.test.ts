import { expect, it } from 'vitest';
import { clueLine, named, scoreLine } from './words';

it('puts the name of whoever guesses into a prompt', () => {
  expect(named('how {them} laughs at {them}', 'Leo')).toBe('how Leo laughs at Leo');
  expect(named('a crab', 'Leo')).toBe('a crab');
  expect(named('how {them} laughs', '$& $1')).toBe('how $& $1 laughs');
});
it('says what the guesser knows, to each of them', () => {
  expect(clueLine('Animals', null, null)).toBe('It’s from “Animals”');
  expect(clueLine('Animals', { words: 1, letter: 'P' }, null)).toBe(
    'It’s from “Animals” · Hint: 1 word, starting with P',
  );
  expect(clueLine('Animals', { words: 2, letter: 'P' }, 'Leo')).toBe(
    'Leo knows it’s from “Animals” · Hint: 2 words, starting with P',
  );
});
it('says how each person’s minute went', () => {
  expect(scoreLine({ me: 4, them: 0 }, 'me', 'Leo')).toBe('Your minute: 4 · Leo’s minute: 0');
});
