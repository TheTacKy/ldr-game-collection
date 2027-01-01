import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadSaved, MOST_SAVED, removeCard, saveCard } from './saved';

const KEY = 'ldr-saved-cards';
const card = (n: number) => ({ text: `Question ${n}?`, pack: 'Food' });
let items: Map<string, string>;

beforeEach(() => {
  items = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('keeps the newest first, without the same card twice, and can remove one', () => {
  expect(loadSaved()).toEqual([]);
  saveCard(card(1));
  saveCard(card(2));
  expect(saveCard(card(1))).toEqual([card(1), card(2)]);
  expect(loadSaved()).toEqual([card(1), card(2)]);
  expect(removeCard(card(1).text)).toEqual([card(2)]);
  expect(loadSaved()).toEqual([card(2)]);
});
it('lets the oldest go after two hundred', () => {
  for (let n = 0; n <= MOST_SAVED; n++) saveCard(card(n));
  const saved = loadSaved();
  expect([saved.length, saved[0], saved.at(-1)]).toEqual([200, card(200), card(1)]);
});
it('leaves out whatever isn’t a card', () => {
  for (const broken of ['{', 'null', '{"text":"x"}', '7']) {
    items.set(KEY, broken);
    expect(loadSaved()).toEqual([]);
  }
  items.set(KEY, JSON.stringify([null, 'x', { text: 1, pack: 'Food' }, { ...card(1), more: 1 }, card(2)]));
  expect(loadSaved()).toEqual([card(1), card(2)]);
});
it('lasts until the page closes when the browser stores nothing', () => {
  const refuse = () => {
    throw new Error('No');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
  for (const { text } of loadSaved()) removeCard(text);
  saveCard(card(1));
  expect(saveCard(card(2))).toEqual([card(2), card(1)]);
  expect(loadSaved()).toHaveLength(2);
});
it('keeps every new card when the storage is full, and stores them once there is room', () => {
  saveCard(card(1));
  let full = true;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('Full');
      items.set(key, value);
    },
  });
  saveCard(card(2));
  expect(saveCard(card(3))).toEqual([card(3), card(2), card(1)]);
  expect(loadSaved()).toHaveLength(3);
  full = false;
  removeCard(card(1).text);
  expect(JSON.parse(items.get(KEY)!)).toEqual([card(3), card(2)]);
});
