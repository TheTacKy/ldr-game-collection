import { expect, it } from 'vitest';
import { asEnded, noteFinished } from './ended';
import type { TurnsState } from './TurnsGame';

const done = (prompt: string, performer = 'a') => ({ prompt, pack: 'Food', performer, got: true });
const state = (change: Partial<TurnsState>) =>
  ({
    phase: 'ready',
    done: 0,
    last: null,
    history: [],
    encore: true,
    canOops: true,
    endsAt: 9,
    ...change,
  }) as TurnsState;

it('looks back on what was played when somebody goes in the middle', () => {
  const ended = asEnded(state({ phase: 'play', done: 1, prompt: null, performer: 'b' }), [done('Soup')]);
  expect(ended).toMatchObject({ phase: 'over', encore: false, canOops: false, endsAt: null });
  // Whether they were guessed may have been taken back since, and whoever guesses never learns the last one.
  expect(ended.history).toEqual([
    { prompt: 'Soup', pack: 'Food', performer: 'a' },
    { prompt: 'Unfinished', pack: '', performer: 'b' },
  ]);
  expect(asEnded(state({ done: 1 }), [done('Soup')]).history).toHaveLength(1);
});
it('keeps the history of a game that was over', () => {
  const history = [done('Soup'), done('Tea', 'b')];
  expect(asEnded(state({ phase: 'over', done: 2, history }), []).history).toBe(history);
});
it('notes what is finished by its number, and forgets it with a new game', () => {
  const finished = noteFinished([], state({ done: 1, last: done('Soup') }));
  expect(noteFinished(finished, state({ done: 1, last: done('Soup') }))).toEqual([done('Soup')]);
  // After a reload, the ones before are missing, and the others keep their number.
  const later = noteFinished([], state({ done: 3, last: done('Tea') }));
  expect([later.length, later[2]]).toEqual([3, done('Tea')]);
  expect(noteFinished(finished, state({}))).toEqual([]);
});
it('leaves a gap for what was played before a reload, so that the rest keep their number', () => {
  const { history } = asEnded(state({ done: 3 }), noteFinished([], state({ done: 3, last: done('Tea') })));
  expect(history.map(({ prompt }) => prompt)).toEqual(['', '', 'Tea']);
});
