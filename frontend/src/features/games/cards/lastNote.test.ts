import { expect, it } from 'vitest';
import { askBefore, writingMessage, unsentNote } from './lastNote';

it('only ever says whether a note is being written, never what it says', () => {
  expect(writingMessage('over', false, 'Dear you')).toStrictEqual({ type: 'writing', on: true });
  for (const [phase, sent, draft] of [
    ['over', false, ''],
    ['over', false, ' \n '],
    ['over', true, 'Dear you'],
    ['pick', false, 'Dear you'],
  ] as const)
    expect(writingMessage(phase, sent, draft)).toStrictEqual({ type: 'writing', on: false });
});
it('asks before a note is lost, whoever is writing it, and otherwise not', () => {
  expect(askBefore('Leo', false, false)).toBeNull();
  expect(askBefore('Leo', true, false)?.text).toContain('You haven’t left your note to Leo');
  expect(askBefore('Leo', false, true)?.title).toBe('Leo is still writing you a note. Go back anyway?');
  expect(askBefore('Leo', true, true)?.text).toContain('both notes');
});
it('has a note to lose only while something is written and not left', () => {
  expect([unsentNote(false, 'Night'), unsentNote(false, '  '), unsentNote(true, 'Night')]).toEqual([
    true,
    false,
    false,
  ]);
});
