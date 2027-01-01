import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PAGES, pageAfter, rememberHowTo, seenHowTo, stepHowTo, type HowTo, type Lobby } from './howTo';

const key = (key: string, more = {}) => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  repeat: false,
  ...more,
});
const quiet: Lobby = { ready: true, note: false, counting: false };
const after = (state: HowTo, more: Partial<Lobby> = {}) => stepHowTo(state, { ...quiet, ...more });

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('has three pages, and the arrow keys stop at both ends', () => {
  expect(PAGES).toHaveLength(3);
  expect([0, 1, 2].map((page) => pageAfter(page, key('ArrowRight')))).toEqual([1, 2, 2]);
  expect([0, 1, 2].map((page) => pageAfter(page, key('ArrowLeft')))).toEqual([0, 0, 1]);
});
it('no other key turns a page, nor one that is held down or belongs to the browser', () => {
  for (const other of ['ArrowUp', 'ArrowDown', 'Enter', 'Escape']) expect(pageAfter(1, key(other))).toBe(1);
  for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { repeat: true }])
    expect(pageAfter(1, key('ArrowLeft', more))).toBe(1);
});
it('remembers that it has been closed', () => {
  expect(seenHowTo()).toBe(false);
  rememberHowTo();
  expect(seenHowTo()).toBe(true);
});
it('does without storage', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(rememberHowTo).not.toThrow();
  expect(seenHowTo()).toBe(false);
});
it('opens once the lobby is there, without a note or a countdown in the way', () => {
  expect(after('due', { ready: false })).toBe('due');
  expect(after('due', { note: true })).toBe('due');
  expect(after('due', { counting: true })).toBe('due');
  expect(after('due')).toBe('open');
});
it('closes for a countdown, and only makes way for a note', () => {
  expect(after('open')).toBe('open');
  expect(after('open', { counting: true })).toBe('closed');
  expect(after('open', { note: true })).toBe('due');
  expect(after('closed')).toBe('closed');
});
