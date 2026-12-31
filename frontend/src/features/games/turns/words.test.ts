import { expect, it } from 'vitest';
import { clueLine, named, scoreLine, span, outcome } from './words';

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
it('follows how long each person’s go is', () => {
  expect([span(30), span(60), span(90)]).toEqual(['30 seconds', 'minute', '90 seconds']);
  expect(scoreLine({ me: 4, them: 2 }, 'me', 'Leo', 30)).toBe('Your 30 seconds: 4 · Leo’s 30 seconds: 2');
});
it('says whether the thing was guessed, not how somebody did', () => {
  expect([outcome(true), outcome(false)]).toEqual(['guessed', 'not guessed']);
});
