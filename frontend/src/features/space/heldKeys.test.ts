import { expect, it, vi } from 'vitest';
import { HeldKeys } from './heldKeys';

const press = (target: EventTarget, type: string, key: string, more = {}) => {
  const event = Object.assign(new Event(type, { cancelable: true }), { key, ...more });
  target.dispatchEvent(event);
  return event;
};

it('only arrow keys count, and typing in a field does not', () => {
  const page = new EventTarget(),
    held = new HeldKeys(page);
  expect(press(page, 'keydown', 'ArrowUp').defaultPrevented).toBe(true);
  expect(press(page, 'keydown', 'a').defaultPrevented).toBe(false);
  press(page, 'keydown', 'ArrowLeft', { altKey: true }); // The browser's own shortcut for Back.
  expect([...held.down]).toEqual(['ArrowUp']);

  const field = Object.assign(new EventTarget(), { tagName: 'INPUT' }),
    typing = new HeldKeys(field);
  expect(press(field, 'keydown', 'ArrowLeft').defaultPrevented).toBe(false);
  expect(typing.down.size).toBe(0);
});
it('leaves the arrows to a slider, and to anything in an open panel', () => {
  const slider = Object.assign(new EventTarget(), { tagName: 'INPUT', type: 'range' }),
    button = Object.assign(new EventTarget(), { tagName: 'BUTTON', closest: () => ({}) });
  for (const target of [slider, button]) {
    const held = new HeldKeys(target);
    expect(press(target, 'keydown', 'ArrowLeft').defaultPrevented).toBe(false);
    expect(held.down.size).toBe(0);
  }
});
it('letting go removes the key', () => {
  const page = new EventTarget(),
    held = new HeldKeys(page);
  press(page, 'keydown', 'ArrowUp');
  press(page, 'keydown', 'ArrowLeft');
  press(page, 'keyup', 'ArrowUp');
  expect([...held.down]).toEqual(['ArrowLeft']);
});
it('switching windows lets go of everything', () => {
  const page = new EventTarget(),
    held = new HeldKeys(page);
  press(page, 'keydown', 'ArrowRight');
  page.dispatchEvent(new Event('blur'));
  expect(held.down.size).toBe(0);
});
it('stops listening once closed', () => {
  const page = new EventTarget(),
    held = new HeldKeys(page);
  held.close();
  press(page, 'keydown', 'ArrowRight');
  expect(held.down.size).toBe(0);
});
it('wakes movement only when the set of held arrows changes', () => {
  const page = new EventTarget(),
    changed = vi.fn(),
    held = new HeldKeys(page, changed);
  press(page, 'keydown', 'ArrowRight');
  press(page, 'keydown', 'ArrowRight'); // Keyboard repeats do not change the set.
  press(page, 'keydown', 'x');
  expect(changed).toHaveBeenCalledTimes(1);
  press(page, 'keydown', 'ArrowUp');
  press(page, 'keyup', 'ArrowRight');
  page.dispatchEvent(new Event('blur'));
  page.dispatchEvent(new Event('blur'));
  expect(changed).toHaveBeenCalledTimes(4);
  held.close();
});
