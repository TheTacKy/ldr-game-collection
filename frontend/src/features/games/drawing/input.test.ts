import { expect, it } from 'vitest';
import { keyOf, penStep } from './input';

const NONE = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const press = (key: string, more: Partial<typeof NONE> = {}, typing = false) =>
  keyOf({ key, ...NONE, ...more }, typing);

it('has a key for the tools used most', () => {
  expect(['b', 'f', 'e', 'u'].map((key) => press(key))).toEqual(['brush', 'fill', 'eraser', 'undo']);
  expect(press('B')).toBe('brush'); // Caps lock.
  expect(['c', 'z', 'y', 'Delete', ' '].map((key) => press(key))).toEqual([null, null, null, null, null]);
});
it('undoes and redoes with the usual keys', () => {
  expect(press('z', { ctrlKey: true })).toBe('undo');
  expect(press('z', { metaKey: true })).toBe('undo');
  expect(press('y', { ctrlKey: true })).toBe('redo');
  expect(press('Z', { ctrlKey: true, shiftKey: true })).toBe('redo');
});
it('leaves the browser’s own keys and typing alone', () => {
  expect(['b', 'f', 'e', 'u'].map((key) => press(key, { ctrlKey: true }))).toEqual([null, null, null, null]);
  expect(press('b', { altKey: true })).toBe(null);
  expect(press('z', { ctrlKey: true, altKey: true })).toBe(null);
  expect(press('b', {}, true)).toBe(null);
  expect(press('z', { ctrlKey: true }, true)).toBe(null);
});
it('has keys only for the tools on offer', () => {
  const booth = ['brush', 'eraser'] as const;
  expect(['b', 'f', 'e', 'u'].map((key) => keyOf({ key, ...NONE }, false, booth))).toEqual([
    'brush',
    null,
    'eraser',
    'undo',
  ]);
  expect(['b', 'f', 'e'].map((key) => keyOf({ key, ...NONE }, false, []))).toEqual([null, null, null]);
  expect(keyOf({ key: 'z', ...NONE, ctrlKey: true }, false, [])).toBe('undo');
});

const MOUSE = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
const FINGER = { ...MOUSE, pointerId: 7, pointerType: 'touch' };
const SECOND = { ...FINGER, pointerId: 8, isPrimary: false };
const down = { type: 'pointerdown' },
  move = { type: 'pointermove', button: -1 },
  up = { type: 'pointerup', buttons: 0 };

it('starts, draws and ends with the same pointer', () => {
  for (const pointer of [MOUSE, FINGER]) {
    expect(penStep({ ...pointer, ...down }, null, false)).toBe('start');
    expect(penStep({ ...pointer, ...move }, pointer, false)).toBe('draw');
    expect(penStep({ ...pointer, ...up }, pointer, false)).toBe('release');
    expect(penStep({ ...pointer, type: 'pointercancel', buttons: 0 }, pointer, false)).toBe('release');
  }
  expect(penStep({ ...MOUSE, ...move }, null, false)).toBe(null);
  expect(penStep({ ...MOUSE, ...up }, null, false)).toBe(null);
  expect(penStep({ ...MOUSE, ...down, button: 2, buttons: 2 }, null, false)).toBe(null);
});
it('notices a release that never arrived', () => {
  expect(penStep({ ...MOUSE, ...move, buttons: 0 }, MOUSE, false)).toBe('lost');
  // Only the right button is still down.
  expect(penStep({ ...MOUSE, ...move, buttons: 2 }, MOUSE, false)).toBe('lost');
  // The next press comes first.
  expect(penStep({ ...MOUSE, ...down }, MOUSE, false)).toBe('restart');
  expect(penStep({ ...FINGER, ...down, pointerId: 9 }, FINGER, false)).toBe('restart');
});
it('goes on between two clicks, with no button held', () => {
  expect(penStep({ ...MOUSE, ...move, buttons: 0 }, MOUSE, true)).toBe('draw');
  expect(penStep({ ...MOUSE, ...down }, MOUSE, true)).toBe('end');
  expect(penStep({ ...MOUSE, ...up, button: 2 }, MOUSE, true)).toBe(null);
});
it('ignores a second finger, and a palm beside a pen', () => {
  const pen = { ...MOUSE, pointerId: 3, pointerType: 'pen' };
  for (const clicks of [false, true]) {
    expect(penStep({ ...SECOND, ...down }, null, clicks)).toBe(null);
    for (const type of [down, move, up, { type: 'pointercancel' }])
      for (const [other, held] of [
        [SECOND, FINGER],
        [FINGER, pen],
      ] as const)
        expect(penStep({ ...other, ...type }, held, clicks)).toBe(null);
  }
});
