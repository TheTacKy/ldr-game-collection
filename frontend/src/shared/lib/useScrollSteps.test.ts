import { expect, it } from 'vitest';
import { stepOfKey } from './useScrollSteps';

const element = (tagName: string, more: object = {}) =>
  ({ tagName, closest: () => null, getAttribute: () => null, ...more }) as unknown as EventTarget;
const press = (key: string, target: EventTarget | null = null, loose = false) =>
  stepOfKey({ key, target, repeat: false, defaultPrevented: false }, loose);

it('steps with Page Up and Page Down, and with the arrows when nothing has the focus', () => {
  expect([press('PageUp'), press('PageDown')]).toEqual(['up', 'down']);
  expect([press('ArrowUp'), press('ArrowDown')]).toEqual([null, null]);
  expect([press('ArrowUp', null, true), press('ArrowDown', null, true)]).toEqual(['up', 'down']);
  expect(press('PageDown', element('BUTTON'))).toBe('down');
});
it('leaves the page where it is from a slider, a field, a choice or an open panel', () => {
  const targets = [
    element('INPUT', { type: 'range' }),
    element('INPUT', { type: 'text' }),
    element('INPUT', { type: 'radio' }),
    element('BUTTON', { closest: () => ({}) }),
  ];
  for (const target of targets) expect([press('PageUp', target), press('PageDown', target)]).toEqual([null, null]);
});
