import { expect, it } from 'vitest';
import { saysSeen } from './Foot';

const press = { key: ' ', repeat: false, ctrlKey: false, altKey: false, metaKey: false, target: null };

it('takes Space and Enter as “got it”, unless they are for what has the focus', () => {
  expect([saysSeen(press), saysSeen({ ...press, key: 'Enter' })]).toEqual([true, true]);
  expect(saysSeen({ ...press, key: 'a' })).toBe(false);
  expect(saysSeen({ ...press, repeat: true })).toBe(false);
  const button = { tagName: 'BUTTON' } as unknown as EventTarget;
  expect(saysSeen({ ...press, target: button })).toBe(false);
});
