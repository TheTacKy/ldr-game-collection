import { expect, it } from 'vitest';
import { keyTaken } from './keys';

/** Enough of an element to ask about: its tag, and which panel or page it's in. */
const element = (tagName: string, more: object = {}, inside = '') =>
  ({
    tagName,
    closest: (selector: string) => (inside && selector.split(', ').includes(inside) ? {} : null),
    getAttribute: () => null,
    ...more,
  }) as unknown as EventTarget;
const KEYS = ['6', 'b', ' ', 'Enter', 'ArrowLeft', 'Home'];
const taken = (target: EventTarget | null) => KEYS.filter((key) => keyTaken(key, target));

it('leaves every key to a slider or a field', () => {
  for (const type of ['range', 'text', 'password', 'number', 'email'])
    expect(taken(element('INPUT', { type }))).toEqual(KEYS);
  for (const tag of ['TEXTAREA', 'SELECT']) expect(taken(element(tag))).toEqual(KEYS);
  expect(taken(element('DIV', { isContentEditable: true }))).toEqual(KEYS);
  expect(taken(element('DIV', { getAttribute: () => 'slider' }))).toEqual(KEYS);
});
it('leaves a button, a link and a tick box only the keys that press them', () => {
  for (const tag of ['BUTTON', 'A', 'SUMMARY']) expect(taken(element(tag))).toEqual([' ', 'Enter']);
  expect(taken(element('INPUT', { type: 'checkbox' }))).toEqual([' ', 'Enter']);
  expect(taken(element('INPUT', { type: 'radio' }))).toEqual([' ', 'Enter', 'ArrowLeft']);
  expect(keyTaken('PageDown', element('BUTTON'))).toBe(false);
  expect(keyTaken('PageDown', element('INPUT', { type: 'radio' }))).toBe(true);
});
it('leaves every key to whatever has the focus in an open panel', () => {
  for (const panel of ['[role="dialog"]', '[role="alertdialog"]', 'dialog', '.color-panel'])
    expect(taken(element('BUTTON', {}, panel))).toEqual(KEYS);
});
/** A page with these on it, and something to ask about on it. */
const on = (there: string[], tagName = 'BODY', more: object = {}) => {
  const target = element(tagName, more);
  const body = tagName === 'BODY' ? target : element('BODY');
  return Object.assign(target, {
    ownerDocument: { body, querySelector: (selector: string) => (there.includes(selector) ? {} : null) },
  });
};

it('takes nothing when nothing has the focus', () => {
  expect(taken(on([]))).toEqual([]);
  expect(taken(new EventTarget())).toEqual([]);
  expect(taken(null)).toEqual([]);
});
it('takes every key while a question is waiting, wherever the focus is', () => {
  for (const tag of ['BODY', 'BUTTON']) expect(taken(on(['[role="alertdialog"]'], tag))).toEqual(KEYS);
});
it('takes every key while a panel is open, on its button or after a click on it', () => {
  expect(
    taken(element('BUTTON', { getAttribute: (name: string) => (name === 'aria-expanded' ? 'true' : null) })),
  ).toEqual(KEYS);
  expect(taken(on(['.volume-panel']))).toEqual(KEYS);
});
